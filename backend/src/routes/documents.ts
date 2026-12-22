import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { DocumentFolder, StorageProvider } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

export const documentsRouter = Router();
documentsRouter.use(requireAuth);

const uploadsRoot = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsRoot, { recursive: true });

const storage = multer.diskStorage({
  destination: (req: AuthenticatedRequest, _file, cb) => {
    const userDir = path.join(uploadsRoot, req.user!.userId);
    fs.mkdirSync(userDir, { recursive: true });
    cb(null, userDir);
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^\w.-]+/g, '_');
    cb(null, `${Date.now()}_${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
});

documentsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  const yearParam = req.query.year ? Number(req.query.year) : undefined;
  const folderParam = req.query.folder as string | undefined;

  const documents = await prisma.document.findMany({
    where: {
      userId: req.user!.userId,
      ...(yearParam && !Number.isNaN(yearParam) ? { year: yearParam } : {}),
      ...(folderParam && folderParam in DocumentFolder
        ? { folder: folderParam as DocumentFolder }
        : {}),
    },
    orderBy: { documentDate: 'desc' },
  });

  res.json({ documents });
});

documentsRouter.post('/', upload.single('file'), async (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Debes adjuntar un archivo en el campo "file"' });
    return;
  }

  const rawFolder = typeof req.body.folder === 'string' ? req.body.folder : 'OTROS';
  const folder = rawFolder in DocumentFolder ? (rawFolder as DocumentFolder) : DocumentFolder.OTROS;
  const categoryLabel =
    typeof req.body.categoryLabel === 'string' && req.body.categoryLabel.trim()
      ? req.body.categoryLabel.trim()
      : 'Otros';
  const documentDate = req.body.documentDate ? new Date(req.body.documentDate) : new Date();

  const document = await prisma.document.create({
    data: {
      userId: req.user!.userId,
      clientId: typeof req.body.clientId === 'string' && req.body.clientId ? req.body.clientId : null,
      name: req.file.originalname,
      folder,
      categoryLabel,
      mimeType: req.file.mimetype || 'application/octet-stream',
      sizeBytes: req.file.size,
      year: documentDate.getFullYear(),
      documentDate,
      storageProvider: StorageProvider.LOCAL,
      filePath: path.relative(uploadsRoot, req.file.path),
    },
  });

  res.status(201).json({ document });
});

documentsRouter.get('/:id/download', async (req: AuthenticatedRequest, res) => {
  const document = await prisma.document.findFirst({
    where: { id: req.params.id, userId: req.user!.userId },
  });
  if (!document || !document.filePath) {
    res.status(404).json({ error: 'Documento no encontrado' });
    return;
  }

  const fullPath = path.join(uploadsRoot, document.filePath);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Archivo físico no encontrado en disco' });
    return;
  }

  res.download(fullPath, document.name);
});

documentsRouter.delete('/:id', async (req: AuthenticatedRequest, res) => {
  const document = await prisma.document.findFirst({
    where: { id: req.params.id, userId: req.user!.userId },
  });
  if (!document) {
    res.status(404).json({ error: 'Documento no encontrado' });
    return;
  }

  if (document.filePath) {
    const fullPath = path.join(uploadsRoot, document.filePath);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }

  await prisma.document.delete({ where: { id: document.id } });
  res.status(204).send();
});
