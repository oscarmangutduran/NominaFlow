import type { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';

export interface AuthPayload {
  userId: string;
  email: string;
}

export const AUTH_COOKIE_NAME = 'nominaflow_token';

const JWT_SECRET = process.env.JWT_SECRET ?? 'nominaflow-dev-secret-change-in-production';

export function signToken(payload: AuthPayload): string {
  const expiresIn = (process.env.JWT_EXPIRES_IN ?? '7d') as jwt.SignOptions['expiresIn'];
  return jwt.sign(payload, JWT_SECRET, { expiresIn });
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthPayload;
  } catch {
    return null;
  }
}

/**
 * Lee el usuario autenticado desde el header `Authorization: Bearer <token>`
 * o desde la cookie HttpOnly `nominaflow_token`.
 */
export function getAuthUser(request: NextRequest): AuthPayload | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length);
    return verifyToken(token);
  }

  const cookieToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (cookieToken) {
    return verifyToken(cookieToken);
  }

  return null;
}
