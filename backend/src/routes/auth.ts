import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, signToken, type AuthenticatedRequest } from '../middleware/auth.js';

export const authRouter = Router();

const registerSchema = z.object({
  fullName: z.string().min(2),
  companyName: z.string().min(2),
  taxId: z.string().min(8),
  email: z.string().email(),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de registro inválidos', details: parsed.error.flatten() });
    return;
  }

  const { fullName, companyName, taxId, email, password } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    res.status(409).json({ error: 'Ya existe una cuenta con ese correo electrónico' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      fullName: fullName.trim(),
      companyName: companyName.trim(),
      taxId: taxId.trim().toUpperCase(),
      email: normalizedEmail,
      passwordHash,
    },
    select: {
      id: true,
      fullName: true,
      companyName: true,
      taxId: true,
      email: true,
      roleLabel: true,
      plan: true,
      createdAt: true,
    },
  });

  const token = signToken({ userId: user.id, email: user.email });
  res.status(201).json({ user, token });
});

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Correo o contraseña inválidos' });
    return;
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user) {
    res.status(401).json({ error: 'Credenciales incorrectas' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Credenciales incorrectas' });
    return;
  }

  const token = signToken({ userId: user.id, email: user.email });
  res.json({
    user: {
      id: user.id,
      fullName: user.fullName,
      companyName: user.companyName,
      taxId: user.taxId,
      email: user.email,
      roleLabel: user.roleLabel,
      plan: user.plan,
    },
    token,
  });
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: {
      id: true,
      fullName: true,
      companyName: true,
      taxId: true,
      email: true,
      photoUrl: true,
      roleLabel: true,
      plan: true,
      createdAt: true,
    },
  });

  if (!user) {
    res.status(404).json({ error: 'Usuario no encontrado' });
    return;
  }

  res.json({ user });
});
