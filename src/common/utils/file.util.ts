import { BadRequestException } from '@nestjs/common';
import * as path from 'path';
import { randomUUID } from 'crypto';

export const sanitizeFileName = (fileName: string): string => {
  const baseName = path.basename(fileName);
  const cleaned = baseName
    .normalize('NFKD')
    .replace(/[^\w.\-]+/g, '_')
    .replace(/_+/g, '_')
    .toLowerCase();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    throw new BadRequestException('Invalid file name');
  }

  return cleaned;
};

export const buildSafeStorageKey = (folder: string, fileName: string): string => {
  const safeFolder = folder.replace(/\\/g, '/').replace(/\.\./g, '').replace(/^\/+/, '');
  const safeName = sanitizeFileName(fileName);
  const ext = path.extname(safeName);
  const base = safeName.replace(ext, '');
  return `${safeFolder}/${base}-${randomUUID()}${ext}`;
};

export const getFileExtension = (fileName: string): string =>
  path.extname(fileName).toLowerCase();
