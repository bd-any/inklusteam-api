import { mkdirSync } from 'fs';
import { extname, join } from 'path';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

const DEFAULT_UPLOAD_MAX_SIZE_MB = 900;
const TEMP_UPLOAD_ROOT = join(process.cwd(), '.tmp', 'uploads');

function resolveUploadMaxSizeMb() {
  const parsed = Number(process.env.UPLOAD_MAX_SIZE_MB ?? DEFAULT_UPLOAD_MAX_SIZE_MB);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_UPLOAD_MAX_SIZE_MB;
  }

  return Math.min(parsed, DEFAULT_UPLOAD_MAX_SIZE_MB);
}

export function createUploadInterceptorOptions(): MulterOptions {
  mkdirSync(TEMP_UPLOAD_ROOT, { recursive: true });

  return {
    storage: diskStorage({
      destination: (_request, _file, callback) => {
        callback(null, TEMP_UPLOAD_ROOT);
      },
      filename: (_request, file, callback) => {
        callback(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`);
      },
    }),
    limits: {
      fileSize: resolveUploadMaxSizeMb() * 1024 * 1024,
      files: 1,
    },
  };
}
