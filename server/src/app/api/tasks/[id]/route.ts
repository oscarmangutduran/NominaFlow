import { NextResponse, type NextRequest } from 'next/server';
import { TaskKind, TaskPriority } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

const updateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  completed: z.boolean().optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  category: z.string().min(1).optional(),
  kind: z.nativeEnum(TaskKind).optional(),
  dueDate: z.string().datetime().optional().nullable(),
  clientId: z.string().optional().nullable(),
  delegatedToAssistant: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const existing = await prisma.task.findFirst({ where: { id, userId: auth.userId } });
  if (!existing) {
    return NextResponse.json({ error: 'Tarea no encontrada' }, { status: 404 });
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

  return NextResponse.json({ task });
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await prisma.task.deleteMany({ where: { id, userId: auth.userId } });
  if (deleted.count === 0) {
    return NextResponse.json({ error: 'Tarea no encontrada' }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
