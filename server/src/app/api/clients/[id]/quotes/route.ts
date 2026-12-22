import { NextResponse, type NextRequest } from 'next/server';
import { QuoteStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

const createQuoteSchema = z.object({
  title: z.string().min(1),
  amount: z.number().nonnegative(),
  currency: z.string().length(3).default('EUR'),
  status: z.nativeEnum(QuoteStatus).default(QuoteStatus.DRAFT),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { id: clientId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = createQuoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de presupuesto inválidos', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const client = await prisma.client.findFirst({ where: { id: clientId, userId: auth.userId } });
  if (!client) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
  }

  const quote = await prisma.quote.create({
    data: {
      userId: auth.userId,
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

  return NextResponse.json({ quote }, { status: 201 });
}
