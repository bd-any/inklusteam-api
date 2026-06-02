import { Readable } from 'stream';

export interface StorageUploadInput {
  key: string;
  body: Buffer | Readable;
  contentType: string;
}

export interface StorageUploadResult {
  key: string;
  url: string;
}

export interface StorageProvider {
  upload(input: StorageUploadInput): Promise<StorageUploadResult>;
  delete(key: string): Promise<void>;
  getUrl(key: string): string;
  exists(key: string): Promise<boolean>;
  getReadStream(key: string): Promise<Readable>;
}
