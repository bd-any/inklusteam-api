const splitCsv = (value?: string): string[] =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const DEFAULT_UPLOAD_ALLOWED_EXTENSIONS =
  '.mp4,.webm,.mov,.m4v,.avi,.mkv,.mp3,.wav,.ogg,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.gif,.webp,.zip,.txt';

export default () => ({
  app: {
    name: process.env.APP_NAME ?? 'InkluSteam.uz API',
    port: Number(process.env.PORT ?? 7000),
    nodeEnv: process.env.NODE_ENV ?? 'development',
    baseUrl: process.env.APP_BASE_URL ?? `http://localhost:${process.env.PORT ?? 7000}`,
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
    corsOrigins: splitCsv(process.env.CORS_ORIGINS ?? 'http://localhost:5173'),
  },
  database: {
    uri: process.env.MONGO_URI ?? 'mongodb://localhost:27017/inklusteam',
    fallbackUri: process.env.MONGO_FALLBACK_URI ?? '',
  },
  auth: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'change_me_access_secret',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'change_me_refresh_secret',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d',
    defaultPassword: process.env.DEFAULT_PASSWORD ?? 'inklusteam123!',
    adminEmail: process.env.ADMIN_EMAIL ?? '',
    adminPassword: process.env.ADMIN_PASSWORD ?? '',
  },
  storage: {
    driver: process.env.STORAGE_DRIVER ?? 'local',
    localRoot: process.env.STORAGE_LOCAL_ROOT ?? 'uploads',
    publicBaseUrl:
      process.env.STORAGE_PUBLIC_BASE_URL ??
      process.env.APP_BASE_URL ??
      `http://localhost:${process.env.PORT ?? 7000}`,
    s3Region: process.env.STORAGE_S3_REGION ?? 'us-east-1',
    s3Bucket: process.env.STORAGE_S3_BUCKET ?? '',
    s3Endpoint: process.env.STORAGE_S3_ENDPOINT ?? '',
    s3AccessKey: process.env.STORAGE_S3_ACCESS_KEY ?? '',
    s3SecretKey: process.env.STORAGE_S3_SECRET_KEY ?? '',
    s3ForcePathStyle: (process.env.STORAGE_S3_FORCE_PATH_STYLE ?? 'true') === 'true',
  },
  upload: {
    maxSizeMb: Number(process.env.UPLOAD_MAX_SIZE_MB ?? 900),
    allowedExtensions: splitCsv(
      process.env.UPLOAD_ALLOWED_EXTENSIONS ?? DEFAULT_UPLOAD_ALLOWED_EXTENSIONS,
    ),
    interactivePackageAllowedExtensions: splitCsv(
      process.env.INTERACTIVE_PACKAGE_ALLOWED_EXTENSIONS,
    ),
  },
  throttling: {
    auth: {
      ttl: Number(process.env.AUTH_RATE_LIMIT_TTL ?? 5),
      limit: Number(process.env.AUTH_RATE_LIMIT_LIMIT ?? 200),
    },
    ai: {
      ttl: Number(process.env.AI_RATE_LIMIT_TTL ?? 60),
      limit: Number(process.env.AI_RATE_LIMIT_LIMIT ?? 20),
    },
  },
  ai: {
    provider: 'openai',
    dailyLimit: Number(process.env.AI_DAILY_LIMIT ?? 50),
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY ?? '',
    model: process.env.OPENAI_MODEL ?? 'gpt-6-luna',
    timeoutMs: Number(process.env.OPENAI_TIMEOUT_MS ?? 75000),
  },
});
