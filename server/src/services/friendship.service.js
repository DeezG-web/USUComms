import { prisma } from '../config/prisma.js';
import { presenceService } from './presence.service.js';

export function formatUserDto(user) {
  if (!user) return null;
  const pref = user.preference || null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    nim: user.nim,
    role: user.role,
    account_status: user.accountStatus,
    verification_status: user.verificationStatus,
    faculty: user.faculty || '',
    study_program: user.studyProgram || '',
    entry_year: user.entryYear ?? null,
    avatar: user.avatar || null,
    bio: user.bio || '',
    is_online: presenceService.isNimOnline(user.nim) || Boolean(user.isOnline),
    created_at: user.createdAt,
    preferences: {
      show_name_in_match: pref ? pref.showNameInMatch : true,
      show_nim_in_match: pref ? pref.showNimInMatch : false,
      allow_friend_requests: pref ? pref.allowFriendRequests : true,
      message_notifications: pref ? pref.messageNotifications : true,
    },
  };
}

export function formatUserSummary(user) {
  return {
    id: user.id,
    user_id: user.id,
    name: user.name,
    nim: user.nim,
    faculty: user.faculty || '',
    study_program: user.studyProgram || '',
  };
}

export async function buildRelationshipMap(userId, otherUserIds = []) {
  const uniqueIds = [...new Set(otherUserIds.filter((id) => Number.isInteger(id) && id !== userId))];
  if (uniqueIds.length === 0) {
    return new Map();
  }

  const rows = await prisma.friendship.findMany({
    where: {
      OR: [
        { senderId: userId, receiverId: { in: uniqueIds } },
        { receiverId: userId, senderId: { in: uniqueIds } },
      ],
    },
  });

  const map = new Map();
  for (const row of rows) {
    const otherId = row.senderId === userId ? row.receiverId : row.senderId;
    let status = 'none';
    if (row.status === 'accepted') {
      status = 'accepted';
    } else if (row.status === 'pending') {
      status = row.senderId === userId ? 'pending_sent' : 'pending_received';
    }

    const existing = map.get(otherId);
    if (!existing || status === 'accepted') {
      map.set(otherId, {
        status,
        friendship_id: row.status === 'rejected' ? null : row.id,
      });
    }
  }

  return map;
}

export async function getAcceptedFriendNims(userId) {
  const rows = await prisma.friendship.findMany({
    where: {
      status: 'accepted',
      OR: [{ senderId: userId }, { receiverId: userId }],
    },
    include: {
      sender: { select: { id: true, nim: true } },
      receiver: { select: { id: true, nim: true } },
    },
  });

  const nims = new Set();
  for (const row of rows) {
    const friend = row.senderId === userId ? row.receiver : row.sender;
    if (friend?.nim) {
      nims.add(friend.nim);
    }
  }
  return Array.from(nims);
}

export async function getAcceptedFriendsList(userId) {
  const rows = await prisma.friendship.findMany({
    where: {
      status: 'accepted',
      OR: [{ senderId: userId }, { receiverId: userId }],
    },
    include: {
      sender: {
        select: { id: true, name: true, email: true, nim: true, faculty: true, studyProgram: true },
      },
      receiver: {
        select: { id: true, name: true, email: true, nim: true, faculty: true, studyProgram: true },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  const seen = new Set();
  const friends = [];

  for (const row of rows) {
    const friend = row.senderId === userId ? row.receiver : row.sender;
    if (!friend || seen.has(friend.id)) continue;
    seen.add(friend.id);

    const live = presenceService.getByNim(friend.nim);
    const isOnline = Boolean(live);

    friends.push({
      friendship_id: row.id,
      user_id: friend.id,
      name: friend.name,
      email: friend.email,
      nim: friend.nim,
      faculty: friend.faculty || '',
      study_program: friend.studyProgram || '',
      is_online: isOnline,
      peer_id: friend.nim,
      status: isOnline ? live.status : 'offline',
      is_saved: true,
      relationship_status: 'accepted',
    });
  }

  friends.sort((a, b) => {
    if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
    return a.name.localeCompare(b.name, 'id');
  });

  return friends;
}

export async function getIncomingRequests(userId) {
  const rows = await prisma.friendship.findMany({
    where: {
      receiverId: userId,
      status: 'pending',
    },
    include: {
      sender: {
        select: { id: true, name: true, nim: true, faculty: true, studyProgram: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return rows
    .filter((row) => row.sender)
    .map((row) => {
      const live = presenceService.getByNim(row.sender.nim);
      return {
        friendship_id: row.id,
        user_id: row.sender.id,
        name: row.sender.name,
        nim: row.sender.nim,
        faculty: row.sender.faculty || '',
        study_program: row.sender.studyProgram || '',
        is_online: Boolean(live),
        peer_id: row.sender.nim,
        created_at: row.createdAt,
      };
    });
}

export async function getSentRequests(userId) {
  const rows = await prisma.friendship.findMany({
    where: {
      senderId: userId,
      status: 'pending',
    },
    include: {
      receiver: {
        select: { id: true, name: true, nim: true, faculty: true, studyProgram: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return rows
    .filter((row) => row.receiver)
    .map((row) => ({
      friendship_id: row.id,
      user_id: row.receiver.id,
      name: row.receiver.name,
      nim: row.receiver.nim,
      faculty: row.receiver.faculty || '',
      study_program: row.receiver.studyProgram || '',
      created_at: row.createdAt,
    }));
}
