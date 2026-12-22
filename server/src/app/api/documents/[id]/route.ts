import { NextResponse, type NextRequest } from 'next/server';
import { readFile, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

const uploadsRoot = path.resolve(process.cwd(), 'uploads');
type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  const document = await prisma.document.findFirst({ where: { id, userId: auth.userId } });
  if (!document || !document.filePath) {
    return NextResponse.json({ error: 'Documento no encontrado' }, { status: 404 });
  }

  const fullPath = path.join(uploadsRoot, document.filePath);
  if (!existsSync(fullPath)) {
    return NextResponse.json({ error: 'Archivo físico no encontrado' }, { status: 404 });
  }

  const fileBuffer = await readFile(fullPath);
  return new NextResponse(fileBuffer, {
    headers: {
      'Content-Type': document.mimeType,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(document.name)}"`,
    },
  });
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  const document = await prisma.document.findFirst({ where: { id, userId: auth.userId } });
  if (!document) {
    return NextResponse.json({ error: 'Documento no encontrado' }, { status: 404 });
  }

  if (document.filePath) {
    const fullPath = path.join(uploadsRoot, document.filePath);
    if (existsSync(fullPath)) {
      await unlink(fullPath);
    }
  }

  await prisma.document.delete({ where: { id: document.id } });
  return new NextResponse(null, { status: 204 });
}
