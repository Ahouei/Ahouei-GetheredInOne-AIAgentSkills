---
name: uae-places-finder
description: Suggest gyms, spas, salons, hotels and staycations, clinics, kids activities, attractions, car services and shops near an area or landmark in the UAE, with branches, distance and any live discount, using the Discond MCP server. Use when someone asks for "a gym near X", "a good spa in Dubai", "a hotel for the weekend", "things to do with kids in Abu Dhabi", or any place that is not a restaurant (for places to eat, use uae-restaurant-picker).
---

# Find UAE places with Discond

Discond lists UAE businesses across every kind of place, each with its branches and any
live deal from the discount apps, memberships and bank cards it brings together.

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

1. **Get the kind of place and the area.** If either is missing, ask one short question.
2. **Search:** `discond_find_discounts` with `place` (an area or landmark such as
   "Dubai Marina", "JBR", "Yas Island") and either a plain kind of place in `q`
   ("gym", "spa", "salon", "hotel") or one of the broad categories in `category`:
   - "Fitness & Sports": gyms, yoga, martial arts, sports clubs
   - "Beauty & Spa": spas, salons, barbers, nails
   - "Travel & Hotels": hotels, staycations, resorts
   - "Entertainment & Leisure": attractions, theme parks, kids play, cinemas
   - "Health & Medical", "Education", "Automotive", "Home & Living",
     "Shopping & Retail", "Groceries & Food", "Telecom & Utilities",
     "Professional Services"
   Use `sort: "nearby"` for the closest first. Pass `provider` when they name a
   programme they hold. Use `cursor` for more results.
3. **Details for the shortlist:** `discond_get_business` with each id gives a short
   description, categories, programmes and branches (pass lat/lng to get the nearest
   branch and distance).
4. **Deals:** `discond_list_offers` with the business id lists every live offer, and
   `discond_get_offer` gives terms and the redeem link (both need sign-in).

## How to answer

- Give 3 to 5 picks: name, area and distance, what it is, and the deal in plain words
  with the programme it comes from. Add each www.discond.ae link.
- Results come with live deals by default. If the user only wants a good place, deal or
  not, pass `with_active_offers: false`.
- Say when an offer needs a membership or a specific card.
- Never invent places, prices, ratings or deals (these results carry no ratings).
  If nothing fits, say so and suggest a wider area or a nearby category.
- Discond covers the UAE only.
