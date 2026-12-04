import { prisma } from '../config/prisma.js';
import {
  formatUserSummary,
  getAcceptedFriendsList,
  getIncomingRequests,
  getSentRequests,
} from '../services/friendship.service.js';

export async function getFriends(req, res, next) {
  try {
    const userId = req.user.id;
    const [incomingRequests, sentRequests, acceptedFriends] = await Promise.all([
      getIncomingRequests(userId),
      getSentRequests(userId),
      getAcceptedFriendsList(userId),
    ]);

    const onlineCount = acceptedFriends.filter((f) => f.is_online).length;

    return res.json({
      ok: true,
      incoming_requests: incomingRequests,
      sent_requests: sentRequests,
      friends: acceptedFriends,
      counts: {
        friends: acceptedFriends.length,
        online: onlineCount,
        incoming_requests: incomingRequests.length,
        sent_requests: sentRequests.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function sendFriendRequest(req, res, next) {
  try {
    const user = req.user;
    const userId = user.id;
    const targetUserId = req.body.user_id ? Number(req.body.user_id) : null;
    const rawLookup = String(
      req.body.nim ?? req.body.peer_id ?? req.body.identifier ?? ''
    ).trim();

    let targetUser = null;

    if (targetUserId && !Number.isNaN(targetUserId)) {
      targetUser = await prisma.user.findFirst({
        where: { id: targetUserId, accountStatus: 'active' },
      });
    }

    if (!targetUser) {
      if (!rawLookup) {
        return res.status(422).json({
          ok: false,
          message: 'Masukkan NIM, nama, atau ID pengguna tujuan terlebih dahulu.',
        });
      }

      targetUser = await prisma.user.findFirst({
        where: {
          accountStatus: 'active',
          OR: [
            { nim: rawLookup },
            { email: rawLookup.toLowerCase() },
            { name: rawLookup },
          ],
        },
      });
    }

    if (!targetUser) {
      return res.status(404).json({
        ok: false,
        message: 'Pengguna tidak ditemukan. Pastikan NIM atau nama sudah benar.',
      });
    }

    if (targetUser.id === userId) {
      return res.status(422).json({
        ok: false,
        message: 'Kamu tidak bisa mengirim permintaan pertemanan ke dirimu sendiri.',
      });
    }

    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { senderId: userId, receiverId: targetUser.id },
          { senderId: targetUser.id, receiverId: userId },
        ],
      },
    });

    const io = req.app.get('io');

    if (existing) {
      if (existing.status === 'accepted') {
        return res.json({
          ok: true,
          status: 'accepted',
          relationship_status: 'accepted',
          friendship_id: existing.id,
          message: `Kamu sudah berteman dengan ${targetUser.name}.`,
          target: formatUserSummary(targetUser),
        });
      }

      if (existing.status === 'pending') {
        if (existing.senderId === userId) {
          return res.json({
            ok: true,
            status: 'pending',
            relationship_status: 'pending_sent',
            friendship_id: existing.id,
            message: `Permintaan pertemanan ke ${targetUser.name} sedang menunggu verifikasi.`,
            target: formatUserSummary(targetUser),
          });
        }

        // Target sebelumnya sudah mengirim permintaan ke kita -> otomatis accepted
        await prisma.friendship.update({
          where: { id: existing.id },
          data: { status: 'accepted' },
        });

        if (io) {
          io.to(`nim:${targetUser.nim}`).emit('friend:request_responded', {
            friendship_id: existing.id,
            status: 'accepted',
            by: formatUserSummary(user),
            message: `${user.name} menerima permintaan pertemananmu!`,
          });
        }

        return res.json({
          ok: true,
          status: 'accepted',
          relationship_status: 'accepted',
          friendship_id: existing.id,
          message: `Permintaan pertemanan dari ${targetUser.name} telah diverifikasi! Kalian sekarang berteman.`,
          target: formatUserSummary(targetUser),
        });
      }

      // Status sebelumnya rejected -> hapus agar bisa mengirim ulang dengan arah terbaru
      await prisma.friendship.delete({ where: { id: existing.id } });
    }

    const friendship = await prisma.friendship.create({
      data: {
        senderId: userId,
        receiverId: targetUser.id,
        status: 'pending',
      },
    });

    if (io) {
      io.to(`nim:${targetUser.nim}`).emit('friend:request_received', {
        friendship_id: friendship.id,
        sender: formatUserSummary(user),
        message: `${user.name} (${user.nim}) mengirim permintaan pertemanan.`,
      });
    }

    return res.status(201).json({
      ok: true,
      status: 'pending',
      relationship_status: 'pending_sent',
      friendship_id: friendship.id,
      message: `Permintaan pertemanan dikirim ke ${targetUser.name}. Menunggu verifikasi.`,
      target: formatUserSummary(targetUser),
    });
  } catch (err) {
    next(err);
  }
}

export async function respondFriendRequest(req, res, next) {
  try {
    const user = req.user;
    const userId = user.id;
    const rawAction = String(req.body.status ?? req.body.action ?? '').trim().toLowerCase();

    let newStatus = null;
    if (rawAction === 'accept' || rawAction === 'accepted') {
      newStatus = 'accepted';
    } else if (rawAction === 'reject' || rawAction === 'rejected') {
      newStatus = 'rejected';
    }

    if (!newStatus) {
      return res.status(422).json({
        ok: false,
        message: 'Aksi respons tidak valid (gunakan accepted atau rejected).',
      });
    }

    const friendshipId = req.body.friendship_id ? Number(req.body.friendship_id) : null;
    const senderId = req.body.sender_id ? Number(req.body.sender_id) : null;
    const senderNim = req.body.nim ? String(req.body.nim).trim() : null;

    const where = {
      receiverId: userId,
      status: 'pending',
    };

    if (friendshipId && !Number.isNaN(friendshipId)) {
      where.id = friendshipId;
    } else if (senderId && !Number.isNaN(senderId)) {
      where.senderId = senderId;
    } else if (senderNim) {
      const sender = await prisma.user.findUnique({ where: { nim: senderNim } });
      if (!sender) {
        return res.status(404).json({
          ok: false,
          message: 'Pengirim permintaan pertemanan tidak ditemukan.',
        });
      }
      where.senderId = sender.id;
    } else {
      return res.status(422).json({
        ok: false,
        message: 'ID permintaan pertemanan wajib disertakan.',
      });
    }

    const friendship = await prisma.friendship.findFirst({
      where,
      include: {
        sender: { select: { id: true, name: true, nim: true } },
      },
    });

    if (!friendship) {
      return res.status(404).json({
        ok: false,
        message: 'Permintaan pertemanan tidak ditemukan atau sudah diproses.',
      });
    }

    await prisma.friendship.update({
      where: { id: friendship.id },
      data: { status: newStatus },
    });

    const senderName = friendship.sender?.name || 'Mahasiswa USU';
    const io = req.app.get('io');

    if (io && friendship.sender?.nim) {
      io.to(`nim:${friendship.sender.nim}`).emit('friend:request_responded', {
        friendship_id: friendship.id,
        status: newStatus,
        by: formatUserSummary(user),
        message:
          newStatus === 'accepted'
            ? `${user.name} menerima permintaan pertemananmu!`
            : `${user.name} menolak permintaan pertemananmu.`,
      });
    }

    return res.json({
      ok: true,
      friendship_id: friendship.id,
      status: newStatus,
      relationship_status: newStatus === 'accepted' ? 'accepted' : 'none',
      message:
        newStatus === 'accepted'
          ? `Permintaan pertemanan dari ${senderName} diterima!`
          : `Permintaan pertemanan dari ${senderName} ditolak.`,
    });
  } catch (err) {
    next(err);
  }
}
