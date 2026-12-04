/**
 * In-Memory Real-Time Presence & Atomic Random Matchmaking Queue
 * Keyed by student NIM (which doubles as the deterministic PeerJS ID).
 */

const onlineByNim = new Map();
const socketToNim = new Map();
const matchQueue = [];
const activePairs = new Map();

function removeFromQueue(nim) {
  const idx = matchQueue.findIndex((entry) => entry.nim === nim);
  if (idx !== -1) {
    matchQueue.splice(idx, 1);
    return true;
  }
  return false;
}

export const presenceService = {
  registerOnline({ socketId, user }) {
    const nim = String(user.nim).trim();
    const prev = onlineByNim.get(nim);
    const replacedSocketId = prev && prev.socketId !== socketId ? prev.socketId : null;

    if (replacedSocketId) {
      socketToNim.delete(replacedSocketId);
    }

    const pref = user.preference || {};
    const entry = {
      socketId,
      userId: user.id,
      nim,
      peerId: nim,
      name: user.name,
      faculty: user.faculty || '',
      studyProgram: user.studyProgram || '',
      status: 'available', // 'available' | 'searching' | 'busy'
      showNameInMatch: pref.showNameInMatch ?? true,
      showNimInMatch: pref.showNimInMatch ?? false,
      connectedAt: Date.now(),
    };

    onlineByNim.set(nim, entry);
    socketToNim.set(socketId, nim);

    return { entry, replacedSocketId };
  },

  unregisterBySocket(socketId) {
    const nim = socketToNim.get(socketId);
    if (!nim) {
      return null;
    }
    socketToNim.delete(socketId);

    const current = onlineByNim.get(nim);
    // Hanya hapus jika socket yang putus adalah socket aktif terakhir milik NIM ini
    if (!current || current.socketId !== socketId) {
      return null;
    }

    removeFromQueue(nim);
    const formerPartnerNim = this.clearPair(nim);
    onlineByNim.delete(nim);

    return {
      nim,
      userId: current.userId,
      formerPartnerNim,
    };
  },

  isNimOnline(nim) {
    return onlineByNim.has(String(nim || '').trim());
  },

  getByNim(nim) {
    return onlineByNim.get(String(nim || '').trim()) || null;
  },

  getBySocketId(socketId) {
    const nim = socketToNim.get(socketId);
    return nim ? onlineByNim.get(nim) || null : null;
  },

  updateStatus(nim, status) {
    const key = String(nim || '').trim();
    const entry = onlineByNim.get(key);
    if (!entry) return null;

    const allowed = ['available', 'searching', 'busy'];
    if (!allowed.includes(status)) return entry;

    if (status !== 'searching') {
      removeFromQueue(key);
    }

    entry.status = status;
    return entry;
  },

  syncUserMetadata(nim, updates = {}) {
    const key = String(nim || '').trim();
    const entry = onlineByNim.get(key);
    if (!entry) return null;

    if (updates.name !== undefined) entry.name = updates.name;
    if (updates.faculty !== undefined) entry.faculty = updates.faculty || '';
    if (updates.studyProgram !== undefined) entry.studyProgram = updates.studyProgram || '';
    if (updates.showNameInMatch !== undefined) entry.showNameInMatch = Boolean(updates.showNameInMatch);
    if (updates.showNimInMatch !== undefined) entry.showNimInMatch = Boolean(updates.showNimInMatch);

    return entry;
  },

  getAllOnlinePeers() {
    return Array.from(onlineByNim.values()).map((p) => ({
      user_id: p.userId,
      peer_id: p.peerId,
      nim: p.nim,
      name: p.name,
      faculty: p.faculty,
      study_program: p.studyProgram,
      status: p.status,
      is_online: true,
    }));
  },

  getOnlineNims() {
    return Array.from(onlineByNim.keys());
  },

  enqueueForMatch(nim, excludeNim = null) {
    const myNim = String(nim || '').trim();
    const me = onlineByNim.get(myNim);
    if (!me) {
      return { matched: false, error: 'Peer tidak ditemukan dalam sesi aktif.' };
    }

    const cleanExclude = excludeNim ? String(excludeNim).trim() : null;

    // Bersihkan posisi antrean atau pasangan lama jika ada
    removeFromQueue(myNim);
    this.clearPair(myNim);
    me.status = 'searching';

    // Bersihkan kandidat basi di antrean
    for (let i = matchQueue.length - 1; i >= 0; i -= 1) {
      const candidate = onlineByNim.get(matchQueue[i].nim);
      if (!candidate || candidate.status !== 'searching') {
        matchQueue.splice(i, 1);
      }
    }

    // Cari kandidat yang cocok secara acak (menghindari excludeNim dari kedua sisi)
    const eligibleIndices = [];
    for (let i = 0; i < matchQueue.length; i += 1) {
      const q = matchQueue[i];
      if (q.nim === myNim) continue;
      if (cleanExclude && q.nim === cleanExclude) continue;
      if (q.excludeNim && q.excludeNim === myNim) continue;
      eligibleIndices.push(i);
    }

    if (eligibleIndices.length > 0) {
      const pickPos = eligibleIndices[Math.floor(Math.random() * eligibleIndices.length)];
      const [partnerQueueItem] = matchQueue.splice(pickPos, 1);
      const partner = onlineByNim.get(partnerQueueItem.nim);

      if (partner) {
        me.status = 'busy';
        partner.status = 'busy';
        activePairs.set(myNim, partner.nim);
        activePairs.set(partner.nim, myNim);

        return {
          matched: true,
          initiator: me,
          responder: partner,
        };
      }
    }

    matchQueue.push({
      nim: myNim,
      userId: me.userId,
      socketId: me.socketId,
      excludeNim: cleanExclude,
      joinedAt: Date.now(),
    });

    return {
      matched: false,
      queueSize: matchQueue.length,
    };
  },

  leaveQueue(nim) {
    const key = String(nim || '').trim();
    const removed = removeFromQueue(key);
    const entry = onlineByNim.get(key);
    if (entry && entry.status === 'searching') {
      entry.status = 'available';
    }
    return removed;
  },

  setPair(nimA, nimB) {
    const a = String(nimA || '').trim();
    const b = String(nimB || '').trim();
    if (!a || !b || a === b) return;
    activePairs.set(a, b);
    activePairs.set(b, a);
    const peerA = onlineByNim.get(a);
    const peerB = onlineByNim.get(b);
    if (peerA) peerA.status = 'busy';
    if (peerB) peerB.status = 'busy';
  },

  getPartnerNim(nim) {
    return activePairs.get(String(nim || '').trim()) || null;
  },

  clearPair(nim) {
    const key = String(nim || '').trim();
    const partnerNim = activePairs.get(key) || null;
    activePairs.delete(key);
    if (partnerNim && activePairs.get(partnerNim) === key) {
      activePairs.delete(partnerNim);
    }
    return partnerNim;
  },
};
