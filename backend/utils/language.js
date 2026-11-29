/**
 * SONIQ / VASUFY Language Normalization & Classification Service
 *
 * Implements ISO 639-1 / ISO 639-2/3 mapping, alias normalization,
 * and evidence-based classification for catalogue and ingestion services.
 */

export const SUPPORTED_LANGUAGES = [
  'Hindi',
  'English',
  'Punjabi',
  'Bhojpuri',
  'Haryanvi',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Marathi',
  'Bengali',
  'Gujarati',
  'Assamese',
  'Urdu',
  'Korean',
  'Japanese',
  'Spanish',
  'Arabic',
  'Unknown'
];

export const LANGUAGE_ALIASES = {
  // Hindi
  hi: 'Hindi',
  hin: 'Hindi',
  hindi: 'Hindi',

  // English
  en: 'English',
  eng: 'English',
  english: 'English',

  // Punjabi
  pa: 'Punjabi',
  pan: 'Punjabi',
  punjabi: 'Punjabi',

  // Bhojpuri
  bho: 'Bhojpuri',
  bhojpuri: 'Bhojpuri',

  // Haryanvi
  bgc: 'Haryanvi',
  haryanvi: 'Haryanvi',

  // Tamil
  ta: 'Tamil',
  tam: 'Tamil',
  tamil: 'Tamil',

  // Telugu
  te: 'Telugu',
  tel: 'Telugu',
  telugu: 'Telugu',

  // Malayalam
  ml: 'Malayalam',
  mal: 'Malayalam',
  malayalam: 'Malayalam',

  // Kannada
  kn: 'Kannada',
  kan: 'Kannada',
  kannada: 'Kannada',

  // Marathi
  mr: 'Marathi',
  mar: 'Marathi',
  marathi: 'Marathi',

  // Bengali
  bn: 'Bengali',
  ben: 'Bengali',
  bengali: 'Bengali',
  bangla: 'Bengali',

  // Gujarati
  gu: 'Gujarati',
  guj: 'Gujarati',
  gujarati: 'Gujarati',

  // Assamese
  as: 'Assamese',
  asm: 'Assamese',
  assamese: 'Assamese',

  // Urdu
  ur: 'Urdu',
  urd: 'Urdu',
  urdu: 'Urdu',

  // Korean
  ko: 'Korean',
  kor: 'Korean',
  korean: 'Korean',

  // Japanese
  ja: 'Japanese',
  jpn: 'Japanese',
  japanese: 'Japanese',

  // Spanish
  es: 'Spanish',
  spa: 'Spanish',
  spanish: 'Spanish',
  castilian: 'Spanish',

  // Arabic
  ar: 'Arabic',
  ara: 'Arabic',
  arabic: 'Arabic',

  // Secondary international languages supported in ingestion/normalization
  fr: 'French',
  fra: 'French',
  fre: 'French',
  french: 'French',

  de: 'German',
  deu: 'German',
  ger: 'German',
  german: 'German',

  it: 'Italian',
  ita: 'Italian',
  italian: 'Italian',

  ru: 'Russian',
  rus: 'Russian',
  russian: 'Russian'
};

/**
 * Normalizes any language string, ISO code, or alias to canonical TitleCase.
 * Returns 'Unknown' if unrecognized or empty.
 *
 * @param {string|Array} input - Language string or array of strings
 * @returns {string} Canonical language name
 */
export function normalizeLanguage(input) {
  if (!input) return 'Unknown';

  if (Array.isArray(input)) {
    // If multiple languages are specified, prefer non-English specific language
    // (e.g. ['eng', 'jpn'] for Japanese traditional folk music with English liner notes)
    for (const item of input) {
      const norm = normalizeLanguage(item);
      if (norm !== 'Unknown' && norm !== 'English') return norm;
    }
    for (const item of input) {
      const norm = normalizeLanguage(item);
      if (norm !== 'Unknown') return norm;
    }
    return 'Unknown';
  }

  if (typeof input !== 'string') return 'Unknown';

  const clean = input.trim().toLowerCase();
  if (!clean || clean === 'unknown' || clean === 'null' || clean === 'undefined' || clean === 'all') {
    return 'Unknown';
  }

  // Exact alias match
  if (LANGUAGE_ALIASES[clean]) {
    return LANGUAGE_ALIASES[clean];
  }

  // Case-insensitive match against supported languages list
  const match = SUPPORTED_LANGUAGES.find(l => l.toLowerCase() === clean);
  if (match) return match;

  // Comma or slash separated list: "eng, jpn" or "eng / jpn"
  if (clean.includes(',') || clean.includes('/')) {
    const parts = clean.split(/[,/]/).map(p => p.trim());
    for (const part of parts) {
      if (LANGUAGE_ALIASES[part]) {
        return LANGUAGE_ALIASES[part];
      }
    }
  }

  return 'Unknown';
}

/**
 * Classifies a song's language based strictly on trustworthy evidence.
 *
 * Evidence Hierarchy:
 * 1. Verified lyrics in the document (High confidence)
 * 2. Primary source metadata (Archive.org language field, Jamendo language tag) (High confidence)
 * 3. Existing valid non-Unknown database language (High confidence)
 * 4. Tag array matching unambiguous language names (Medium confidence)
 *
 * Never guesses based on artist name or unconfirmed assumptions.
 * Preserves genuinely unknown or instrumental tracks as 'Unknown'.
 *
 * @param {Object} song - Song document or plain object
 * @param {Object} [extraSourceMetadata] - External metadata from Archive.org or Jamendo
 * @returns {{ language: string, confidence: string, evidence: string }}
 */
export function classifySongLanguage(song, extraSourceMetadata = null) {
  if (!song) {
    return { language: 'Unknown', confidence: 'low', evidence: 'no_data' };
  }

  // 1. Check for primary lyrics text in document
  if (song.lyrics && typeof song.lyrics === 'string' && song.lyrics.trim().length > 30) {
    const sample = song.lyrics.toLowerCase();
    // English lyrics indicators
    if (sample.includes(' the ') || sample.includes(' you ') || sample.includes(' and ') || sample.includes(' was ')) {
      return {
        language: 'English',
        confidence: 'high',
        evidence: 'primary_lyrics_english'
      };
    }
    // Devanagari script in lyrics
    if (/[\u0900-\u097F]/.test(song.lyrics)) {
      return {
        language: 'Hindi',
        confidence: 'high',
        evidence: 'primary_lyrics_devanagari'
      };
    }
  }

  // 2. Check extra source metadata (e.g. from Archive.org metadata API)
  if (extraSourceMetadata?.language) {
    const resolved = normalizeLanguage(extraSourceMetadata.language);
    if (resolved !== 'Unknown') {
      return {
        language: resolved,
        confidence: 'high',
        evidence: `source_archive_metadata_${JSON.stringify(extraSourceMetadata.language)}`
      };
    }
  }

  // 3. Check existing database language if valid and not Unknown
  if (song.language && typeof song.language === 'string') {
    const normalized = normalizeLanguage(song.language);
    if (normalized !== 'Unknown') {
      return {
        language: normalized,
        confidence: 'high',
        evidence: `db_language_${song.language}`
      };
    }
  }

  // 4. Check explicit language tags in song.tags (filtering out false positives like ambient 'spa')
  if (Array.isArray(song.tags)) {
    for (const tag of song.tags) {
      const lower = String(tag).toLowerCase().trim();
      // Exclude 'spa' because in ambient music it means wellness/spa, not Spanish
      if (lower === 'spa') continue;
      // Exclude generic tags
      if (lower === 'unknown' || lower === 'ambient' || lower === 'electronic') continue;

      if (LANGUAGE_ALIASES[lower]) {
        return {
          language: LANGUAGE_ALIASES[lower],
          confidence: 'medium',
          evidence: `tag_${lower}`
        };
      }
    }
  }

  // 5. Preserved as Unknown if no high-confidence evidence exists
  return {
    language: 'Unknown',
    confidence: 'high',
    evidence: 'unverified_or_instrumental_preserved_as_unknown'
  };
}
