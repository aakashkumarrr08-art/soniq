const DEFAULT_INSECURE_SECRET = 'vasufy_music_without_limits_super_secret_key_2026_jwt';

/**
 * Returns the configured JWT secret.
 * In production mode, strictly enforces that a non-default, strong (>= 32 chars) JWT_SECRET is set.
 * In development and test modes, permits local fallback for convenience without invalidating local sessions.
 */
export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    if (!secret || secret.trim() === '' || secret === DEFAULT_INSECURE_SECRET) {
      throw new Error(
        '[SECURITY_FATAL] In production mode, an explicit, secure JWT_SECRET is required. Default or missing secrets are forbidden.'
      );
    }
    if (secret.length < 32) {
      throw new Error(
        '[SECURITY_FATAL] In production mode, JWT_SECRET must be at least 32 characters in length.'
      );
    }
  }

  return secret || DEFAULT_INSECURE_SECRET;
};
