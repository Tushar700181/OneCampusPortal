import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { badRequest } from '../lib/errors.js';

type Part = 'body' | 'query' | 'params';

/** Validates and replaces req[part] with the parsed (typed, trimmed) value. */
export const validate =
  (schema: ZodType, part: Part = 'body') =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const first = result.error.issues[0];
      const field = first?.path.join('.');
      throw badRequest(field ? `${field}: ${first.message}` : (first?.message ?? 'Invalid input'), result.error.issues);
    }
    if (part === 'body') req.body = result.data;
    else Object.defineProperty(req, part, { value: result.data, writable: true, configurable: true });
    next();
  };
