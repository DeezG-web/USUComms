import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import {
  buildRelationshipMap,
  formatUserDto,
  getAcceptedFriendsList,
} from '../services/friendship.service.js';
import { presenceService } from '../services/presence.service.js';

export async function searchUsers(req, res, next) {
  try {
    const userId = req.user.id;
    const q = String(req.query.q || '').trim();

    if (!q) {
      return res.json({ ok: true, users: [] });
    }

    const users = await prisma.user.findMany({
      where: {
        id: { not: userId },
        accountStatus: 'active',
        OR: [
          { nim: { contains: q } },
          { name: { contains: q } },
        ],
      },
      select: {
        id: true,
        name: true,
        nim: true,
        faculty: true,
        studyProgram: true,
      },
      take: 25,
    });

    const qLower = q.toLowerCase();
    users.sort((a, b) => {
      const aExact = a.nim.toLowerCase() === qLower ? 0 : 1;
      const bExact = b.nim.toLowerCase() === qLower ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      return a.name.localeCompare(b.name, 'id');
    });

    const relMap = await buildRelationshipMap(
      userId,
      users.map((u) => u.id)
    );

    const results = users.map((u) => {
      const live = presenceService.getByNim(u.nim);
      const rel = relMap.get(u.id) || { status: 'none', friendship_id: null };

      return {
        id: u.id,
        user_id: u.id,
        name: u.name,
        nim: u.nim,
        faculty: u.faculty || '',
        study_program: u.studyProgram || '',
        is_online: Boolean(live),
        status: live ? live.status : 'offline',
        peer_id: u.nim,
        relationship_status: rel.status,
        friendship_id: rel.friendship_id,
      };
    });

    return res.json({ ok: true, users: results });
  } catch (err) {
    next(err);
  }
}

export async function getOnlinePeers(req, res, next) {
  try {
    const userId = req.user.id;
    const rawOnline = presenceService
      .getAllOnlinePeers()
      .filter((p) => p.user_id !== userId);

    const relMap = await buildRelationshipMap(
      userId,
      rawOnline.map((p) => p.user_id)
    );

    const peers = rawOnline.map((p) => {
      const rel = relMap.get(p.user_id) || { status: 'none', friendship_id: null };
      return {
        ...p,
        relationship_status: rel.status,
        friendship_id: rel.friendship_id,
        is_saved: rel.status === 'accepted',
      };
    });

    const savedPeers = await getAcceptedFriendsList(userId);

    return res.json({
      ok: true,
      peers,
      saved_peers: savedPeers,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const user = req.user;
    const name = String(req.body.name ?? user.name).trim();
    const nim = String(req.body.nim ?? user.nim).trim();
    const faculty = req.body.faculty !== undefined ? String(req.body.faculty || '').trim() || null : user.faculty;
    const studyProgram =
      req.body.study_program !== undefined || req.body.studyProgram !== undefined
        ? String(req.body.study_program ?? req.body.studyProgram ?? '').trim() || null
        : user.studyProgram;
    const rawYear = req.body.entry_year ?? req.body.entryYear;
    const entryYear =
      rawYear !== undefined
        ? rawYear === '' || rawYear === null
          ? null
          : Number(rawYear)
        : user.entryYear;
    const bio = req.body.bio !== undefined ? String(req.body.bio || '').trim().slice(0, 500) || null : user.bio;

    if (!name || name.length > 100) {
      return res.status(422).json({ ok: false, message: 'Nama lengkap wajib diisi (maks 100 karakter).' });
    }
    if (!nim || nim.length > 30 || !/^[a-zA-Z0-9_-]+$/.test(nim)) {
      return res.status(422).json({ ok: false, message: 'Format NIM tidak valid.' });
    }
    if (entryYear !== null && (Number.isNaN(entryYear) || entryYear < 2000 || entryYear > 2100)) {
      return res.status(422).json({ ok: false, message: 'Tahun masuk harus antara 2000 dan 2100.' });
    }

    if (nim !== user.nim) {
      const taken = await prisma.user.findFirst({
        where: { nim, id: { not: user.id } },
        select: { id: true },
      });
      if (taken) {
        return res.status(422).json({ ok: false, message: 'NIM tersebut sudah digunakan oleh akun lain.' });
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { name, nim, faculty, studyProgram, entryYear, bio },
      include: { preference: true },
    });

    presenceService.syncUserMetadata(user.nim, {
      name: updated.name,
      faculty: updated.faculty,
      studyProgram: updated.studyProgram,
    });

    return res.json({
      ok: true,
      message: 'Profil berhasil diperbarui.',
      user: formatUserDto(updated),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(req, res, next) {
  try {
    const userId = req.user.id;
    const showNameInMatch = Boolean(
      req.body.show_name_in_match ?? req.body.showNameInMatch ?? true
    );
    const showNimInMatch = Boolean(
      req.body.show_nim_in_match ?? req.body.showNimInMatch ?? false
    );
    const allowFriendRequests = Boolean(
      req.body.allow_friend_requests ?? req.body.allowFriendRequests ?? true
    );
    const messageNotifications = Boolean(
      req.body.message_notifications ?? req.body.messageNotifications ?? true
    );

    const pref = await prisma.userPreference.upsert({
      where: { userId },
      update: {
        showNameInMatch,
        showNimInMatch,
        allowFriendRequests,
        messageNotifications,
      },
      create: {
        userId,
        showNameInMatch,
        showNimInMatch,
        allowFriendRequests,
        messageNotifications,
      },
    });

    presenceService.syncUserMetadata(req.user.nim, {
      showNameInMatch: pref.showNameInMatch,
      showNimInMatch: pref.showNimInMatch,
    });

    return res.json({
      ok: true,
      message: 'Pengaturan privasi berhasil disimpan.',
      preferences: {
        show_name_in_match: pref.showNameInMatch,
        show_nim_in_match: pref.showNimInMatch,
        allow_friend_requests: pref.allowFriendRequests,
        message_notifications: pref.messageNotifications,
      },
    });
  } catch (err) {
    next(err);
  }
}

export function getWebrtcConfig(_req, res) {
  return res.json({
    ok: true,
    iceServers: env.iceServers,
  });
}
