import { Router } from 'express';
import { ClientStatus, NextActionType, QuoteStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

export const clientsRouter = Router();
clientsRouter.use(requireAuth);

const createClientSchema = z.object({
  companyName: z.string().min(1),
  initials: z.string().min(1).max(4).optional(),
  contactName: z.string().min(1),
  email: z.string().email().optional().nullable(),
  phone: z.string().optional().nullable(),
  taxId: z.string().optional().nullable(),
  notes: z.string().optional(),
  status: z.nativeEnum(ClientStatus).optional(),
  tags: z.array(z.string()).optional(),
  nextActionTitle: z.string().optional().nullable(),
  nextActionType: z.nativeEnum(NextActionType).optional().nullable(),
  nextActionDate: z.string().datetime().optional().nullable(),
});

const createQuoteSchema = z.object({
  title: z.string().min(1),
  amount: z.number().nonnegative(),
  currency: z.string().length(3).default('EUR'),
  status: z.nativeEnum(QuoteStatus).default(QuoteStatus.DRAFT),
});

function buildInitials(companyName: string): string {
  const parts = companyName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return companyName.trim().slice(0, 2).toUpperCase();
}

clientsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.userId;
  const statusParam = req.query.status as string | undefined;
  const search = (req.query.q as string | undefined)?.trim();

  const clients = await prisma.client.findMany({
    where: {
      userId,
      ...(statusParam && statusParam in ClientStatus ? { status: statusParam as ClientStatus } : {}),
      ...(search
        ? {
            OR: [
              { companyName: { contains: search } },
              { contactName: { contains: search } },
              { notes: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      quotes: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
    orderBy: [{ lastInteractionAt: 'desc' }, { createdAt: 'desc' }],
  });

  res.json({ clients });
});

clientsRouter.post('/', async (req: AuthenticatedRequest, res) => {
  const parsed = createClientSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de cliente inválidos', details: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;
  const client = await prisma.client.create({
    data: {
      userId: req.user!.userId,
      companyName: data.companyName.trim(),
      initials: (data.initials ?? buildInitials(data.companyName)).toUpperCase(),
      contactName: data.contactName.trim(),
      email: data.email ?? null,
      phone: data.phone ?? null,
      taxId: data.taxId ?? null,
      notes: data.notes ?? '',
      status: data.status ?? ClientStatus.ACTIVE,
      tags: data.tags ?? [],
      nextActionTitle: data.nextActionTitle ?? null,
      nextActionType: data.nextActionType ?? null,
      nextActionDate: data.nextActionDate ? new Date(data.nextActionDate) : null,
      lastInteractionAt: new Date(),
    },
  });

  res.status(201).json({ client });
});

clientsRouter.patch('/:id', async (req: AuthenticatedRequest, res) => {
  const parsed = createClientSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos inválidos', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.client.findFirst({
    where: { id: req.params.id, userId: req.user!.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Cliente no encontrado' });
    return;
  }

  const data = parsed.data;
  const client = await prisma.client.update({
    where: { id: existing.id },
    data: {
      ...data,
      nextActionDate:
        data.nextActionDate === undefined
          ? undefined
          : data.nextActionDate
            ? new Date(data.nextActionDate)
            : null,
      lastInteractionAt: new Date(),
    },
  });

  res.json({ client });
});

clientsRouter.delete('/:id', async (req: AuthenticatedRequest, res) => {
  const deleted = await prisma.client.deleteMany({
    where: { id: req.params.id, userId: req.user!.userId },
  });
  if (deleted.count === 0) {
    res.status(404).json({ error: 'Cliente no encontrado' });
    return;
  }
  res.status(204).send();
});

clientsRouter.post('/:id/quotes', async (req: AuthenticatedRequest, res) => {
  const parsed = createQuoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de presupuesto inválidos', details: parsed.error.flatten() });
    return;
  }

  const client = await prisma.client.findFirst({
    where: { id: req.params.id, userId: req.user!.userId },
  });
  if (!client) {
    res.status(404).json({ error: 'Cliente no encontrado' });
    return;
  }

  const quote = await prisma.quote.create({
    data: {
      userId: req.user!.userId,
      clientId: client.id,
      title: parsed.data.title.trim(),
      amount: parsed.data.amount,
      currency: parsed.data.currency,
      status: parsed.data.status,
      sentAt: parsed.data.status === QuoteStatus.SENT ? new Date() : null,
      approvedAt: parsed.data.status === QuoteStatus.APPROVED ? new Date() : null,
    },
  });

  await prisma.client.update({
    where: { id: client.id },
    data: { lastInteractionAt: new Date() },
  });

  res.status(201).json({ quote });
});
