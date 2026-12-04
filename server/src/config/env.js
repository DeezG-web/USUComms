import 'dotenv/config';

const rawOrigins = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const clientOrigins = rawOrigins
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

if (!clientOrigins.includes('http://localhost:5173')) {
  clientOrigins.push('http://localhost:5173');
}
if (!clientOrigins.includes('http://127.0.0.1:5173')) {
  clientOrigins.push('http://127.0.0.1:5173');
}

const iceServers = [];
const stunUrl = (process.env.WEBRTC_STUN_URL || 'stun:stun.l.google.com:19302').trim();
if (stunUrl) {
  iceServers.push({ urls: stunUrl });
}

const turnUrl = (process.env.WEBRTC_TURN_URL || '').trim();
if (turnUrl) {
  iceServers.push({
    urls: turnUrl,
    username: process.env.WEBRTC_TURN_USERNAME || '',
    credential: process.env.WEBRTC_TURN_CREDENTIAL || '',
  });
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigins,
  jwtSecret: process.env.JWT_SECRET || 'usucomms-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  iceServers,
};
