import { NextResponse, type NextRequest } from 'next/server';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DocumentFolder, StorageProvider } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
const uploadsRoot = path.resolve(process.cwd(), 'uploads');

export async function GET(request: NextRequest) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const yearStr = searchParams.get('year');
  const yearParam = yearStr ? Number(yearStr) : undefined;
  const folderParam = searchParams.get('folder') ?? undefined;

  const documents = await prisma.document.findMany({
    where: {
      userId: auth.userId,
      ...(yearParam && !Number.isNaN(yearParam) ? { year: yearParam } : {}),
      ...(folderParam && folderParam in DocumentFolder
        ? { folder: folderParam as DocumentFolder }
        : {}),
    },
    orderBy: { documentDate: 'desc' },
  });

  return NextResponse.json({ documents });
}

export async function POST(request: NextRequest) {
  const auth = getAuthUser(request);
  if (!auth) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'Debes adjuntar un archivo en el campo "file"' },
      { status: 400 },
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: 'El archivo supera el tamaño máximo permitido (25 MB)' },
      { status: 413 },
    );
  }

  const rawFolder = formData.get('folder');
  const folder =
    typeof rawFolder === 'string' && rawFolder in DocumentFolder
      ? (rawFolder as DocumentFolder)
      : DocumentFolder.OTROS;
  const rawCategory = formData.get('categoryLabel');
  const categoryLabel =
    typeof rawCategory === 'string' && rawCategory.trim() ? rawCategory.trim() : 'Otros';
  const rawDate = formData.get('documentDate');
  const documentDate = typeof rawDate === 'string' && rawDate ? new Date(rawDate) : new Date();
  const rawClientId = formData.get('clientId');
  const clientId = typeof rawClientId === 'string' && rawClientId ? rawClientId : null;

  const userDir = path.join(uploadsRoot, auth.userId);
  await mkdir(userDir, { recursive: true });

  const safeName = file.name.replace(/[^\w.-]+/g, '_');
  const storedFileName = `${Date.now()}_${safeName}`;
  const fullPath = path.join(userDir, storedFileName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(fullPath, buffer);

  const document = await prisma.document.create({
    data: {
      userId: auth.userId,
      clientId,
      name: file.name,
      folder,
      categoryLabel,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      year: documentDate.getFullYear(),
      documentDate,
      storageProvider: StorageProvider.LOCAL,
      filePath: path.relative(uploadsRoot, fullPath),
    },
  });

  return NextResponse.json({ document }, { status: 201 });
}
