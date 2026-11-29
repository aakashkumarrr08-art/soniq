import { formatDuration } from '../../utils/formatters.js';

/**
 * Base Provider Adapter defining the standard interface for external music sources.
 */
export class BaseAdapter {
  constructor(name) {
    if (!name) {
      throw new Error('Adapter must declare a name identifier');
    }
    this.name = name;
  }

  /**
   * Health probe for the provider.
   * @returns {Promise<{ status: 'active' | 'suspended' | 'unconfigured' | 'failed', configured: boolean, message: string, code?: number }>}
   */
  async checkHealth() {
    throw new Error(`checkHealth() must be implemented by ${this.constructor.name}`);
  }

  /**
   * Query tracks from the provider with bounded pagination.
   * @param {Object} options { query, genre, language, page, limit, offset, signal }
   * @returns {Promise<{ items: Array, total?: number, page?: number, offset?: number }>}
   */
  async searchTracks(options = {}) {
    throw new Error(`searchTracks() must be implemented by ${this.constructor.name}`);
  }

  /**
   * Normalize raw provider track into canonical VASUFY track metadata object.
   * @param {Object} rawItem
   * @returns {Object} Normalized track metadata
   */
  normalizeMetadata(rawItem) {
    throw new Error(`normalizeMetadata() must be implemented by ${this.constructor.name}`);
  }

  /**
   * Parse license information into standardized license name and deed URL.
   * @param {string|Object} rawLicense
   * @returns {{ licenceName: string, licenceUrl: string, isVerifiable: boolean, notes?: string }}
   */
  parseLicense(rawLicense) {
    throw new Error(`parseLicense() must be implemented by ${this.constructor.name}`);
  }

  /**
   * Helper to execute async functions with exponential backoff for 429 and 503 errors.
   */
  async withRetry(fn, { maxRetries = 3, baseDelay = 600, signal = null } = {}) {
    let attempt = 0;
    while (attempt < maxRetries) {
      if (signal?.aborted) {
        throw new Error('Operation aborted');
      }
      try {
        return await fn();
      } catch (err) {
        attempt++;
        const status = err.response?.status;
        const isRetryable =
          status === 429 ||
          status === 503 ||
          err.code === 'ECONNABORTED' ||
          err.code === 'ETIMEDOUT';

        if (!isRetryable || attempt >= maxRetries) {
          throw err;
        }

        const delay = baseDelay * Math.pow(2, attempt - 1) + Math.random() * 200;
        console.warn(
          `[${this.name} Adapter] Retryable error (${status || err.code}), waiting ${Math.round(
            delay
          )}ms (attempt ${attempt}/${maxRetries})...`
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  /**
   * Enforce rate limit pacing delay between requests
   */
  async rateLimitDelay(ms = 600) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
