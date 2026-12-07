# Worked example: Leitneria (Ahouei-FlashCards) admin panel

A real, shipped internal admin panel (`admin.html`, single-file, separate from the
main app) for a flashcard SaaS: user management, AI cost dashboards, and a content
publishing pipeline. Backend: `worker/src/admin.js`.

## Tables for record lists, not cards

```js
const body = rows.length
  ? `<div class="tbl-wrap"><table><thead><tr><th>User</th><th>Calls</th><th>Cost</th></tr></thead>
       <tbody>${rows.map(r => `<tr><td>${esc(r.user)}</td><td>${r.calls}</td><td>$${r.cost}</td></tr>`).join('')}</tbody>
     </table></div>`
  : emptyState;
```
Every operator-facing record list in this admin panel — users, invoices, AI-cost
top-spenders, model config, the audit log — renders as a real `<table>` inside a
scrollable wrapper (`.tbl-wrap`), never as a card grid. Consistently reused table
styling (`mdl-tbl` for the model-config table, etc.) rather than a bespoke layout per
screen.

## Content Studio: draft → review → publish, not direct writes

```js
// admin.js — sections labeled explicitly by lifecycle stage in the UI copy:
studio: { title: 'Content Studio', sub: 'Generate flashcards with AI → review → publish' }
```
An admin generates a batch of AI card content, which lands in a **draft** state —
editable, with a per-card "✨ Refine" action for a targeted AI rewrite of just one
card without discarding the rest of the batch. The admin then reviews the draft using
the actual review grid (rendering the same card shape the real app would show a
user), and only an explicit publish action writes it to the live, shared dataset —
`studioCreateDeck`/`studioSaveDeck` with an `audience: 'admin' | 'all' | 'selected'`
field controlling exactly who the published content becomes visible to. A separate
migration/verification pass (see the `pwa-to-play-store-packaging`-adjacent workflow
in this same project's history) proved, before any real publish, that the
publish→clone pipeline loses zero data end to end — the kind of check worth doing
once, directly, before trusting a publish pipeline with real content at scale.

## Audit log as its own real screen

```js
audit: { title: 'Audit log', sub: 'Every moderation & settings action' }
```
A dedicated admin-panel section, not just a database table someone queries manually
after something goes wrong — every admin action that changes state (a setting edit, a
user status change, a content moderation action) writes a row here, with the acting
admin's real (server-derived) id, never a display name or client-supplied value.

## Live-editable operational settings, not env-var-only

```js
// admin-editable, DB-backed (app_settings table), takes effect without a redeploy:
ai_config   // per-area provider/model routing, including failover chains
ai_models   // per-model RPM overrides (e.g. raise/lower a specific model's rate limit)
```
Sanitized server-side before write (`sanitizeAiConfig()`, `sanitizeModels()` in
`admin.js`) — bounded numeric ranges, whitelisted provider/model values, malformed
shapes rejected — with the same rigor as any end-user-facing input validation, since
this is still a network-facing write path even though only admins can reach it.
Contrast with the genuinely env-var-only config in this same project (things like
`AI_MONTHLY_CAP_USD`, `AUTH_RATE_LOGIN`) — those are the ones that plausibly need a
human to consciously reconsider a real dollar/security tradeoff before changing, a
reasonable line to draw between "operators tune this live" and "this needs a deploy
and a deliberate decision."

## Admin identity re-check, applied uniformly

Every admin route in `admin.js` re-derives the caller's `is_admin`/`is_super` status
from a fresh database read scoped to the session-derived user id — see
`saas-auth-security-baseline`'s reference file for the exact code pattern, reused
identically across every admin route in this panel rather than only on the routes
someone remembered to protect.
