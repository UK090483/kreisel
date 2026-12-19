# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Website for KREISEL (German-only, locale `de` from `app.config.json`). Next.js 14 (mostly Pages Router, one App Router route in `app/api/profileImage`) with Sanity as CMS (Studio on Sanity v6 / React 19; the root Next app still resolves `sanity` 3.x / React 18). Deployed on Vercel. Besides CMS-driven pages it has a member area: members sign up / log in, edit their therapist profile, and changes are reviewed in Sanity Studio before going public.

## Commands

Package manager: pnpm (v8). The Sanity Studio in `studio/` is a separate package with its own `node_modules` (npm, `package-lock.json`).

```bash
pnpm dev                      # Next dev server on :3000
pnpm build && pnpm start      # production build
pnpm lint                     # next lint --fix (only PageBuilder, components, hooks, lib, services)
pnpm test                     # Jest unit tests with coverage
pnpm exec jest lib/onSanityUpdate/Events.test.ts   # single Jest file
pnpm exec jest -t "test name"                      # single Jest test by name
pnpm test:e2e                 # Playwright e2e (playwright/); starts its own `next dev` on :3100, refuses the production dataset, creates/deletes its own test member
PLAYWRIGHT_BASE_URL=https://… pnpm test:e2e   # same tests against a running deployment (no own dev server)

cd studio && npm run dev      # Sanity Studio locally
cd studio && npm run deploy   # runs Studio jest tests first (predeploy), then sanity deploy
```

Env vars needed by the app: `SANITY_PROJECT_ID`, `SANITY_PROJECT_DATASET`, `SANITY_API_TOKEN` (preview/write client), `SANITY_WEBHOOK_SECRET` (must match the secret of the Sanity webhook that calls `/api/sanityUpdate`; unsigned or missing → rejected), plus email and session secrets typed in `env.d.ts` (`EMAIL_SERVER_*`, `EMAIL_FROM`, `AUTH_SECRET`, `IRONSESSION_PASSWORD`). Studio uses `SANITY_STUDIO_*` (see `studio/env.d.ts`). Local values live in `.env.local`. `.env.development.local` (root and `studio/`, git-ignored) points `next dev` / `sanity dev` at the `development` dataset; builds and deploys use `production`. The preview link needs `SANITY_STUDIO_PREVIEW_SECRET` (studio) to equal `SANITY_PREVIEW_SECRET` (app).

CI (`.github/workflows`): Jest on every push; Playwright e2e (`.github/workflows/e2e.yml`) runs against each successful Vercel preview deployment (never production) with `SANITY_PROJECT_DATASET=development`; it needs the GitHub secrets `SANITY_PROJECT_ID`, `SANITY_API_TOKEN`, `AUTH_SECRET` (same value as the Vercel preview) and `VERCEL_AUTOMATION_BYPASS_SECRET`. `playwright/mail.spec.ts` reads real mails back from the testmail.app inbox that `EMAIL_REDIRECT_TO` points to (Vercel Preview: tag `preview`, `.env.development.local`: tag `dev`); it needs `TESTMAIL_API_KEY` and `TESTMAIL_NAMESPACE` and is skipped without them. CI passes the key only when the deployed commit is the head of `develop` (Vercel sets `deployment.ref` to the SHA, not the branch), because the free tier allows 100 mails a month. A scheduled job exports the Sanity dataset to S3.

## Architecture

### PageBuilder: schema + query + frontend per feature

`PageBuilder/` is the core. Each block/content type keeps its Sanity schema and its GROQ query side by side (e.g. `Blocks/hero/hero.schema.tsx` + `hero.query.tsx`). The frontend rendering lives either in a `frontend/` subfolder or in `components/Organism/*`.

- `PageBuilder/schema.ts` aggregates all schemas; it is imported directly by `studio/sanity.config.tsx`, so the Studio and the Next app share one schema source. Schema changes in `PageBuilder/` affect the Studio.
- `PageBuilder/composedQueries.ts` composes the per-block query fragments into `contentQuery` / `pageQuery` and the matching TypeScript result types (`ContentResult`, `PageData`).
- `PageBuilder/Content.tsx` maps a block's `_type` to its React component via `BodyParser`.

Adding a new block therefore means touching: the block's schema + query, `schema.ts`, `composedQueries.ts` (query string and result union type), and `Content.tsx`.

Rich text (`PageBuilder/RichText`) follows the same pattern: Portable Text "plugs" (custom block types like EventPlug, GSheet, ImageGallery, InfoBox) and marks (Tooltip, HandUnderline) each have their own schema and are registered in `schema.ts`.

### Page rendering

`pages/[[...slug]].tsx` is the catch-all for all Sanity `page` documents. Data fetching goes through `lib/SanityPageBuilder/lib` (`fetchStaticPaths`, `fetchStaticProps`, preview handling, ISR with `revalidate`). Page data is put into `PageBuilder/AppContext` and read with `useAppContext()` by layout, navigation and footer. Redirects are loaded from the Sanity `siteConfig` document at build time in `next.config.js`.

Sanity clients: `services/SanityService/sanity.server.tsx` exports `sanityClient` (CDN, read) and `previewClient` (token, drafts and writes). `services/SanityService/sanity.tsx` is the client-side variant.

### Member area / auth

- Session auth via `iron-session` (`lib/Auth/IronSession`), API routes in `pages/api/auth/*` (magic link login, credentials login, signup, logout, user). Pages use `withIronSessionSsr`; some leftovers still use `next-auth` (types, `getToken` in `lib/ApiMiddleWare/AuthMiddleware.ts` and `lib/Profile/profileEndpoint.tsx`).
- `lib/ApiMiddleWare` holds API middlewares (auth check, formdata parsing).
- Profile editing: `pages/profile.tsx` + `lib/Profile/*` (form fields, yup validation in `validation.tsx`, shared by client and `pages/api/profile.ts`). Profile data is written to the Sanity `member` document via `previewClient`.

### Sanity webhook

`pages/api/sanityUpdate.ts` receives Sanity webhooks. `lib/onSanityUpdate` diffs before/after document state (`DataParser`) and detects named events (`Events.ts`: memberCreated, profileChanged, profileApproved, member/profile locked/unlocked, ...) through `EventManager`, which then triggers emails (`lib/Email`, templates in `template.ts`). `testUser.ts` defines the test member used by e2e tests; mails for it are rerouted.

### Studio

`studio/` contains Studio-only customizations in `studio/parts` (desk structure, document actions, badges, initial value templates, production preview URL). Schemas themselves come from `../PageBuilder/schema`.

Because the Studio bundles `../PageBuilder`, `studio/sanity.cli.ts` dedupes `react`, `react-dom`, `react-icons`, `styled-components` and `sanity` in Vite, and `studio/tsconfig.json` maps them to `studio/node_modules` via `paths`. Without that, shared schema files resolve the root app's React 18 / sanity 3 copies. Keep both lists in sync when PageBuilder schemas import a new React-based package.

## Conventions

- Path aliases (tsconfig + `jest.config.js` `moduleNameMapper`): `@services/*`, `@lib/*`, plus bare `components/`, `lib/`, `hooks/`, `pages/`, `PageBuilder/` from the repo root. When adding an alias, update both files.
- ESLint enforces `import/order`, `unused-imports/no-unused-imports` and warns on `import/no-unused-modules`; files whose exports are consumed by Next/Sanity (pages, configs) carry `/* eslint-disable import/no-unused-modules */`.
- Styling: Tailwind (with `prettier-plugin-tailwindcss` class sorting).
- Jest ignores `studio/` and `playwright/`; the Sanity client is auto-mocked in `__mocks__/@sanity/client.tsx`, and `next.config.js` stubs the client when `NODE_ENV=test`. For query/data logic prefer `@sanity-labs/client-fake-for-test` (in-memory GROQ via groq-js) with `jest.unmock("@sanity/client")`, see `lib/Profile/profileQuery.test.ts`.
- Component tests are Jest + Testing Library, next to the component (`*.test.tsx`). `tests/renderWithContext.tsx` renders with a mocked Next router and the AppContext, and `renderPageBuilderComponent` runs a block's GROQ query against in-memory data first. End-to-end tests are Playwright only (`playwright/`). There is no Cypress anymore.
- UI copy and Studio labels are in German.
