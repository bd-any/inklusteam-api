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
      ttl: Number(process.env.AUTH_RATE_LIMIT_TTL ?? 60),
      limit: Number(process.env.AUTH_RATE_LIMIT_LIMIT ?? 10),
    },
    ai: {
      ttl: Number(process.env.AI_RATE_LIMIT_TTL ?? 60),
      limit: Number(process.env.AI_RATE_LIMIT_LIMIT ?? 20),
    },
  },
  ai: {
    provider: process.env.AI_PROVIDER ?? 'openrouter',
  },
  openRouter: {
    apiKey: process.env.OPENROUTER_API_KEY ?? '',
    model: process.env.OPENROUTER_MODEL ?? 'openai/gpt-oss-120b:free',
    baseUrl: process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
    httpReferer: process.env.OPENROUTER_HTTP_REFERER ?? 'https://inklusteam.uz',
    appTitle: process.env.OPENROUTER_APP_TITLE ?? 'InkluSteam.uz',
    timeoutMs: Number(process.env.OPENROUTER_TIMEOUT_MS ?? 90000),
  },
  gemini: {
    provider: process.env.GEMINI_PROVIDER ?? 'auto',
    apiKey: process.env.GEMINI_API_KEY ?? '',
    model: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
    baseUrl:
      process.env.GEMINI_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta',
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS ?? 20000),
    vertexProjectId: process.env.GEMINI_VERTEX_PROJECT_ID ?? '',
    vertexLocation: process.env.GEMINI_VERTEX_LOCATION ?? 'us-central1',
    vertexBaseUrl: process.env.GEMINI_VERTEX_BASE_URL ?? '',
  },
  astroData: {
    simbadBaseUrl: process.env.SIMBAD_BASE_URL ?? 'https://simbad.cds.unistra.fr/simbad',
    nasaExoplanetBaseUrl:
      process.env.NASA_EXOPLANET_BASE_URL ?? 'https://exoplanetarchive.ipac.caltech.edu',
    sdssBaseUrl: process.env.SDSS_BASE_URL ?? 'https://skyserver.sdss.org',
  },
});
