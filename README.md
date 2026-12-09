# BOLD Pickleball (Astro)

Marketing site + member booking UI for BOLD Pickleball. Static hosting uses demo `localStorage` data unless you point the frontend at the NestJS APIs.

## Frontend (Astro)

```bash
npm install
npm run dev
```

Site base path: `/Bold-website` (GitHub Pages).

### API preview mode (UAT)

Copy `.env.example` → `.env` and set:

```bash
PUBLIC_API_BASE=http://localhost:3000/api/v1
PUBLIC_SG_API_BASE=http://localhost:3001/api/v1
```

Restart `npm run dev`. BOLD `/console` and booking use `PUBLIC_API_BASE`. Social Games guest + admin use `PUBLIC_SG_API_BASE`.

## Backends

| Service | Folder | Default port | Frontend env |
| --- | --- | --- | --- |
| BOLD | [api/](./api/README.md) | 3000 | `PUBLIC_API_BASE` |
| Social Games | [sg-api/](./sg-api/README.md) | 3001 | `PUBLIC_SG_API_BASE` |

Quick start (both APIs + UAT databases):

```bash
docker compose up --build
```

- BOLD Postgres: `localhost:5432` / `bold`
- Social Games Postgres: `localhost:5434` / `social_games`
- Prod simulations: `bold_prod` on `5433`, `social_games_prod` on `5435` (not used by default compose API services)

Build all three apps:

```bash
npm run build
npm run build --prefix api
npm run build --prefix sg-api
```

## Cut 2026-11-16

- Adds `api/` (NestJS, plain SQL, JWT auth, bookings, CMS, admin)
- Wires React islands when `PUBLIC_API_BASE` is set
- Does **not** change production GitHub Pages behavior without that env var

## Cut 2026-12-09b

- Social Games backend in `sg-api/` with its own PostgreSQL database
- BOLD `api/` no longer hosts `sg_*` tables or routes