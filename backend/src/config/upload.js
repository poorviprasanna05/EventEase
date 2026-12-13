import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const POSTERS_DIR = path.resolve(__dirname, '../../uploads/posters');
export const MAX_POSTER_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TO_EXT = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
});

function detectImageTypeFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_POSTER_SIZE_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
      return cb(
        new ApiError(400, 'Only JPEG, PNG, and WebP poster images are allowed.', {
          code: 'INVALID_POSTER_TYPE',
        })
      );
    }
    return cb(null, true);
  },
});

export const uploadEventPoster = upload.single('poster');

/**
 * Validates file magic bytes, generates a random UUID filename, and writes
 * the validated poster to `uploads/posters/`. Returns the public `/uploads/...` URL.
 */
export async function saveValidatedPosterFile(file) {
  if (!file) return null;

  const detectedMime = detectImageTypeFromBuffer(file.buffer);
  if (!detectedMime || !ALLOWED_MIME_TO_EXT[detectedMime]) {
    throw new ApiError(
      400,
      'Uploaded file is not a valid JPEG, PNG, or WebP image.',
      { code: 'INVALID_POSTER_CONTENT' }
    );
  }

  const ext = ALLOWED_MIME_TO_EXT[detectedMime];
  const filename = `${crypto.randomUUID()}.${ext}`;
  await fs.mkdir(POSTERS_DIR, { recursive: true });
  const destinationPath = path.join(POSTERS_DIR, filename);
  await fs.writeFile(destinationPath, file.buffer);

  return `/uploads/posters/${filename}`;
}

export async function removePosterFileIfExists(posterUrl) {
  if (!posterUrl || !posterUrl.startsWith('/uploads/posters/')) {
    return;
  }
  const filename = path.basename(posterUrl);
  const fullPath = path.join(POSTERS_DIR, filename);
  try {
    await fs.unlink(fullPath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      // Ignore cleanup errors for non-critical orphan removal
    }
  }
}
