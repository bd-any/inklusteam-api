import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import { createReadStream, createWriteStream, constants as fsConstants } from 'fs';
import { dirname, join, resolve } from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import {
  StorageProvider,
  StorageUploadInput,
  StorageUploadResult,
} from '../interfaces/storage-provider.interface';

@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private readonly root: string;
  private readonly publicBaseUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.root = resolve(
      process.cwd(),
      this.configService.get<string>('storage.localRoot', 'uploads'),
    );
    this.publicBaseUrl = this.configService
      .get<string>('storage.publicBaseUrl', 'http://localhost:7000')
      .replace(/\/+$/, '');
  }

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    const targetPath = resolve(join(this.root, input.key));

    if (!targetPath.startsWith(this.root)) {
      throw new Error('Invalid storage path');
    }

    await fs.mkdir(dirname(targetPath), { recursive: true });

    if (Buffer.isBuffer(input.body)) {
      await fs.writeFile(targetPath, input.body);
    } else {
      await pipeline(input.body, createWriteStream(targetPath));
    }

    return {
      key: input.key,
      url: this.getUrl(input.key),
    };
  }

  async delete(key: string): Promise<void> {
    const targetPath = resolve(join(this.root, key));

    if (!targetPath.startsWith(this.root)) {
      throw new Error('Invalid storage path');
    }

    await fs.rm(targetPath, { force: true });
  }

  getUrl(key: string): string {
    return `${this.publicBaseUrl}/uploads/${key.replace(/\\/g, '/')}`;
  }

  async exists(key: string): Promise<boolean> {
    const targetPath = resolve(join(this.root, key));

    if (!targetPath.startsWith(this.root)) {
      return false;
    }

    try {
      await fs.access(targetPath, fsConstants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async getReadStream(key: string): Promise<Readable> {
    const targetPath = resolve(join(this.root, key));

    if (!targetPath.startsWith(this.root)) {
      throw new Error('Invalid storage path');
    }

    return createReadStream(targetPath);
  }
}
