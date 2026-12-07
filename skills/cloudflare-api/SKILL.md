---
name: cloudflare-api
description: How to use a Cloudflare API token (e.g. a `CLOUDFLARE_API_TOKEN` env var) directly against Cloudflare's REST API and the `wrangler` CLI when the Cloudflare MCP server's tools don't cover what's needed (Worker secrets, routes, and other config the MCP connector exposes only read-only or not at all). Covers verifying the token, finding the account ID, listing Workers, and — critically — the gradual-deployments gotcha where the classic secret-write endpoints fail with error 10215 on any Worker deployed via Git-based CI/CD (Workers Builds), and the `wrangler versions secret` + `wrangler versions deploy` workaround that actually works. Use whenever a session has direct Cloudflare API/CLI access and needs to inspect or change live Cloudflare Worker configuration — setting a secret, checking what's deployed, confirming a deploy landed — especially if a first attempt with `wrangler secret put` or the REST `/secrets` endpoint fails with "the latest version of your Worker isn't currently deployed."
---

# Cloudflare API / wrangler direct access

This skill is about *mechanics* — how to drive Cloudflare's real API and CLI
successfully once you have a token. It is not about whether it's appropriate
to use them; that's a judgment call for the moment (whose infrastructure,
whose secrets, what's actually being asked), not something this file decides
for you.

**Never treat this skill as a place to record real secret values.** It
documents a *process*. Actual API keys, tokens, and passwords belong in the
service that owns them (Cloudflare Worker Secrets, a password manager) and
nowhere else — never in a skill file, never in a repo, never in a doc.

## 1. Confirm you actually have a usable token

Check common env var names first — `CLOUDFLARE_API_TOKEN` is standard, but a
session may expose a differently-cased duplicate too:

```bash
env | grep -iE 'cloudflare|CF_API|CF_TOKEN' | sed 's/=.*/=<redacted>/'
```

Verify it's live before relying on it for anything:

```bash
curl -s -X GET "https://api.cloudflare.com/client/v4/user/tokens/verify" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | python3 -m json.tool
```

A working token returns `"success": true` and `"status": "active"`.

## 2. Get the account ID and confirm exact Worker script names

Don't guess account IDs or script names — a wrong one is the single biggest
risk in this whole workflow (see §4).

```bash
curl -s "https://api.cloudflare.com/client/v4/accounts" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | python3 -m json.tool
```

```bash
ACCOUNT_ID="<from above>"
curl -s "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/workers/scripts" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | python3 -c "
import json,sys
for s in json.load(sys.stdin)['result']:
    print(s['id'], '| modified:', s.get('modified_on'))
"
```

If a project has more than one Worker with similar names (a frontend
assets-only Worker and a separate API Worker is a common pattern), read
whatever the project's own docs say about which is which before touching
anything — mixing them up is exactly the failure mode described in §4.

## 3. Read-only checks are always safe — do these before any write

List secret *names* (never values — Cloudflare's API doesn't return secret
values, by design):

```bash
curl -s "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/workers/scripts/$SCRIPT/secrets" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | python3 -m json.tool
```

If the Worker exposes any kind of version/health endpoint, hit it before and
after any change — it's the cheapest way to confirm a deploy did what you
expected and nothing else:

```bash
curl -s "https://<worker-domain>/<health-path>"
```

## 4. Writing a secret: the gradual-deployments gotcha (error 10215)

The "obvious" way to set a secret is the classic single/bulk endpoint:

```bash
curl -X PUT ".../accounts/$ACCOUNT_ID/workers/scripts/$SCRIPT/secrets" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  --data '{"name":"MY_SECRET","text":"value","type":"secret_text"}'
```

**This fails on any Worker deployed via Git-based CI/CD (Cloudflare's
"Workers Builds")** with:

```json
{"code": 10215, "message": "Secret edit failed. You attempted to modify a
secret, but the latest version of your Worker isn't currently deployed..."}
```

Why: Cloudflare's gradual-deployments/versioning system tracks "the deployed
version" separately from what a Git-triggered build actually shipped. The
classic secrets endpoint refuses to touch a secret unless its own idea of
"latest version" matches "currently deployed version," and a Workers-Builds
deploy doesn't update that tracking the same way a `wrangler deploy` would.
This isn't a permissions or scope problem — the token is fine, the verb is
right, the endpoint accepts the request format — it's a version-tracking
mismatch specific to Git-CI-deployed Workers. The `wrangler` CLI's classic
`secret put`/`secret bulk` commands hit the exact same wall, since they call
the same endpoint.

**The fix — use the *versions*-aware commands instead, which is what the
error message itself points at ("use the versions secret API instead"):**

```bash
# Step 1: attach the secret(s) to a NEW version. This does not touch code,
# and does not go live yet.
npx wrangler versions secret bulk secrets.json --name $SCRIPT
# (or: npx wrangler versions secret put MY_SECRET --name $SCRIPT)

# Step 2: actually route traffic to that version. Copy the version ID from
# step 1's "Success! Created version <id>" output.
npx wrangler versions deploy <version-id>@100 --name $SCRIPT -y \
  --message "what changed and why"
```

`secrets.json` is a flat `{"KEY": "value", ...}` file for the bulk form (set
a value to `null` to delete that key). Build it with a script rather than a
shell heredoc so you don't fight shell-escaping on special characters in the
secret value, and delete it immediately after use — never leave it on disk:

```bash
python3 -c "
import json
json.dump({'MY_SECRET': 'the-value', 'OTHER_SECRET': 'other-value'},
           open('/tmp/secrets.json', 'w'))
"
npx wrangler versions secret bulk /tmp/secrets.json --name $SCRIPT
rm -f /tmp/secrets.json
```

**Run both commands from a directory with no `wrangler.toml` present** (e.g.
`/tmp`), and always pass `--name` explicitly. `--name` defaults to whatever
name is in a local Wrangler config file if you don't set it — in a repo with
more than one Worker (a frontend config at the repo root and a separate API
Worker's config in a subdirectory, say), running from the wrong directory
without `--name` can silently target the wrong Worker. This is the same
failure class as a real documented incident where a misconfigured deploy
picked up the wrong local config and deployed it over a different Worker,
wiping that Worker's secrets in the process (Worker secrets don't survive
being overwritten by an assets-only/wrong-purpose config). Running from an
empty directory with `--name` set removes the ambiguity entirely — there's
no local config to accidentally pick up.

## 5. Verify after writing

Confirm the secret is registered (names only) and, if the Worker has a
version/health endpoint, confirm its reported code version is unchanged from
before your change (proving you only added a secret, not accidentally
shipped different code):

```bash
curl -s ".../workers/scripts/$SCRIPT/secrets" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | python3 -c "
import json,sys
print(sorted(s['name'] for s in json.load(sys.stdin)['result']))
"
curl -s "https://<worker-domain>/<health-path>"
```

If the project deploys via Git-triggered CI on every push to its main
branch, a later unrelated merge will trigger a fresh Git-based deploy —
worth re-checking the secrets list once after that happens too, purely to
confirm secrets are Worker-level state that survives a code-only redeploy
(they should; this isn't expected to need any action, just confirms the
mental model is right for that specific project's setup).
