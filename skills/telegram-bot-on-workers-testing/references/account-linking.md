# Linking Telegram users to site accounts, and signing in with Telegram

## Threats this design answers

- A forwarded deep link lets someone else confirm a login started in your browser (or yours in theirs).
- A bot that creates accounts for anyone who presses `/start` becomes an open sign-up that skips the captcha.
- A link code guessed or replayed links a stranger to someone's trip.
- An owner or admin account opened by inference ("this Telegram user once linked to that account").

## One-time link codes (signed-in person, private chat)

- The web app issues a code for the signed-in account: a few characters from an alphabet without look-alikes
  (no `0 O 1 I`), stored with an expiry (30 minutes) and the account and item it is for. Rate-limit issuing
  (e.g. 20 an hour per account).
- The person sends `/start <code>` (or opens `t.me/<bot>?start=<code>`) in a private chat. A group code only works
  in a group (`/link <code>`), a personal code only in a private chat; say which one is needed when the wrong
  place is used.
- Compare in constant time; delete or mark the code used in the same statement that links; on a wrong code,
  count an attempt for that Telegram user and answer a generic "wrong or expired" (8 wrong in 10 minutes: "try
  again later").
- After one successful link, the bot may follow the account onto the account's other items (same traveller
  identity), except where the person disconnected on purpose (keep an "off" row per item).

## Sign-in with Telegram (signed-out browser)

```
browser                              server                                  bot (private chat)
POST /auth/tg/start {turnstile} ──▶  captcha ok? rate ok? invite/join valid?
                                     row {id, sha256(secret), code: 10-99, mode, expires: +10 min}
◀── {id, secret, code, url=t.me/<bot>?start=login_<id>}
shows "pick 47 in Telegram"          /start login_<id> ──▶ claim: UPDATE … SET tg_user_id = ? WHERE id = ?
                                       AND status='new' AND expires_at > now AND (tg_user_id IS NULL OR = ?) RETURNING *
                                     ◀── card: [31] [47] [82]  [not me]   (callback lg:<id>:<nn>, lg:<id>:x)
                                     press ──▶ UPDATE … SET status='busy' WHERE id=? AND status='new' AND tg_user_id=? RETURNING *
                                               right number → decide the account (below); wrong → status 'no'
POST /auth/tg/poll {id, secret} ──▶  secret hash matches? status 'ok' → UPDATE … SET status='used' WHERE status='ok' RETURNING …
◀── Set-Cookie (once)                 later polls: "expired"
```

- The three numbers are derived from the row id, so the card is the same on every showing; the right one sits in
  a position that also comes from the id.
- The secret never leaves the browser and is stored hashed; the id alone is useless.
- Signed-in "connect Telegram" uses the same flow with `mode = 'link'` and needs no captcha.
- Telegram-only accounts get an address that can never receive mail (`tg-<id>@telegram.invalid`), never shown;
  the person may add a real email and password later. Refuse "disconnect Telegram" when it is the only way in.

## Which account a confirmed sign-in opens

1. The account this Telegram user is connected to.
2. Else the single ordinary (non-admin) account the bot already knows them as: connect it now and audit that.
   Two or more candidates, or an owner/admin account: refuse with "connect it from your settings first".
3. Else a new account (refused outright while registration is closed), only with:
   - a site invite code typed in the sign-in form (checked at start, a seat used only on confirmation),
   - a trip join link (a guest-level account that can come back),
   - or the site owner's yes: a pending request (one per Telegram user, a global cap such as 30 waiting),
     shown in the admin panel and as a card in the owner's alert chat with approve/decline buttons
     (`sg:<tgUser>:y|n`, only the owner may press). A decline blocks new requests for 30 days.
Every outcome writes an audit row (`signup via telegram`, `tg_link`, `tg_signup_ok`, `tg_signup_no`, `tg_unlink`).

## Tests that matter

- start without a captcha token: refused; with the bot disconnected: 503.
- wrong number, "not me", an expired row, a second press, a different Telegram user opening the same link.
- poll before confirmation: `new`/`wait`; after: the cookie once, then `expired`.
- a person with no invite and no join link: no account, a pending request, the owner's card in the outbox;
  approve → the waiting browser gets in by itself; decline → refused, and no second card for 30 days.
- an admin account known to the bot: not opened by inference.
- an invite code used up by another sign-in meanwhile: refused at confirmation.
