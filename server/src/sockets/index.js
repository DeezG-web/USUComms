import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import {
  buildRelationshipMap,
  getAcceptedFriendNims,
} from '../services/friendship.service.js';
import { presenceService } from '../services/presence.service.js';

function broadcastPeersSnapshot(io) {
  io.emit('presence:peers_update', {
    peers: presenceService.getAllOnlinePeers(),
    onlineNims: presenceService.getOnlineNims(),
  });
}

async function notifyFriendsStatus(io, userId, nim, isOnline, status) {
  try {
    const friendNims = await getAcceptedFriendNims(userId);
    const payload = {
      user_id: userId,
      nim,
      is_online: isOnline,
      status: isOnline ? status : 'offline',
    };
    for (const friendNim of friendNims) {
      io.to(`nim:${friendNim}`).emit('presence:friend_status', payload);
    }
  } catch (err) {
    console.error('[Socket] notifyFriendsStatus error:', err.message);
  }
}

function buildMatchPeerPayload(peerEntry, rel) {
  return {
    user_id: peerEntry.userId,
    peer_id: peerEntry.nim,
    nim: peerEntry.nim,
    display_nim: peerEntry.showNimInMatch ? peerEntry.nim : '',
    name: peerEntry.showNameInMatch ? peerEntry.name : 'Mahasiswa USU (Anonim)',
    faculty: peerEntry.faculty || '',
    study_program: peerEntry.studyProgram || '',
    status: peerEntry.status,
    relationship_status: rel?.status || 'none',
    friendship_id: rel?.friendship_id || null,
    is_saved: rel?.status === 'accepted',
  };
}

export function setupSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // JWT Auth Middleware pada Socket.io handshake
  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim();

      if (!authToken) {
        return next(new Error('UNAUTHORIZED'));
      }

      const decoded = jwt.verify(authToken, env.jwtSecret);
      const userId = Number(decoded.sub);
      if (!userId) {
        return next(new Error('UNAUTHORIZED'));
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { preference: true },
      });

      if (!user || user.accountStatus === 'suspended' || user.accountStatus === 'banned') {
        return next(new Error('FORBIDDEN'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.user;
    const myNim = String(user.nim).trim();

    socket.join(`nim:${myNim}`);
    socket.join(`user:${user.id}`);

    const { entry, replacedSocketId } = presenceService.registerOnline({
      socketId: socket.id,
      user,
    });

    if (replacedSocketId) {
      const prevSocket = io.sockets.sockets.get(replacedSocketId);
      if (prevSocket && prevSocket.connected) {
        prevSocket.emit('presence:duplicate_session', {
          nim: myNim,
          message: `Sesi NIM ${myNim} juga dibuka di tab atau perangkat lain.`,
        });
      }
    }

    // Sinkronkan status online ke database (non-blocking)
    prisma.user
      .update({
        where: { id: user.id },
        data: { isOnline: true, lastSeenAt: new Date() },
      })
      .catch(() => {});

    // Kirim snapshot awal ke client ini dan kabarkan teman-teman yang online
    socket.emit('presence:peers_update', {
      peers: presenceService.getAllOnlinePeers(),
      onlineNims: presenceService.getOnlineNims(),
    });
    broadcastPeersSnapshot(io);
    await notifyFriendsStatus(io, user.id, myNim, true, entry.status);

    // Client meminta sinkronisasi daftar peer online
    socket.on('presence:sync', () => {
      socket.emit('presence:peers_update', {
        peers: presenceService.getAllOnlinePeers(),
        onlineNims: presenceService.getOnlineNims(),
      });
    });

    // Update status peer (available | searching | busy)
    socket.on('presence:update_status', async (payload = {}) => {
      const nextStatus = String(payload.status || 'available');
      const updated = presenceService.updateStatus(myNim, nextStatus);
      if (updated) {
        if (payload.partnerNim && nextStatus === 'busy') {
          presenceService.setPair(myNim, payload.partnerNim);
        }
        broadcastPeersSnapshot(io);
        await notifyFriendsStatus(io, user.id, myNim, true, updated.status);
      }
    });

    // -------------------------------------------------------------------------
    // Random Matchmaking Queue: join-queue / leave-queue / match-found / skip-peer
    // -------------------------------------------------------------------------

    socket.on('join-queue', async (payload = {}) => {
      const excludeNim = payload?.excludeNim || payload?.excludePeerId || null;
      const result = presenceService.enqueueForMatch(myNim, excludeNim);

      if (result.error) {
        socket.emit('queue-error', { message: result.error });
        return;
      }

      if (!result.matched) {
        socket.emit('queue-joined', {
          status: 'searching',
          queueSize: result.queueSize,
        });
        broadcastPeersSnapshot(io);
        await notifyFriendsStatus(io, user.id, myNim, true, 'searching');
        return;
      }

      const { initiator, responder } = result;
      const roomId = crypto.randomUUID();

      const [relForInitiator, relForResponder] = await Promise.all([
        buildRelationshipMap(initiator.userId, [responder.userId]),
        buildRelationshipMap(responder.userId, [initiator.userId]),
      ]);

      io.to(initiator.socketId).emit('match-found', {
        roomId,
        isInitiator: true,
        peer: buildMatchPeerPayload(responder, relForInitiator.get(responder.userId)),
      });

      io.to(responder.socketId).emit('match-found', {
        roomId,
        isInitiator: false,
        peer: buildMatchPeerPayload(initiator, relForResponder.get(initiator.userId)),
      });

      broadcastPeersSnapshot(io);
      await Promise.all([
        notifyFriendsStatus(io, initiator.userId, initiator.nim, true, 'busy'),
        notifyFriendsStatus(io, responder.userId, responder.nim, true, 'busy'),
      ]);
    });

    socket.on('leave-queue', async () => {
      presenceService.leaveQueue(myNim);
      presenceService.clearPair(myNim);
      presenceService.updateStatus(myNim, 'available');
      broadcastPeersSnapshot(io);
      await notifyFriendsStatus(io, user.id, myNim, true, 'available');
    });

    socket.on('skip-peer', async (payload = {}) => {
      const partnerNim =
        String(payload?.partnerNim || '').trim() || presenceService.getPartnerNim(myNim);
      presenceService.clearPair(myNim);

      if (partnerNim) {
        const partner = presenceService.getByNim(partnerNim);
        if (partner) {
          presenceService.updateStatus(partnerNim, 'searching');
          io.to(partner.socketId).emit('skip-peer', {
            skippedBy: myNim,
            message: 'Lawan melewati obrolan. Mencari peer berikutnya...',
          });
        }
      }

      broadcastPeersSnapshot(io);
    });

    socket.on('match-ended', async (payload = {}) => {
      const partnerNim =
        String(payload?.partnerNim || '').trim() || presenceService.getPartnerNim(myNim);
      presenceService.clearPair(myNim);
      presenceService.updateStatus(myNim, 'available');

      if (partnerNim) {
        const partner = presenceService.getByNim(partnerNim);
        if (partner) {
          presenceService.updateStatus(partnerNim, 'available');
          io.to(partner.socketId).emit('partner-ended', {
            endedBy: myNim,
            message: 'Lawan bicara mengakhiri panggilan.',
          });
          await notifyFriendsStatus(io, partner.userId, partner.nim, true, 'available');
        }
      }

      broadcastPeersSnapshot(io);
      await notifyFriendsStatus(io, user.id, myNim, true, 'available');
    });

    // Pembersihan otomatis saat browser ditutup / koneksi putus mendadak
    socket.on('disconnect', async () => {
      const removed = presenceService.unregisterBySocket(socket.id);
      if (!removed) return;

      if (removed.formerPartnerNim) {
        const partner = presenceService.getByNim(removed.formerPartnerNim);
        if (partner) {
          presenceService.updateStatus(partner.nim, 'available');
          io.to(partner.socketId).emit('partner-disconnected', {
            disconnectedNim: removed.nim,
            message: 'Lawan bicara terputus secara mendadak dari jaringan.',
          });
          await notifyFriendsStatus(io, partner.userId, partner.nim, true, 'available');
        }
      }

      prisma.user
        .update({
          where: { id: removed.userId },
          data: { isOnline: false, lastSeenAt: new Date() },
        })
        .catch(() => {});

      broadcastPeersSnapshot(io);
      await notifyFriendsStatus(io, removed.userId, removed.nim, false, 'offline');
    });
  });

  return io;
}
