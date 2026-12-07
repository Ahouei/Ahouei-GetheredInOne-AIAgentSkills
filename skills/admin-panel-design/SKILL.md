---
name: admin-panel-design
description: >
  Layout and interaction patterns for an internal admin panel/dashboard: dense
  table-first views with a search/filter bar instead of card grids, a
  draft-review-publish workflow for any admin-authored content that reaches real
  users, an audit log as a first-class screen (not an afterthought), and a
  live-editable settings screen for operational knobs (rate limits, cost caps, model
  routing) instead of env-var-only config that needs a redeploy to change. Use
  whenever building or reviewing an admin dashboard, an internal ops/moderation tool,
  a content-management screen for staff, or a settings/config panel meant for
  operators rather than end users — even if the user just says "add an admin page" or
  "build a dashboard for managing X." This is the companion to app-ui-ux-patterns
  (which covers the main end-user-facing app) — admin surfaces optimize for a
  different thing: operator speed and auditability, not onboarding-friendliness.
  Grounded in a real shipped implementation — see references/leitneria-example.md.
---

# Admin panel / internal dashboard design

An admin panel is used by a small number of trusted, repeat operators who already
know what they're doing — not by first-time users who need friendly onboarding. This
completely changes the right design defaults from a consumer app: density beats
whitespace, tables beat cards, keyboard-friendly filtering beats a beautiful empty
state, and "can I see exactly what happened and who did it" matters more than visual
polish. Optimizing an admin panel like a consumer product (big cards, generous
padding, minimal information density) makes the operator's actual job — scanning many
records fast, finding the one that matters, acting on it — slower, not better.

## 1. Tables, not card grids, for anything an operator scans repeatedly

A list of users, orders, logs, or any record set an operator needs to scan, sort, or
compare — put it in a real table: one row per record, columns for the fields that
matter for triage (not every field the record has), sortable where it helps, with a
search/filter bar above it rather than making the operator scroll through
everything. A grid of cards is the right pattern for a small number of visually
distinct, individually-important items (a consumer app's deck list); it's the wrong
pattern for "here are 400 users, find the one with this email" — that's a table with
a search box, every time.

## 2. Admin-authored content that reaches real users needs a draft → review → publish
   pipeline, not direct writes

If an admin (or an AI acting on an admin's behalf) can create content that ends up
visible to real end users — a featured item, an official/curated dataset, a
system-wide announcement — don't let that content go live the instant it's created.
Give it an explicit staged lifecycle: **draft** (editable, not visible to anyone but
the admin), **review** (a preview of exactly what end users would see, ideally
rendered using the *same* rendering code path end users actually use — a separate
preview renderer can drift from reality), **publish** (an explicit, deliberate action
that makes it live, ideally logged with who published it and when). This buys you a
recovery window for the inevitable "wait, that's wrong" moment, and makes "who
published this and when" an answerable question later.

## 3. An audit log is a first-class screen, not a debugging afterthought

Every admin action that changes state — a setting changed, a user's status modified,
content published/removed, a permission granted — should write one row to an audit
table: who (the acting admin's real id, server-derived, never a display name that
could collide or a client-supplied value), what action, what record, when, and ideally
enough detail to reconstruct the change (old value → new value, not just "X was
edited"). Surface this as its own real screen in the admin panel, searchable/
filterable by actor and by record — not something you only query directly from a
database when something's already gone wrong. The value of an audit log is almost
entirely in having it *before* you need it; retrofitting one after an incident
usually means the incident that would've most benefited from it isn't in the log.

## 4. Operational knobs should be live-editable in the panel, not env-var-only

Config that an operator plausibly needs to change in response to real-world
conditions — rate limits, cost caps, which backend/model/provider handles a given
workload, feature flags — belongs in a database-backed settings table editable from
the admin panel itself, taking effect immediately (or on the next request), not in an
environment variable that requires editing a deploy config and redeploying the whole
service to change. Reserve actual env vars for values that genuinely need to be fixed
at deploy time (secrets, infrastructure endpoints, feature-flag *defaults* that a
live-editable setting can still override). The test: "if this needs to change at
2am because something's on fire, does an operator need to touch a redeploy pipeline,
or can they just edit a field in the panel?" — anything where the honest answer is
"redeploy" is a candidate to move into live-editable settings.

Sanitize every admin-editable settings write server-side (bound numeric ranges,
whitelist allowed enum values, reject malformed shapes) exactly as carefully as you'd
validate end-user input — an admin panel is still a network-facing write path, and
"only admins can reach it" is a much weaker guarantee than "the value that gets
stored is actually valid," especially once more than one person has admin access.

## 5. Every admin route re-verifies identity server-side (see saas-auth-security-baseline)

This is covered in depth in the `saas-auth-security-baseline` skill, but it's worth
repeating in an admin-panel-specific context: the admin panel's own backend routes
must re-check the caller's admin/role status against the real database on every
request, never trust a cached claim from a token — otherwise revoking someone's admin
access doesn't actually take effect until their session naturally expires, which
defeats the point of revoking it. If you're building both the admin UI and its
backend together, this is worth setting up as a shared middleware/guard applied to
every admin route from the start, rather than remembering to add the check to each
route individually as you build them.

## Worked example

See `references/leitneria-example.md` for the real Content Studio (draft → review →
publish for AI-generated content), the audit log screen, and the live-editable AI
config/rate-limit settings this pattern was extracted from.
