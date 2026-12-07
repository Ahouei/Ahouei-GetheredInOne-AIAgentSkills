---
name: qa-report-to-deploy
description: "Turns a QA pass of a web app into a decision page, then ships exactly what the owner chose: function, UI and UX checks across phone width, languages, themes and design styles; findings with measured evidence, severity and a fix or redesign mock-up; one page where the owner ticks fixes (choices saved to shared storage); then build, named checks, migrations before code, read-only production checks and a per-item report. Use when asked for a QA, audit or redesign proposal with selectable fixes, or to deploy a chosen list of fixes."
---

# QA report to deploy

Learned on a production Cloudflare Workers + D1 PWA (for example, a bilingual right-to-left trip-expenses app),
over several rounds of "check everything, show me, I pick, you ship". The owner reviews on a phone; nothing ships
until they tick it; every claim in the final report names the check behind it.

## The non-obvious parts first

- **Two separate deliverables.** First a decision page (nothing deployed). Then, only after the owner saves a
  choice and says go, the build of exactly those ids. Never fold "also fixed X while I was there" into the build
  silently: add it to the report as an extra, with its own check.
- **Read the choice from storage, not from memory.** The saved list (`{picked: ['F1', 'R3'], savedAt}`) is the
  contract. Read it right before building; if it differs from what was discussed, the saved list wins (ask if it
  looks wrong).
- **"Checked" means a named check with a number.** "The full API test: 3154 of 3154", "22 screens in four looks
  at 390 px: no sideways scroll, no console errors". Never "tested" without saying what and where.
- **Every look the product offers, not only the default.** A round that tested only the default design style and
  light/dark missed a misaligned chip in the second style; the owner found it on a phone afterwards. Looks =
  languages × themes × design styles (and calendars or currencies if the app has them).
- **Review each screenshot whole**, including the top bar, tab bar and anything fixed, not just the part the
  finding is about. Nested shapes (an avatar inside a chip) need matching corner radius and equal padding.
- **Say what could not be checked**, every time: a real iPhone and Safari, real third-party services (a bot, an
  AI model, payments), a signed-in production session (a captcha blocks headless browsers there), screen readers,
  slow networks.

## Phase 1: the QA pass

1. **Function**: run the full API test and the smoke test on a fresh local database with external services in
   mock mode. Record pass counts.
2. **UI matrix**: crawl every screen (signed out, home, each tab, each sheet, admin pages) at 390 x 844 in every
   look. For each screen and look save a full-height screenshot and the numbers from `scripts/measure.js`
   (sideways overflow, elements sticking out, clipped text, contrast below AA, tap targets under 32 px, wrong
   digits in a right-to-left language), plus console and page errors.
3. **UX**: walk the main tasks as a first-time user (add the core record, settle up, invite someone). Note two
   primary buttons on one step, a card repeated on every tab, a placeholder that reads as a stray mark, a list
   where every row has the same title. Measure what you can (how many px a banner pushes content down).
4. **Write each finding** with an id (`F1…` fixes, `R1…` redesigns), severity (bug, design, access, polish),
   what was measured, the proposed fix, a screenshot with its look in the caption, and a recommended flag.
5. **Redesigns** get a before (real screenshot) and an after (a phone-sized HTML mock), switchable across the
   app's looks, each naming the findings it resolves.

## Phase 2: the decision page

One page (structure in `references/decision-page.md`): summary, screen x look matrix, finding cards, redesigns,
checked / not checked, and a choice bar with per-item checkboxes, "tick the recommended", "clear", a live count
and "save my choice". Persist the choice where both the owner's browser and you can read it, writable by the
owner only. A claude.ai Artifact with a database capability works; so does an owner-only endpoint, a committed
JSON file, or an issue checklist. Check the page itself at 390 px and desktop, light and dark, before sending.

Then stop. Send the link with a short summary and "nothing is deployed until you tick items and say deploy".

**What to recommend.** Preselect (with "tick the recommended") every bug, every access finding with a measured
number below the line, and the redesigns that resolve them; leave taste-level polish and big redesigns
unticked but fully mocked, so the owner decides with the picture in front of them. Group a redesign with the
findings it fixes, so ticking both cannot produce two competing builds.

**Measuring.** `scripts/measure.js` is an in-page function for Playwright (`page.evaluate(MEASURE, {
latinCheckLang: 'fa' })`). It returns sideways overflow in px and lists of elements that stick out, have cut
text, miss AA contrast, are under 32 px to tap, or show Latin digits in a right-to-left page. Numbers from it go
straight into the finding's "what I measured" line.

## Phase 3: build and ship what was chosen

1. Read the saved choice. Map each id to code; announce the order.
2. Build the items in order. If the owner numbered requests, treat the numbers as a queue: build, test, deploy and
   report the first before starting the second. Otherwise build all, then test once.
3. **Named checks**, in this order, reading the output each time:
   - type check / lint;
   - full API test on a **fresh** local database (a crashed run leaves state that fails unrelated tests);
   - smoke test; if a deliberate change breaks a step (a button removed on purpose), update the step and say so;
   - the UI matrix again on every changed screen, in every look; review the screenshots;
   - anything the change touches that the suite does not (a drag gesture, a chart, an install prompt): a small
     targeted browser script.
4. **Caches**: if the app has a service worker, make sure changed shell files are network-first or bump the cache
   version, so phones get the new code.
5. **Deploy**: remote database migrations first, then the code (`wrangler d1 migrations apply <db> --remote`, then
   `wrangler deploy`). Code that expects a column must never run against a database without it. Record the
   deployed version id.
6. **Verify production read-only**: pages answer 200, the public config endpoint answers, signed-out API calls are
   refused (401), a new symbol is present in the served JS, the landing page has no console errors in each
   language. Never sign in, create data or call paid services in production from a test.
7. **Commit and push**, update the pull request description.

## Phase 4: the report

- Per item, in the owner's words: what changed, where to see it.
- **Checked**: each named check with its number; production checks listed separately.
- **Not checked**: the environment limits, and anything tested only with mocks.
- Extras: issues found and fixed during the build (say they were pre-existing), and any test that was changed
  and why.
- Leftovers the owner must do (revoke a temporary deploy token, look at the first real AI answer).
- Wording that cannot be misread. In Persian a passing test is «قبول شد» or «موفق بود», never «رد شد» (it reads
  as "rejected/failed"); state failures explicitly («۰ خطا»). In any language prefer "passed, 0 failures" over a
  verb that could mean either.

## Pitfalls that really happened

- **Wrong database path for the test helper.** The API test crashed mid-run and left a trip marked "under way",
  which then failed three unrelated bot tests. Re-ran on a fresh database: all passed. Report both runs honestly.
- **A new banner reused another component's CSS class.** The smoke test then clicked the new banner instead of
  the "payment waiting" alert. Give new UI its own class; selectors in tests should be specific.
- **A measuring script opened the wrong form** (the + button on one tab opens a different sheet than on another).
  Check that a script measures the screen it claims to before trusting its numbers.
- **The local dev server hit its background time limit** while the owner was deciding; restart it before testing.
- **«رد شد» for a passing smoke test** alarmed the owner. Fixed wording rule above.
- **Default-style-only checking** missed a layout bug in the second design style. Every look, every time.
- **A contrast fix revealed a second, pre-existing contrast miss** (a count inside a selected chip in dark mode).
  Fixed and reported as an extra, not hidden.

## Before calling it done

- [ ] The saved choice was read from storage; every picked id is built, nothing else without saying so.
- [ ] Type check, full API test on a fresh database, smoke test: run, read, numbers recorded.
- [ ] Every changed screen re-checked at 390 px in every language, theme and design style; screenshots reviewed whole.
- [ ] Service worker cache will not serve the old files.
- [ ] Migrations applied remotely before the code deploy; version id recorded.
- [ ] Production verified read-only (pages, config, signed-out refusals, new code served, no console errors).
- [ ] Report: per item, named checks with numbers, not checked, extras, changed tests, leftovers; wording that
      cannot be read as a failure.
