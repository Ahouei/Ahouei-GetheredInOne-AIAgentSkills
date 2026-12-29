---
name: crosspost
description: "Crosspost an item to several marketplaces (Poshmark, eBay, Mercari, Depop, Etsy, Grailed, Vinted, Whatnot, Shopify and more) with the Crossly MCP tools. Check connected accounts, create the inventory item, call crosspost_listing, read jobs / skipped / warnings, poll get_listing until each platform is live or failed, then update_listing or delist. Use when the user wants to list, crosspost, reprice, edit or take down Crossly listings."
---

# Crosspost a listing with Crossly

Crossposting is **asynchronous**. `crosspost_listing` saves the listing at once and queues one job per marketplace; Crossly's servers then publish through each marketplace's API, or through the seller's connected session where a marketplace has no API. You learn the outcome from the listing's `platformListings`, not from the create response.

Scopes: `inventory:read` / `inventory:write` for the item, `listings:write` to crosspost, edit and delist, `listings:read` to poll, `accounts:read` to see connected marketplaces. Token and approvals: see **crossly:setup**.

Every tool below is a write on the seller's real marketplace accounts unless it starts with `list_` or `get_`. Hermes asks before each one; before you call a write, tell the user exactly what it will do (which item, which marketplaces, which price).

## 1. Check what the seller has connected

Call `list_platform_accounts`. Each row has `platform`, `username` and a connection `status` (`connected`, `needs_reauth`, `expired`). Only crosspost to `connected` platforms; a target that is not connected fails its own job while the others still run. Connecting a marketplace happens in the Crossly web app, not through the agent.

Platform ids: `poshmark`, `mercari`, `depop`, `grailed`, `vinted`, `whatnot`, `vestiaire`, `offerup`, `facebook`, `ebay`, `etsy`, `shopify`, `amazon`, `walmart`, and `crossly` (the seller's own Crossly store).

## 2. Create the inventory item first

Link every listing to an inventory item. Without one nothing decrements when it sells, the sale cascade cannot delist the other copies, and the item has no cost basis.

`create_inventory_item` (required: `defaultTitle`):

```json
{
  "defaultTitle": "Vintage Levi's 501s, dark wash",
  "brand": "Levi's",
  "size": "32x32",
  "condition": "good",
  "defaultPrice": 84,
  "images": ["https://cdn.example.com/jeans-1.jpg"],
  "weightLb": 2,
  "sku": "LEV-501-3232",
  "idempotencyKey": "<fresh uuid>"
}
```

Prices are **dollars** (`84`, not `8400`); fields ending in `Cents` are integer cents. Images must be public HTTPS URLs; the first is the cover. To find an existing item instead, use `list_inventory` with `search` or `sku`.

Alternatively, pass `createInventoryItem: true` to `crosspost_listing` with no `inventoryItemId` and the item is created from `data`.

## 3. Crosspost

`crosspost_listing` (required: `platforms`, `data`):

```json
{
  "inventoryItemId": "<uuid from step 2>",
  "platforms": ["poshmark", "mercari", "depop", "ebay"],
  "data": {
    "title": "Vintage Levi's 501 Selvedge, 32x32",
    "description": "1990s Big E redline, hemmed to 32.",
    "price": 84,
    "tags": ["denim", "vintage"],
    "weightLb": 2
  },
  "overrides": { "ebay": { "conditionId": "3000" } },
  "clientReferenceId": "LEV-501-3232",
  "idempotencyKey": "<fresh uuid>"
}
```

The result is `{ listing: { id }, jobs: [{ platform, jobId }], skipped: [{ platform, reason, code }], warnings?, existing? }`:

- `jobs`: one queued job per accepted platform.
- `skipped`: platforms refused before a job was queued, with the reason, for example "Add a weight before listing" (`weight_required`) or `dropship_not_allowed_on_platform`. The listing still exists as a draft: fix the cause and crosspost again.
- `warnings`: soft problems that never block the write (`item_specifics_invalid`, `aspect_required_missing`, `description_truncated`, ...). Mention them to the user.
- `existing: true`: a listing with that `clientReferenceId` already existed and was returned instead of a new one.

An error `402 plan_limit_reached` means nothing was written: tell the user, do not retry.

For a precise category, call `search_crossly_categories` and pass its id as `categoryId`; required item specifics go in `itemSpecifics`.

## 4. Wait for each platform

There is no job-status tool. Call `get_listing` with the listing id every few seconds (stop after about two minutes) and read `platformListings[]`: each row has `platform`, `status` (`pending`, `active`, `sold`, `delisted`, `ended`, `failed`), `platformListingUrl`, and `errorMessage` when it failed.

Report per platform: the live URL for each `active` row, the error for each `failed` one. A failed row does not undo the platforms that went live. The listing's own `status` stays `draft` until at least one platform succeeds. Poll gently: reads count against the rate limit.

## 5. Edit, reprice, delist

- **Update**: `update_listing` with `id`, `changes` (sparse, for example `{ "price": 78 }`) and optionally `platforms` (omit to update everywhere it is live). Each platform gets a job; poll as above.
- **Delist**: `delist` with `id`, optionally `platforms`. Without `platforms` it ends the listing on **every** marketplace: confirm that with the user first. You never need to delist after a sale; the sale cascade delists the other copies itself.
- **Find listings**: `list_listings` with `platform`, `status`, `sku` or `updatedSince` (ISO 8601).
- **Many listings**: prefer the bulk tools (`bulk_create_listings`, `list_bulk_delist`, `list_bulk_relist`) over a loop of single calls; on a Free plan writes are limited per minute.

## Package weight

A weight (`weightLb` / `weightOz` in `data` or on the inventory item) is required when a shipping label is priced from the package: `whatnot` and `vinted` always, `crossly` and `ebay` on a calculated shipping policy, `mercari` and `depop` for their prepaid shipping. Without it that platform lands in `skipped` with `weight_required`.

## Rules

- Always pass a fresh `idempotencyKey` on create, update and delist, and reuse the same key when retrying the same action.
- Go through Crossly for anything Crossly listed; editing it directly on a marketplace breaks the sale cascade.
- Listing rows return `price` as a decimal string (`"84.00"`).
- Image caps are per platform (Poshmark 16, Depop 4, eBay 24); extra images are dropped from the end.

Docs: https://crossly.net/docs/mcp-agent · https://crossly.net/docs/api-listings
