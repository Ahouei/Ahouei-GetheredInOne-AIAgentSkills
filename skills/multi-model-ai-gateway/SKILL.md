---
name: multi-model-ai-gateway
description: Design or review a Cloudflare Worker (or similar edge-function) endpoint that calls an LLM on behalf of an app — provider/model dispatch, caching, cost control, and output validation. Use whenever building or reviewing an AI-backed API endpoint, adding a second/third LLM vendor to an existing integration, designing a cache layer in front of an AI call, adding retry/failover for AI provider outages, tuning token budgets or rate limits for an LLM feature, or debugging a stale/wrong cached AI response after a model switch. Trigger even on "add another AI provider," "make this AI call cheaper," "the cache is serving an old answer," or "add a fallback model." Grounded in two real production Cloudflare Worker AI gateways that independently converged on the same core patterns — see `references/patterns.md` for the worked code.
---

# Multi-model AI gateway design

An AI-backed endpoint that will be called many times, by many users, against a paid
API, is a different design problem than "call the LLM and return the answer." Two
independently-built Cloudflare Worker gateways — a flashcard app's grammar/dictionary
AI and a calorie tracker's food-estimation AI — arrived at the same shape almost by
convergent evolution, then diverged on details worth learning from both sides. This
skill distills what worked, what broke in production, and the concrete fixes, so you
don't have to rediscover them one incident at a time.

Read `references/patterns.md` for the actual code these patterns came from (cache-key
construction, provider dispatch tables, the corrective-retry loop, etc.) — pull it up
whenever you're implementing rather than just deciding. This file is the map of
*when* each pattern matters and *why*; the reference file is what to actually write.

## The shape of the problem

Every AI gateway endpoint answers the same five questions, in the same order, on
every request:

1. **Have we already answered this?** (cache lookup)
2. **Are we allowed to answer it right now?** (rate limit / spend cap)
3. **Which provider and model should answer it?** (dispatch)
4. **Did the model actually give us something usable?** (validation)
5. **Is what we're about to store/return trustworthy enough to persist?** (cache write gate)

Skipping any one of these is how a gateway ships fine in testing and then either
bleeds money, breaks under one vendor's outage, or gets stuck permanently serving a
garbled reply. Work through all five deliberately — don't just wire up a `fetch()` to
the vendor and call it done.

## 1. Cache key: include the model, or accept the consequences

The cache key is usually built from the normalized user input (`trim().toLowerCase()`,
collapse whitespace — do this; it turns "banana " and "Banana" into one cache row
instead of two paid calls). The question that actually matters is: **does the key
also include which provider/model produced the answer?**

- **Include it** (`hash(task | provider | model | normalized_input | params)`) and an
  admin switching models gets a clean cache split — new model, new cache, no risk of
  serving stale content under a new model's name. This is the only choice that's
  *correct by construction* rather than correct by accident.
- **Omit it** (key on input alone) and the cache becomes shared across whatever model
  produced any given row — simpler, and fine if you're not expecting to change models
  often, but it means a vendor migration doesn't actually take effect for previously-
  seen inputs until each one is individually evicted or expires. If you go this route,
  do it knowingly, not by default — and keep a `model` column for audit even if it
  isn't part of the key.

Either is a legitimate choice. What isn't legitimate is not noticing you made it,
then getting confused later about why "the new model" is still returning old answers.

## 2. Layer the cache: hot (KV) in front of durable (D1/SQL)

Two tiers, not one:

- **Hot layer** (KV or equivalent low-latency store), short-to-medium TTL, checked
  first, skips the database entirely on a hit.
- **Durable layer** (D1/Postgres/whatever your real database is), the source of
  truth, longer-lived, queried on hot-cache miss, and — critically — **back-fills the
  hot cache on its own hit** so the second identical request in a burst also skips the
  database.

Both gateways in the reference implementations independently landed on exactly this
split. Treat the hot layer as a pure read-through optimization: it should never be
the only place an answer lives, and any admin edit to the underlying data (e.g. a
moderator correcting a cached food's nutrition) must evict the hot-cache entry
immediately, not wait out the TTL — a stale hot-cache entry surviving an edit is a
real, reported bug class, not a hypothetical.

## 3. Validate the model's output before you trust it — and decide what to do about failure

LLMs asked for strict JSON occasionally don't deliver it: markdown fences around the
JSON, a truncated object (usually a `max_tokens` problem, not a formatting one), a
field with the wrong type, a business-invariant violation (e.g. a "sugar" value
exceeding "carbs" in a nutrition payload). Handle these as three different problems:

- **Recoverable formatting noise** (code fences, leading/trailing prose) — strip it
  mechanically before `JSON.parse`, don't retry a call over this.
- **Structural failure** (missing required field, wrong type, unparseable) — this is
  worth **one bounded corrective retry**: re-send the same request with a short
  appended message telling the model its previous reply didn't parse and to reply
  with strict JSON only, appended (not prepended) so it's the most recent instruction
  in context. One retry catches the large majority of one-off slips; don't loop
  indefinitely — a model that fails twice in a row on the same prompt usually isn't
  going to succeed on a third identical attempt, and you're now paying 3x for one
  answer.
- **Soft business-rule violations** that don't make the data useless (a numeric field
  slightly out of a sane range) — clamp/repair in code rather than discarding an
  otherwise-good, already-paid-for response over one field.

Don't retry on provider-level errors (401/403/404, a malformed request) — those will
fail identically every time; that budget is better spent on the *next* candidate in
your failover chain (see below) or surfaced as an error immediately.

If the endpoint isn't JSON-mode (free-text summarization, chat replies, translation),
"validation" just means a sane non-empty-output check (not blank, not obviously
truncated mid-sentence) rather than a parse/shape check — same principle, lighter bar.

## 4. Provider dispatch: normalize the interface, plan for more than one vendor

Even if you start with one AI vendor, design the call site as `callProvider(provider,
model, prompt, opts) -> {text, tokensIn, tokensOut}` from day one. Every vendor you'll
plausibly add (Anthropic, Gemini, DeepSeek, xAI, OpenAI, ...) can be normalized to
that shape, and several of the OpenAI-compatible ones (DeepSeek, xAI, OpenAI itself)
share enough of their request/response shape that one parameterized function can
serve all three — the only per-vendor differences worth branching on are things like
the request body's token-limit field name (`max_tokens` vs `max_completion_tokens` —
some newer "reasoning" models reject the old name outright) and whether "thinking" /
reasoning tokens need to be explicitly capped or disabled so they don't eat the whole
output budget on a model that defaults to using them.

**Two reasons this pays off even for a single-vendor app:**

- **Failover.** When a provider has an outage or your shared API key hits its own
  rate limit, the request doesn't have to fail — it can retry against the next
  candidate in an ordered list (env default is always the final, always-present
  fallback). A cache hit on *any* candidate in the chain should short-circuit the
  whole loop; don't keep trying candidates once you already have an answer.
- **Cost/quality tuning per task, not just per app.** A single app usually has more
  than one *kind* of AI call under the hood — bulk content generation, free-text
  enrichment, a deterministic lookup, a chat-style coach — and they don't need the
  same model. Resolve `{provider, model}` per logical task/feature/area (whatever
  granularity fits — even 2 buckets like "structured extraction" vs "open-ended
  generation" is enough to stop one workload's model choice from silently governing
  an unrelated one). Make this resolution admin-configurable at runtime (a settings
  row read on each request, itself worth hot-caching with a short TTL since it's read
  on literally every call) rather than an env var requiring a redeploy — the whole
  point of decoupling dispatch from the prompt is being able to swap models without
  shipping code.

## 5. Token budget: tier it by model cost, don't use one flat number

A flat `max_tokens` for every model either wastes money on cheap models (giving them
room they don't need) or truncates expensive ones' replies mid-JSON (a real, reported
failure mode — a multi-variant JSON response getting cut off exactly because the
limit was tuned for a cheaper model). Tier the ceiling by the model's own output
price: generous on cheap models, tighter on premium ones. If a request is failing
with a truncated/empty body specifically on a "reasoning" model, check whether
reasoning/thinking tokens are silently consuming the budget before any visible output
token is produced — some vendors need reasoning either explicitly bounded or disabled
for a fast, cheap structured-output task.

## 6. Cost isn't just token budget — cap it explicitly

Rate limiting (per-user or per-IP, a simple fixed-window counter in KV is enough) stops
abuse, but it doesn't bound total spend — a legitimate high-volume user under the rate
limit can still run up a real bill. If the feature costs meaningful money per call, add
an explicit spend cap: sum actual `$` cost from a usage-log table since some rolling
window (e.g. calendar month) per user, checked *before* the paid call, short-circuiting
the whole request (not per-candidate — going over budget isn't something failover
should route around). Log usage — tokens in/out, estimated cost, cache hit/miss — on
*every* request including cache hits (cost `$0`), so you can actually answer "what is
this costing us" later instead of guessing. Give admins/operators a documented bypass
if that's appropriate for your product (support staff testing a feature shouldn't be
rate-limited the same as end users) but make it an explicit, auditable toggle, not an
accident of privilege.

## 7. Don't cache garbage

Before writing a response to your durable cache, sanity-check it's actually usable —
for a JSON-mode endpoint, confirm it contains at least a parseable `{...}` object
before persisting. A single malformed or truncated reply getting cached for days and
replayed verbatim to every subsequent identical request is a real bug class (worse
than a one-off failure, because it's now the *permanent* answer). This is a different
gate from output validation (step 3) — validation decides whether to retry or repair;
this gate decides whether the (possibly retried, possibly repaired) result is trusted
enough to *persist*, since persisting is a much bigger blast radius than returning it
once.

## Where the prompt itself lives

Not this skill's main focus, but worth deciding deliberately: the prompt/instruction
text can live server-side (in the Worker, versioned with the rest of the gateway code,
one place to tune) or client-side (in the calling app, closer to whoever's iterating
on prompt quality, keeping the gateway itself prompt-agnostic and reusable across
different prompt libraries). Either is defensible; server-side prompts benefit more
from the corrective-retry pattern in step 3 since the gateway can see and react to the
JSON contract it's enforcing, while client-side prompts push that responsibility back
to the caller. Match this to who actually owns prompt quality in your team, not to
where it's more convenient to code.

## Quick self-check before shipping

- [ ] Cache key: does it include model/provider, and was that a deliberate choice?
- [ ] Two-tier cache (hot + durable), with the hot layer evicted on any underlying edit?
- [ ] JSON validation with exactly one bounded corrective retry, not zero and not a loop?
- [ ] Provider dispatch normalized enough that adding a second vendor is a config
      change, not a rewrite?
- [ ] Token budget tiered by model cost, not a single flat number?
- [ ] An explicit spend cap in addition to a rate limit, if the call costs real money?
- [ ] A "don't persist garbage" gate on the cache-write path, separate from validation?

See `references/patterns.md` for the concrete code these came from.
