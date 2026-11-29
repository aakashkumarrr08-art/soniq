import mongoose from 'mongoose';

export const DEFAULT_LOCAL_URI = 'mongodb://localhost:27017/vasufy?directConnection=true';
export const TARGET_DATABASE_NAME = 'vasufy';

/**
 * Safely mask credentials in a MongoDB connection URI.
 * Never exposes passwords in logs or terminal output.
 */
export function maskMongoUri(uri) {
  if (!uri) return '';
  try {
    const parsed = new URL(uri);
    if (parsed.password) {
      parsed.password = '********';
    }
    return parsed.toString();
  } catch {
    return uri.replace(/(\/\/[^:]+:)([^@]+)@([^/?]+)/, '$1********@$3');
  }
}

/**
 * Normalize a MongoDB connection URI to enforce the target database name.
 * If no database or default 'test' is present, it explicitly sets /vasufy.
 */
export function normalizeMongoUri(rawUri, targetDb = TARGET_DATABASE_NAME) {
  if (!rawUri || !rawUri.trim()) return '';
  const trimmed = rawUri.trim();
  try {
    const parsed = new URL(trimmed);
    const pathname = (parsed.pathname || '').trim();
    if (!pathname || pathname === '/' || pathname.toLowerCase() === '/test') {
      parsed.pathname = '/' + targetDb;
    }
    return parsed.toString();
  } catch {
    // If URL parsing fails, regex fallback for database path insertion
    if (!trimmed.includes(`/${targetDb}`)) {
      return trimmed.replace(/\/(\?|$)/, `/${targetDb}$1`);
    }
    return trimmed;
  }
}

/**
 * Resolves the active MongoDB configuration based on environment.
 * - Preserves existing local MongoDB configuration in development.
 * - In production (or when Atlas URI is explicitly provided), enforces Atlas with database 'vasufy'.
 */
export function resolveMongoConfig() {
  const isProd = process.env.NODE_ENV === 'production';
  const atlasUri = process.env.MONGODB_ATLAS_URI || process.env.ATLAS_MONGODB_URI;
  const localUri = process.env.LOCAL_MONGODB_URI;
  const generalUri = process.env.MONGODB_URI;

  let activeUri;
  let source;

  if (isProd) {
    if (atlasUri) {
      activeUri = normalizeMongoUri(atlasUri, TARGET_DATABASE_NAME);
      source = 'MONGODB_ATLAS_URI';
    } else if (generalUri) {
      activeUri = normalizeMongoUri(generalUri, TARGET_DATABASE_NAME);
      source = 'MONGODB_URI';
    } else {
      activeUri = normalizeMongoUri(localUri || DEFAULT_LOCAL_URI, TARGET_DATABASE_NAME);
      source = 'LOCAL_FALLBACK';
    }
  } else {
    // Development / Local: preserve local configuration
    if (generalUri && (generalUri.includes('localhost') || generalUri.includes('127.0.0.1'))) {
      activeUri = generalUri.trim();
      source = 'MONGODB_URI (local)';
    } else if (localUri) {
      activeUri = localUri.trim();
      source = 'LOCAL_MONGODB_URI';
    } else if (atlasUri && process.env.MONGODB_TARGET === 'atlas') {
      activeUri = normalizeMongoUri(atlasUri, TARGET_DATABASE_NAME);
      source = 'MONGODB_ATLAS_URI (target override)';
    } else {
      activeUri = generalUri ? generalUri.trim() : DEFAULT_LOCAL_URI;
      source = 'MONGODB_URI';
    }
  }

  const isLocal = activeUri.includes('localhost') || activeUri.includes('127.0.0.1');

  return {
    uri: activeUri,
    isLocal,
    source,
    targetDb: TARGET_DATABASE_NAME,
    maskedUri: maskMongoUri(activeUri),
    isProduction: isProd,
  };
}

/**
 * Connect to MongoDB with connection pooling and timeouts.
 */
export const connectDB = async () => {
  try {
    const config = resolveMongoConfig();

    const conn = await mongoose.connect(config.uri, {
      autoIndex: true,
      serverSelectionTimeoutMS: 15000,
      directConnection: config.isLocal,
      dbName: config.targetDb,
    });
    console.log(`[MongoDB] Connected successfully to host: ${conn.connection.host}, database: ${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error(`[MongoDB] Connection error: ${error.message}`);
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
  }
};
