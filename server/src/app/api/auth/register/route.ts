import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { AUTH_COOKIE_NAME, signToken } from '@/lib/auth';

const registerSchema = z.object({
  fullName: z.string().min(2),
  companyName: z.string().min(2),
  taxId: z.string().min(8),
  email: z.string().email(),
  password: z.string().min(8),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de registro inválidos', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { fullName, companyName, taxId, email, password } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    return NextResponse.json(
      { error: 'Ya existe una cuenta con ese correo electrónico' },
      { status: 409 },
    );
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
  const response = NextResponse.json({ user, token }, { status: 201 });
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
