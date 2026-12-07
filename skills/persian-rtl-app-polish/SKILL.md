---
name: persian-rtl-app-polish
description: "Makes a bilingual Persian/English (RTL-first) web app or PWA feel native on a phone: paired fa/en string tables, CSS logical properties, Persian digits out and Persian/Arabic-Indic digits in, LTR islands for amounts, codes and names (bdi, isolate), a Jalali/Gregorian calendar setting kept apart from language, colloquial copy, half-spaces, fonts, and no sideways scroll. Use when building, reviewing or fixing any Farsi, Persian, RTL or right-to-left UI, translating screens to Persian, or when digits, dates, arrows or mixed-direction text look wrong."
---

# Persian RTL app polish

Learned on a production Cloudflare Workers PWA (for example, a trip-expenses app) that is Persian-first with
English, used by Iranians living abroad, and reviewed by its owner on an iPhone, often in dark mode. Every rule
below exists because its absence reached that phone at least once.

## The non-obvious rules (read these first)

1. **Language and calendar are two settings.** Persian speakers in Europe or North America plan in Gregorian
   dates. Default the calendar to Gregorian in both languages and offer Jalali (شمسی) as a choice in settings.
2. **`Intl` with `fa-IR` silently switches to the Jalali calendar.** `new Intl.DateTimeFormat('fa-IR')` prints
   «۱۶ آذر ۱۴۰۵». For Gregorian dates in Persian, ask for it: `'fa-IR-u-ca-gregory'` («۷ دسامبر ۲۰۲۶»).
   `Intl.NumberFormat('fa-IR')` is safe: «۱٬۲۳۴٬۵۶۷٫۵».
3. **`Number('۱۲')` is `NaN`.** Every number read from an input must go through a normaliser that maps Persian
   (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII, and the Persian separators ٬ (thousands) and ٫ (decimal).
4. **A middle dot next to a number reads as zero.** In Persian, «۳ · ۴» looks like «۳۰۴». Use «، » as the
   separator in Persian and « · » only in English.
5. **One script per number.** A Persian screen that shows «۳ نفر» next to «12 EUR» looks broken. Localise every
   number that is shown, including counts inside sentences, dates, percentages (٪) and the minus sign (−).
6. **Copy is spoken Persian (محاوره), and a label must be what a Persian speaker would say.** «رأی بدن», not
   «رأی بدهند». Do not translate English idioms word for word: a button named "Running late" became «دیر شدیم؟»
   and confused the owner; the right label names the action («تغییر ساعت‌ها»).
7. **Vowel marks (اعراب) go only into text sent to a speech model** (TTS), never into shown text, captions or
   video frames. In TTS text, a sukun on a name's last letter stops the voice from adding an unwanted ezafe.
8. **In a Persian test report, a pass is «قبول شد» or «موفق بود».** «رد شد» reads as "rejected / failed" and
   alarmed the owner when it meant "passed". Write failures as «خطا داد» and say the count («۰ خطا»).
9. **Never make the user scroll sideways.** Wrap chip rows, stack table columns into cards, use a toggle. A row
   of chips that scrolls horizontally is a bug on this kind of project, not a design choice.

## Core rules

### Strings: two tables, added together

- Keep every user-facing string in one object with `fa` and `en` tables, for example `STR.fa` and `STR.en`, and a
  lookup `L()` that returns the current table. Add both entries in the same edit; never leave a key in one table.
- Strings that take a value are functions, `nPeople: n => n + ' نفر'`, and get already-localised digits.
- Server error codes map to sentences in both tables (`errors.bad_card`). Never show a raw code, "ms", "tok" or
  other English jargon in the Persian UI.
- Check parity mechanically: load both tables and diff their key sets (recursively) before calling a change done.

### Direction: `dir`, `lang`, logical CSS

- Set both on the root whenever the language changes, and ship `<html lang="fa" dir="rtl">` as the default so
  the first paint is right:
  ```js
  const r = document.documentElement;
  r.lang = lang; r.dir = lang === 'fa' ? 'rtl' : 'ltr';
  ```
- Use logical properties only: `margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align:
  start|end`, `border-start-start-radius`. Do not write `left`/`right` for layout. The exceptions are safe-area
  paddings (`env(safe-area-inset-left)` belongs to the physical edge) and deliberately LTR islands.
- Transforms are physical. A progress bar that grows with `scaleX` needs `transform-origin: left` in LTR and
  `right` under `[dir="rtl"]`.
- Direction icons flip; meaning icons do not. Wrap chevrons and back arrows in a class that mirrors in RTL:
  ```css
  [dir="rtl"] .flip svg { transform: scaleX(-1); }
  ```
  Do not flip a clock, a check mark, a camera or a play button. Text arrows flip too: a payment reads
  «پرداخت‌کننده ← گیرنده» in Persian and "payer → receiver" in English.

### Digits and numbers

- Show: `const digits = s => fa() ? String(s).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]) : String(s);` or
  `Intl.NumberFormat(fa() ? 'fa-IR' : 'en-US', …)` for grouped amounts.
- Read: normalise first, then decide which mark is the decimal. European keypads only have a comma, so "12,50"
  is 12.50; "1.250.000" and "1,250" group thousands; when both marks appear the last one is the decimal mark.
  The full function is in `references/snippets.md`.
- Keep money in integer minor units; format only at the edge.
- In a money input, group thousands while the person types and say the amount back underneath in Persian words
  («دو میلیون و سیصد و پنجاه هزار تومان»); large Toman amounts are easy to mistype by a zero.
- Use `font-variant-numeric: tabular-nums` on amounts and a font whose Persian digits share widths.
- Inputs: `inputmode="decimal"` for money, `inputmode="numeric"` for codes, `type="email"` with `dir="ltr"`.

### Mixed direction text (bidi)

- Wrap every user-supplied name, place or title that sits inside a sentence in `<bdi>`: an English name inside a
  Persian sentence, or a Persian name inside an English one, otherwise drags the punctuation and the quotes to
  the wrong side.
- For plain text (a toast, `textContent`, a notification) wrap with FSI and PDI:
  `const iso = s => String.fromCharCode(0x2068) + s + String.fromCharCode(0x2069);`
- Things that are LTR by nature stay LTR inside RTL: card numbers, IBANs, phone numbers, invite codes, emails,
  URLs, passwords. Give their inputs `dir="ltr"` and their display `direction: ltr; unicode-bidi: isolate;
  text-align: start`. A bank card reads 4-4-4-4 left to right even on a Persian screen.
- On code and key fields also set `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"`.

### Dates

- The API speaks ISO `yyyy-mm-dd` only. Convert at the edge, in the client, according to the calendar setting.
- Each calendar option in settings shows today's date in that calendar as a hint, so the choice is obvious.
- A Jalali month grid starts on Saturday (شنبه); a Gregorian grid for Europe starts on Monday.
- Gregorian month names in Persian are ژانویه، فوریه، مارس، آوریل، مه، ژوئن، ژوئیه، اوت، سپتامبر، اکتبر، نوامبر، دسامبر.
- A date picker needs calendar arithmetic (month lengths, leap years), not only formatting; `Intl` formats but
  does not build a Jalali grid. Use a tested conversion (for example the break-year table algorithm of the jalaali-js
  library) and test round trips across Nowruz and across leap years.

### Writing Persian

- Half-space (ZWNJ, U+200C, نیم‌فاصله) after «می»/«نمی» and before «ها», «ی» ezafe after silent «ه», and in
  compound words: «می‌خوام»، «هزینه‌ها»، «هزینه‌ی سفر»، «سه‌شنبه». A plain space splits the word at line ends.
- Use Persian «ی» and «ک», not Arabic «ي» and «ك»: they look alike but break search and sorting.
- Persian punctuation: «،» comma, «؛» semicolon, «؟» question mark, «» quotes.
- Run `scripts/fa_lint.cjs` on the string files: it flags spaced «می»/«ها»/ezafe, Arabic letters, Arabic-Indic
  digits and vowel marks. A line ending in `fa-lint-ignore` is skipped (digit-mapping tables).
- More examples of colloquial vs written forms are in `references/copy.md`.

### Type and layout

- A Persian font with real Persian digits, for example Vazirmatn (Google Fonts, 400/500/700/800), with system
  fallbacks. Body `line-height` about 1.6, headings about 1.3: Persian has tall ascenders and dots below.
- Phone width is about 390 CSS px. Buttons at least 44 px tall. Labels that must stay on one line are short;
  everything else wraps (`flex-wrap: wrap`, `overflow-wrap: anywhere` on long tokens, `min-width: 0` on flex
  children so they can shrink).
- The app has two design styles (for example friendly and a denser "pro" with square corners) and two themes.
  Every screen is checked in all of them; see the matrix below.

## Procedure for a new screen or a change

1. Write the markup with logical CSS and `<bdi>` around every user value from the start.
2. Add each string to both tables in the same edit; read the Persian aloud as a native speaker would.
3. Pass every shown number through `digits()` or `Intl`, every typed number through the normaliser.
4. Run `node scripts/fa_lint.cjs path/to/strings.js` and fix or justify each finding.
5. Take screenshots at 390 px wide in the matrix fa/en × light/dark × each design style (use a matrix QA script,
   such as the one in the browser-look-matrix-qa skill), and look at the whole frame of each one.

## Pitfalls that really happened

- **Mixed digits in one result line** ("۳۴۵ ms"). The number was localised, the unit was not, and the unit was
  jargon. Localise the unit or drop it.
- **A provider name cut to "thropic (Claude)"** in an RTL row: an LTR name inside an RTL flex row with
  `overflow: hidden` clipped from the wrong end. Isolate it and let the row wrap.
- **A free-text field for a value from a known list** (a model name) got a spellcheck underline. Use a picker.
- **Calendar tied to language.** Persian users abroad saw only Jalali dates. Split the setting; Gregorian default.
- **`Intl` with `fa-IR`** produced Jalali dates on a screen meant to be Gregorian (rule 2 above).
- **Fully vocalised page text** after a request for vowel marks that was meant only for the TTS script.
- **Formal narration** («هوایت را دارد») rejected for colloquial («هواتو داره»).
- **"Checked" screens with a visible flaw** in the second design style, because only the default style was
  screenshotted and only the element under test was looked at.

## Done checklist

- [ ] Every new key exists in both `fa` and `en`; the key sets are equal.
- [ ] No `left`/`right` in new CSS except safe-area insets and deliberate LTR islands; arrows and chevrons flip.
- [ ] Every shown number is in the current language's digits; no mixed scripts on one line.
- [ ] Every typed number is normalised (Persian and Arabic-Indic digits, ٬ and ٫, comma decimals).
- [ ] Names and places in sentences are in `<bdi>`; codes, cards, IBANs, phones and emails are LTR islands.
- [ ] Dates follow the calendar setting, Gregorian by default; `Intl` calls name the calendar explicitly.
- [ ] Persian copy is colloquial, natural, short enough for one line where it must be; no vowel marks shown.
- [ ] `fa_lint.cjs` is clean or each finding is justified.
- [ ] Screenshots at 390 px in fa/en × light/dark × every style, whole frame reviewed, no sideways scroll.
- [ ] Any Persian status report says «قبول شد» / «موفق بود» for a pass and gives the failure count.
