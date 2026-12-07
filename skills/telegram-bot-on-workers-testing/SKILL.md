---
name: telegram-bot-on-workers-testing
description: "Builds and tests a Telegram bot that runs as a webhook on a Cloudflare Worker without touching Telegram: a mock mode that records every Bot API call to an outbox, a contract checker for Bot API limits (callback_data 64 bytes, text 4096, HTML escaping, button rules), webhook secret checks, compact callback_data routing, per-language strings, safe linking of Telegram users to site accounts, rate limits and token hygiene. Use when writing, testing or reviewing a Telegram bot, webhook, inline keyboard, callback router or bot sign-in."
---

# Telegram bot on Workers: build it so it can be tested offline

Learned on a production Cloudflare Workers + D1 app (for example, a trip-expenses app with a group-chat bot).
The bot had no library: plain `fetch` to the Bot API, one webhook route, every screen an edited message.
Everything below exists because a test caught it or because production broke without it.

## The non-obvious parts first

- **The mock accepts anything; Telegram does not.** A mock that returns `{ok:true}` lets a retired parameter,
  a 65-byte `callback_data` or a bare `<` through. Add a contract check over everything the mock recorded,
  run as the last section of the API test. `scripts/tg_contract_check.cjs` is a generic version.
- **One way out.** Every Bot API request goes through one `call()` function. That function is where the mock
  switch, the outbox log, retries, flood waits and "chat moved" handling live. A second `fetch` to Telegram
  anywhere else escapes all of it.
- **In mock mode, await the work.** In production the webhook answers 200 at once and does the work in
  `ctx.waitUntil()`. In mock mode await it, so a test can read the outbox right after posting the update.
- **Read Telegram's documented `parameters`, never its error wording**: `retry_after` (flood wait) and
  `migrate_to_chat_id` (a group became a supergroup) decide what happens next. The description is for the log.
- **An unknown outcome is not a failure.** Timeout, dropped connection or 5xx after a `send*` may have
  delivered the message. Never repeat a send blindly; repeat only idempotent calls (`get*`, `set*`, `edit*`,
  `answer*`, `delete*`, `sendChatAction`), once.

## Core rules

1. **Mock switch by env var** (`TELEGRAM_MOCK=1` via `wrangler dev --var TELEGRAM_MOCK:1`). In mock mode
   `call()` never uses the token, writes `{at, method, chat_id, body, ok, error}` to an outbox table, and returns a
   plausible fake result (`message_id` counter for sends, `true` for the rest). See `references/mock-outbox.md`.
2. **Scripted answers for failure paths.** A test-only endpoint (refused unless mock mode is on) takes a queue of
   answers Telegram "will give": `{method?, chat?, status, body}` or `{network: true}`. That is how flood waits,
   403 "bot was blocked", "message is not modified" and supergroup migration get tested.
3. **Webhook secret.** `setWebhook` with a random `secret_token` of 32+ characters (`A-Z a-z 0-9 _ -` only).
   Store it server-side; on every update compare `X-Telegram-Bot-Api-Secret-Token` in constant time and answer
   403 on mismatch. Ask only for the update types you handle (`allowed_updates`).
4. **Each `update_id` once.** `INSERT OR IGNORE` into an updates table; if no row changed, answer 200 and stop.
   Telegram retries a webhook that was slow or failed, and a retried "save" must not save twice.
5. **callback_data is a tiny grammar**: `<kind>[:<arg>…]` with short ids, e.g. `t:<trip>`, `e:<trip>:<from>`,
   `pv:<trip>:<poll>:<option>`. Always far below 64 bytes in UTF-8 (count bytes, not characters: Persian text is
   2 bytes a letter). Never put names, text or JSON in it. Route with `const [kind, ...rest] = data.split(':')`.
   Re-check every argument on the press: who pressed, may they open that trip, does the row still exist.
   Details in `references/callbacks-and-screens.md`.
6. **Answer every callback query** (`answerCallbackQuery`, text 200 characters at most), or the button spins.
7. **One strings table per language** (`T.fa`, `T.en`), same keys in both; functions for strings with values,
   escaping every value that came from a person or the database. Buttons carry an `icon` key from one constant
   map (`EMO = { check: [customEmojiId, '✅'], … }`), never an emoji typed into the text: one place decides
   whether it renders as a custom emoji (needs the bot owner's Premium) or a plain one.
8. **HTML parse mode only**, built by code that escapes `& < >` in every value. Legacy Markdown cannot escape
   everything and MarkdownV2 needs a backslash before 18 characters; HTML needs three.
9. **Access helpers, used everywhere** (names from the real app, adapt them):
   - `myTrips(tgId)`: what this person may list, through the site account(s) they are linked to.
   - `opened(tgId, tripId)`: may this person view that item here; same rule as the web app's access check.
   - `linked(tgId, tripId)`: the person is a known participant; required for anything that writes or shows
     their own money (a balance, a vote, an expense). Never let a viewer-only path reach a write.
10. **Token hygiene.** The token lives encrypted in the database (entered by the owner in the admin panel,
    write-only, last 4 characters shown) or as a Worker secret. Never return it from an API, never log a
    request URL (it contains the token), never print it in a test or a report. The contract checker refuses
    any recorded body that contains something shaped like a token.
11. **Mask chat ids in anything a person reads** (reports, PR text, logs pasted into chat): `-100•••890`.
    The outbox keeps full ids for the tests; summaries do not.
12. **Rate-limit every code-taking path** (wrong link codes per Telegram user, sign-in starts per IP,
    code creation per account), with a generic "wrong or expired code" answer.

## Linking a Telegram user to a site account

Never create an account from Telegram alone. The safe shapes (detail in `references/account-linking.md`):

- **Signed-in link:** the site issues a one-time code (short alphabet without look-alikes, 30-minute expiry,
  single use, compared in constant time); the person sends `/start <code>` or opens a `t.me/<bot>?start=<code>`
  deep link in a private chat. The code proves which account the Telegram user is.
- **Sign-in with Telegram from a signed-out browser:** `POST /auth/tg/start` needs a Turnstile (captcha) token,
  creates a 10-minute login row `{id, secret_hash, code}` and returns `{id, secret, code, url}`. The id travels in
  the deep link; the secret stays in the browser; the browser shows a two-digit code. The bot shows three
  numbers; picking the right one confirms. That pick stops a forwarded link from letting a stranger's browser in.
  The browser polls with its secret and gets the session cookie exactly once.
- **Which account opens:** the linked one; else the single ordinary account the bot already knows this person as;
  else a new account only with a site invite code, a trip join link (guest level), or the owner's explicit yes
  (a pending request with approve/decline buttons, capped in number). Owner and admin accounts never open by
  inference: they connect Telegram from their settings first.
- Every state change is one conditional `UPDATE … WHERE status = 'new' … RETURNING *`, so two fast taps
  cannot both succeed. Every link, unlink, approve and decline writes an audit row.

## Procedure: adding or changing a bot feature

1. Write the screen as data (blocks + button rows), strings in both language tables, icons from the map.
2. Give each new button a short `kind` and add it to the router and to the callback table in your README.
3. In the API test, drive it through the webhook only: post updates with the secret header, read the outbox,
   assert on method, chat and body. Test the stranger (not linked), the viewer, the wrong trip, the second tap,
   an expired row, a refused send (scripted answer) and the other language.
4. Run the whole API test with the mock on, then the contract section over every outbox row of that run.
5. Rebuild the contract from the official Bot API reference when the API version changes or the bot starts
   calling a new method, and read the diff.
6. Deploy; check production read-only (webhook info, the panel's health line, the last outbox rows). Real
   Telegram is the one thing the tests cannot prove: say so in the report.

## The contract checker (`scripts/tg_contract_check.cjs`)

Dependency-free Node. Input: a JSON array of `{id?, method, body}` (body may be the raw JSON string of an
outbox row). Optional `--contract file.json` with `{methods: {name: {param: {req}}}}` built from the official
reference; otherwise a built-in table of core methods. `--json` for machine output. Exit 1 on any error.

It refuses: unknown methods; unknown (retired or guessed) and missing required parameters; `chat_id` missing on a
send; an edit with neither `chat_id`+`message_id` nor `inline_message_id`; HTML with an unsupported tag, an
unbalanced tag, `<a>` without `href`, a bare `<` or `&`; MarkdownV2 with unescaped `. - + = # { } !`; text over
4096 or caption over 1024 characters after parsing, or empty; a button with zero or two action fields, empty
text, an unknown field or style, `callback_data` outside 1-64 bytes, a non-http(s)/tg URL, `copy_text` over 256;
`answerCallbackQuery` text over 200; commands not matching `^[a-z0-9_]{1,32}$`, descriptions outside 1-256,
more than 100 commands; bot description over 512 / short description over 120; a non-https webhook or a bad
`secret_token`; any body containing a token-shaped string. It warns on rows wider than 8 buttons, keyboards over
100 buttons, and a webhook without (or with a short) secret.

```bash
node scripts/tg_contract_check.cjs --self-test                      # bundled samples: 5 pass, 12 fail, 1 warns, token case fails
node scripts/tg_contract_check.cjs scripts/sample-calls.json        # the same samples as a report (exit 1)
node scripts/tg_contract_check.cjs outbox.json --contract tg-contract.json --json
```

In the test suite, require it and call `check(contract, method, body)` per outbox row; also assert that the
checker itself refuses known-bad bodies, so a broken checker cannot pass silently.

## Pitfalls that really happened

- **A retired parameter passed every test.** `disable_web_page_preview` was replaced by
  `link_preview_options`; the mock accepted the old one. Why it matters: Telegram ignores or refuses it, and only
  the contract check noticed.
- **Supergroup migration lost the chat.** A group turned into a supergroup gets a new id; sends to the old id
  fail with `migrate_to_chat_id`. Move every row keyed by the old chat id (link, language, drafts) and resend.
- **Retrying a timed-out send doubled messages.** The first attempt had arrived. Only idempotent calls retry.
- **"message is not modified"** on an edit is success: the screen already shows that. Treat it as done.
- **A 403 from a private chat** means the person blocked the bot: mark the link `blocked_at`, fall back to email
  for reminders, clear the mark when they write again. A 403 "kicked" in a group: mark the group gone, keep the
  link, stop announcing there.
- **Custom emoji need the bot owner's Premium.** When Telegram refuses a decorated message with a definite 400,
  resend one step plainer and remember the refusal; never downgrade on a flood wait or an unknown outcome.
- **Balances leaked in groups.** Anything personal in a group goes as an ephemeral reply or a callback alert to
  the presser only, never as a group message.
- **Clock-dependent bot tests failed at night** (a trip "under way today" changed meaning after midnight UTC).
  Pin dates relative to now and run the suite on a fresh local database, not one a crashed run left behind.

## Before calling it done

- [ ] Every Bot API request goes through `call()`; grep shows no other `api.telegram.org` fetch.
- [ ] Webhook: secret checked in constant time, 403 on mismatch, `update_id` deduplicated, 200 at once.
- [ ] New buttons: `kind` in the router, under 64 bytes with the longest real ids, re-checked on press.
- [ ] New strings in both language tables; icons from the map; every interpolated value escaped.
- [ ] Writes go through `linked()`; lists through `myTrips()`; nothing shows another person's balance in a group.
- [ ] API test run with the mock on; contract section green over every outbox row of the run.
- [ ] No token, full chat id or request URL in logs, test output, PR text or the report.
- [ ] Report says what was not tested: real Telegram clients, real Premium rendering, real flood limits.
