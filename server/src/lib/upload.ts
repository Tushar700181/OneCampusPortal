import multer from 'multer';
import { Readable } from 'node:stream';
import type { ObjectId } from 'mongodb';
import { files } from '../db.js';

const memory = multer.memoryStorage();

export const imageUpload = multer({
  storage: memory,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp)$/.test(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPG, PNG or WebP images are allowed'));
  },
});

export const pdfUpload = multer({
  storage: memory,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files are allowed'));
  },
});

/** Stores an uploaded file in MongoDB GridFS so it survives redeploys on free hosts with ephemeral disks. */
export function saveToGridFS(file: Express.Multer.File, owner: ObjectId, kind: 'avatar' | 'resume' | 'menu'): Promise<ObjectId> {
  return new Promise((resolve, reject) => {
    const stream = files().openUploadStream(file.originalname, {
      metadata: { owner, kind, contentType: file.mimetype },
    });
    Readable.from(file.buffer)
      .pipe(stream)
      .on('error', reject)
      .on('finish', () => resolve(stream.id as ObjectId));
  });
}
