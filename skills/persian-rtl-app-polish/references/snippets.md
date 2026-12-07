# Snippets for a Persian/English app

All the JavaScript below was run under Node 22 with assertions before it was written here (for example
`numNorm('12,50') === '12.50'`, `numNorm('۱۲٬۵۰۰') === '12500'`, `faWords(2350000)` gives
«دو میلیون و سیصد و پنجاه هزار», and `fmtDay('2026-12-07', 'fa', 'jalali')` gives «۱۶ آذر ۱۴۰۵»).
Adapt names to the project; keep the behaviour.

## Digits, typed numbers, money, words, dates, key parity

```js
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹', AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const digitsFa = s => String(s).replace(/\d/g, d => FA_DIGITS[d]);
const toLatin = s => String(s)
  .replace(/[۰-۹]/g, d => FA_DIGITS.indexOf(d))
  .replace(/[٠-٩]/g, d => AR_DIGITS.indexOf(d));

/** A typed number as "1234.5", or '' when it is not one. `d` = decimal places the field takes. */
function numNorm(input, d = 6) {
  const t = toLatin(String(input ?? '')).replace(/[\s'٬]/g, '').replace(/٫/g, '.');
  const marks = t.replace(/\d/g, '');
  if (!t || /[^.,]/.test(marks)) return '';
  let decAt = -1;
  if (marks) {
    const last = Math.max(t.lastIndexOf(','), t.lastIndexOf('.')), tail = t.length - last - 1;
    if (new Set(marks).size === 2) decAt = last;                       // both marks: the last one is decimal
    else if (marks.length === 1 && (tail !== 3 || (t[last] === '.' && d >= 3))) decAt = last;
  }
  const out = [...t].map((c, i) => (c >= '0' && c <= '9' ? c : i === decAt ? '.' : '')).join('').replace(/\.$/, '');
  return /^\d+(\.\d+)?$/.test(out) ? out : '';
}

/** Minor units (cents, rials) from a typed amount, or null. */
function parseMinor(input, decimals) {
  const t = numNorm(input, decimals);
  if (!t) return null;
  const [i, f = ''] = t.split('.');
  if (f.length > decimals) return null;
  const v = Number(i) * 10 ** decimals + Number((f + '00').slice(0, decimals) || 0);
  return Number.isSafeInteger(v) ? v : null;
}

const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'هزار میلیارد'];
/** 2350000 → «دو میلیون و سیصد و پنجاه هزار» */
function faWords(n) {
  if (!Number.isSafeInteger(n) || n < 0 || n >= 1e15) return '';
  if (n === 0) return 'صفر';
  const three = x => [HUNDREDS[Math.floor(x / 100)],
    x % 100 < 20 ? ONES[x % 100] : [TENS[Math.floor((x % 100) / 10)], ONES[x % 10]].filter(Boolean).join(' و ')]
    .filter(Boolean).join(' و ');
  const parts = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) { const g = n % 1000; if (g) parts.unshift(three(g) + (SCALES[i] ? ' ' + SCALES[i] : '')); }
  return parts.join(' و ');
}

/** Dates: name the calendar explicitly; plain 'fa-IR' means Jalali. */
const fmtDay = (iso, lang, cal) => new Intl.DateTimeFormat(
  `${lang === 'fa' ? 'fa-IR' : 'en-GB'}-u-ca-${cal === 'jalali' ? 'persian' : 'gregory'}`,
  { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));

/** Compare the key sets of two string tables, recursively. */
function missingKeys(a, b, path = '') {
  const out = [];
  for (const k of Object.keys(a)) {
    const p = path ? `${path}.${k}` : k;
    if (!(k in b)) out.push(p);
    else if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) out.push(...missingKeys(a[k], b[k] || {}, p));
  }
  return out;
}
```

Notes:

- `numNorm` accepts Persian and Arabic-Indic digits, the Persian thousands mark ٬ and decimal mark ٫, spaces
  (JavaScript `\s` also matches the no-break and narrow no-break spaces), and European decimal commas.
- With fewer than three decimal places allowed, "1.250" is read as 1250 (a thousands dot); with three or more it
  stays 1.250.
- `fmtDay` shows that the locale tag carries the calendar: `-u-ca-gregory` or `-u-ca-persian`. Without it,
  `fa-IR` formats in the Persian calendar.

## Looks on the root element

```js
function applyLook({ lang, theme, style }) {
  const r = document.documentElement;
  r.lang = lang; r.dir = lang === 'fa' ? 'rtl' : 'ltr';
  if (theme === 'system') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', theme);
  r.setAttribute('data-style', style); // e.g. 'friendly' | 'pro'
}
```

Theme tokens: define colours on `:root`, override them under
`@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { … } }` and again under
`:root[data-theme="dark"]`, so "system", "light" and "dark" all work. Style tokens (radius, density) go under
`:root[data-style="pro"]`; combine both when a value depends on the two (`[data-theme="dark"][data-style="pro"]`).

## Bidi helpers

```js
// HTML: wrap user values that sit inside a sentence.
const nameHtml = s => `<bdi>${esc(s)}</bdi>`;
// Plain text (textContent, toasts, notifications): first-strong isolate ... pop directional isolate.
const FSI = String.fromCharCode(0x2068), PDI = String.fromCharCode(0x2069);
const iso = s => FSI + s + PDI;
// A payment line: the arrow follows the reading direction.
const arrow = lang => (lang === 'fa' ? '←' : '→');
```

```css
/* Values that are LTR by nature, shown inside RTL text. */
.ltr-island { direction: ltr; unicode-bidi: isolate; text-align: start; }
/* Direction icons mirror in RTL; wrap only chevrons and arrows in .flip. */
[dir="rtl"] .flip svg { transform: scaleX(-1); }
/* Physical transforms need a physical origin. */
.bar-fill { transform-origin: left center; }
[dir="rtl"] .bar-fill { transform-origin: right center; }
/* Amounts line up. */
.num { font-variant-numeric: tabular-nums; }
```

Inputs:

```html
<input type="email" dir="ltr" autocomplete="email">
<input id="amount" inputmode="decimal">                <!-- read with numNorm, never Number() -->
<input id="code" dir="ltr" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false">
```

## Separators

```js
// In Persian a middle dot beside a digit reads as zero (۰): use the Persian comma there.
const sep = lang => (lang === 'fa' ? '، ' : ' · ');
// Percent and minus in Persian.
const pct = (n, lang) => lang === 'fa' ? digitsFa(n) + '٪' : n + '%';
const minus = lang => (lang === 'fa' ? '−' : '-');
```

## Calendar setting

- Store `cal: 'gregorian' | 'jalali'` in the user's preferences, empty meaning the default (Gregorian).
- In settings, show a two-option segmented control; each option shows today's date in that calendar as a hint.
- A month grid starts on Saturday for Jalali and Monday for Gregorian:
  `const weekStart = jal ? 6 : 1; const lead = (firstDay.getDay() - weekStart + 7) % 7;`
- The API and the database stay ISO `yyyy-mm-dd`; convert only for display and for the picker grid.
