# Mock outbox, scripted answers and test helpers

## Tables (D1 / SQLite)

```sql
CREATE TABLE tg_outbox (            -- every request and its outcome, mock or real
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL, method TEXT NOT NULL, chat_id TEXT,
  body TEXT NOT NULL,                -- JSON of the parameters; long strings cut short
  ok INTEGER NOT NULL, error TEXT);
CREATE INDEX tg_outbox_at ON tg_outbox(at);
CREATE TABLE tg_updates (update_id INTEGER PRIMARY KEY, at INTEGER NOT NULL);   -- de-duplication
CREATE TABLE tg_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, method TEXT, params TEXT,
  not_before INTEGER, tries INTEGER, created_at INTEGER);                        -- flood-wait parking
```

Keep the outbox in production too (prune after 7 days): it is the admin panel's "what did the bot send and what
did Telegram answer" view, and the health check reads it ("frozen" or "Unauthorized" since the last connect).
The token is never part of a row: it is in the URL, and the URL is never logged.

## The one `call()` (shape)

```ts
export async function call(env, method, params, opt = {}) {
  const tok = env.TELEGRAM_MOCK ? 'mock' : await botToken(env);    // never read the token in mock mode
  if (!tok) return null;
  let res;
  for (let n = 0; n < 3; n++) {
    res = await attempt(env, method, params, tok);                  // mock: scripted step or fake ok
    if (res.ok) break;
    if (res.migrateTo && params.chat_id != null) { await moveChat(env, params.chat_id, res.migrateTo); params = { ...params, chat_id: res.migrateTo }; continue; }
    if (res.retryAfter != null && res.retryAfter <= 5) { await sleep(res.retryAfter * 1000 + 100); continue; }
    if (res.unknown && /^(get|set|delete|answer|edit)[A-Z]|^sendChatAction$/.test(method) && n < 1) { await sleep(300); continue; }
    break;                                                          // a send with an unknown outcome is not repeated
  }
  if (!res.ok && /^edit/.test(method) && res.status === 400 && /not modified/i.test(res.description)) res = { ok: true, result: true };
  await logOutbox(env, method, params, res);                       // one row per request
  // longer flood wait on a send: park it in tg_queue; drained after each update and by the cron
  return res.ok ? res.result : null;
}

function readAnswer(status, j) {                                    // only documented fields decide
  if (j?.ok === true) return { ok: true, result: j.result };
  if (!j || typeof j.ok !== 'boolean' || status >= 500) return { ok: false, status, unknown: true, description: `http_${status}` };
  return { ok: false, status, description: String(j.description ?? ''),
    retryAfter: typeof j.parameters?.retry_after === 'number' ? j.parameters.retry_after : status === 429 ? 3 : undefined,
    migrateTo: j.parameters?.migrate_to_chat_id != null ? String(j.parameters.migrate_to_chat_id) : undefined };
}
```

Real requests use `AbortSignal.timeout(10_000)`; a thrown fetch becomes `{ unknown: true }`.

## Mock results

Return what the code reads next: `getMe` a bot object with a username; `send*` a `message_id` from a counter and
the `chat`; `editMessageText` the same `message_id`; `getFile` a `file_path`; everything else `true`. A mock that
returns the right shape keeps the code path identical to production.

## Scripted answers (test servers only)

`POST /api/tg/mock` with `[{method?, chat?, status, body} | {method?, network: true}]` stores a queue. `attempt()`
takes the first step whose `method`/`chat` match the request; with none it returns the fake ok. Refuse the
endpoint unless the mock switch is on. Examples worth a test each:

| scripted answer | what the code must do |
| --- | --- |
| `{status: 429, body: {ok:false, parameters:{retry_after:2}}}` | wait 2 s and send once more, one outbox row per attempt |
| `{status: 429, body: {ok:false, parameters:{retry_after:120}}}` | park the send in `tg_queue`; drain sends it later |
| `{status: 400, body: {ok:false, parameters:{migrate_to_chat_id:-100…}}}` | move every row of that chat, resend there |
| `{status: 403, body: {ok:false, description:'Forbidden: bot was blocked by the user'}}` | mark the link blocked |
| `{network: true}` on a send | log "unknown outcome, not repeated"; no second send |
| `{status: 400, …'message is not modified'}` on an edit | count as done |

Companion endpoints that help: `POST /api/tg/queue` (drain now) and one that runs the cron's profile step.

## Webhook handler (shape)

```ts
export async function webhook(env, req, ctx) {
  const hook = await storedHook(env);                    // { secret, url, bot } written by "connect"
  if (!hook) return json({ error: 'not_found' }, 404);
  if (!safeEqual(req.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '', hook.secret)) return json({ error: 'forbidden' }, 403);
  const u = await req.json().catch(() => null);
  if (!u || typeof u !== 'object') return json({ ok: true });
  if (typeof u.update_id === 'number') {
    const r = await env.DB.prepare('INSERT OR IGNORE INTO tg_updates (update_id, at) VALUES (?, ?)').bind(u.update_id, Date.now()).run();
    if (!r.meta.changes) return json({ ok: true });      // a retry of an update already handled
  }
  const work = handle(env, u, hook).catch(e => console.error('tg update', e)).then(() => drainQueue(env));
  if (env.TELEGRAM_MOCK) await work; else ctx.waitUntil(work);
  return json({ ok: true });
}
```

`safeEqual` compares lengths, then XORs every character; never `===` on a secret.

## Test helpers (Node, against `wrangler dev --var TELEGRAM_MOCK:1`)

```js
const SECRET = readSecretFromLocalD1();                  // the stored webhook secret = the one sent to setWebhook
let upd = (Date.now() % 1e8) * 10;
const hook = (u, secret = SECRET) => fetch(`${BASE}/api/tg/webhook`, { method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret },
  body: JSON.stringify({ update_id: ++upd, ...u }) }).then(r => r.status);
const msg = (chat, from, text) => ({ message: { message_id: upd + 1, from: { id: from, is_bot: false, first_name: 'T' },
  chat: chat < 0 ? { id: chat, type: 'supergroup', title: 'G' } : { id: chat, type: 'private' }, date: 1, text } });
const cb = (from, data, message) => ({ callback_query: { id: 'cb' + (++upd), from: { id: from, is_bot: false, first_name: 'T' }, message, data } });
let last = 0;
const sent = async () => {                               // what the bot sent since the last look
  const rows = (await admin.get('/admin/telegram/log')).log.filter(x => x.id > last).reverse();
  if (rows.length) last = Math.max(...rows.map(x => x.id));
  return rows.map(x => ({ ...x, b: JSON.parse(x.body) }));
};
```

Assertions worth having in every bot section: a wrong secret gets 403 and sends nothing; the same `update_id`
twice sends once; a stranger's press gets an alert and changes nothing; random chat and user ids per run (so a
previous run's rows cannot satisfy an assertion); the last section runs the contract check over every outbox row
written since the run started (`WHERE at >= T_START`) and asserts there were enough rows to mean something.
