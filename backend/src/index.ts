import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { prisma } from './lib/prisma.js';
import { authRouter } from './routes/auth.js';
import { clientsRouter } from './routes/clients.js';
import { tasksRouter } from './routes/tasks.js';
import { documentsRouter } from './routes/documents.js';
import { assistantRouter } from './routes/assistant.js';

const app = express();
const PORT = Number(process.env.PORT ?? 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      database: 'disconnected',
      message: error instanceof Error ? error.message : 'Error al conectar con MySQL',
    });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/clients', clientsRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/assistant', assistantRouter);

app.listen(PORT, () => {
  console.log(`NominaFlow API escuchando en http://localhost:${PORT}`);
});
