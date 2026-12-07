#!/usr/bin/env node
/*
 * tg_contract_check.cjs: check recorded Telegram Bot API calls against the rules the Bot API states,
 * so a request the mock happily accepted cannot reach the real Telegram and fail there.
 *
 *   node tg_contract_check.cjs calls.json [--contract contract.json] [--json]
 *   node tg_contract_check.cjs --self-test       (the bundled samples must give the expected verdicts)
 *
 * calls.json: a JSON array of recorded calls, as a mock outbox stores them:
 *   [{ "id": 1, "method": "sendMessage", "body": { "chat_id": 123, "text": "hi" } }, ...]
 *   "body" may also be a JSON string (a raw outbox row).
 * --contract: optional { "methods": { "<method>": { "<param>": { "req": true }, ... } } } built from the
 *   official reference for the Bot API version you target. Without it a small built-in table is used
 *   (core methods only, read from Bot API 10.5): rebuild it when the API or your method list changes.
 * Exit code: 0 when no errors, 1 when at least one error, 2 on bad input. Warnings never fail the run.
 * Chat ids are masked in the report; nothing here talks to the network. No dependencies.
 */
'use strict';
const fs = require('fs');

/* ---------- the built-in contract: parameter names per method, required ones marked ---------- */
const P = (req, opt) => Object.fromEntries([...req.map(k => [k, { req: true }]), ...opt.map(k => [k, {}])]);
const BUILTIN = {
  getMe: {}, getWebhookInfo: {},
  deleteWebhook: P([], ['drop_pending_updates']),
  setWebhook: P(['url'], ['certificate', 'ip_address', 'max_connections', 'allowed_updates', 'drop_pending_updates', 'secret_token']),
  sendMessage: P(['text'], ['business_connection_id', 'chat_id', 'message_thread_id', 'direct_messages_topic_id', 'ephemeral_message_parameters', 'parse_mode', 'entities', 'link_preview_options', 'disable_notification', 'protect_content', 'allow_paid_broadcast', 'message_effect_id', 'suggested_post_parameters', 'reply_parameters', 'reply_markup']),
  editMessageText: P([], ['business_connection_id', 'chat_id', 'message_id', 'inline_message_id', 'text', 'parse_mode', 'entities', 'link_preview_options', 'rich_message', 'reply_markup']),
  editMessageReplyMarkup: P([], ['business_connection_id', 'chat_id', 'message_id', 'inline_message_id', 'reply_markup']),
  deleteMessage: P(['chat_id', 'message_id'], []),
  answerCallbackQuery: P(['callback_query_id'], ['text', 'show_alert', 'url', 'cache_time']),
  sendChatAction: P(['chat_id', 'action'], ['business_connection_id', 'message_thread_id']),
  setMyCommands: P(['commands'], ['scope', 'language_code']),
  setMyDescription: P([], ['description', 'language_code']),
  setMyShortDescription: P([], ['short_description', 'language_code']),
  setChatMenuButton: P([], ['chat_id', 'menu_button']),
};
const BUTTON_ACTIONS = ['url', 'callback_data', 'web_app', 'login_url', 'switch_inline_query', 'switch_inline_query_current_chat', 'switch_inline_query_chosen_chat', 'copy_text', 'callback_game', 'pay', 'disabled'];
const BUTTON_FIELDS = ['text', 'icon_custom_emoji_id', 'style', ...BUTTON_ACTIONS];
const HTML_TAGS = ['b', 'strong', 'i', 'em', 'u', 'ins', 's', 'strike', 'del', 'span', 'tg-spoiler', 'a', 'tg-emoji', 'code', 'pre', 'blockquote'];
const TOKEN_RE = /\b\d{6,12}:[A-Za-z0-9_-]{30,}\b/; // the shape of a bot token

const bytes = s => Buffer.byteLength(String(s), 'utf8');
const chars = s => [...String(s)].length;
/** -1001234567890 -> -100•••890: enough to tell chats apart in a report, not enough to identify one. */
const mask = v => { const s = String(v); return s.length <= 4 ? '•••' : `${s.slice(0, s.startsWith('-100') ? 4 : 1)}•••${s.slice(-3)}`; };

/** Problems in parse_mode HTML text, and the visible text (for the length check). */
function checkHtml(text) {
  const bad = [], open = [];
  const rest = String(text).replace(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[a-zA-Z-]+(?:="[^"<>]*")?)*)\s*>/g, (_m, close, tag, attrs) => {
    const t = tag.toLowerCase();
    if (!HTML_TAGS.includes(t)) bad.push(`tag <${t}> is not supported`);
    else if (close) { if (open.pop() !== t) bad.push(`</${t}> closes nothing`); }
    else {
      open.push(t);
      if (t === 'span' && !/class="tg-spoiler"/.test(attrs)) bad.push('<span> without class="tg-spoiler"');
      if (t === 'a' && !/href="[^"]+"/.test(attrs)) bad.push('<a> without href');
      if (t === 'tg-emoji' && !/emoji-id="\d+"/.test(attrs)) bad.push('<tg-emoji> without emoji-id');
    }
    return '';
  });
  if (open.length) bad.push(`<${open.join('>, <')}> left open`);
  if (/</.test(rest)) bad.push('a bare < (escape it as &lt;)');
  if (/&(?!(lt|gt|amp|quot|#\d+|#x[0-9a-fA-F]+);)/.test(rest)) bad.push('a bare & (escape it as &amp;)');
  return { bad, plain: rest.replace(/&(lt|gt|amp|quot);/g, 'x').replace(/&#x?[0-9a-fA-F]+;/g, 'x') };
}
/** MarkdownV2: a subset check. These characters are never formatting, so unescaped they are always refused. */
function checkMarkdownV2(text) {
  const outside = String(text).replace(/```[\s\S]*?```|`[^`]*`/g, '').replace(/\\[\s\S]/g, '');
  const hits = [...new Set((outside.match(/[.\-+=#{}]|!(?!\[)/g) || []))];
  return hits.length ? [`unescaped ${hits.map(h => `"${h}"`).join(' ')} (MarkdownV2 needs a backslash before each)`] : [];
}
function checkText(label, text, parseMode, max) {
  const bad = [];
  let plain = String(text);
  if (parseMode === 'HTML') { const h = checkHtml(text); bad.push(...h.bad.map(x => `${label}: ${x}`)); plain = h.plain; }
  else if (parseMode === 'MarkdownV2') bad.push(...checkMarkdownV2(text).map(x => `${label}: ${x}`));
  else if (parseMode != null) bad.push(`parse_mode: "${parseMode}" (HTML or MarkdownV2; legacy Markdown cannot escape everything)`);
  const n = chars(plain.trim() ? plain : '');
  if (n < 1 || n > max) bad.push(`${label}: ${n} characters after parsing (1-${max})`);
  return bad;
}
function checkKeyboard(rm, warn) {
  const bad = [];
  if (!rm || typeof rm !== 'object' || !('inline_keyboard' in rm)) return bad;
  if (!Array.isArray(rm.inline_keyboard) || !rm.inline_keyboard.every(Array.isArray)) return ['reply_markup.inline_keyboard: must be a list of rows (lists)'];
  let total = 0;
  rm.inline_keyboard.forEach((row, r) => {
    if (row.length > 8) warn.push(`row ${r}: ${row.length} buttons (clients show 8 at most in a row)`);
    row.forEach((b, c) => {
      total++;
      const at = `button[${r}][${c}]`;
      if (!b || typeof b !== 'object') { bad.push(`${at}: not an object`); return; }
      for (const k of Object.keys(b)) if (!BUTTON_FIELDS.includes(k)) bad.push(`${at}.${k}: not a field of InlineKeyboardButton`);
      const kinds = BUTTON_ACTIONS.filter(k => k in b);
      if (kinds.length !== 1) bad.push(`${at}: needs exactly one action field, has ${kinds.length}${kinds.length ? ` (${kinds.join(', ')})` : ''}`);
      if (!String(b.text ?? '').trim()) bad.push(`${at}.text: empty`);
      if ('callback_data' in b) { const n = bytes(b.callback_data); if (typeof b.callback_data !== 'string' || n < 1 || n > 64) bad.push(`${at}.callback_data: ${n} bytes (1-64 bytes, UTF-8)`); }
      if ('url' in b && !/^(https?|tg):\/\//.test(String(b.url))) bad.push(`${at}.url: "${String(b.url).slice(0, 40)}" (http, https or tg links only)`);
      if ('copy_text' in b && (!b.copy_text || chars(b.copy_text.text ?? '') < 1 || chars(b.copy_text.text) > 256)) bad.push(`${at}.copy_text.text: 1-256 characters`);
      if ('style' in b && !['danger', 'success', 'primary'].includes(b.style)) bad.push(`${at}.style: "${b.style}" (danger, success or primary)`);
    });
  });
  if (total > 100) warn.push(`${total} buttons in one keyboard (keep it well under 100)`);
  return bad;
}
/** Every error and warning for one call. */
function check(contract, method, body) {
  const errors = [], warnings = [];
  const params = contract[method];
  if (!params) return { errors: [`${method}: not a method in the contract (a typo, or add it on purpose)`], warnings };
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { errors: ['body: not a JSON object'], warnings };
  for (const k of Object.keys(body)) if (!params[k]) errors.push(`${k}: not a parameter of ${method} (retired or guessed)`);
  for (const [k, f] of Object.entries(params)) if (f.req && !(k in body)) errors.push(`${k}: required`);
  const ephemeral = body.ephemeral_message_parameters != null;
  if (/^send/.test(method) && method !== 'sendChatAction' && !ephemeral && body.chat_id == null) errors.push('chat_id: required');
  if (/^edit/.test(method) && body.inline_message_id == null && (body.chat_id == null || body.message_id == null)) errors.push(`${method}: chat_id and message_id, or inline_message_id`);
  if (typeof body.text === 'string' && /^(sendMessage|editMessageText)$/.test(method)) errors.push(...checkText('text', body.text, body.parse_mode, 4096));
  if (method === 'editMessageText' && !('text' in body) && !('rich_message' in body)) errors.push('editMessageText: text is required');
  if (typeof body.caption === 'string') errors.push(...checkText('caption', body.caption, body.parse_mode, 1024));
  errors.push(...checkKeyboard(body.reply_markup, warnings));
  if (method === 'answerCallbackQuery' && typeof body.text === 'string' && chars(body.text) > 200) errors.push(`text: ${chars(body.text)} characters (200 at most)`);
  if (method === 'setMyCommands' && Array.isArray(body.commands)) {
    if (body.commands.length > 100) errors.push(`commands: ${body.commands.length} (100 at most)`);
    body.commands.forEach((c, i) => {
      if (!/^[a-z0-9_]{1,32}$/.test(String(c && c.command))) errors.push(`commands[${i}].command: "${c && c.command}" (1-32 of a-z, 0-9, _)`);
      const d = chars(c && c.description || ''); if (d < 1 || d > 256) errors.push(`commands[${i}].description: ${d} characters (1-256)`);
    });
  }
  if (method === 'setMyDescription' && typeof body.description === 'string' && chars(body.description) > 512) errors.push('description: over 512 characters');
  if (method === 'setMyShortDescription' && typeof body.short_description === 'string' && chars(body.short_description) > 120) errors.push('short_description: over 120 characters');
  if (method === 'setWebhook') {
    if (typeof body.url === 'string' && !/^https:\/\//.test(body.url)) errors.push('url: the webhook must be https');
    if (!('secret_token' in body)) warnings.push('secret_token: none, so anyone who finds the URL can post fake updates');
    else if (!/^[A-Za-z0-9_-]{1,256}$/.test(String(body.secret_token))) errors.push('secret_token: 1-256 of A-Z, a-z, 0-9, _ and -');
    else if (String(body.secret_token).length < 32) warnings.push('secret_token: shorter than 32 characters');
  }
  if (TOKEN_RE.test(JSON.stringify(body))) errors.push('the body contains something shaped like a bot token: never send or log the token');
  return { errors, warnings };
}

module.exports = { check, checkHtml, checkMarkdownV2, mask, BUILTIN };

/** Runs the bundled samples: ids 1-5 must pass, every other id must fail, plus a token built at run time. */
function selfTest() {
  const samples = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'sample-calls.json'), 'utf8'));
  samples.push({ id: 99, method: 'sendMessage', body: { chat_id: 1, text: `debug ${'1'.repeat(9)}:${'A'.repeat(35)}` } });
  let bad = 0;
  for (const c of samples) {
    const r = check(BUILTIN, c.method, typeof c.body === 'string' ? JSON.parse(c.body) : c.body);
    const want = c.id <= 5 ? 'clean' : c.id === 17 ? 'warning' : 'error';
    const got = r.errors.length ? 'error' : r.warnings.length ? 'warning' : 'clean';
    if (got !== want) bad++;
    console.log(`${got === want ? '  ok  ' : '  FAIL'} #${c.id} ${c.method}: expected ${want}, got ${got}${r.errors[0] ? ` (${r.errors[0]})` : r.warnings[0] ? ` (${r.warnings[0]})` : ''}`);
  }
  console.log(`${samples.length - bad} of ${samples.length} as expected`);
  return bad ? 1 : 0;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === '--self-test') process.exit(selfTest());
  const file = args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--contract');
  if (!file) { console.error('usage: node tg_contract_check.cjs calls.json [--contract contract.json] [--json]'); process.exit(2); }
  let calls, contract = BUILTIN;
  try {
    calls = JSON.parse(fs.readFileSync(file, 'utf8'));
    const ci = args.indexOf('--contract');
    if (ci >= 0) contract = JSON.parse(fs.readFileSync(args[ci + 1], 'utf8')).methods;
  } catch (e) { console.error(`cannot read input: ${e.message}`); process.exit(2); }
  if (!Array.isArray(calls)) { console.error('calls.json must be a JSON array'); process.exit(2); }
  const report = calls.map((c, i) => {
    let body = c.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
    const r = check(contract, c.method, body);
    return { id: c.id ?? i, method: c.method, chat: body && body.chat_id != null ? mask(body.chat_id) : null, ...r };
  });
  const errs = report.reduce((n, r) => n + r.errors.length, 0), warns = report.reduce((n, r) => n + r.warnings.length, 0);
  if (args.includes('--json')) console.log(JSON.stringify({ calls: report.length, errors: errs, warnings: warns, report: report.filter(r => r.errors.length || r.warnings.length) }, null, 1));
  else {
    for (const r of report) {
      if (!r.errors.length && !r.warnings.length) continue;
      console.log(`#${r.id} ${r.method}${r.chat ? ` chat ${r.chat}` : ''}`);
      for (const e of r.errors) console.log(`  ERROR ${e}`);
      for (const w of r.warnings) console.log(`  warn  ${w}`);
    }
    const seen = {}; for (const r of report) seen[r.method] = (seen[r.method] || 0) + 1;
    console.log(`${report.length} calls (${Object.entries(seen).map(([k, n]) => `${k} ${n}`).join(', ')}): ${errs} errors, ${warns} warnings`);
  }
  process.exit(errs ? 1 : 0);
}
