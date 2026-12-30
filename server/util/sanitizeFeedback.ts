/**
 * Cleans user-written feedback into safe plain text.
 *
 * Keep server/util/sanitizeFeedback.ts and frontend/util/sanitizeFeedback.ts
 * identical. The server copy is authoritative; the client copy gives early
 * feedback. Output must be idempotent so the server accepts what the client
 * already cleaned.
 *
 * SQL pattern checks are defense in depth only. Queries must stay
 * parameterized through Prisma.
 */

export const FEEDBACK_LIMITS = {
  maxLength: 500,
  maxRawLength: 2000,
  maxPerUserPerSong: 5,
} as const;

export const FEEDBACK_ERRORS = {
  invalid: "Feedback must be text.",
  empty: "Feedback can't be empty.",
  tooLong: `Feedback must be ${FEEDBACK_LIMITS.maxLength} characters or fewer.`,
  unsafe: "Feedback can't contain code or database commands.",
} as const;

export type SanitizeFeedbackResult =
  { ok: true; value: string } | { ok: false; error: string };

const MAX_PASSES = 6;

/* ---------------- Unicode ---------------- */

// Control, invisible, bidi-override and other format characters.
// U+200D (zero-width joiner) is kept for emoji and handled separately.
const INVISIBLE_CHARS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0\uFFF0-\uFFFB]/g;
const TAG_CHARS = /\uDB40[\uDC00-\uDC7F]/g;
const EXCESS_MARKS =
  /([\u0300-\u036F\u0483-\u0489\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]{2})[\u0300-\u036F\u0483-\u0489\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]+/g;

function stripLoneSurrogates(text: string): string {
  return text.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, (m) =>
    m.length === 2 ? m : "",
  );
}

function cleanUnicode(text: string): string {
  return stripLoneSurrogates(text)
    .replace(/\r\n?|[\u2028\u2029\u0085]/g, "\n")
    .replace(INVISIBLE_CHARS, "")
    .replace(TAG_CHARS, "")
    .replace(
      /([\s\S]?)\u200D+(?=([\s\S]?))/g,
      (_m, before: string, after: string) =>
        // Keep a single joiner only between non-ASCII characters (emoji).
        before.charCodeAt(0) > 0x7f && after.charCodeAt(0) > 0x7f
          ? `${before}\u200D`
          : before,
    )
    .normalize("NFKC")
    .replace(EXCESS_MARKS, "$1");
}

/* ---------------- Encoded input ---------------- */

const NAMED_ENTITIES: Record<string, string> = {
  lt: "<",
  gt: ">",
  amp: "&",
  quot: '"',
  apos: "'",
  nbsp: " ",
  colon: ":",
  sol: "/",
  bsol: "\\",
  lpar: "(",
  rpar: ")",
  equals: "=",
  semi: ";",
  tab: " ",
  newline: "\n",
  period: ".",
  comma: ",",
  num: "#",
  excl: "!",
  hyphen: "-",
  dash: "-",
  ast: "*",
};

function fromCodePoint(code: number): string {
  if (!(code > 0 && code <= 0x10ffff)) return "";
  return String.fromCodePoint(code);
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]{1,8});?/gi, (_m, hex: string) =>
      fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d{1,10});?/g, (_m, dec: string) =>
      fromCodePoint(parseInt(dec, 10)),
    )
    .replace(
      /&(lt|gt|amp|quot|apos);?/gi,
      (_m, name: string) => NAMED_ENTITIES[name.toLowerCase()],
    )
    .replace(/&([a-z]{2,10});/gi, (m, name: string) => {
      const key = name.toLowerCase();
      return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key)
        ? NAMED_ENTITIES[key]
        : m;
    });
}

/** Decoded view used only for detection, never stored. */
function detectionView(text: string): string {
  let view = text;
  for (let i = 0; i < MAX_PASSES; i++) {
    const next = cleanUnicode(
      decodeEntities(
        view
          .replace(/%([0-7][0-9a-f])/gi, (_m, hex: string) =>
            fromCodePoint(parseInt(hex, 16)),
          )
          .replace(
            /\\u([0-9a-f]{4})|\\x([0-9a-f]{2})/gi,
            (_m, u?: string, x?: string) =>
              fromCodePoint(parseInt(u || x || "0", 16)),
          ),
      ),
    );
    if (next === view) break;
    view = next;
  }
  return view.replace(/[\u200D\u2018\u2019\u201C\u201D]/g, (c) =>
    c === "\u200D" ? "" : c < "\u201C" ? "'" : '"',
  );
}

/* ---------------- SQL injection ---------------- */

const SQL_PATTERNS: readonly RegExp[] = [
  // ' OR 1=1 / " or 'a'='a
  /['"`)]\s*(?:or|and|\|\||&&)\s+['"]?\w+['"]?\s*(?:=|<>|!=)\s*['"]?\w/i,
  /\b(?:or|and)\s+(['"]?)(\d+|[a-z])\1\s*=\s*\1\2\b/i,
  /['"]\s*(?:or|and)\s+(?:true|false|['"]?\d+['"]?)\s*(?:--|#|;|\/\*|$)/i,
  // Stacked statements
  /;\s*(?:drop|truncate|alter)\s+(?:table|database|schema|user|role|index|view)\b/i,
  /;\s*(?:delete\s+from|insert\s+into|update\s+\S+\s+set|select\s+[\s\S]{1,80}?\sfrom|exec(?:ute)?\s+\w+\s*\(|shutdown\b\s*(?:;|--))/i,
  // DDL
  /\b(?:drop|truncate|alter)\s+(?:table|database|schema)\s+(?:if\s+exists\s+)?["`]?\w+["`]?\s*(?:;|--|cascade\b|add\s+column\b|drop\s+column\b)/i,
  /\b(?:drop|truncate)\s+table\s+(?:if\s+exists\s+)?["`]?(?:users?|songs?|feedback|likedislike|tags?|information_schema)\b/i,
  // UNION-based
  /\bunion\s+(?:all\s+|distinct\s+)?select\b/i,
  // DML with SQL-shaped syntax
  /\bselect\s+(?:\*|count\s*\(|[\w."]+(?:\s*,\s*[\w."]+)+)\s+from\s+["`]?\w/i,
  /\bselect\s+[\w."*]+\s+from\s+["`]?\w+["`]?\s+(?:where\s+[\w."]+\s*(?:=|<|>|like\b|in\b)|limit\s+\d)/i,
  /\binsert\s+into\s+["`]?[\w.]+["`]?\s*(?:\(|values\b|select\b)/i,
  /\bdelete\s+from\s+["`]?[\w.]+["`]?\s*(?:;|--|where\s+[\w."']+\s*(?:=|<|>))/i,
  /\bupdate\s+["`]?[\w.]+["`]?\s+set\s+["`]?\w+["`]?\s*=/i,
  // Comment terminators after a quote
  /['"]\s*\)*\s*;?\s*--\s*\+?\s*$/,
  /['"]\s*;\s*--/,
  // Time-based and system functions
  /\b(?:pg_sleep|sleep|benchmark|pg_read_file|lo_import|load_file)\s*\(\s*[\d'"]/i,
  /\bwaitfor\s+delay\s*['"]/i,
  /\b(?:information_schema|pg_catalog|pg_shadow|xp_cmdshell)\b/i,
  /\binto\s+(?:out|dump)file\b/i,
];

function hasSqlInjection(text: string): boolean {
  const view = detectionView(text);
  const withoutComments = view.replace(/\/\*[\s\S]*?\*\//g, " ");
  return SQL_PATTERNS.some(
    (pattern) => pattern.test(view) || pattern.test(withoutComments),
  );
}

/* ---------------- HTML and script ---------------- */

const BLOCK_ELEMENTS =
  "script|style|iframe|object|embed|noscript|template|svg|math|textarea|title|xmp";
const BLOCK_WITH_CONTENT = new RegExp(
  `<\\s*(${BLOCK_ELEMENTS})\\b[^>]*>[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>`,
  "gi",
);
const LINE_BREAK_TAGS = /<\s*\/?\s*(?:br|p|div|li)\b[^<>]*>/gi;
const HTML_TAG = /<\/?[a-z][^<>]*>|<[!?][^<>]*>/gi;
const UNSAFE_SCHEME =
  /\b(?:j\s*a\s*v\s*a\s*s\s*c\s*r\s*i\s*p\s*t|v\s*b\s*s\s*c\s*r\s*i\s*p\s*t)\s*:\s*(?=\S)|\bdata\s*:\s*(?=(?:text|application|image|audio|video)\/)|file:\/\//gi;
const EVENT_HANDLER =
  /\bon[a-z]{3,30}\s*=\s*(?=["'`]|(?:alert|prompt|confirm|eval|fetch)\s*\()/gi;
const TEMPLATE_OPEN = /\$\{|\{\{|\{%/g;

function stripMarkup(text: string): string {
  return (
    text
      .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
      .replace(/<!\[CDATA\[[\s\S]*?(?:\]\]>|$)/g, "")
      .replace(BLOCK_WITH_CONTENT, " ")
      .replace(LINE_BREAK_TAGS, "\n")
      .replace(HTML_TAG, "")
      .replace(UNSAFE_SCHEME, "")
      .replace(EVENT_HANDLER, "")
      .replace(TEMPLATE_OPEN, "")
      // Any leftover "<" that could open a tag is defused. "<3" is untouched.
      .replace(/<+(?=\s*[a-z/!?])/gi, "‹")
  );
}

function normalizeWhitespace(text: string): string {
  return text
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cleanText(text: string): string {
  let current = text;
  for (let i = 0; i < MAX_PASSES; i++) {
    const next = normalizeWhitespace(
      stripMarkup(cleanUnicode(decodeEntities(cleanUnicode(current)))),
    );
    if (next === current) return next;
    current = next;
  }
  // Still changing after every pass: neutralize the characters that matter.
  return normalizeWhitespace(current.replace(/[<>&]/g, ""));
}

/* ---------------- Profanity ---------------- */

// Distinctive roots that are censored anywhere inside a word.
const ROOT_WORDS: readonly string[] = [
  "fuck",
  "fuk",
  "phuk",
  "fvck",
  "phuck",
  "shit",
  "bitch",
  "cunt",
  "asshole",
  "arsehole",
  "dickhead",
  "cocksuck",
  "whore",
  "nigger",
  "nigga",
  "faggot",
  "wetback",
  "tranny",
  "jizz",
  "dildo",
  "wanker",
];

// Words censored only as a whole word (plus common suffixes).
const WHOLE_WORDS: readonly string[] = [
  "ass",
  "arse",
  "dumbass",
  "jackass",
  "smartass",
  "fatass",
  "dick",
  "cock",
  "pussy",
  "pussies",
  "slut",
  "twat",
  "wank",
  "bastard",
  "piss",
  "pisser",
  "douche",
  "douchebag",
  "bollock",
  "cum",
  "tits",
  "titty",
  "titties",
  "fag",
  "retard",
  "retarded",
  "spic",
  "kike",
  "chink",
  "gook",
  "coon",
  "trannies",
  "beaner",
  "stfu",
  "fck",
  "fcking",
  "biatch",
  "azz",
  "azzhole",
  "shyt",
];

// Innocent words that contain a root above.
const ALLOWED_WORDS: readonly string[] = [
  "shiitake",
  "shitake",
  "scunthorpe",
  "fukuoka",
  "fukushima",
  "matsushita",
  "mishit",
  "mishits",
  "snigger",
  "sniggers",
  "sniggering",
];

const SUFFIX = "(?:s|es|ed|ing|in|y|ies|head|heads|face|hole|holes|bag|bags)?";

const LEET: Record<string, string> = {
  a: "a4@",
  b: "b8",
  e: "e3",
  g: "g9",
  i: "i1!|",
  l: "l1|",
  o: "o0",
  s: "s5$",
  t: "t7+",
};

const HOMOGLYPHS: Record<string, string> = {
  а: "a",
  в: "b",
  с: "c",
  е: "e",
  һ: "h",
  і: "i",
  ј: "j",
  к: "k",
  м: "m",
  о: "o",
  р: "p",
  ѕ: "s",
  т: "t",
  у: "y",
  х: "x",
  α: "a",
  ο: "o",
  ι: "i",
  κ: "k",
  ν: "v",
  ρ: "p",
  τ: "t",
  υ: "u",
  ı: "i",
  ø: "o",
};

function escapeClass(chars: string): string {
  return chars.replace(/[\\\]^-]/g, "\\$&");
}

/** Builds a pattern tolerant of leetspeak, stretched letters and masked vowels. */
function wordPattern(word: string, allowMask: boolean): string {
  return (word.match(/(.)\1*/g) ?? [])
    .map((run, index, runs) => {
      const char = run.charAt(0);
      const base = LEET[char] ?? char;
      const maskChars =
        allowMask &&
        index > 0 &&
        index < runs.length - 1 &&
        "aeiou".indexOf(char) >= 0
          ? "*#"
          : "";
      return `[${escapeClass(base + maskChars)}]{${run.length},}`;
    })
    .join("");
}

const ROOT_REGEX = new RegExp(
  ROOT_WORDS.map((word) => wordPattern(word, true)).join("|"),
);
const WHOLE_REGEX = new RegExp(
  `^(?:${WHOLE_WORDS.map((word) => wordPattern(word, false)).join("|")})${SUFFIX}$`,
);
// Spaced-out spellings such as "f u c k" are matched on plain letters only.
const SPACED_REGEX = new RegExp(
  `^(?:${ROOT_WORDS.concat(WHOLE_WORDS)
    .map((w) =>
      w
        .split("")
        .map((c) => `${c}+`)
        .join(""),
    )
    .join("|")})${SUFFIX}$`,
);

function foldChar(char: string): string {
  const lower = char.toLowerCase();
  const mapped = HOMOGLYPHS[lower];
  if (mapped && mapped.length === 1) return mapped;
  const folded = lower.normalize("NFD").charAt(0);
  return folded || " ";
}

/** Same length as the input, so match indexes map back onto it. */
function fold(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) out += foldChar(text.charAt(i));
  return out;
}

function isProfane(folded: string): boolean {
  if (ALLOWED_WORDS.indexOf(folded) >= 0) return false;
  if (!/[a-z]/.test(folded)) return false;
  return WHOLE_REGEX.test(folded) || ROOT_REGEX.test(folded);
}

function mask(text: string): string {
  return text.replace(/[^\s]/g, "*");
}

const TOKEN = /[^\s,;:?/\\"'`()[\]{}<>=~^&%‹“”‘’«»—–]+/g;
const EDGE_PUNCTUATION = /^([.!_*-]*)([\s\S]*?)([.!_-]*)$/;

function censorToken(token: string): string {
  const parts = EDGE_PUNCTUATION.exec(token);
  if (!parts) return token;
  const [, lead, core, trail] = parts;
  if (!core) return token;

  // "f.u.c.k", "s-h-i-t"
  const pieces = core.split(/[._-]+/);
  const isSpelledOut =
    pieces.length > 1 && pieces.every((piece) => piece.length <= 2);
  if (isSpelledOut && isProfane(fold(pieces.join("")))) {
    return `${lead}${mask(core)}${trail}`;
  }

  const censored = core.replace(/[^._-]+/g, (piece) =>
    isProfane(fold(piece)) ? mask(piece) : piece,
  );
  return `${lead}${censored}${trail}`;
}

const SPACED_RUN = /(^|[^a-z0-9])((?:[a-z][ ._-]){2,}[a-z])(?![a-z0-9])/gi;

function censorSpaced(text: string): string {
  return text.replace(SPACED_RUN, (_m, lead: string, run: string) => {
    const letters = run.toLowerCase().split(/[ ._-]/);
    const seps = run.split(/[a-z]/i).slice(1, -1);
    const masked = letters.map(() => false);
    for (let start = 0; start < letters.length; start++) {
      for (let end = letters.length; end - start >= 3; end--) {
        if (SPACED_REGEX.test(letters.slice(start, end).join(""))) {
          for (let i = start; i < end; i++) masked[i] = true;
          start = end - 1;
          break;
        }
      }
    }
    const original = run.split(/[ ._-]/);
    return (
      lead +
      original.map((c, i) => `${masked[i] ? "*" : c}${seps[i] ?? ""}`).join("")
    );
  });
}

export function censorProfanity(text: string): string {
  return censorSpaced(text).replace(TOKEN, censorToken);
}

/* ---------------- Public API ---------------- */

/** Length in code points, matching Postgres VARCHAR. */
export function feedbackLength(text: string): number {
  return Array.from(text).length;
}

export function sanitizeFeedback(input: unknown): SanitizeFeedbackResult {
  if (typeof input !== "string")
    return { ok: false, error: FEEDBACK_ERRORS.invalid };
  if (input.length > FEEDBACK_LIMITS.maxRawLength) {
    return { ok: false, error: FEEDBACK_ERRORS.tooLong };
  }

  if (hasSqlInjection(input))
    return { ok: false, error: FEEDBACK_ERRORS.unsafe };

  const cleaned = cleanText(input);
  if (!cleaned) return { ok: false, error: FEEDBACK_ERRORS.empty };
  if (hasSqlInjection(cleaned))
    return { ok: false, error: FEEDBACK_ERRORS.unsafe };
  if (feedbackLength(cleaned) > FEEDBACK_LIMITS.maxLength) {
    return { ok: false, error: FEEDBACK_ERRORS.tooLong };
  }

  return { ok: true, value: censorProfanity(cleaned) };
}
