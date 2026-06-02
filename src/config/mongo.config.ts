import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { resolveSrv } from 'dns/promises';

interface MongoUriResolution {
  uri: string;
  source: 'primary' | 'fallback';
  sanitizedUri: string;
}

const SRV_PREFIX = 'mongodb+srv://';
const LEGACY_PREFIX = 'mongodb://';

const sanitizeMongoUri = (uri: string): string => uri.replace(/:\/\/([^:@/]+):([^@/]+)@/, '://***:***@');

const extractSrvHostname = (uri: string): string => {
  const withoutProtocol = uri.slice(SRV_PREFIX.length);
  const hostWithPath = withoutProtocol.includes('@') ? withoutProtocol.split('@')[1] : withoutProtocol;
  return hostWithPath.split('/')[0].split('?')[0];
};

const ensureMongoUri = (uri: string, envName: string): string => {
  if (!uri) {
    throw new Error(`${envName} is required`);
  }

  if (!uri.startsWith(SRV_PREFIX) && !uri.startsWith(LEGACY_PREFIX)) {
    throw new Error(`${envName} must start with mongodb:// or mongodb+srv://`);
  }

  return uri;
};

export const resolveMongoUri = async (
  configService: ConfigService,
  logger: Logger,
): Promise<MongoUriResolution> => {
  const primaryUri = ensureMongoUri(configService.get<string>('database.uri', ''), 'MONGO_URI');
  const fallbackUriRaw = configService.get<string>('database.fallbackUri', '').trim();
  const fallbackUri = fallbackUriRaw
    ? ensureMongoUri(fallbackUriRaw, 'MONGO_FALLBACK_URI')
    : '';

  if (primaryUri.startsWith(LEGACY_PREFIX)) {
    return {
      uri: primaryUri,
      source: 'primary',
      sanitizedUri: sanitizeMongoUri(primaryUri),
    };
  }

  const srvHost = extractSrvHostname(primaryUri);

  try {
    await resolveSrv(`_mongodb._tcp.${srvHost}`);
    return {
      uri: primaryUri,
      source: 'primary',
      sanitizedUri: sanitizeMongoUri(primaryUri),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(
      `MongoDB SRV lookup failed for ${sanitizeMongoUri(primaryUri)}: ${message}`,
    );

    if (fallbackUri) {
      logger.warn(
        `Falling back to legacy MongoDB URI from MONGO_FALLBACK_URI: ${sanitizeMongoUri(fallbackUri)}`,
      );

      return {
        uri: fallbackUri,
        source: 'fallback',
        sanitizedUri: sanitizeMongoUri(fallbackUri),
      };
    }

    throw new Error(
      `MongoDB SRV lookup failed for ${sanitizeMongoUri(primaryUri)}: ${message}. ` +
        'This runtime could not resolve the Atlas SRV record. Provide a legacy Atlas ' +
        'mongodb://host1,host2,host3/... URI in MONGO_URI or set MONGO_FALLBACK_URI.',
    );
  }
};

export const buildMongoConnectionErrorMessage = (
  error: unknown,
  resolved: MongoUriResolution,
): string => {
  const message = error instanceof Error ? error.message : String(error);
  return `MongoDB connection failed using ${resolved.source} URI ${resolved.sanitizedUri}: ${message}`;
};
