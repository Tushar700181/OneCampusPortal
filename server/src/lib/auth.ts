import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Response } from 'express';
import { env, isProd } from '../config/env.js';
import type { Role, UserDoc } from '../types.js';

export const COOKIE_NAME = 'oc_session';

export interface TokenPayload {
  sub: string;
  role: Role;
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash?: string) => (hash ? bcrypt.compare(pw, hash) : Promise.resolve(false));

export function signToken(user: Pick<UserDoc, '_id' | 'role'>) {
  const payload: TokenPayload = { sub: user._id.toHexString(), role: user.role };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'] });
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

/** The user object we send to the client. Never includes the password hash. */
export function publicUser(u: UserDoc) {
  const { password: _pw, favorites, avatarId, ...rest } = u;
  return {
    ...rest,
    _id: u._id.toHexString(),
    favorites: (favorites ?? []).map((f) => f.toHexString()),
    avatarUrl: avatarId ? `/api/files/${avatarId.toHexString()}` : null,
  };
}
export type PublicUser = ReturnType<typeof publicUser>;
