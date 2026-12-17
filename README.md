# Amazon 2077

**Live site:** https://amazon-2077.amirhamza11170.workers.dev

The live backend is on a free plan and sleeps when nobody is visiting, so the first visit can take about a minute to load.

A full-stack e-commerce website.

## Features

- Product catalogue with departments, search suggestions, filters and sorting
- Product pages with live stock and discounts
- Shopping cart, checkout and order history
- Duplicate order protection: double clicks, refreshes and retries create only one order
- Overselling protection: stock can never go below zero
- Reliability Lab for testing duplicate requests and slow or lost connections
- Responsive design for desktop and mobile

## Tech stack

React 19, TypeScript, Tailwind CSS 4 and Vite · ASP.NET Core 10 · PostgreSQL 17 with EF Core

## Run it (Windows)

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download) and [Node.js 22 or newer](https://nodejs.org).

| Double-click | What it does |
|---|---|
| `start.cmd` | Starts the database, backend and website, then opens the shop |
| `test.cmd` | Runs all backend and frontend tests |
| `stop-db.cmd` | Stops the database |

The first start downloads PostgreSQL (about 320 MB) and the packages, so it takes a few minutes.

- Shop: http://localhost:5173
- API documentation (Swagger): http://localhost:5080/swagger

Everything the scripts download goes into `.tools` inside this folder, including the database and all caches. Nothing is
installed on drive C:. Deleting `.tools` removes it all, **including your orders**.

### With Docker, or on macOS and Linux

```sh
docker compose up -d                                   # PostgreSQL on port 5433
dotnet run --project backend/Amazon2077.Api              # terminal 1
cd frontend && npm install && npm run dev              # terminal 2

dotnet test backend/Amazon2077.slnx                      # backend tests (need the database)
cd frontend && npm test                                # frontend tests
```

Use either Docker or the portable database, not both: they share port 5433. The port is 5433 rather than 5432 so it
doesn't clash with a PostgreSQL you may already have.

## Try to break it

Open **Reliability Lab** in the header. It stays open beside the shop and logs every order request.

1. **Impatient clicking.** Turn on *Simulate Slow Network*, then hammer **Place Order**. One request, one order.
2. **Refresh while ordering.** Same switch, but refresh while it says "Placing Order...". The page picks the order up again.
3. **Lost answer.** Turn on *Lose the next response*. The order is saved but the answer never arrives. The shop retries
   with the same key and gets the original order back.
4. **Skip the frontend.** *Simulate Raw Duplicate API Request* fires five requests at once plus a late one. One gets
   `201`, four get `409`, the late one gets `200`. The lab then counts the orders and the stock in the database.

## How duplicates are prevented

| Layer | Protection |
|---|---|
| Browser | A synchronous `useRef` lock and a disabled button stop double-clicks. |
| Browser | One `Idempotency-Key` per checkout, tied to the exact cart, address and payment method. |
| API | The key is claimed atomically. Only one of any number of parallel requests can win. |
| API | A SHA-256 hash of the order detects a key being reused for something else. |
| Database | `UNIQUE (UserId, Key)` on `IdempotencyKeys`, and `UNIQUE (UserId, IdempotencyKey)` on `Orders`. |
| Database | Stock is checked and deducted in one `UPDATE`, with `CHECK (StockQuantity >= 0)` behind it. |

`POST /api/orders` answers:

| Status | Meaning |
|---|---|
| `201` | Order created |
| `200` | Same key, same order: the original is returned with `isIdempotentReplay: true` |
| `400` | Key missing, or details invalid |
| `409` | `ORDER_IN_PROGRESS` or `INSUFFICIENT_STOCK` (see `code`) |
| `422` | The key was already used for a different order |

### Decisions worth knowing

- **The key is claimed in its own short transaction, before the order transaction.** If both were one transaction,
  parallel requests could not see the `PROCESSING` row. They would wait on the unique index and never get a `409`.
- **A crash cannot block a customer.** A claim has a 30-second lease. After that, another request can take it over. Each
  claim also has a token that is checked inside the order transaction, so a stalled request that wakes up late cannot
  create a second order.
- **Orders store their key too.** Keys are deleted after 24 hours, but even a retry days later cannot duplicate an order.
- **The browser keeps the key in `localStorage`, not `sessionStorage`.** `sessionStorage` is lost when the tab closes and
  is not shared between tabs. Both situations could otherwise lead to two orders.
- **The key is created when checkout is shown, not when the button is clicked.** Two tabs showing the same order then
  already share a key if both are clicked at the same moment.
- **If the result of an attempt is unknown and the cart is then changed,** the shop first asks the server what happened to
  the earlier attempt before sending anything new.
- **`xmin` is used where it fits.** Checkout uses the atomic `UPDATE`, which never needs a retry. The `xmin` concurrency
  token protects read-then-write updates such as restocking.

## Project layout

```
backend/Amazon2077.Api/         Controllers, Services, Entities, DTOs, Data (with migrations), BackgroundJobs
backend/Amazon2077.Api.Tests/   xUnit integration tests against real PostgreSQL
frontend/src/lib/             checkout.ts and checkoutIntent.ts hold the duplicate protection, with tests
frontend/src/state/           cart, checkout state machine, lab
frontend/src/pages/           Home, Search, Product, Checkout, Order confirmation, My Orders
scripts/                      What the .cmd files run
render.yaml                   Backend hosting settings
frontend/wrangler.jsonc       Website hosting settings
```

Migrations and the catalogue are applied when the backend starts. To add or change products, edit
`backend/Amazon2077.Api/Data/catalog.json`, put an 800×800 photo in `frontend/public/products/` and restart the backend.

To add a migration:
`dotnet tool restore`, then `dotnet ef migrations add <Name> --project backend/Amazon2077.Api -o Data/Migrations`.

## Put it online

This uses the free plans of [Neon](https://neon.com) (database), [Render](https://render.com) (backend) and
[Cloudflare Workers](https://workers.cloudflare.com) (website). Push this folder to a GitHub repository first.

1. **Neon:** create a project in the Singapore region. Press **Connect**, turn **Connection pooling** off and copy the
   address that starts with `postgresql://`. It contains the password, so never commit it.
2. **Render:** choose **New > Blueprint** and pick the repository. Render reads `render.yaml` and asks for two values:
   - `ConnectionStrings__Default`: the Neon address
   - `Cors__AllowedOrigins__0`: `https://example.com` for now

   When it is live, `https://<your-service>.onrender.com/health` says `ok`.
3. **Cloudflare:** under **Workers & Pages**, create an application from the repository with these settings:

   | Setting | Value |
   |---|---|
   | Project name | `amazon-2077` |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` |
   | Advanced settings > Path | `frontend` |
   | Advanced settings > Variable `VITE_API_URL` | `https://<your-service>.onrender.com` |

   `frontend/wrangler.jsonc` holds the rest.
4. **Render again:** under **Environment**, change `Cors__AllowedOrigins__0` to your website's address, such as
   `https://amazon-2077.<your-account>.workers.dev`, and save.

The free backend sleeps after 15 minutes without visitors. The next visitor waits about a minute while it wakes up, and the
shop tells them so. Tables and products are created on the first start.

## Before using this for real customers

- **There is no login.** Online, each browser gets a random visitor id, so people only see their own orders. On your own
  computer everyone is the same demo customer. Replace `HeaderCurrentUser` with real authentication.
- **No payment is taken.** A real payment provider needs its own idempotency key on each charge.
- **Set your own database password** through `ConnectionStrings__Default`. The one in this repository is for development.
- **"Amazon" is a registered trademark.** This student project is not affiliated with or endorsed by Amazon.com, Inc.
- **Replace the product photos.** They are free to use ([credits](frontend/public/products/CREDITS.md)), but some show other
  companies' products and logos.
- **Turn off the Reliability Lab** by removing `ReliabilityLab__Enabled` from `render.yaml`. While it is on, anyone can reset
  the stock. Swagger is only active in Development.
