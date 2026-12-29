---
name: uae-discounts
description: Find live discounts, deals and offers at restaurants, cafés, spas, gyms, hotels and shops in the UAE (Dubai, Abu Dhabi, Sharjah and the other emirates) with the Discond MCP server. Use when someone asks for a discount, deal, offer, voucher, BOGO or "is there a deal at X" anywhere in the UAE, or wants deals from Fazaa, The Entertainer, Talabat, Careem, Privilee or a UAE bank card.
---

# UAE discounts with Discond

Discond puts the live offers from UAE discount apps, memberships and bank cards in one
place, so one search shows every deal at a merchant or in an area.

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

1. **Work out what they want:** a merchant name, an area or landmark, a category, a
   programme they hold, or a mix. Don't ask if it is already clear.
2. **Area names:** pass them straight to `place` in `discond_find_discounts` ("Dubai
   Marina", "Yas Island", "Burj Khalifa"). If a name is unusual, call
   `discond_resolve_place` first.
3. **Search:** `discond_find_discounts` with `q` (a merchant name, or a plain kind of
   place such as "spa" or "gym"; it does not match dishes), `place`, `category` (e.g. "Restaurants & Cafés", "Beauty & Spa", "Fitness & Sports") and
   `provider` when they name a programme. Use `sort: "nearby"` when they want the
   closest places. For picking a restaurant by cuisine or budget, use the
   uae-restaurant-picker skill instead.
4. **One merchant:** `discond_get_business` for its branches (pass lat/lng to sort by
   distance), and `discond_list_offers` with its id for every live offer (needs sign-in).
5. **Offer terms or a redeem link:** `discond_get_offer` (needs sign-in).

## How to answer

- Lead with the best few results: merchant, area, the offer in plain words, and which
  programme it comes from. Add each result's www.discond.ae link.
- Say plainly when an offer needs a membership or a specific card.
- If they are not signed in and the offer text is hidden, say a free Discond account
  shows the details, and still give the merchants and links.
- Never invent offers, prices or terms. If nothing is live, say so and suggest a nearby
  area or a similar category.
- Discond covers the UAE only. For other countries, say it does not cover them.
