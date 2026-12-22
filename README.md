# mtlmotoparking

![mtlmotoparking preview](app/opengraph-image.jpg)

## What this is

Montreal has open data for motorcycle parking, but it is not always easy to use quickly when you are out riding. This project turns that data into a simple, map-first experience and adds lightweight community updates.

- Shows official motorcycle parking spots on an interactive map
- Lets you search by address and jump to nearby spots
- Displays spot details and recent community updates

## Stack

- Next.js (App Router) + React
- Maplibre + Mapbox search/reverse geocoding
- PostgreSQL (Neon) + Drizzle ORM
- better-auth (Google/Facebook)
- next-intl (en/fr)
- TailwindCSS + shadcn/Radix UI primitives

## Run locally

Prerequisites:

- [Bun](https://bun.sh)
- [Node.js](https://nodejs.org) (Next.js runs on Node)
- Mapbox token
- OAuth credentials (Google/Facebook) for auth flows

Setup:

```bash
sed "s/^PORT=.*/PORT=$((RANDOM % 1000 + 3000))/" .env.template > .env.local
bun install
bun run dev
```

Then open the URL Next prints. The random `PORT` lets several checkouts run side by side.

The app runs against [PGlite](https://pglite.dev), so no PostgreSQL install is needed. `bun run dev` keeps its data in `.pglite/`, while `bun run test` starts an empty in-memory database on `PORT + 1` and a fake Cloudinary on `PORT + 2` each run.

## Data source

Parking data originates from Montreal's open data API and is normalized/upserted in the app. Address resolution uses Mapbox reverse geocoding.

## Asset attribution

- Motorcycle by Poly by Google [CC-BY](https://creativecommons.org/licenses/by/3.0/) via [Poly Pizza](https://poly.pizza/m/dse64pqMKAR)

## Contributing

Issues and PRs are welcome. If you want to work on a feature, opening a quick issue first helps avoid duplicated work.

## License

Released under the MIT License. See `LICENSE`.
