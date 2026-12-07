# Whole-frame screenshot review

Open every screenshot, in every look, and go through the frame from top to bottom. The measurements in
`report.json` catch overflow and errors; they do not catch a chip whose padding is uneven or a label that is
technically visible but cut in the middle of a word.

## Top to bottom

1. **Status and top bar**: title not cut, back chevron points the right way for the language, account chip
   centred, avatar shape matches its container (a square avatar in a pill chip looks wrong), equal padding on
   all four sides.
2. **Headings and text**: no truncated words, no ellipsis on short labels, no single orphan word on a line in a
   button, line height comfortable for the script (Persian needs more).
3. **Numbers**: one digit script per screen (no Latin digits on a Persian screen), units translated or dropped,
   amounts aligned.
4. **Mixed direction**: names in the other script keep their punctuation and quotes on the correct side; codes,
   card numbers and emails read left to right.
5. **Controls**: buttons at least 44 px tall, disabled ones look disabled, selected states visible in both
   themes, pickers used where values come from a list.
6. **Lists and grids**: items wrap instead of scrolling sideways; a fixed-count grid has every item in its row
   (a lone last item on its own row means the columns are too wide).
7. **Empty spaces**: a gap with no content is often an empty error or hint element with padding
   (`:empty { display: none }`).
8. **Images and avatars**: every picture drawn (not a broken icon or an empty box), letter fallbacks readable.
9. **Bottom bar and sheets**: tab bar not covering content, sheet handle and close button reachable, safe-area
   space at the bottom.
10. **Theme**: dark mode has no white flashes, no black-on-dark text, borders visible; light mode has no
    washed-out greys under 4.5:1.

## Telling real flaws from screenshot artefacts

- **Full-page shots** stretch the viewport: fixed and sticky elements and `100vh` blocks move. Re-check a
  suspected overlap with a viewport shot scrolled to that spot.
- **RTL pages wider than the screen**: in headless Chromium the viewport shot shows the left end, which is the
  wrong end for RTL. Fix the overflow first; judge the layout afterwards.
- **Animations**: a shot taken mid-transition shows half-open sheets. Wait for the transition, or run with
  `prefers-reduced-motion: reduce` emulated.
- **Fonts**: a web font that has not loaded yet shows the fallback. Wait for `document.fonts.ready`.
- **Headless versus phone**: safe-area insets are zero, the on-screen keyboard never appears, native date and
  select pickers are not drawn. Name these limits in the report.

## Device scale factor

- DPR 1: smaller files, faster runs; enough for shots only the agent reads and for measurements.
- DPR 2: what a phone shows; use it for screenshots a person will review, or the person sees blur that is
  not in the product.

## Reporting

State the run plainly: browser and version, operating system, viewport, DPR, looks covered, routes covered,
counts of problems and warnings, and what still needs a check on a real phone. In a Persian report, a passing
check is «قبول شد» or «موفق بود», never «رد شد», and give the failure count («۰ خطا»).
