/**
 * Escapes regex special characters to prevent ReDoS and regex syntax errors.
 * Preserves unicode characters and diacritics.
 *
 * @param {string} string - The input string to escape
 * @returns {string} - The escaped string safe for new RegExp()
 */
export function escapeRegex(string) {
  if (!string || typeof string !== 'string') return '';
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
