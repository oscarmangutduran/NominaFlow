import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

export const assistantRouter = Router();
assistantRouter.use(requireAuth);

const createRequestSchema = z.object({
  prompt: z.string().min(1),
  clientId: z.string().optional().nullable(),
  taskId: z.string().optional().nullable(),
});

assistantRouter.get('/', async (req: AuthenticatedRequest, res) => {
  const requests = await prisma.assistantRequest.findMany({
    where: { userId: req.user!.userId },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ requests });
});

assistantRouter.post('/', async (req: AuthenticatedRequest, res) => {
  const parsed = createRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Indica qué tarea quieres delegar', details: parsed.error.flatten() });
    return;
  }

  const request = await prisma.assistantRequest.create({
    data: {
      userId: req.user!.userId,
      prompt: parsed.data.prompt.trim(),
      clientId: parsed.data.clientId ?? null,
      taskId: parsed.data.taskId ?? null,
    },
  });

  res.status(201).json({ request });
});
