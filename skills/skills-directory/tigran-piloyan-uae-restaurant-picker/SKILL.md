---
name: uae-restaurant-picker
description: Pick restaurants and cafés in the UAE near an area or landmark that fit a cuisine, a budget per person and must-haves such as alcohol, kids, outdoor seating or a view, with menu prices and any live discount, using the Discond MCP server. Use when someone asks where to eat, for dinner, brunch, a birthday or date spot, a family restaurant, or "a cheap place near X" in Dubai, Abu Dhabi, Sharjah or anywhere in the UAE.
---

# Pick a UAE restaurant with Discond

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

1. **Get the basics:** area or landmark, cuisine or vibe, budget per person, and who is
   coming (adults, kids). The area must be an area or landmark (Dubai Marina, JBR,
   Downtown Dubai), not a whole emirate. If the area, budget or group is unclear, ask at most three
   short questions; otherwise search straight away.
2. **Search:** `discond_find_venues` with `place`, `cuisines`, `budget_per_person`
   (AED by default), `adults`, `kids` and `must_have` with keys such as `serves_alcohol`,
   `good_for_kids`, `outdoor_seating`, `has_a_view`, `rooftop`, `serves_shisha`,
   `accepts_reservations` or `parking`. Keep `limit` at about 6.
3. **Check prices when it matters:** `discond_get_menu` with the venue's business id
   shows, when we have a menu, dishes with AED prices and a price per person worked out from the menu.
4. **Deals:** each venue shows any live Discond deal. For the full list at one place,
   use `discond_list_offers` with its business id (needs sign-in).

## How to answer

- Give 3 to 5 picks. For each: name, area, why it fits, price per person, rating, and
  the deal if there is one, with its www.discond.ae link.
- Each venue says which asks are confirmed and which are not known. Say "not confirmed"
  rather than guessing, for example on alcohol or kids' menus.
- For gyms, spas, hotels and other places that are not for eating, use the
  uae-places-finder skill.
- Don't invent dishes, prices, opening hours or deals.
