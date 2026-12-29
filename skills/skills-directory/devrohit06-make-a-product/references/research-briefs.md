# Research agent briefs

Fill in `{IDEA}` (a 3–6 sentence description of the product), `{BUYER}`, `{FOUNDER_REGION}`, `{DATE}` and `{COMPETITORS}`. Always add: *"Today is {DATE}. Use WebSearch/WebFetch, prefer sources from the last 12–18 months, return a structured report under ~1200–1500 words with source URLs, and mark anything vendor-sourced or unverified."*

## 1. Competitive landscape
Research the competitive landscape for: {IDEA}. The MVP targets {BUYER}. Cover:
1. Incumbents and exactly what they offer for this use case. Note which of them already ship each of the product's key features (list the features).
2. Newer AI-native startups (last 2 years, YC companies), with URLs.
3. Pricing models and price points.
4. Market signals: public adopters, surveys, market size.
5. Gaps: what is really different here vs already shipped. Be blunt.

Include a comparison table.

## 2. Technical building blocks
Research the building blocks for: {IDEA}. The proposed architecture is {ARCH_SUMMARY}. For each major component:
- compare vendors on startup time, limits, pricing per unit, security controls and failure modes
- say whether the proposed abstraction is right, and if not, what to use instead
- give the practical limits

Then give a recommended MVP stack with a cost estimate per unit, and rank the hard engineering problems.

## 3. Legal, compliance and trust
Research the legal, compliance and user-trust issues for: {IDEA}. The founder is in {FOUNDER_REGION}; customers and users are in {MARKETS}. Cover:
- sector-specific regulation (e.g. the EU AI Act risk class)
- data protection laws (GDPR, India's DPDP Act, US state laws), with effective dates and any delays
- platform and vendor terms (resale, data retention, model licences)
- evidence on user trust, and best practices
- a concrete MVP compliance checklist

Flag uncertainty. This is research, not legal advice.

## 4. Integrity, abuse and fairness
Research how users will cheat, abuse or game: {IDEA}. Cover:
- the current tools and tactics, with their scale
- which controls work and which don't, and the friction each adds for users
- signals that are uniquely detectable given this product's architecture
- design-level mitigations
- fairness issues (unequal resources, outages, nondeterminism)
- a recommended layered, low-friction design, and what reviewers or operators should see

## 5. Traction check (Phase 3)
Investigate whether these companies have real traction: {COMPETITORS} (give URLs and what they do). For each:
- funding beyond the accelerator
- named customers, and whether they are real
- team size and hiring; founder posts
- product activity (changelog, launch posts, Show HN, Product Hunt reception)
- pivots (YC slug redirects, Wayback snapshots)
- traffic and social signals

Give a verdict: strong / some / little / no evidence. List other close competitors you find. Be sceptical and separate hard evidence from marketing.

## 6. Forum pain points (Phase 3)
Mine forums and review sites for complaints and unmet needs about {CATEGORY} products ({PRODUCTS}):
- Reddit (relevant subs), HN through hn.algolia.com, Blind, G2, Capterra, Trustpilot, practitioners' blogs.

Split the findings by user type. For each pain, give its frequency and 1–3 short quotes with URLs. Add a regional angle if relevant. End with the top 5 unmet needs ranked by evidence strength, and which ones a new {PRODUCT_TYPE} could credibly own. If a source is blocked, say so and use proxies.

## 7. Independent consistency review (Phase 7)
You are reviewing these documents for internal consistency. **Do not edit any files.** Files: {LIST}. Find:
1. Contradictions: numbers, thresholds, defaults, names, states, enum values, behaviours.
2. Things referenced in one doc but missing from another: tables, jobs, events, states, requirement IDs.
3. Untestable, ambiguous or mutually impossible requirements.
4. The top ~15 missing edge cases per module.

For each: the file and section or ID, the exact conflicting values, and a suggested fix. Skip style nitpicks. Under ~1000 words.
