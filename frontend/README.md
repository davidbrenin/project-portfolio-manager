# Portfolio Manager — frontend

Next.js (App Router) and TypeScript frontend for the fictional Meridian Digital portfolio
workspace. Milestone 1 covers the application shell, project management and employee management.

## Requirements

- Node.js 20.9 or newer (verified with Node 24)
- npm
- The FastAPI backend from `backend/` for live data (optional for a fixture-only preview)

## Start locally

```bash
cd frontend
npm install
cp .env.example .env.local   # optional, the defaults below are used without it
npm run dev
```

Open http://localhost:3000. Start the backend first if you want live data; it is expected at
http://127.0.0.1:8000 as defined in `docs/API_CONTRACT.md`.

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://127.0.0.1:8000` | Base URL of the milestone 1 API |
| `NEXT_PUBLIC_DATA_SOURCE` | `api` | `api` calls the backend, `fixtures` uses bundled demo records |
| `NEXT_ALLOWED_DEV_ORIGINS` | unset | Comma-separated proxy or tunnel hostnames allowed to load dev assets |

`NEXT_PUBLIC_*` values are read when the dev server or production build starts, so restart
`npm run dev` after editing `.env.local`.

### Preview without the backend

```bash
NEXT_PUBLIC_DATA_SOURCE=fixtures npm run dev
```

Fixture mode uses the fictional records copied from `data/seed` in `lib/fixtures.ts`. The shell
shows a persistent “Fixture data” banner and the footer states the active data source. Fixture
changes live in memory only and reset on reload. Switch back by setting
`NEXT_PUBLIC_DATA_SOURCE=api`; no code changes are needed.

## Screens

| Route | Purpose |
|---|---|
| `/` | Overview and milestone scope |
| `/projects` | Project list with loading, empty and API error states |
| `/projects/new` | Create a project |
| `/projects/{id}/edit` | Edit a project |
| `/employees` | Employee list with loading, empty and API error states |
| `/employees/new` | Create an employee |
| `/employees/{id}/edit` | Edit an employee |

Forms validate against the contract before submitting: names must be non-blank, money is entered
in US dollars and sent as integer cents, the deadline must not be earlier than the start date,
progress is a whole number from 0 to 100 and weekly capacity is a whole number from 1 to 168.
FastAPI `422` field details are mapped back onto the matching inputs, and network or server
failures appear in a focused error summary while the entered values are preserved.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint with the Next.js core-web-vitals and TypeScript rules |
| `npm run typecheck` | TypeScript project check |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## Tests

`npm test` runs 49 Vitest tests across nine files. Components render with Testing Library and
jsdom; API behaviour is exercised against real local `node:http` servers instead of mocked
`fetch`. Coverage includes:

- Contract validation (dates, money, capacity, priority, progress)
- API client requests, `404`, `422` field mapping, `5xx` and unreachable-backend messages
- Fixture repository create/edit/404 behaviour
- Project and employee list loading, seed records, empty and API error states with retry
- Create and edit form validation, payload conversion and server error display
- Load/save flow of the project edit view

## Scope and limitations

Milestone 1 only. Assignments, dashboard analytics, AI recommendations and decision approval are
deferred. There is no authentication, no deletion and no offline persistence in fixture mode. The
frontend sends the complete editable record on `PATCH`; the API contract allows a partial subset,
so a future optimisation can send only changed fields.
