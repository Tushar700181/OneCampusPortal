import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { badRequest } from './errors.js';

export const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be a valid id');
export const idParam = z.object({ id: objectIdString });

export function oid(value: string): ObjectId {
  if (!ObjectId.isValid(value) || value.length !== 24) throw badRequest('Invalid id');
  return new ObjectId(value);
}
