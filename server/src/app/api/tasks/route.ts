import { NextResponse, type NextRequest } from 'next/server';
import { TaskKind, TaskPriority } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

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

export async function GET(request: NextRequest) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const kindParam = searchParams.get('kind') ?? undefined;
  const completedParam = searchParams.get('completed');

  const tasks = await prisma.task.findMany({
    where: {
      userId: auth.userId,
      ...(kindParam && kindParam in TaskKind ? { kind: kindParam as TaskKind } : {}),
      ...(completedParam === 'true'
        ? { completed: true }
        : completedParam === 'false'
          ? { completed: false }
          : {}),
    },
    include: { client: { select: { id: true, companyName: true } } },
    orderBy: [{ completed: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
  });

  return NextResponse.json({ tasks });
}

export async function POST(request: NextRequest) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de tarea inválidos', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const task = await prisma.task.create({
    data: {
      userId: auth.userId,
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

  return NextResponse.json({ task }, { status: 201 });
}
