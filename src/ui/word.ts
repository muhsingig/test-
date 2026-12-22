/** The visitor's word. A shared link is untrusted, so everything passes through here before use. */
export const MAX_WORD = 12;
const ALLOWED = /[A-ZÀ-ÖØ-Þ0-9 .!?&'+-]/;
export const cleanWord = (raw: unknown): string => {
  if (typeof raw !== 'string') return '';
  const s = [...raw.slice(0, 200).normalize('NFC').replace(/[’‘`]/g, "'").replace(/[–—]/g, '-').toUpperCase().normalize('NFC')].filter((c) => ALLOWED.test(c)).join('').replace(/\s+/g, ' ').trimStart();
  return [...s].slice(0, MAX_WORD).join('');
};
/** Is there anything in it that casts a shadow? */
export const castable = (w: string): boolean => /[^\s]/.test(w);
export const wordFromUrl = (search: string): string => { try { return cleanWord(new URLSearchParams(search).get('w') ?? '').trim(); } catch { return ''; } };
export const linkForWord = (origin: string, w: string): string => `${origin}/?w=${encodeURIComponent(cleanWord(w).trim())}#contact`;
