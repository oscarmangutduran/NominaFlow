import { NextResponse, type NextRequest } from 'next/server';
import { ClientStatus, NextActionType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

const updateClientSchema = z.object({
  companyName: z.string().min(1).optional(),
  initials: z.string().min(1).max(4).optional(),
  contactName: z.string().min(1).optional(),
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

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateClientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const existing = await prisma.client.findFirst({ where: { id, userId: auth.userId } });
  if (!existing) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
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

  return NextResponse.json({ client });
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await prisma.client.deleteMany({ where: { id, userId: auth.userId } });
  if (deleted.count === 0) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
