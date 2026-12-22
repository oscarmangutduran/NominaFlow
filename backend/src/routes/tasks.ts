import { Router } from 'express';
import { TaskKind, TaskPriority } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

export const tasksRouter = Router();
tasksRouter.use(requireAuth);

const createTaskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  priority: z.nativeEnum(TaskPriority).optional(),
  category: z.string().min(1).optional(),
  kind: z.nativeEnum(TaskKind).optional(),
  dueDate: z.string().datetime().optional().nullable(),
  clientId: z.string().optional().nullable(),
  delegatedToAssistant: z.boolean().optional(),
});

const updateTaskSchema = createTaskSchema.partial().extend({
  completed: z.boolean().optional(),
});

tasksRouter.get('/', async (req: AuthenticatedRequest, res) => {
  const kindParam = req.query.kind as string | undefined;
  const completedParam = req.query.completed as string | undefined;

  const tasks = await prisma.task.findMany({
    where: {
      userId: req.user!.userId,
      ...(kindParam && kindParam in TaskKind ? { kind: kindParam as TaskKind } : {}),
      ...(completedParam === 'true'
        ? { completed: true }
        : completedParam === 'false'
          ? { completed: false }
          : {}),
    },
    include: {
      client: { select: { id: true, companyName: true } },
    },
    orderBy: [{ completed: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
  });

  res.json({ tasks });
});

tasksRouter.post('/', async (req: AuthenticatedRequest, res) => {
  const parsed = createTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de tarea inválidos', details: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;
  const task = await prisma.task.create({
    data: {
      userId: req.user!.userId,
      clientId: data.clientId ?? null,
      title: data.title.trim(),
      description: data.description ?? null,
      priority: data.priority ?? TaskPriority.NORMAL,
      category: data.category ?? 'General',
      kind: data.kind ?? TaskKind.TASK,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      delegatedToAssistant: data.delegatedToAssistant ?? false,
    },
  });

  res.status(201).json({ task });
});

tasksRouter.patch('/:id', async (req: AuthenticatedRequest, res) => {
  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos inválidos', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.task.findFirst({
    where: { id: req.params.id, userId: req.user!.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Tarea no encontrada' });
    return;
  }

  const data = parsed.data;
  const task = await prisma.task.update({
    where: { id: existing.id },
    data: {
      ...data,
      dueDate:
        data.dueDate === undefined ? undefined : data.dueDate ? new Date(data.dueDate) : null,
      completedAt:
        data.completed === undefined ? undefined : data.completed ? new Date() : null,
    },
  });

  res.json({ task });
});

tasksRouter.delete('/:id', async (req: AuthenticatedRequest, res) => {
  const deleted = await prisma.task.deleteMany({
    where: { id: req.params.id, userId: req.user!.userId },
  });
  if (deleted.count === 0) {
    res.status(404).json({ error: 'Tarea no encontrada' });
    return;
  }
  res.status(204).send();
});
