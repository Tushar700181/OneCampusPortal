import { Router } from 'express';
import { files } from '../db.js';
import { forbidden, notFound } from '../lib/errors.js';
import { idParam, oid } from '../lib/ids.js';
import { optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

export const filesRouter = Router();

/** Streams a file from GridFS. Avatars and menu photos are public; resumes are visible to their owner and the TPO only. */
filesRouter.get('/:id', optionalAuth, validate(idParam, 'params'), async (req, res) => {
  const id = oid(req.params.id as string);
  const file = await files().find({ _id: id }).next();
  if (!file) throw notFound('File not found');
  const meta = (file.metadata ?? {}) as { owner?: { equals(x: unknown): boolean }; kind?: string; contentType?: string };
  if (meta.kind === 'resume') {
    const user = req.user;
    if (!user || (user.role !== 'tpo' && !meta.owner?.equals(user._id))) throw forbidden();
  }
  res.setHeader('Content-Type', meta.contentType ?? 'application/octet-stream');
  res.setHeader('Cache-Control', meta.kind === 'avatar' || meta.kind === 'menu' ? 'public, max-age=86400' : 'private, no-store');
  files().openDownloadStream(id).on('error', () => res.end()).pipe(res);
});
