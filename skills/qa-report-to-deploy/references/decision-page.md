# The decision page: structure, storage, checks

One page, readable on a phone, where the owner sees every finding with its evidence and ticks what to ship.

## Sections, top to bottom

1. **Summary**: what was checked and passed (with numbers), how many findings of each kind, "nothing is
   deployed until you tick and say go".
2. **Matrix**: screens down, looks across (for example `fa · Friendly · light`, `en · Pro · dark`, …); each cell is
   either a check mark or the ids of the findings that hit that screen in that look. Wrap it on a phone (stack the
   looks under each screen) instead of a wide table that scrolls sideways.
3. **Findings** (`F1…`): one card each.
4. **Redesigns** (`R1…`): before (a real screenshot) and after (a phone-sized mock in HTML/CSS), with switches for
   language, theme and design style so the owner sees the after in every look. Each says which findings it fixes.
5. **Checked / Not checked**: two short lists. Not checked always names the environment limits (a real iPhone
   and Safari, real third-party services, real AI answers, a signed-in production session, screen readers, a slow
   network).
6. **The choice bar**: "Tick the recommended", "Clear", a live count ("5 items ticked: F1, F2, … (not saved
   yet)"), "Save my choice", and after saving: "Saved: F1, F2, … Tell the assistant 'deploy'."

## A finding card

```js
{ id: 'F3', sev: 'ux',                 // bug | ux (design) | a11y (access) | polish
  rec: 1,                              // recommended: preselected by "Tick the recommended"
  t: 'Add expense, step 1 of 4, has two main buttons',
  scr: ['trip-add-sheet'], look: 'all', // which matrix cells it marks
  m: '"Save" at the top and "Next" at the bottom are both filled buttons; it is unclear which one finishes.',
  fix: 'One filled button per step; the top one becomes a quiet text button that says what it assumes.',
  img: 'img/f3.jpg', cap: 'English, Friendly, light, 390 px' }
```

Write `m` (what was measured) with the number and the place: "white letters on coral measure 2.2:1 to 3.9:1
(computed colours, every signed-in screen); small text needs 4.5:1", "pushes each tab's content down by about
290 px in English". A finding without a measurement or a screenshot is an opinion; label it as one.

## Storing the choice

Any storage both the owner's browser and the assistant can read works. Requirements:
- the saved value is a list of stable ids plus a timestamp: `{ picked: ['F1', 'R3'], savedAt: '2026-12-07 08:26' }`;
- only the owner can write it; others may read;
- the page loads the saved choice on open and shows it ticked, and says when the boxes differ from what was saved;
- when storage is unavailable, the page says "tell the assistant your picks in the chat" instead of failing.

Options:
- **claude.ai Artifacts**: publish the page with a database capability whose rule is read for viewers, write for
  the owner (`rules: [{ path: '', read: 'view', write: 'owner' }]`), store `deploy/choice`, and read it back with
  the artifact data tool. Probe the rule once with a lower access level: the write must be refused.
- A small endpoint on your own app (owner-only `PUT /api/admin/qa-choice`), a JSON file committed to a branch, or
  a checklist in an issue or pull request (the ticks are the record).

Page-side shape (claude.ai Artifacts):

```js
db = await window.claude?.use?.('db');
if (!db) { status('Saving is not available in this view; tell the assistant your picks in the chat.'); return; }
db.doc('deploy/choice').onSnapshot(s => { saved = s.exists ? s.data().picked.filter(id => ALL.includes(id)) : []; if (!picked.size) saved.forEach(id => picked.add(id)); sync(); });
save.onclick = () => db.doc('deploy/choice').set({ picked: ALL.filter(id => picked.has(id)), savedAt: localTime() });
```

Filter saved ids against the ids the page knows (`ALL`), so a stale id from an older version of the page cannot
reach the build list.

## Checks on the page itself

Run before sending the link: at 390 px and at desktop width, light and dark: no sideways scroll, no clipped text in
the mocks, every image loads, "Tick the recommended" ticks exactly the `rec` items, saving works (or the fallback
text shows). `scripts/measure.js` gives the numbers. The page is an artifact the owner reads on a phone: it gets
the same polish as the product.
