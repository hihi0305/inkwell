# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Inkwell is a course-project blogging platform that grows one lecture at a time ("one lecture, one increment"), so code comments often say which lecture or section introduced something. `docs/` holds the requirements, design, ADRs, security and quality records. `docs/BACKLOG.md` is the product backlog, and `README.md` holds the Definition of Done and the local setup steps.

### Layout

- **Server** (`server/`): Express 5, Node 22, ES modules, Prisma 7, PostgreSQL. Layers: routes -> services -> repositories (see Server architecture below).
- **Client** (`client/`): React 19, Vite, Tailwind 4 (via `@tailwindcss/vite`), react-router 7. Call the API with relative `/api/...` paths. The Vite dev server proxies `/api` to `localhost:4000`.
- **E2E** (repo root, `e2e/`): Playwright against the real server and client. `playwright.config.js` starts both dev servers with `npm run dev`, or reuses ones already running.

There is no root build. `server/`, `client/` and the root (Playwright only) each have their own `package.json` and `node_modules`.

## Rules (mandatory)

1. Never trust identity from a request body. Use `req.user.id`, which `requireAuth` sets from the verified token.
2. Never return a database row to the client. Run anything about a user through `toPublicUser()` (`server/src/dto/user.dto.js`).
3. Every change comes with tests that would fail without it.
4. Never weaken a check (CI job, lint rule, rate limit or test) to make it pass. Fix the cause instead.
5. Never write secrets into files. Never commit `.env` files.
6. Work on a branch and open a pull request. `main` is protected.
7. Use the Conventional Commits types from `docs/process/SCM-POLICY.md`: feat, fix, test, docs, refactor, chore, security. Format: `<type>(<scope>): <summary>`. Branches are named `<type>/<short-description>`.

## Verification commands

Run all of these before considering a change done.

| Where | Command | What it does |
|---|---|---|
| `server/` | `npm test` | Jest unit + integration tests |
| `server/` | `npm test -- --coverage` | Same, with coverage (what CI runs) |
| `client/` | `npx vitest run` | Component tests |
| `client/` | `npx eslint .` | Lint (same as `npm run lint`) |
| `client/` | `npm run build` | Production bundle must build |
| repo root | `npx playwright test --project=chromium` | E2E + accessibility |

- **Never run plain `npx jest`.** It drops the `--experimental-vm-modules` flag that this ES-module server needs, so it fails. Go through `npm test`, and pass Jest arguments after `--`.
- Single server test file: `npm test -- src/services/__tests__/post.service.test.js`. Single test by name: `npm test -- -t "full flow"`.
- Single client test file: `npx vitest run src/components/__tests__/PostEditor.test.jsx`.
- E2E runs Chromium only, because of the auth rate limiter: 5 requests per 10 minutes per IP, shared by `/api/auth/register` and `/api/auth/login`, counting every request. Do not relax it for tests.
  - `e2e/publish-flow.spec.js` runs serially and makes 4 auth requests per run (1 registration through the UI and 3 logins). No other spec calls `/api/auth`.
  - Playwright retries a serial file as a whole, so a CI retry within the same 10 minutes needs 4 more requests and gets a 429. The spec then fails with "auth rate limit reached"; a retry cannot turn a real failure into a pass.
  - Locally, Playwright reuses a dev server that is already running, along with its request count. Restart the server, or wait 10 minutes, before running E2E again.

## Local setup

Requires Node >= 22 and a local Postgres 16. Follow `README.md` for the database container, its credentials, and `server/.env`.

- `npm test` reads `server/.env.test`, which must point `DATABASE_URL` at the separate `inkwell_test` database, never the dev one, because the tests wipe tables. The README shows how to create it and run migrations against it once.
- `npm run dev` (server, port 4000) runs `node --watch --env-file=.env src/index.js`.
- Prisma: run `npx prisma generate` after `npm install` or any schema change. Use `npx prisma migrate deploy` to apply migrations and `npx prisma migrate dev --name <name>` to create one after editing `prisma/schema.prisma`. The config refuses to load without `DATABASE_URL`, even for `generate`. It lives in `server/prisma7.config.ts`; the Dockerfile copies it into the image as `prisma.config.ts`.
- `docker compose up` runs Postgres (host port 5433) and the server image (port 3000). It reads `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` from the root `.env`. The image's entrypoint retries `prisma migrate deploy` before starting.
- The k6 scripts in `load-tests/` read their target from `BASE_URL`.

## Server architecture (ADR-001: modular monolith)

Requests go through the layers in this order: routes -> services -> repositories -> `src/db/client.js` (Prisma).

- **Routes** (`src/routes/`) are thin. They parse and validate the request, call a service, and map errors to HTTP. No business rules go here.
- **Services** (`src/services/`) hold the domain logic, exported as plain objects (`PostService`, `AuthService`, `TokenService`), not classes.
- **Repositories** (`src/repositories/`) are the only application code allowed to use Prisma or raw SQL. They import the shared client from `src/db/client.js` (which uses the `@prisma/adapter-pg` driver adapter), never `@prisma/client` directly.
- **Test exception:** test infrastructure may use Prisma directly for setup and teardown. That covers `src/test-utils/fixtures.js` (`createTestUser`, `createTestPost`, `tokenFor`, and `resetDatabase`, which deletes in foreign-key order) and the integration tests under `src/routes/__tests__/`. Keep this exception. Integration tests call `resetDatabase()` in `beforeEach` and must call `prisma.$disconnect()` in `afterAll`, or Jest hangs on the open connection pool.
- `src/app.js` builds the Express app and `src/index.js` only calls `listen`. Tests import `app` and drive it with supertest.

Cross-cutting pieces, and how they currently behave:

- **Auth**: `TokenService` signs JWTs (15 min access, 7 day refresh). `requireAuth` verifies the Bearer token and sets `req.user = { id, email }`. `post.routes.js` overwrites any `authorId` sent in the body, and `DELETE /api/posts/:id` checks ownership. Security tests cover both.
- **User data in responses**: `toPublicUser()` is an allowlist of `id` and `displayName`. `AuthService.register` and `AuthService.login` both return `user: toPublicUser(user)`, and the feed query (`PostRepository.findPublished`) maps each post's author through it.
- **Events**: `src/events/event-bus.js` is an in-process pub/sub. `PostService.publish` emits `post.published`. Listeners in `src/events/listeners/` register themselves on import, so a new listener must also be imported in `app.js`. `/api/stats` reads an in-memory counter kept by one of these listeners.
- **Search**: `PostService` hands search off to a strategy object (`services/search/substring-search.strategy.js`). Swapping the single `searchStrategy` assignment changes search for the whole app.
  - Known open bug: `PostRepository.searchPublished` doesn't include each post's author in its query, but still passes `post.author` to `toPublicUser()`. A search that matches any post therefore throws, so `GET /api/posts?search=...` should return 500. It is not fixed yet.
- **Errors**: the JSON error shape is `{ error: { code, message } }`. `app.js` mounts an inline final error handler. `middleware/error-handler.js` (which hides messages when `NODE_ENV=production`) exists but is not currently mounted.
- **Pagination**: `GET /api/posts?page&pageSize&search` takes positive integers; anything else returns 400 `INVALID_PAGINATION`. `pageSize` is capped at 100. Repositories fetch `pageSize + 1` rows to compute `hasMore`, and the response is `{ posts, page, hasMore }`.

## Client

- **Routing:** `App.jsx` wraps the app in `BrowserRouter` and `AuthProvider`. `AppRoutes.jsx` defines the routes: `/` Feed, `/write` PostEditor (protected by `RequireAuth`, which redirects to `/login` when signed out), `/login` LoginForm and `/register` RegisterForm. Tests render `AppRoutes` inside a `MemoryRouter` to start at any URL.
- **Shared sign-in state:** components read and change it only through `useAuth()` (`lib/auth-context.js`), which provides `session`, `signIn()` and `signOut()`. They never use `localStorage` directly.
- **Storage:** `lib/auth.js` persists the session in `localStorage`. `readSession()` counts as signed in only when both the token and a valid `{ id, displayName }` user are stored. Otherwise `AuthProvider` treats the user as signed out and clears both keys.
- **API calls:** components call `fetch("/api/...")` directly. A 401 when publishing signs the user out and redirects to `/login`.

## CI/CD

- **Required checks on PRs to `main`:**
  - `dependency-audit`: `npm audit --audit-level=high` for server and client
  - `server-tests`: Jest with coverage
  - `client-tests`: vitest and the production build
  - `e2e-tests`: Playwright; runs only after the server and client tests pass
  - `docker-build`
- **Image:** every push to `main` builds and pushes `ghcr.io/<owner>/inkwell-server:<sha>`.
- **Staging** (`cd-staging.yml`): runs automatically after CI succeeds on a push to `main`. It deploys that exact image to Render through a deploy hook, without rebuilding, then runs smoke tests and an informational k6 load test.
- **Production** (`cd-production.yml`): never starts automatically. Someone has to start it by hand (`workflow_dispatch`) and give it the full 40-character SHA of an image already checked on staging. That manual trigger is separate from approval: the `production` GitHub Environment can also require a reviewer to approve before the job runs, but that setting lives in GitHub, not in this repo.
- **Render:** `render.yaml` declares the Render services and database.
- Keep shell scripts on LF line endings (`.gitattributes`), because `docker-entrypoint.sh` runs on Linux.
