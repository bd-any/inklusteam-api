import { Readable } from 'stream';
import { Inject, Injectable } from '@nestjs/common';
import { STORAGE_PROVIDER } from './storage.constants';
import {
  StorageProvider,
  StorageUploadInput,
} from './interfaces/storage-provider.interface';

@Injectable()
export class StorageService {
  constructor(
    @Inject(STORAGE_PROVIDER)
    private readonly provider: StorageProvider,
  ) {}

  upload(input: StorageUploadInput) {
    return this.provider.upload(input);
  }

  delete(key: string) {
    return this.provider.delete(key);
  }

  getUrl(key: string) {
    return this.provider.getUrl(key);
  }

  exists(key: string) {
    return this.provider.exists(key);
  }

  getReadStream(key: string): Promise<Readable> {
    return this.provider.getReadStream(key);
  }
}
