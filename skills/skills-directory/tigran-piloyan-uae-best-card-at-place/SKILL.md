---
name: uae-best-card-at-place
description: Compare which UAE discount programme, membership or bank card gives the most off at one restaurant, shop or area, using the Discond MCP server. Use when someone asks "which card should I use at X", "Fazaa or Entertainer at X", "is there a better deal than my bank offer", or wants to know which of their memberships works at a place in the UAE.
---

# Best card or membership at a UAE place

Many UAE merchants carry offers from several programmes at once. This skill lines them
up so the user picks the one worth most for their bill.

## Connect the Discond MCP server first

These steps use the Discond MCP server (read-only, free): `https://mcp.discond.ae/mcp`.
If the `discond_*` tools are not available yet, tell the user how to add it, then stop:

- **Claude (web, desktop, phone):** add Discond from the connector directory,
  https://claude.ai/directory/discond, then tap Connect.
- **ChatGPT:** search "Discond" in the plugin store, tap Connect, then Allow.
- **Claude Code:** `claude mcp add --transport http discond https://mcp.discond.ae/mcp`
- **Cursor:** add `{ "mcpServers": { "discond": { "url": "https://mcp.discond.ae/mcp" } } }`
  to `mcp.json`.
- **Any other client:** add a Streamable HTTP MCP server with the URL above.

Searching works without an account. Full offer details and redeem links need a free
Discond account; the client opens Discond sign-in (Google) the first time it is needed.
Setup guide: https://www.discond.ae/en-us/developers

## Steps

1. **Find the merchant:** `discond_autocomplete_businesses` with the name, or
   `discond_find_discounts` with `q` and `place` if they gave an area. Confirm the
   branch if there are several.
2. **Get every live offer:** `discond_list_offers` with the business id and
   `sort: "discount"` (needs sign-in). Without sign-in, `discond_get_business` still
   shows which programmes have offers there.
3. **Their own cards:** signed-in users can save the cards and memberships they hold on
   Discond. Pass `only_my_providers: true` to see only those, or false for all.
4. **Terms:** `discond_get_offer` for minimum spend, valid days, dine-in or delivery,
   and how to redeem.

## How to answer

- Rank the offers for the user's bill: a buy-one-get-one can beat 15% off on a big
  dinner, while a capped card discount can win on a small bill. Show the sum when the
  user gives a bill size.
- Say which offers need a paid membership or a specific card, and that usually only one
  discount applies per bill.
- Link the merchant's www.discond.ae page. Never invent offers or terms.
