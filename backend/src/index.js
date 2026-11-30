import express from 'express';
import cors from 'cors';
import roomsRouter from './routes/rooms.js';
import { serverLog } from './utils/logger.js';

const app = express();
const PORT = process.env.PORT || 3001;

const allowedOrigin = process.env.CORS_ORIGIN || '*';
app.use(
  cors({
    origin: allowedOrigin === '*' ? true : allowedOrigin.split(',').map((s) => s.trim()),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-player-id', 'x-player-token']
  })
);

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'tga-card-game-api', timestamp: Date.now() });
});

app.use('/api/rooms', roomsRouter);

app.use((err, req, res, _next) => {
  const status = err.status || 500;
  const firstStackLine = err.stack?.split('\n')[1]?.trim() || 'index.js:errorHandler';
  serverLog({
    tag: 'ERROR',
    source: firstStackLine,
    action: `${req.method} ${req.originalUrl} -> HTTP ${status}: ${err.message}`,
    details: {
      playerId: req.header('x-player-id') || null,
      body: req.body || null
    }
  });

  res.status(status).json({
    error: err.message || 'Erro interno do servidor.',
    code: err.code || null
  });
});

app.listen(PORT, () => {
  serverLog({
    tag: 'SERVER',
    source: 'index.js:listen',
    action: `API Game Awards Card Game online na porta ${PORT}`
  });
});