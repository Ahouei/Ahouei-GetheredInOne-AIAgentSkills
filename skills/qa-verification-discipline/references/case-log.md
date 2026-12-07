# Case log: what "looks fine" missed, and what actually caught it

This is the real session this skill was distilled from. It was a single
extended session working on a bilingual PWA's Settings/Profile screen, across
five visual design systems (a base "Classic" theme plus an "Aurora" theme with
five selectable color palettes), two languages including one RTL, light/dark
mode, and a Cloudflare Worker backend. Read this if you want to see the
specific mechanism behind each principle in SKILL.md, not just the abstract
version.

## 1. Claiming a capability didn't exist, when it did

Asked to configure a third-party service using an API key already present in
the environment, the assistant said it only had read-only access via an MCP
connector. It hadn't checked for a plain environment variable holding a full
API token — it reasoned from "what tool do I have" instead of "what's
actually available in this environment." The user had to say, twice, in
increasingly emphatic terms, that the raw key was right there. It was.

**Lesson:** "I don't have a tool for that" and "this isn't possible" are
claims about the environment, not opinions — check before asserting them.

## 2. Not following an instruction already given, because a limit hit

The user had pre-emptively said: if you hit a spend/rate limit, just retry
after a wait, repeatedly, until it works. A limit was hit. The assistant made
zero edits and scheduled a full hour-long wait instead of just retrying
immediately as instructed. The user had to say "why are you stopping and
doing nothing" before the assistant retried right away — and it worked on the
first retry.

**Lesson:** an instruction given once still applies later; don't quietly
downgrade it to something more cautious than what was actually asked for.

## 3. Making an unrequested change while only being asked a question

Shown two screenshots with the question "do you see any problems," the
assistant found one and *fixed it immediately*, before being asked to. The
user had to stop the assistant: they'd asked what was wrong, not for it to be
changed yet. Small thing, but it meant the assistant had started acting on
its own judgment of priority instead of the user's.

**Lesson:** a question is a question. Answer it; let the fix be its own,
separate, requested step.

## 4. Diving into code instead of describing what's on the screen

Asked to look again at a specific screenshot, the assistant responded with an
analysis of a CSS token system (a real, but unrelated, finding) instead of
describing the actual visual symptom in the image the user was pointing at.
The user's correction was blunt: look at the screenshot, not the code. The
underlying mistake was leading with what was easy for the assistant to
explain (a code-level finding it already understood) instead of what was
being asked (what does this picture show).

**Lesson:** when someone points at a specific piece of evidence, describe
what's actually in it first. Root-causing in code comes after the visual
symptom is named and confirmed, not instead of naming it.

## 5. A bug shipped that a five-second glance would have caught

A two-button toggle (Classic vs. a new theme) rendered with a large, empty
gap next to two small buttons instead of splitting the available width evenly
between them. The cause: its CSS class had been copy-pasted from a
five-button horizontally-scrolling row elsewhere in the app, and that
donor class carried a `flex: 0 0 auto` override meant for exactly five
natural-width scrolling tabs — completely wrong for two buttons meant to
split a bar evenly. This shipped without the assistant catching it; the user
had to circle it in a screenshot and ask, pointedly, whether this was
considered good design.

**Lesson:** copy-pasting a modifier class onto structurally different markup
is a common way to import behavior nobody wanted. When adapting a pattern
from elsewhere in the codebase, check what its modifiers actually do, not
just whether the base class looks like a match.

## 6. Missing a whole category of UX (save/edit affordance) during a "is this
good" review

Explicitly asked to assess whether a redesigned settings screen was good
design, the assistant did screenshot-based visual review across combinations
and still missed that every field silently auto-saved on every keystroke with
zero user-facing confirmation — no save button, no "saved" indicator, nothing.
The user had to name the missing concept ("edit and save") before the
assistant went and found it in the code.

**Lesson:** a design review needs a checklist of *categories* (does this
confirm its own actions, does this distinguish itself from a raw form, does
this survive expected user actions like a second device or a cache clear),
not just "does it look nice across screenshots." Visual polish and
interaction-model completeness are different axes; checking one doesn't
check the other.

## 7. The costliest one: missing a bug sitting in the assistant's own
verification screenshot

While verifying a fix to a `<select>` dropdown's width, the assistant took a
screenshot of the whole settings card to confirm the fix — and it appeared in
that exact screenshot, unremarked on, that a nearby "Change Password" label
sat visibly lower than the "Sign out" button beside it in the same row. The
assistant was looking specifically at the dropdown and didn't register
anything else in frame. The user had to say, explicitly, "in your provided
screenshot, is this aligned" — pointing back at evidence the assistant had
generated and posted itself minutes earlier.

Measured afterward: the two elements' centers were 6 pixels apart. Root
cause: a shared class (used elsewhere in the app for a different, standalone
context) carried a top-only margin that had no business in this flex row,
and margin-only-on-one-side breaks a `align-items: center` row's visual
symmetry by exactly half that margin. A scoped, higher-specificity override
fixed it; re-measurement afterward confirmed the two centers now matched
exactly.

**Lesson:** this is the Full-Frame Rule in its clearest form. Every piece of
verification evidence you generate is a chance to catch something you weren't
specifically looking for. Treating it as single-purpose (only relevant to the
one thing under test) throws away most of its value — and is exactly the
kind of miss that reads worst to a user, because it looks like carelessness
about your own proof, not just a missed edge case.

## What actually worked, once applied

In the same session, once the discipline above was actually followed:

- A claimed "is the emoji centered" question was answered by cropping the
  element at high DPI, isolating the emoji's ink pixels from the gradient
  background by hue (a flat "distance from a corner pixel" background guess
  had failed on the gradient), and measuring the actual margins — finding a
  real, small (~4px), previously invisible vertical offset caused by emoji
  font metrics, not a CSS centering bug. Fixed with a targeted nudge scoped
  to only the affected fallback case, then re-measured to confirm ~0px
  offset.
- A palette system's "glow" color was found to only ever have been defined
  for one of five color themes — the other four inherited a hardcoded
  reference-palette tint regardless of which color the user actually picked.
  Found by checking the actual computed CSS variable value across all
  themes × both light/dark, not by assuming "the token system probably
  covers all of them since it's a system."
- A reported "why does the install prompt keep appearing, I already
  installed this" was correctly identified as *not* a bug: clearing the
  browser cache had wiped the locally-stored "already handled this" flag,
  and viewing via a normal browser tab (rather than the installed
  app icon) correctly reports that the page isn't currently running in
  installed mode. Tracing the actual mechanism (what gets wiped by a cache
  clear, what the "is this installed" check actually reads) prevented
  chasing a fix for behavior that was already correct.
