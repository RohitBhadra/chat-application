import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import { Server } from 'socket.io';
import { PORT } from './config';
import { createSocketHandler } from './socketHandler';

export function startServer(): { httpServer: http.Server; io: Server } {
  const app = express();

  // CORS middleware (no external package needed)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'wave-chat-backend' });
  });

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  const { registerSocketHandlers } = createSocketHandler();
  registerSocketHandlers(io);

  httpServer.listen(PORT, () => {
    console.log(`Wave Chat backend running on port ${PORT}`);
  });

  return { httpServer, io };
}
