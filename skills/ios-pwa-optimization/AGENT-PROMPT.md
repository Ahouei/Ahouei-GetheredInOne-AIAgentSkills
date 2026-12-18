Use the skill `ios-pwa-optimization` and read its SKILL.md in full before touching any code, section 0 first.

GOAL
Make this project feel native on iPhone and iPad (Safari, Chrome on iOS, the home-screen app), Chrome on Android and desktop, covering every section of the skill. Do not stop until every checklist item at the end of SKILL.md is done, or reported as not applicable with the reason.

PROJECT
- Apps / pages in scope: [list every HTML page the project serves: main app, admin, welcome, reset-password, …]
- Live URL(s): [https://…]
- Project rules: follow the repo's own CLAUDE.md / CONTRIBUTING (branching, commits, version bumps, deploy). They win over this prompt on conventions.
- Real iPhone available to you: NO — the owner checks on their own iPhone. (Change to YES only if you have one.)

HOW TO WORK
1. Inventory first, no edits (SKILL.md section 0, rule 5). For each app write down:
   - its shape: A (fixed shell, one inner scroller) or B (the page itself scrolls) — measured, not guessed;
   - every scroller, every layer that can cover the screen (sheets, dialogs, overlays, onboarding, coach marks, toasts, panels), every fixed/sticky bar;
   - how a sheet is closed and whether layers are on the history stack;
   - how unsent changes are saved (for pull-to-refresh's beforeReload);
   - existing CSS on those layers and fields (inset/top/bottom/height/font-size) that will fight new rules.
   Post this inventory in your first progress note.
2. Keep the app's shape. Never convert shape B to shape A, never lock <html> or make <body> the scroller. If you believe a skeleton change is needed, stop and ask the owner; do not do it.
3. Use scripts/ios-kit.js (configured through window.iosKitConfig) instead of retyping the skill's snippets. Inline it if the app is a single file. Add the CSS for the app's shape, the .kb rules, 16px fields, and the head (viewport, boot script, manifest, apple-touch-icon, launch images from scripts/make-launch-images.cjs) — in every HTML page, not only the main one.
4. Work in small phases, each its own PR, each green before the next:
   - Phase 1: head + no zoom + keyboard (kit, CSS pins, reveal, tap focus, keep-kb chips).
   - Phase 2: touch (drag guard, pull to refresh, sheet drag-to-close, time wheel, history/back for every layer).
   - Phase 3: install offer, manifest, launch images, service worker (cache bump, 2.5 s home limit, no mixed versions).
   Bump the app version and the service-worker cache name on every client change.
5. Verify before every push (SKILL.md section 16):
   - Write an ios-check config for each app and run scripts/ios-check.cjs at 390 and 440 widths, in a browser tab and as the home-screen app. It must pass.
   - For each guard you add, remove it once and see its check fail, then put it back.
   - For screens that must not change when no keyboard is up, compare before/after screenshots (expect 0 % difference).
   - Zero page errors and zero console errors (only network errors caused by having no backend may be ignored).
   - Syntax-check every inline script you touched.
6. Never claim "works on iPhone". Say "passes in Chromium with the iPhone keyboard stand-in" unless a real iPhone was used.

WHEN TO STOP AND ASK
- Any change to how the page itself is sized (html/body height/overflow/position, 100%/vh/dvh, moving the scroller).
- Anything that changes behaviour the owner can see beyond the skill's scope (new buttons, new texts, redesigns).
- Anything you cannot verify and cannot undo easily.

FINAL REPORT (in the owner's language)
- One line per checklist item: done / not applicable (why) / blocked (what you need).
- What was verified in Chromium, and what still needs the owner's real iPhone — as a short numbered list of exactly what to try on the phone (e.g. "open the editor, tap the last field: it must sit above the keyboard"; "Home screen: the tab bar touches the bottom edge, no empty band"; "pull down at the top of Home in the installed app: it reloads"; "pull a sheet down by its grab bar: it closes").
- Links to the PRs.
