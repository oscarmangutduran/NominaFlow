import { NextResponse, type NextRequest } from 'next/server';
import { ClientStatus, NextActionType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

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

function buildInitials(companyName: string): string {
  const parts = companyName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return companyName.trim().slice(0, 2).toUpperCase();
}

export async function GET(request: NextRequest) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get('status') ?? undefined;
  const search = searchParams.get('q')?.trim();

  const clients = await prisma.client.findMany({
    where: {
      userId: auth.userId,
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
      quotes: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: [{ lastInteractionAt: 'desc' }, { createdAt: 'desc' }],
  });

  return NextResponse.json({ clients });
}

export async function POST(request: NextRequest) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createClientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de cliente inválidos', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const client = await prisma.client.create({
    data: {
      userId: auth.userId,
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

  return NextResponse.json({ client }, { status: 201 });
}
