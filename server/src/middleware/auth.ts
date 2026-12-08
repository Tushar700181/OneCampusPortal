import type { NextFunction, Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { collections } from '../db.js';
import { COOKIE_NAME, verifyToken } from '../lib/auth.js';
import { forbidden, unauthorized } from '../lib/errors.js';
import type { AdminDepartment, Role, UserDoc } from '../types.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserDoc;
    }
  }
}

function readToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[COOKIE_NAME];
}

/** Verifies the signed session token. The user id comes from the token, never from the request body. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) throw unauthorized();
  let sub: string;
  try {
    sub = verifyToken(token).sub;
  } catch {
    throw unauthorized('Your session has expired. Please sign in again.');
  }
  const user = await collections.users().findOne({ _id: new ObjectId(sub) });
  if (!user || user.status === 'graduated') throw unauthorized();
  req.user = user;
  next();
}

/** Same as requireAuth but lets anonymous requests through. */
export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
  if (!readToken(req)) return next();
  try {
    await requireAuth(req, res, () => undefined);
  } catch {
    /* treat as anonymous */
  }
  next();
}

export function requireRole(roles: Role[], departments: AdminDepartment[] = []) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) throw unauthorized();
    if (!roles.includes(user.role)) throw forbidden(`Only ${roles.join(' / ')} accounts can do this`);
    if (user.role === 'admin' && departments.length > 0) {
      const dept = (user.department ?? '').toLowerCase();
      if (!departments.some((d) => d.toLowerCase() === dept)) {
        throw forbidden(`Restricted to the ${departments.join(' / ')} office`);
      }
    }
    next();
  };
}

export const me = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user;
};
