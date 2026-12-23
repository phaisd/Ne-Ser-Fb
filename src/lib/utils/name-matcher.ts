/**
 * Shared Name & Instructor Matching Utilities
 */

export const INSTRUCTOR_TITLE_REGEX = /\b(phra|phramaha|ven|dr|ph\.?d|asst|assoc|prof|mr|mrs|ms|พระ|พระมหา|พระครู|ผศ|รศ|ศ|ดร|อ\.ดร|อ|วิ)\b/gi;
export const INSTRUCTOR_THAI_TITLE_PREFIX = /^(ดร\.|ผศ\.|รศ\.|ศ\.|อ\.ดร\.|อ\.|พระมหา|พระครู|พระ|อาจารย์|วิ\.|ven\.|dr\.|ph\.?d\.|asst\.|assoc\.|prof\.|mr\.|mrs\.|ms\.)/i;

export const STOP_WORDS = new Set([
  'phra', 'พระ', 'ดร', 'dr', 'ven', 'asst', 'assoc', 'prof', 'ผศ', 'รศ', 'ศ', 'อาจารย์', 'อ', 'mr', 'mrs', 'ms',
  'phd', 'ph.d', 'ph.d.', 'ดร.', 'ผศ.', 'รศ.', 'ศ.', 'อ.', 'อ.ดร.', 'อ.ดร', 'พิเศษ', 'specail', 'special',
  '(specail)', '(special)',
  'ผศ.ดร', 'ผศ.ดร.', 'ผศดร', 'ผศ. ดร.', 'ผศ. ดร', 'ผศ ดร',
  'รศ.ดร', 'รศ.ดร.', 'รศดร', 'รศ. ดร.', 'รศ. ดร', 'รศ ดร',
  'ศ.ดร', 'ศ.ดร.', 'ศดร', 'ศ. ดร.', 'ศ. ดร', 'ศ ดร',
  'asst. prof', 'asst. prof.', 'asst prof', 'assoc. prof', 'assoc. prof.', 'assoc prof',
  'prof. dr', 'prof. dr.', 'prof dr',
  'พระมหา', 'พระครู', 'แม่ชี', 'nun', 'bhikkhu', 'phramaha', 'phrakhru',
  'อาจารย์ประจำ', 'อาจารย์พิเศษ', 'ผู้สอน', 'บรรยาย', 'วิ.', 'วิ',
  'pha'
]);

export function isTitleOrStopWord(str: string): boolean {
  if (!str) return true;
  const clean = str.trim().toLowerCase().replace(/^[.\s()\[\]{}:;]+|[.\s()\[\]{}:;]+$/g, '');
  const bare = clean.replace(/[\.\s()\[\]{}:;]/g, '');
  return STOP_WORDS.has(clean) || STOP_WORDS.has(bare) || STOP_WORDS.has(str.trim().toLowerCase());
}

/**
 * Strips all leading academic and monastic titles repeatedly (e.g. ผศ.ดร.สมชาย -> สมชาย)
 */
export function stripLeadingTitles(raw: string): string {
  let text = raw.trim();
  let prev = '';
  while (prev !== text) {
    prev = text;
    text = text
      .replace(/^(ผศ\.|รศ\.|ศ\.|ดร\.|อ\.ดร\.|อ\.|พระมหา|พระครู|พระ|อาจารย์|วิ\.|ven\.|dr\.|ph\.?d\.|asst\.|assoc\.|prof\.|mr\.|mrs\.|ms\.|\.)\s*/i, '')
      .replace(/^(ผศ|รศ|ศ|ดร|อ|พระ|ven|dr|asst|assoc|prof)\b\s*/i, '')
      .trim();
  }
  return text;
}

/**
 * Extracts substantive, searchable name tokens from a user or instructor account.
 */
export function getSubstantiveTokens(
  userOrName?: string | { name?: string; nameEn?: string; aliases?: string[]; email?: string; gmail?: string } | null
): string[] {
  if (!userOrName) return [];
  const substantive = new Set<string>();

  const processText = (text?: string) => {
    if (!text) return;
    if (isTitleOrStopWord(text)) return;

    const clean = text.trim().toLowerCase().replace(/^[.\s()\[\]{}:;]+|[.\s()\[\]{}:;]+$/g, '');
    const bare = clean.replace(/[\.\s()\[\]{}:;]/g, '');
    if (isTitleOrStopWord(clean) || isTitleOrStopWord(bare)) return;

    // Split words, stripping brackets, slashes, asterisks, etc.
    const cleanStr = text.replace(/[,*\/()\[\]{}:;]/g, ' ');
    cleanStr.split(/\s+/).forEach((part: string) => {
      let token = part.trim().toLowerCase();
      token = token.replace(/^[.\s()\[\]{}:;]+|[.\s()\[\]{}:;]+$/g, '');
      token = stripLeadingTitles(token);
      token = token.replace(INSTRUCTOR_TITLE_REGEX, '').trim();
      const bareToken = token.replace(/[\.\s()\[\]{}:;]/g, '');
      if (token.length >= 3 && !isTitleOrStopWord(token) && !isTitleOrStopWord(bareToken)) {
        substantive.add(token);
      }
      // Also split on internal dots (e.g. suppapan.per -> suppapan, per)
      if (token.includes('.')) {
        token.split('.').forEach((sub) => {
          const subClean = sub.trim();
          if (subClean.length >= 3 && !isTitleOrStopWord(subClean)) {
            substantive.add(subClean);
          }
        });
      }
    });

    let strippedFull = stripLeadingTitles(clean);
    strippedFull = strippedFull.replace(INSTRUCTOR_TITLE_REGEX, '').replace(/^[.\s,*\/()\[\]{}:;]+|[.\s,*\/()\[\]{}:;]+$/g, '').trim();
    strippedFull = strippedFull.replace(/[\.,*\/()\[\]{}:;]/g, ' ').replace(/\s+/g, ' ').trim();
    const bareFull = strippedFull.replace(/[\.\s()\[\]{}:;]/g, '');
    if (
      strippedFull.length >= 4 &&
      !isTitleOrStopWord(strippedFull) &&
      !isTitleOrStopWord(bareFull) &&
      !strippedFull.includes('@')
    ) {
      substantive.add(strippedFull);
    }
  };

  if (typeof userOrName === 'string') {
    processText(userOrName);
    return Array.from(substantive);
  }

  const user = userOrName;
  if (Array.isArray(user.aliases)) {
    user.aliases.forEach(processText);
  }
  processText(user.name);
  processText(user.nameEn);

  // Extract substantive tokens from email prefixes (e.g. supapan.per@mcu.ac.th -> supapan, permpool)
  const emailCandidates = [user.email, user.gmail].filter(Boolean) as string[];
  for (const em of emailCandidates) {
    if (em.includes('@')) {
      const prefix = em.split('@')[0].toLowerCase();
      prefix.split(/[._-]/).forEach((part) => {
        const cleanPart = part.trim();
        if (cleanPart.length >= 3 && !isTitleOrStopWord(cleanPart)) {
          substantive.add(cleanPart);
        }
      });
    }
  }

  // Handle common name / transliteration pairings for known faculty
  if (
    substantive.has('suppapan') ||
    substantive.has('supapan') ||
    substantive.has('สุภาพรรณ') ||
    substantive.has('permpool') ||
    substantive.has('เพิ่มพูน')
  ) {
    substantive.add('supapan');
    substantive.add('suppapan');
    substantive.add('permpool');
    substantive.add('สุภาพรรณ');
    substantive.add('เพิ่มพูน');
  }

  return Array.from(substantive);
}

export type InstructorIdentityLike = {
  name?: string;
  nameEn?: string;
  aliases?: string[];
  email?: string;
  gmail?: string;
};

export interface CompiledInstructorMatcher {
  thaiTokens: string[];
  latinMatchers: Array<{ token: string; regex: RegExp | null }>;
}

const COMPILED_MATCHER_CACHE_LIMIT = 500;
const compiledMatcherCache = new Map<string, CompiledInstructorMatcher>();

function buildInstructorCacheKey(user: InstructorIdentityLike): string {
  const aliasesKey = Array.isArray(user.aliases) ? user.aliases.join('\u0001') : '';
  return `${user.name ?? ''}\u0000${user.nameEn ?? ''}\u0000${user.email ?? ''}\u0000${user.gmail ?? ''}\u0000${aliasesKey}`;
}

/**
 * Pre-compiles substantive tokens and word-boundary regexes for an instructor account.
 * Cached by identity fields so repeated matching across hundreds of timetable/course rows is O(1) setup.
 */
export function compileInstructorMatcher(
  user?: InstructorIdentityLike | null
): CompiledInstructorMatcher | null {
  if (!user) return null;

  const cacheKey = buildInstructorCacheKey(user);
  const cached = compiledMatcherCache.get(cacheKey);
  if (cached) return cached;

  const tokens = getSubstantiveTokens(user);
  const thaiTokens: string[] = [];
  const latinMatchers: Array<{ token: string; regex: RegExp | null }> = [];

  for (const token of tokens) {
    if (/[\u0E00-\u0E7F]/.test(token)) {
      thaiTokens.push(token);
    } else {
      let regex: RegExp | null = null;
      try {
        regex = new RegExp('\\b' + token + '\\b', 'i');
      } catch {
        regex = null;
      }
      latinMatchers.push({ token, regex });
    }
  }

  const compiled: CompiledInstructorMatcher = { thaiTokens, latinMatchers };

  if (compiledMatcherCache.size >= COMPILED_MATCHER_CACHE_LIMIT) {
    const oldestKey = compiledMatcherCache.keys().next().value;
    if (oldestKey !== undefined) {
      compiledMatcherCache.delete(oldestKey);
    }
  }
  compiledMatcherCache.set(cacheKey, compiled);

  return compiled;
}

/**
 * Matches a pre-compiled instructor matcher against a raw instructor string (supporting '/' co-instructors and '*').
 */
export function matchCompiledInstructor(
  matcher: CompiledInstructorMatcher | null,
  instString?: string
): boolean {
  if (!matcher || !instString) return false;
  if (matcher.thaiTokens.length === 0 && matcher.latinMatchers.length === 0) return false;

  // Split co-instructors by '/' and strip asterisks
  const parts = instString
    .split('/')
    .map((s) => s.replace(/[\*]/g, '').trim().toLowerCase())
    .filter(Boolean);

  if (parts.length === 0) return false;

  for (const targetLower of parts) {
    for (const token of matcher.thaiTokens) {
      if (targetLower.includes(token)) return true;
    }
    for (const { token, regex } of matcher.latinMatchers) {
      if (regex ? regex.test(targetLower) : targetLower.includes(token)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Checks if a given instructor name string matches an instructor user account strictly.
 * Supports co-instructors (separated by '/'), trailing asterisks, and multi-alias matching.
 */
export function matchInstructorStrict(
  user?: InstructorIdentityLike | null,
  instString?: string
): boolean {
  if (!user || !instString) return false;
  return matchCompiledInstructor(compileInstructorMatcher(user), instString);
}

/**
 * Clean instructor title prefixes for uniform display
 */
export function cleanInstructorName(raw: string): string {
  if (!raw) return '';
  let cleaned = stripLeadingTitles(raw);
  cleaned = cleaned.replace(INSTRUCTOR_TITLE_REGEX, '');
  return cleaned.replace(/^[.\s]+|[.\s]+$/g, '').trim();
}
