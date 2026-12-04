import http from 'http';
import app from './app.js';
import { env } from './config/env.js';
import { setupSockets } from './sockets/index.js';

const httpServer = http.createServer(app);
const io = setupSockets(httpServer);

app.set('io', io);

httpServer.listen(env.port, () => {
  console.log(`[USUComm Server] Running on http://localhost:${env.port}`);
  console.log(`[USUComm Server] Allowed origins: ${env.clientOrigins.join(', ')}`);
});
