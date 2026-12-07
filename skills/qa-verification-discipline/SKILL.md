---
name: qa-verification-discipline
description: How to verify work before calling it done, fixed, aligned, or shipped, instead of eyeballing a screenshot or asserting from memory. Covers the Full-Frame Rule (review everything visible in evidence you generate, not just the one thing under test), reproducing a fix across every theme/palette/language/breakpoint before calling it confirmed, using computed-style/bounding-box/pixel measurements instead of eyeballing alignment or centering, verifying backend/persistence/AI-output claims by reading the actual code instead of assuming, root-causing before patching, and telling real bugs apart from expected behavior. Use proactively, not just when asked for "a QA pass" — anytime about to say a fix works, a design is good, or a backend/AI claim is true, and anytime the user asks "are you sure", "is this the best you can do", "is X aligned", or shares a screenshot asking what's wrong. Catches the bug sitting in the screenshot you just posted as your own proof.
---

# QA verification discipline

## Where this comes from

This isn't theoretical. It's distilled from a single real session where a user
had to correct the same failure mode at least eight separate times before it
stuck: claiming something worked without a check that could actually prove it,
then having the user point at a bug that was sitting in evidence the assistant
had *just generated itself*. The full case log is in
`references/case-log.md` — read it once if you want to see exactly what
"looks fine" missed and what actually caught it. The short version: every one
of those misses was preventable by a specific, cheap, mechanical check. None
of them required being smarter. They required not skipping the check.

## The one rule everything below serves

**Don't say "done," "fixed," "aligned," "correct," "verified," or "the best
design" unless you can name the specific check that proves it.** Not "I looked
at it and it seemed right" — an actual measurement, an actual re-read of the
actual current source, an actual reproduction across the cases that could
break it. If you can't name the check, you haven't verified it yet — you've
just described a first impression. Say so, or go get the check.

This matters more than it looks like it should, because visual/UI work is
exactly where "looks right" is the least trustworthy signal available. Small
offsets, subtle low-contrast states, an element that's correct in the one
combo you tested and wrong in three others — none of these announce
themselves. They only show up under measurement.

## The Full-Frame Rule

This is the single costliest failure pattern, so it gets its own section: **any
screenshot, diff, or piece of evidence you generate — for any purpose — is an
opportunity to review everything visible in it, not just the one element you
were checking.**

The failure looks like this: you're verifying that Field A now has the right
width. You take a screenshot to confirm it. Field A looks right, so you move
on. Three turns later the user points out that Field B, sitting in the exact
same screenshot, has been visibly misaligned the whole time — and you missed
it because you were tunnel-visioned on Field A.

This is worse than never having looked at all, because you *did* look, and
reported confidence anyway. The fix isn't "look harder at Field A" — it's:
every time you produce a piece of visual evidence, spend one extra pass
scanning the *whole* frame before treating it as confirmation of anything.
Ask "what else is in this image, and does it look right too?" as a reflex,
not a special request.

## Reproduce across the whole matrix before calling it confirmed

A fix verified in exactly one configuration — one theme, one color scheme, one
language/text-direction, one screen size, one signed-in state — is a fix
verified in exactly one configuration. If the surface has more than one mode
(light/dark, multiple palettes/themes, LTR/RTL, signed-in/guest, mobile/
desktop), the bug you just fixed may only be fixed in the mode you tested,
and a *different* bug may be waiting in a mode you didn't touch. Concretely:

- If a truncation/overflow bug depends on text length, test the longest
  realistic string in every language the UI supports, not just the one you
  first noticed it in — RTL languages in particular often have very
  different string lengths than English for the same concept.
- If a bug is styled through a shared token/variable system (design tokens,
  CSS custom properties, theme objects), check that every variant of that
  system actually defines the token you're relying on — a bug that "only"
  affects 4 of 5 color themes because one theme's block never defined a
  token is still a real, live bug in production for however many users pick
  those themes.
- Before concluding something is fixed, ask explicitly: "what are the other
  values this could take, and did I check any of them?"

## Use instruments, not eyes

Anything involving alignment, centering, spacing, or "does this look right
relative to that" is unreliable to judge by looking, especially at the small
offsets that actually occur in real bugs (a handful of pixels is enough to
look "off" to a careful user and invisible to a quick glance). Use the tool
that gives you a number:

- **Computed style**, not assumed style — read `getComputedStyle()` (or your
  platform's equivalent) for the actual resolved values (border, background,
  width, margin), not what you expect the CSS to resolve to. Cascades,
  specificity, and inherited classes routinely produce a different resolved
  value than the rule you're looking at in the source would suggest.
- **Bounding-box centers**, not "they look aligned" — get the actual
  coordinates of the two things you're comparing and compare their numeric
  centers. "Sign out" and "Change Password" in the same row looked plausibly
  aligned in a screenshot; their measured centers were 6 pixels apart, caused
  by a stray margin leaking in from a shared class used elsewhere. The
  measurement caught it in one call; the screenshot alone hadn't.
- **Pixel-level analysis for anything involving glyphs/icons/emoji** — text
  and emoji centering is a genuine trap because font glyphs frequently
  reserve invisible space around their visible ink (emoji in particular carry
  extra "descender" room baked into the font metrics). A perfectly-correct
  `place-items:center`/`align-items:center` rule can still visually
  mis-center the glyph inside it. If a centering claim actually matters,
  crop just that element, isolate its ink from its background (by hue/color
  distance if the background isn't a flat color — a plain "distance from a
  corner pixel" background guess breaks on gradients), and compare the
  margins around the ink, not the CSS box.
- **Watch for tooling artifacts producing false positives** — some capture
  methods have their own failure modes. A full-page screenshot that scrolls
  and stitches while a `position:fixed` element stays pinned to the viewport
  can duplicate that element at multiple points in the stitched image, or
  make it look like it's overlapping content it never touches on a real
  screen. Before reporting something as a rendering bug, ask whether your
  *capture method* could be producing it — reproduce with a different capture
  approach (e.g., a single viewport sized to the real content height instead
  of a stitched scroll) before trusting an odd-looking result.
- **Rebuild from the actual current source before verifying** — if you're
  testing against a copy, a cache, or a previously-built artifact, refresh it
  from the real current source first. Verifying against stale content and
  reporting the result as current-state confirmation is a silent way to
  "verify" something that was never actually re-checked.

## Root-cause before you patch, and fix at the right specificity

A fix that makes the symptom go away without you understanding *why* it was
happening is a fix that can silently come back, especially in systems built
from shared classes/components/tokens reused across many contexts. Two
patterns worth specifically watching for:

- **Shared-class leakage** — a class was designed for context A (e.g., "give
  this element some breathing room above it, because in context A it sits
  right under a paragraph") and gets reused in context B via class
  composition, where that same margin/padding/override is now unwanted
  baggage nobody intended for context B. The fix isn't to override the
  symptom wherever it happens to show up — it's to scope the override with
  equal-or-higher specificity than the leaking rule (e.g. a compound selector
  naming the actual context), so it can't quietly regress if the shared class
  changes again later, and so the reasoning is visible to the next person who
  reads it.
- **Copy-pasted modifiers carrying unrelated behavior** — a modifier class
  built for one specific layout (e.g., "these 5 items should sit at their
  natural width and scroll horizontally, not stretch evenly") gets
  copy-pasted onto a different, structurally-unrelated instance (e.g., a
  plain 2-item toggle) and silently carries that behavior somewhere it was
  never meant to apply. When you find one of these, check whether the same
  copy-paste happened anywhere else nearby — it rarely happens exactly once.

## Verify backend/persistence/AI-output/data claims by reading the code, not memory

"Does this actually sync to the server," "is this value really coming from
the AI or a hardcoded fallback," "does this data survive X" — these are
factual questions with a factual answer sitting in the code or the schema.
Don't answer from what *should* be true architecturally; grep for the actual
read/write path and read what it does. A one-line comment next to a state
declaration ("not yet synced to signed-in accounts") is exactly the kind of
thing that's easy to miss if you reason from the feature's name instead of
its implementation — and exactly the kind of thing a user will eventually
notice the hard way (their data didn't follow them to a second device) if you
don't surface it first.

The same applies to AI-generated output: check what the model actually
returned against the contract/spec you expect (field names, units, ranges,
required-vs-optional), not just "the response looks plausible."

## Tell real bugs apart from expected behavior

Not everything that surprises a user is a bug, and jumping straight to
"let me fix that" without understanding the mechanism first can waste effort
fixing something that isn't actually broken — or, worse, break something that
was working correctly. Before treating a report as a bug: trace the actual
mechanism causing the observed behavior, and check whether it's the
*documented, intended* behavior of the platform/system you're on (e.g., a
browser deliberately not exposing certain state to a page for privacy
reasons, or a "clear cache" action deliberately wiping locally-stored
preferences, including the one that happened to control the thing being
asked about). If it's genuinely expected, say so clearly and explain the
mechanism — that's a legitimate answer, not a dodge, as long as you can
actually trace *why* it's expected rather than guessing that it probably is.

## Be honest about your verification environment's limits

If you're testing in an environment that doesn't perfectly match where the
real user will experience this (a headless browser instead of a real phone, a
different OS's font/emoji rendering, a simulated network condition), say so
explicitly rather than reporting your test-environment result as a universal
guarantee. "I measured a 4px offset in headless Chromium on Linux — the exact
number could differ slightly on a real iPhone's renderer, but the underlying
cause is a font-metric property that isn't platform-specific" is honest and
still useful. Silently generalizing a test-environment-specific number to "on
your phone" is not.

## Don't drift, and don't guess when it's genuinely unclear

Two smaller but real failure modes worth naming:

- If you're asked a question, answer the question — don't make an
  unrequested change while you're in there "just to be helpful." Report what
  you found; let the user decide whether to act on it. Making a fix nobody
  asked for yet is its own kind of unverified assumption (that they wanted
  it, in the form you chose, right now).
- If something is genuinely ambiguous (a bug report without a screenshot, an
  instruction that could mean two different things), ask rather than
  guessing and potentially spending effort solving the wrong problem.
  Guessing wrong costs more of the user's time than one clarifying question.

## A pre-"done" checklist

Before you write the word "done," "fixed," "verified," "aligned," "correct,"
or "shipped" about anything with a visual, backend, or AI-output component,
run through this:

1. Did I re-check against the *current* actual source, not a stale copy?
2. If this involves alignment/centering/spacing — do I have an actual
   measurement, or just an impression from looking?
3. Did I look at *everything* visible in whatever evidence I generated, not
   just the one thing I was testing?
4. Did I check this across every theme/palette/language/state it could
   appear in, or only the one I happened to be working in?
5. If I "fixed" something, do I know *why* it was broken, specifically
   enough that I'd recognize the same root cause somewhere else?
6. If this involves a backend/sync/AI-output claim, did I read the actual
   code path, or answer from what I expect it to do?
7. Am I about to generalize a result from my test environment to the user's
   real one without flagging the difference?

If any answer is no, that's the next step — not a caveat to mention after
reporting success.
