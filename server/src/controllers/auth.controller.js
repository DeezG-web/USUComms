import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { formatUserDto } from '../services/friendship.service.js';

function signToken(user) {
  return jwt.sign(
    { sub: user.id, nim: user.nim, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function normalizeBcryptHash(hash) {
  // Kompatibilitas dengan hash bcrypt Laravel ($2y$) bila berbagi database
  if (typeof hash === 'string' && hash.startsWith('$2y$')) {
    return `$2a$${hash.slice(4)}`;
  }
  return hash;
}

export async function register(req, res, next) {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const nim = String(req.body.nim || '').trim();
    const password = String(req.body.password || '');
    const passwordConfirmation = req.body.password_confirmation ?? req.body.passwordConfirmation;
    const faculty = req.body.faculty ? String(req.body.faculty).trim() : null;
    const studyProgram = req.body.study_program || req.body.studyProgram
      ? String(req.body.study_program || req.body.studyProgram).trim()
      : null;
    const rawEntryYear = req.body.entry_year ?? req.body.entryYear;
    const entryYear = rawEntryYear ? Number(rawEntryYear) : null;

    if (!name || name.length > 100) {
      return res.status(422).json({ ok: false, message: 'Nama lengkap wajib diisi (maks 100 karakter).' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(422).json({ ok: false, message: 'Format email tidak valid.' });
    }
    if (!nim || nim.length > 30) {
      return res.status(422).json({ ok: false, message: 'NIM wajib diisi (maks 30 karakter).' });
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(nim)) {
      return res.status(422).json({
        ok: false,
        message: 'NIM hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_).',
      });
    }
    if (password.length < 6) {
      return res.status(422).json({ ok: false, message: 'Password minimal 6 karakter.' });
    }
    if (passwordConfirmation !== undefined && password !== String(passwordConfirmation)) {
      return res.status(422).json({ ok: false, message: 'Konfirmasi password tidak cocok.' });
    }
    if (entryYear !== null && (Number.isNaN(entryYear) || entryYear < 2000 || entryYear > 2100)) {
      return res.status(422).json({ ok: false, message: 'Tahun masuk harus antara 2000 dan 2100.' });
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { nim }],
      },
      select: { email: true, nim: true },
    });

    if (existing) {
      const msg =
        existing.email === email
          ? 'Email sudah terdaftar. Silakan gunakan email lain atau login.'
          : 'NIM sudah terdaftar pada akun lain.';
      return res.status(422).json({ ok: false, message: msg });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        nim,
        faculty,
        studyProgram,
        entryYear,
        password: hashedPassword,
        role: 'student',
        accountStatus: 'active',
        verificationStatus: 'approved',
        isOnline: true,
        lastSeenAt: new Date(),
        preference: {
          create: {
            showNameInMatch: true,
            showNimInMatch: false,
            allowFriendRequests: true,
            messageNotifications: true,
          },
        },
      },
      include: { preference: true },
    });

    const token = signToken(user);

    return res.status(201).json({
      ok: true,
      message: 'Akun berhasil dibuat.',
      token,
      user: formatUserDto(user),
      iceServers: env.iceServers,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(422).json({ ok: false, message: 'Email dan password wajib diisi.' });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { preference: true },
    });

    if (!user) {
      return res.status(401).json({ ok: false, message: 'Email atau password belum tepat.' });
    }

    const valid = await bcrypt.compare(password, normalizeBcryptHash(user.password));
    if (!valid) {
      return res.status(401).json({ ok: false, message: 'Email atau password belum tepat.' });
    }

    if (user.accountStatus === 'suspended' || user.accountStatus === 'banned') {
      return res.status(403).json({
        ok: false,
        message: `Akun Anda berstatus ${user.accountStatus}. Hubungi administrator USUComm.`,
      });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isOnline: true, lastSeenAt: new Date() },
      include: { preference: true },
    });

    const token = signToken(updated);

    return res.json({
      ok: true,
      message: 'Berhasil masuk.',
      token,
      user: formatUserDto(updated),
      iceServers: env.iceServers,
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { isOnline: false, lastSeenAt: new Date() },
    });
    return res.json({ ok: true, message: 'Berhasil keluar.' });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res) {
  return res.json({
    ok: true,
    user: formatUserDto(req.user),
    iceServers: env.iceServers,
  });
}
