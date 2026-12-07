# callback_data grammar, screens and strings

## A grammar, documented as a table

Keep a table like this in the README and update it with every new button. Short kinds, short ids, colons:

| data | does |
| --- | --- |
| `h` | home |
| `t:<item>` | open one item (trip, project, order…) |
| `e:<item>:<from>` | a list, paged from offset `<from>` |
| `d:<item>:<day>` | one day: a date `2026-12-07`, or an offset from today |
| `pv:<item>:<poll>:<option>` | vote; a second tap takes the vote back |
| `s:<draft>`, `c:<draft>` | save or cancel a draft |
| `wc:<item>:<transfer>`, `wr:…` | confirm / reject a payment |
| `l:<fa\|en>` | set the chat's language |
| `lg:<login>:<nn\|x>` | sign-in card: a picked number, or "not me" |
| `sg:<tgUser>:<y\|n>` | owner approves / declines an account request |
| `<kind>:…:n` | suffix: send as a new message instead of editing this one |

Budget: with 13-character ids, `pd:<trip>:<from>:<to>:<amount>` is about 50 bytes. Measure the longest real
combination in a test (`Buffer.byteLength(data, 'utf8') <= 64`). Never put free text in callback_data: a
Persian word costs 2 bytes a letter and an emoji 4.

## The router

```ts
async function onCallback(env, q) {
  const answer = (text, alert = false) => call(env, 'answerCallbackQuery', { callback_query_id: q.id, text, show_alert: alert });
  const [kind, ...rest] = (q.data ?? '').split(':');
  try {
    if (NAV.has(kind)) return void await navigate(env, q, kind, rest, answer);   // read-only screens, edited in place
    if (kind === 's' || kind === 'c') return void await draftPress(env, q, kind, rest[0], answer);
    // … one branch per kind; unknown kinds fall through
    await answer(W(langOf(q)).expired, true);
  } catch (e) { console.error('tg callback', e); await answer(W(langOf(q)).failed, true); }
}
```

Every branch re-derives permission from the presser (`q.from.id`), not from who the message was sent to: in a
group, anyone can press any button. Rows that a press changes are guarded by a status in the `WHERE` clause
(`UPDATE drafts SET status = 'saved' WHERE id = ? AND status = 'open'`), and a write that creates a record uses an
idempotency key derived from the message (`tg:<draft>`), so a double tap or a Telegram retry saves once.

## Screens as data

A screen is `{ blocks: Block[], kb: Btn[][] }` with blocks like `{h}`, `{p}`, `{ul}`, `{note}`, `{more, blocks}`
(a folding section), `{table}`. One renderer writes HTML for an ordinary message (`parse_mode: 'HTML'`, a folding
section becomes `<blockquote expandable>`); another can write a richer format where the API supports it. A message
keeps its kind for life: edit it the way it was sent.

`Btn = { text, go?, url?, copy?, style?, icon? }`. The keyboard builder:
- cuts button text to 64 characters;
- with decoration on: `icon_custom_emoji_id` from the map and `style`; off: the plain emoji in front of the text;
- exactly one of `url`, `copy_text`, `callback_data` per button;
- at most one `primary` button per screen.

A private-chat "hub": `/start` sends one message; every press edits that message in place, with a way back on
each screen. Commands without arguments (`/today`, `/balance`) act on the item under way, else the last opened.

## Strings

```ts
const T = {
  fa: { badCode: 'این کد درست نیست یا تموم شده.', linked: (name: string) => `وصل شدی، ${escapeHtml(name)}` },
  en: { badCode: 'This code is wrong or has expired.', linked: (name: string) => `Connected, ${escapeHtml(name)}` },
};
type Words = typeof T.fa;                    // the second language must have every key of the first
const W = (lang: 'fa' | 'en'): Words => (lang === 'en' ? T.en : T.fa) as Words;
```

- The chat's language: a per-chat setting (`/lang`), else the linked account's, else Telegram's `language_code`.
- For right-to-left languages in ordinary messages, start each line with a right-to-left mark (U+200F) so a
  line that begins with a Latin word or a number still lays out right to left.
- Set the bot profile from code (commands per scope and language, menu button, descriptions, privacy and inline
  settings), so BotFather holds only the bot's name, token and picture. Apply one changed piece per cron run and
  stop at the first refusal; a profile rewritten in a burst can get the bot rate-limited.

## Icons

```ts
export const EMO = { check: ['<custom-emoji-id>', '✅'], cross: ['<custom-emoji-id>', '❌'], back: ['<id>', '↩️'] } as const;
export const em = (k: keyof typeof EMO) => `<tg-emoji emoji-id="${EMO[k][0]}">${EMO[k][1]}</tg-emoji>`;
```

Custom emoji ids come from a catalog you trust; the plain emoji inside the tag is what clients without them show.
A lint-style test: no emoji code points inside the strings tables' button labels.
