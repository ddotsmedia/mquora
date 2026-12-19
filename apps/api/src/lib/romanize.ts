// Malayalam script → Latin letters, used only to build readable URL slugs.
const VOWELS: Record<string, string> = {
  'അ': 'a', 'ആ': 'aa', 'ഇ': 'i', 'ഈ': 'ee', 'ഉ': 'u', 'ഊ': 'oo', 'ഋ': 'ri', 'എ': 'e', 'ഏ': 'ee', 'ഐ': 'ai', 'ഒ': 'o', 'ഓ': 'oo', 'ഔ': 'au',
};
const MATRAS: Record<string, string> = {
  'ാ': 'aa', 'ി': 'i', 'ീ': 'ee', 'ു': 'u', 'ൂ': 'oo', 'ൃ': 'ri', 'െ': 'e', 'േ': 'ee', 'ൈ': 'ai', 'ൊ': 'o', 'ോ': 'oo', 'ൗ': 'au',
};
const CONSONANTS: Record<string, string> = {
  'ക': 'k', 'ഖ': 'kh', 'ഗ': 'g', 'ഘ': 'gh', 'ങ': 'ng', 'ച': 'ch', 'ഛ': 'chh', 'ജ': 'j', 'ഝ': 'jh', 'ഞ': 'ny',
  'ട': 't', 'ഠ': 'th', 'ഡ': 'd', 'ഢ': 'dh', 'ണ': 'n', 'ത': 'th', 'ഥ': 'th', 'ദ': 'd', 'ധ': 'dh', 'ന': 'n',
  'പ': 'p', 'ഫ': 'ph', 'ബ': 'b', 'ഭ': 'bh', 'മ': 'm', 'യ': 'y', 'ര': 'r', 'ല': 'l', 'വ': 'v', 'ശ': 'sh', 'ഷ': 'sh',
  'സ': 's', 'ഹ': 'h', 'ള': 'l', 'ഴ': 'zh', 'റ': 'r',
};
// Chillu letters are standalone consonants with no inherent vowel.
const CHILLU: Record<string, string> = { 'ൺ': 'n', 'ൻ': 'n', 'ർ': 'r', 'ൽ': 'l', 'ൾ': 'l', 'ൿ': 'k' };
const SIGNS: Record<string, string> = { 'ം': 'm', 'ഃ': 'h' };
const VIRAMA = '്';

/** Romanizes Malayalam letters (e.g. "ഡോക്ടർ" → "dokdar"). Other characters pass through unchanged. */
export function romanize(text: string): string {
  let out = '';
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    if (VOWELS[c]) out += VOWELS[c];
    else if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      if (next === VIRAMA) i++; // conjunct: drop the inherent vowel
      else if (next && MATRAS[next]) { out += MATRAS[next]; i++; }
      else out += 'a'; // inherent vowel
    } else if (CHILLU[c]) out += CHILLU[c];
    else if (MATRAS[c]) out += MATRAS[c];
    else if (SIGNS[c]) out += SIGNS[c];
    else if (c === VIRAMA) continue;
    else out += c;
  }
  return out;
}
