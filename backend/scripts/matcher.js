export function titleMatches(expectedTitle, oembedTitle) {
  const normExpected = expectedTitle.toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim();
  const normActual = oembedTitle.toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim();
  
  // Extract words of length >= 3
  const words = normExpected.split(/\s+/).filter(w => w.length >= 3);
  if (words.length === 0) return true;
  
  let matchCount = 0;
  for (const w of words) {
    if (normActual.includes(w)) {
      matchCount++;
    }
  }
  // At least 50% of the significant words should match
  return (matchCount / words.length) >= 0.5;
}
