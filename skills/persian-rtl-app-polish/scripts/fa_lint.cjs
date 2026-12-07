#!/usr/bin/env node
/*
 * fa_lint.cjs: flag common Persian typing mistakes in source files or text files.
 *
 *   node fa_lint.cjs app.js strings/*.json
 *   node fa_lint.cjs --no-marks tts-script.txt     (skip the vowel-mark rule for text meant for speech)
 *
 * Rules (each one is a heuristic; read the line before changing it):
 *   spaced-mi       «می خوام» → «می‌خوام» (the prefix takes a zero-width non-joiner, not a space)
 *   spaced-plural   «هزینه ها» → «هزینه‌ها»
 *   spaced-ezafe    «هزینه ی سفر» → «هزینه‌ی سفر»
 *   arabic-letters  Arabic ي ك ى instead of Persian ی ک (they look alike, but search and sorting break)
 *   arabic-digits   Arabic-Indic ٠-٩ instead of Persian ۰-۹ in shown text
 *   vowel-marks     fatha/damma/kasra/shadda/sukun in shown text (they belong only in text sent to a speech model);
 *                   tanwin ً is allowed («مثلاً», «لطفاً»)
 * A line that ends with the comment  fa-lint-ignore  is skipped (for example, a digit-mapping table).
 * Exit code: 0 when clean, 1 when something was found, 2 on bad usage.
 */
const fs = require('fs');

const args = process.argv.slice(2);
const noMarks = args.includes('--no-marks');
const files = args.filter(a => !a.startsWith('--'));
if (!files.length) { console.error('usage: node fa_lint.cjs [--no-marks] FILE...'); process.exit(2); }

// Code points are written as numbers so that no invisible or combining character hides in this file.
const ch = n => String.fromCharCode(n);
const range = (a, b) => `${ch(a)}-${ch(b)}`;
const FA = range(0x0600, 0x06FF);  // Arabic script block, which Persian uses
const ZWNJ = ch(0x200C);           // zero-width non-joiner, the Persian half-space
const RULES = [
  ['spaced-mi', new RegExp(`(?:^|[^${FA}${ZWNJ}])(ن?می) (?=[${FA}])`, 'g')],
  ['spaced-plural', new RegExp(`[${FA}] (ها|های|هایی|هام|هات|هاش|هامون|هاتون|هاشون)(?=[^${FA}${ZWNJ}]|$)`, 'g')],
  ['spaced-ezafe', new RegExp(`ه ی(?=[^${FA}${ZWNJ}]|$)`, 'g')],
  ['arabic-letters', new RegExp(`[${ch(0x064A)}${ch(0x0643)}${ch(0x0649)}]+`, 'g')], // Arabic yeh, kaf, alef maksura
  ['arabic-digits', new RegExp(`[${range(0x0660, 0x0669)}]+`, 'g')],                // Arabic-Indic digits
  ['vowel-marks', new RegExp(`[${range(0x064C, 0x0652)}]+`, 'g')],                   // dammatan..sukun; fathatan is allowed
];

let found = 0;
for (const file of files) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { console.error(`${file}: ${e.message}`); found++; continue; }
  text.split('\n').forEach((line, i) => {
    if (/fa-lint-ignore\s*(\*\/)?\s*$/.test(line)) return;
    for (const [name, re] of RULES) {
      if (name === 'vowel-marks' && noMarks) continue;
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(line))) {
        const at = m.index;
        const snippet = line.slice(Math.max(0, at - 12), at + 18).replace(/\s+/g, ' ');
        console.log(`${file}:${i + 1}: ${name}: …${snippet}…`);
        found++;
        if (!re.global) break;
      }
    }
  });
}
console.log(found ? `${found} finding(s)` : 'clean');
process.exit(found ? 1 : 0);
