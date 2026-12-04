import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

export function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export async function requireAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        ok: false,
        message: 'Token autentikasi tidak ditemukan. Silakan login terlebih dahulu.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      return res.status(401).json({
        ok: false,
        message: 'Sesi login telah kedaluwarsa atau tidak valid. Silakan login ulang.',
      });
    }

    const userId = Number(decoded.sub);
    if (!userId) {
      return res.status(401).json({
        ok: false,
        message: 'Payload token tidak valid.',
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preference: true },
    });

    if (!user) {
      return res.status(401).json({
        ok: false,
        message: 'Akun pengguna tidak ditemukan.',
      });
    }

    if (user.accountStatus === 'suspended' || user.accountStatus === 'banned') {
      return res.status(403).json({
        ok: false,
        message: `Akun Anda berstatus ${user.accountStatus}. Sesi Anda dihentikan.`,
      });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
