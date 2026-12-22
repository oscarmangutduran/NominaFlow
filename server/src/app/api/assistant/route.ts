import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

const createRequestSchema = z.object({
  prompt: z.string().min(1),
  clientId: z.string().optional().nullable(),
  taskId: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const requests = await prisma.assistantRequest.findMany({
    where: { userId: auth.userId },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ requests });
}

export async function POST(request: NextRequest) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Indica qué tarea quieres delegar', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const assistantRequest = await prisma.assistantRequest.create({
    data: {
      userId: auth.userId,
      prompt: parsed.data.prompt.trim(),
      clientId: parsed.data.clientId ?? null,
      taskId: parsed.data.taskId ?? null,
    },
  });

  return NextResponse.json({ request: assistantRequest }, { status: 201 });
}
