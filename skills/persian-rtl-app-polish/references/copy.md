# Persian copy: tone, spelling, speech, reports

## Tone: spoken Persian (محاوره) for product copy

App labels, onboarding, tour pages, video captions and narration use the spoken register. Written (کتابی)
forms read as stiff and were rejected by the product owner.

| Written (avoid in UI)        | Spoken (use)               |
|------------------------------|----------------------------|
| رأی بدهند                    | رأی بدن                    |
| هوایت را دارد                | هواتو داره                 |
| خرج‌ها را بگو                | خرجا رو بگو                |
| باقی‌مانده                   | باقی‌مونده                 |
| تمام کن و بفرست              | تموم کن و بفرست            |
| در حال فهمیدن گفته‌ی شما      | دارم می‌فهمم چی گفتی…      |
| آیا مطمئن هستید؟             | مطمئنی؟                    |

Keep these written-register exceptions: legal text, the privacy page, and anything formal a bank or authority
might read.

## Natural, not translated

- A label must be something a Persian speaker would say. Do not render English idioms word for word.
  "Running late" became «دیر شدیم؟» on a button and the owner could not tell what it did; the right label names
  the action: «تغییر ساعت‌ها».
- Buttons name what they do, in two or three words, and stay on one line at 390 px.
- Read every new Persian string aloud before shipping. If it sounds like a translation, rewrite it.
- No English jargon in the Persian UI: not "ms", "tok", "API", "OK". Say «میلی‌ثانیه» only if the number matters
  at all; usually drop it.

## Half-space (ZWNJ, U+200C, نیم‌فاصله)

Type it with Shift+Space on a Persian keyboard layout; in code, never replace it with a space and never strip it
when trimming.

| Wrong (space or joined) | Right            | Rule                                  |
|-------------------------|------------------|---------------------------------------|
| می خوام / میخوام         | می‌خوام          | prefix می / نمی                       |
| هزینه ها                | هزینه‌ها         | plural ها after a word                |
| هزینه ی سفر             | هزینه‌ی سفر      | ezafe ی after a silent ه              |
| سه شنبه                 | سه‌شنبه          | compound words                        |
| باقی مونده              | باقی‌مونده       | compound words                        |

`scripts/fa_lint.cjs` finds the first three patterns automatically.

## Letters, digits, punctuation

- Persian ی (U+06CC) and ک (U+06A9), never Arabic ي (U+064A) and ك (U+0643). Text pasted from Arabic sources
  or typed on an Arabic layout brings them in; normalise user input for search (map ي→ی, ك→ک).
- Persian digits ۰-۹ (U+06F0–U+06F9) in shown text; Arabic-Indic ٠-٩ (U+0660–U+0669) only in parsers.
- Punctuation: ، ؛ ؟ and «quotes». The percent sign is ٪, the decimal mark ٫, the thousands mark ٬.

## Vowel marks (اعراب) only for speech

- When asked to "add vowel marks", the marks are for the text given to the text-to-speech model, so it
  pronounces words correctly. Shown text (pages, captions, video frames) stays unmarked.
- In TTS text, a sukun (ْ) on the last letter of a product or person name stops the voice from adding an ezafe
  that is not there (it read "name-e" before the next word).
- Tanwin in common words («مثلاً», «لطفاً») is normal written Persian and is fine on screen.
- Run `fa_lint.cjs --no-marks` on TTS scripts and plain `fa_lint.cjs` on everything shown.

## Reports and status messages in Persian

When reporting test results or a deploy to a Persian-speaking person:

| Meaning   | Write                     | Never                                  |
|-----------|---------------------------|----------------------------------------|
| passed    | قبول شد / موفق بود         | رد شد (reads as "rejected / failed")    |
| failed    | خطا داد / شکست خورد        |                                        |
| count     | ۰ خطا، ۴۲ مورد قبول شد     | a pass without the failure count       |

Use Persian digits in the report too, and keep the same register (spoken, friendly) as the app.
