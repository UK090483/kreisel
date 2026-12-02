# Sanity Studio upgrade plan

**Repository:** kreisel
**Planning for:** `studio/`, resolved via `studio/package-lock.json` and `studio/node_modules`. The Studio is deployed with `sanity deploy` from this directory.
**Other trees in repo:** the repository root (`pnpm-lock.yaml`, Next.js app). It also resolves `sanity` 3.10.3, `react` 18.2.0 and `styled-components` 5.3.10. That tree matters to the Studio because the shared schema in `../PageBuilder` resolves its imports from there (see section 3).
**Generated:** 2026-12-02
**Current:** sanity 3.10.3
**Target:** sanity 6.27.0 (`latest`, published 2026-12-02 19:15 UTC, a few hours before this plan). Fallback: 6.26.0 (2026-12-01). Its dependency list differs only in the lockstep internal packages (`@sanity/util`, `@sanity/types`, `@sanity/schema`, `@sanity/mutator`, `@sanity/diff`, `@sanity/validation`, `@sanity/access-ui`), so both releases need the same work. See question 1 in section 9.
**Span:** 3 major boundaries: v3 → v4, v4 → v5, v5 → v6

> Version data retrieved from the npm registry on 2026-12-02. Re-verify before acting on this plan if significant time has passed.

> **Status 2026-12-02: Stop 0 and Stop 1 applied in `studio/`.**
> - `npm ls` shows one copy each: `sanity` 6.27.0, `@sanity/ui` 4.4.14, `@sanity/icons` 5.4.0, `react` 19.3.1, `styled-components` 6.7.0.
> - `tsc`, `jest` and `sanity build` pass, and the bundle contains only React 19.3.1.
> - `sanity-plugin-vercel-deploy` was replaced with `sanity-plugin-dashboard-widget-vercel` (`vercelWidget()` in `dashboardTool`). It needs a Vercel token and project ID entered once in the Studio dashboard.
> - `studio/tsconfig.json` maps `sanity`, `react` and `react-icons` to the studio's `node_modules` so `../PageBuilder` type-checks against v6. `react-icons` went to ^5.7.0.
> - Still open: the functional checklist in section 11 (needs a logged-in Studio) and the questions in section 9.

## Start here

**Sequence**

1. **Stop 0, still on 3.10.3:** make the shared `PageBuilder` code resolve the Studio's React (section 3), and remove `sanity-plugin-vercel-deploy` (section 7).
2. **Stop 1, sanity 6.27.0:** React 19.2, styled-components 6, all plugins at `latest`, code edits from section 8. This is a single hop across v4, v5 and v6. Section 10 says why and what that costs.

**Skipping these breaks the plan**

- **`sanity-plugin-vercel-deploy` blocks v4 and later.** Every published version peers `sanity ^3`.
- **`npm run deploy` will fail at `predeploy`.** `sanity` 6 is ESM-only (`"type": "module"`, no `typesVersions`). The Jest test in `studio/parts/resolveActions.test.ts` loads it through `ts-jest` in CommonJS mode with `moduleResolution: "node"`.
- **Shared schema files resolve React from the root tree.** `PageBuilder/**/*.schema.tsx` contains JSX and `react-icons`. Those files resolve `react` from the root `node_modules`, which is React 18. With the Studio on React 19, two Reacts end up in one bundle.

**Changes that fail silently**

- Smart typography turns on in Portable Text (v5). It writes curly quotes and dashes into stored content.
- The default search strategy changes to `groq2024` (v6). Result order and counts shift.
- Scheduled drafts turn on by default (4.14.0).

**Decisions needed:** 4 questions in section 9.

## 1. Summary

The Studio's custom code is small. There are no `@sanity/ui` imports, no `sanity/_internal` imports, no `auth` block and no custom inputs. There is one custom document action, one badge, one structure file, one icon import and a custom `vite` alias. The schema is shared with the Next.js app through `../PageBuilder`, and that coupling is what makes this more than a dependency bump: the shared files must resolve the same React and `sanity` as the Studio.

The other two non-trivial parts: the Vercel deploy plugin has no v4+ release, and the Studio's own Jest setup cannot load ESM-only `sanity` 6 as configured.

## 2. Already satisfied

- **Node:** `sanity@6.27.0` declares `engines.node: >=22.12`. The local machine runs 22.19.0, which satisfies it. CI and the build host are unknown (question 2).
- **No `auth` block** in `studio/sanity.config.tsx`, so the v6 `auth.providers` replace-not-append change does not apply.
- **No `enableLegacySearch`, `beta.form.enhancedObjectDialog`, `sheetList`, `unstable_use*`, `useClient()` or `ServerStyleSheet` usage** in `studio/` or `PageBuilder/`.
- **No `data-slate` references** in source, styles or `cypress/`, so the 6.3.0 Portable Text DOM change does not apply.
- **No `sanity/_internal` or `sanity/_singletons` imports.**
- **No `@sanity/ui` imports** in custom code, so the `@sanity/ui` v4 prop renames (`space` → `gap` and others) do not apply.
- **No TypeGen** (no `typegen` config, no `sanity typegen` script), so the v5 TypeGen output changes do not apply.
- **`deployment.autoUpdates`, `appId`, `studioHost`** are all unset in `studio/sanity.cli.ts`, so the 6.9.0 autoUpdates enforcement does not apply.
- **No preview fields resolved through a reference** (`title: 'x.y'` pattern) in `PageBuilder/`. The known `groq2024` regression therefore has no candidates. The general search behavior change still applies (section 5).

## 3. Needs attention before you start

These conditions exist in the current tree before any version changes. Fixing them first removes variables from the upgrade hop.

**3.1 Shared schema code resolves React from the root tree. This one is load-bearing.**

`studio/sanity.cli.ts` aliases `PageBuilder` to `../PageBuilder`. Files there import `react-icons` (11 schema files) and contain JSX (8 `.tsx` schema files, for example `PageBuilder/RichText/Plugs/InfoBoxPlug/InfoBoxPlug.schema.tsx`). Vite resolves those bare imports from the file's location, which is the repository root's `node_modules`. Today both trees have React 18.2.0, so the problem is invisible. After the Studio moves to React 19.2 and the root stays on 18, schema icons and preview components would be created by React 18 and rendered by React 19. React 19 does not render elements from React 18.

The Sanity CLI's Vite config was checked (`@sanity/cli@8.37.1`) and does not dedupe React. Two fixes, either one works:

- Dedupe in `studio/sanity.cli.ts` so Vite always resolves these packages from the Studio's root (snippet in section 8).
- Or move the root app to React 19 at the same time. That is a larger change tied to the Next.js upgrade.

Expected after the dedupe: one `react` copy in the Studio bundle. **Unverified.** Only a build can confirm it. Check with `npm run build` in `studio/`, then look for a single React chunk.

**3.2 Two `@sanity/icons` majors are in the Studio tree today.** 2.10.0 is direct, 1.3.10 comes via `@sanity/incompatible-plugin`. This is harmless at 3.10.3 and goes away when the plugins are bumped.

## 4. Requirements to meet

| Requirement | Read from | Current | Where to change |
| --- | --- | --- | --- |
| `react` / `react-dom` `^19.2.2` | `sanity@6.27.0` peerDependencies | 18.2.0 | `studio/package.json`. Also `react-is` → 19.x |
| `styled-components` `^6.1.15` | `sanity@6.27.0` peerDependencies | 5.3.6 (studio) | `studio/package.json` |
| Node `>=22.12` | `sanity@6.27.0` engines | 22.19.0 local | `engines`/`.nvmrc` (none exist). Vercel and CI are unknown (question 2) |
| `moduleResolution` `bundler` (or `node16`/`nodenext`) | `@sanity/icons@5.4.0` and `sanity@6.27.0` resolve types only through `exports` (no `typesVersions`) | `"node"` in `studio/tsconfig.json` | `studio/tsconfig.json` |

## 5. Breaking changes that apply

### Breaks the build or the Studio

| Change | Boundary | Applies because | Action |
| --- | --- | --- | --- |
| `sanity` is ESM-only | v4+ line (`"type": "module"` on 6.27.0) | `studio/package.json` `predeploy: jest`. `studio/jest.config.js` uses the `ts-jest` CJS preset, and `parts/resolveActions.ts` imports `useDocumentOperation` from `sanity` at runtime | Mock `sanity` in the test, or switch Jest to ESM. See section 8 |
| Root-tree React resolution | v5 (React 19) | Section 3.1 | Vite dedupe, section 8 |
| `sanity-plugin-vercel-deploy` peers `sanity ^3` only | v4 | `studio/sanity.config.tsx:51` | Remove it. Section 7 |
| `sanity-plugin-iframe-pane` v5: no default export, `reload.revision` removed | plugin major | `studio/parts/deskStructure.tsx:4,14` | Section 8 |
| `@sanity/icons` v5: root `ComposeIcon` is a `never` stub | shared package major | `studio/parts/deskStructure.tsx:6` | `import {ComposeIcon} from '@sanity/icons/Compose'` (text taken from the package's own `@deprecated` tag) |
| Vite 8 with a custom `vite` config | v6 | `studio/sanity.cli.ts` sets `resolve.alias` | Run `sanity build` early. The alias function form is plain Vite config and should carry over |
| `deskTool` / `sanity/desk` deprecated | v3 line | `sanity.config.tsx:8`, `parts/deskStructure.tsx:3` | Still exported in 6.27.0, but marked `@deprecated Import structureTool from sanity/structure`. Switch now, section 8 |

### Changes behavior, needs a decision

| Change | Boundary | Applies because | Decision |
| --- | --- | --- | --- |
| **Smart typography on by default** in the Portable Text editor. It writes `"` → curly quotes, `--` → dash, `...` → ellipsis into stored content | v5.0.0 | Rich text schemas in `PageBuilder/RichText/*` | Keep it, or disable it in the PT editor config? Check that the web fonts (`GT Zirkon`) have these glyphs. Question 3 |
| **Search default `groqLegacy` → `groq2024`** | v6.0.0 | No `search` config set | Editors' search results and order shift. `search: {strategy: 'groqLegacy'}` restores the old behavior temporarily |
| **Scheduled drafts on by default** | 4.14.0 | Applies to every project crossing it | Want it, or switch it off? Question 4 |
| **React strict mode on in dev** | v6.0.0 | Applies to all. `resolveActions.ts` uses `useDocumentOperation` | Leave it on, and check the Approve action in `sanity dev` |
| Pasting a URL in Portable Text creates a link annotation | 5.8.0 | Rich text has a `link` mark (`PageBuilder/RichText/marks/Link`) | Check that the frontend renderer handles the mark shape the Studio writes |
| Federated Media Library asset source is the default view | 6.21.0 | `sanity-plugin-media` is installed | Check which asset picker editors see. Configure `form.image.assetSources` if the plugin's picker should stay first |

### Worth knowing, no action

- 6.27.0 adds v7 deprecation notices on many `sanity` exports. Expect editor warnings, not breakage.
- 5.18.0: `sanity start` is deprecated in favor of `sanity preview`. `studio/package.json` has `"start": "sanity start"`. Rename it to `preview` when convenient.
- 5.15.0: the CLI rejects unknown flags. The scripts use none.
- 6.9.0: `defineType`/`defineField` return types became stricter. Expect a few new type errors in `PageBuilder` schemas.
- `@sanity/orderable-document-list` is in `studio/package.json` but imported nowhere. Remove it instead of upgrading it.

## 6. Dependency changes

```jsonc
// studio/package.json
"dependencies": {
  "sanity": "6.27.0",                                   // was ^3.10.3
  "@sanity/vision": "6.27.0",                           // was ^3.0.6, lockstep with sanity (peer sanity ^6.27.0)
  "@sanity/dashboard": "^6.0.24",                       // was ^3.1.2
  "sanity-plugin-dashboard-widget-document-list": "^3.0.26", // was ^1.0.1
  "sanity-plugin-iframe-pane": "^5.0.45",               // was ^2.1.1
  "sanity-plugin-media": "^6.6.7",                      // was ^2.0.0-v3-studio.3
  "@sanity/icons": "^5.4.0",                            // was ^2.10.0, matches sanity@6.27.0's dependency
  "@sanity/image-url": "^2.2.0",                        // was ^1.0.2, only if used (no import found in studio/)
  "react": "^19.2.2",                                   // was ^18.2.0
  "react-dom": "^19.2.2",                               // was ^18.2.0
  "react-is": "^19.2.2",                                // was ^18.2.0
  "styled-components": "^6.1.15",                       // was ^5.2.0
  // removed: "sanity-plugin-vercel-deploy" (no v4+ support)
  // removed: "@sanity/orderable-document-list" (unused)
},
"devDependencies": {
  "typescript": "^5.9.3"                                // was ^4.0.0; 5.9.3 is the newest 5.x. latest is 7.0.2 (see note)
}
```

Note on TypeScript: `latest` is 7.0.2. `sanity@6.27.0` itself builds with `^7.0.2`. `ts-jest`'s compatibility with TS 7 was not checked, so 5.9.3 is the conservative choice while Jest still uses `ts-jest`.

Every plugin's `latest` above depends on `@sanity/ui ^4.4.14` and `@sanity/icons ^5.4.0`, the same ranges `sanity@6.27.0` declares. Expected: a single `@sanity/ui` 4.x and `@sanity/icons` 5.x. **Unverified.** Settle it with:

```sh
cd studio && npm install && npm ls @sanity/ui @sanity/icons react styled-components
```

## 7. Plugins

| Plugin | Installed | Latest | Peer `sanity` | Owner (`repository`) | Verdict |
| --- | --- | --- | --- | --- | --- |
| `@sanity/vision` | 3.10.3 | 6.27.0 | `^6.27.0` | `sanity-io/sanity` | compatible, bump to 6.27.0 |
| `@sanity/dashboard` | 3.1.2 | 6.0.24 | `^5 \|\| ^6.0.0-0` | `sanity-io/plugins` | compatible, bump |
| `sanity-plugin-dashboard-widget-document-list` | 1.x | 3.0.26 | `^5 \|\| ^6.0.0-0` (+ peer `@sanity/dashboard ^6.0.24`) | `sanity-io/plugins` | compatible, bump together with dashboard |
| `sanity-plugin-iframe-pane` | 2.x | 5.0.45 | `^5 \|\| ^6.0.0-0` | `sanity-io/plugins` | compatible, **API changes** (section 8) |
| `sanity-plugin-media` | 2.0.2 | 6.6.7 | `^5 \|\| ^6.0.0-0` | `sanity-io/plugins` | compatible, bump |
| `@sanity/orderable-document-list` | 1.x | 2.0.32 | `^5 \|\| ^6.0.0-0` | `sanity-io/plugins` | unused, remove |
| `sanity-plugin-vercel-deploy` | 3.3.3 | 4.0.0 (2025-10-02) | `^3` | third party (`ndimatteo/sanity-plugin-vercel-deploy`) | **blocked** |

### Blocked on a third-party plugin: `sanity-plugin-vercel-deploy`

Used for the "Deploy" tool in the Studio (`vercelDeployTool()`, `studio/sanity.config.tsx:51`). Every published version, including 4.0.0 (2025-10-02), declares `peerDependencies.sanity: "^3"`. The repository is not archived; the last push was 2026-02-11. No existing issue about v4+ support was found.

Ask first whether the plugin is still needed. Pages use ISR (`revalidate: true` in `pages/[[...slug]].tsx`), so content changes reach the site without a redeploy. A full redeploy is only needed for build-time data such as `next.config.js` redirects from `siteConfig`. A Vercel Deploy Hook URL triggered from a Sanity webhook covers that without a Studio plugin. Recommended: remove it.

## 8. Code changes

**`studio/sanity.cli.ts`: dedupe packages shared with `../PageBuilder`**

```ts
vite: (prevConfig) => ({
  ...prevConfig,
  resolve: {
    ...prevConfig.resolve,
    // VERIFY: run `sanity build` and confirm one React copy in the output -
    // Vite `resolve.dedupe` forces resolution from the Studio root
    dedupe: [...(prevConfig.resolve?.dedupe ?? []), 'react', 'react-dom', 'react-icons', 'styled-components', 'sanity'],
    alias: {
      ...prevConfig.resolve?.alias,
      '@': __dirname,
      PageBuilder: path.join(path.dirname(__dirname), './PageBuilder'),
    },
  },
}),
```

**`studio/sanity.config.tsx`**

```ts
// before
import { deskTool } from "sanity/desk";
import { vercelDeployTool } from "sanity-plugin-vercel-deploy";
deskTool({ structure, defaultDocumentNode }),
vercelDeployTool(),

// after
import { structureTool } from "sanity/structure";
structureTool({ structure, defaultDocumentNode }),
```

**`studio/parts/deskStructure.tsx`**

```ts
// before
import { StructureResolver, DefaultDocumentNodeResolver } from "sanity/desk";
import Iframe, { IframeOptions } from "sanity-plugin-iframe-pane";
import { ComposeIcon } from "@sanity/icons";
reload: { revision: false, button: false },

// after
import type { StructureResolver, DefaultDocumentNodeResolver } from "sanity/structure";
import { Iframe, type IframeOptions } from "sanity-plugin-iframe-pane";
import { ComposeIcon } from "@sanity/icons/Compose";
reload: { button: false },
```

Read from the `sanity-plugin-iframe-pane@5.0.45` type declarations: `Iframe` is a named export, `IframeOptions.reload` only has `button`, and the `url` resolver signature is `(document, perspective) => string | Error | undefined | Promise<…>`. `resolveProductionUrlDocument(doc)` still fits it.

**`studio/tsconfig.json`**: set `"moduleResolution": "bundler"` and fix the trailing comma after `"paths"`.

**`studio/jest.config.js` / `parts/resolveActions.test.ts`**: the test only exercises `resolveActions` filtering. The cheapest route is to mock `sanity` in the test so the ESM package never loads:

```ts
// VERIFY: confirm ts-jest compiles with this mock before relying on predeploy
jest.mock("sanity", () => ({ useDocumentOperation: jest.fn() }));
```

Keep the `DocumentActionComponent` / `DocumentActionsContext` imports as `import type` so they are erased at compile time.

## 9. Questions only you can answer

1. **6.27.0 or 6.26.0?** 6.27.0 is only hours old. 6.26.0 needs the same work (it differs only in lockstep internals). Do you want a day or two of soak time?
2. **Which Node version runs the Studio build and the Vercel build?** No `.nvmrc` or `engines` exists. `sanity deploy` runs wherever someone runs it, so it needs Node ≥ 22.12. The backup workflow `.github/workflows/backupS3.yml` installs `@sanity/cli` on the runner default.
3. **Smart typography:** is Portable Text content consumed anywhere that compares strings exactly, or rendered with fonts that lack curly quotes and dashes? If so, disable typography in the PT config before editors type.
4. **Scheduled drafts:** do editors want this feature, or should it be off?
5. **Vercel deploy button:** is anything other than ISR content updates using it, for example the redirects from `siteConfig`?
6. **History for 3.10.3 → 3.90.x is not covered.** The upstream changelog starts at 3.91.0, so there is no consolidated source for that range. The v3 → v4 boundary itself is covered, and 3.91.0 → 4.0.0 was read (only the Node 18 removal is breaking). The 80 minors below that were not examined. Test the custom action, badge, structure and the `initialValueTemplates` more broadly than the findings alone suggest.

## 10. Suggested sequence

1. **Stop 0, stay on 3.10.3, pinned to the current lockfile versions:** add the Vite dedupe (section 3.1), remove `sanity-plugin-vercel-deploy` and `@sanity/orderable-document-list`, and mock `sanity` in the Jest test. Verify with `npm run build` and `npm test`.
2. **Stop 1, sanity 6.27.0:** apply all of section 6 and section 8 together. Verify with `npm ls` (section 6), `npm run build`, `npm test`, then `npm run dev` and the test checklist below.

**Why not intermediate stops at 4.22.1 / 5.31.2 / 3.99.0:** this was checked against the registry.

- 3.99.0 already requires `styled-components ^6.1.15`.
- The newest plugin versions that peer 3.99.0 depend on mismatched `@sanity/ui` majors: core `^2.16.4`, but `@sanity/dashboard@5.0.1` `^3.1.0` and `sanity-plugin-media@4.3.6` `^3.2.0`.
- A clean v3 or v4 stop would need further version walks for four plugins.
- The v4 boundary only adds a Node floor that is already met.

Given that the custom code surface is one action, one badge and one structure file, a single hop is cheaper.

**The cost:** a failure in Stop 1 could come from any of the three boundaries or from a plugin major. Isolating it means bisecting (for example, temporarily removing plugins from `sanity.config.tsx`) rather than reading this plan.

## 11. Test checklist

**Build and types**

- [ ] `cd studio && npm ls @sanity/ui @sanity/icons react styled-components` shows one copy each
- [ ] `npm run build` succeeds (Vite 8 + custom alias + dedupe)
- [ ] `npx tsc --noEmit` in `studio/`: fix the new `defineType`/`defineField` inference errors in `PageBuilder`
- [ ] `npm test` (= `predeploy`) passes

**Functional**

- [ ] Schema icons from `react-icons` render in the document lists (proves the dedupe worked)
- [ ] Structure: Settings list, the `ComposeIcon` item and the Preview iframe pane (`mobile` default size, no reload button)
- [ ] Approve action on a `member` document publishes and patches correctly under strict mode
- [ ] Badge "needs Review" / "Reviewed" on `member`
- [ ] Dashboard widgets: "Mitglieder" lists and "Has Lorem text"
- [ ] Media plugin: browse and upload, and which asset source opens by default
- [ ] Vision tool (dev only)
- [ ] Type `"quotes" -- ...` in a rich text field and check the stored value and frontend rendering
- [ ] Search for a member by name and compare the results with the current Studio
- [ ] `new document` menu still hides `menuConfig` and `seoConfig`; `pageByPageType` template works

## 12. Sources

- npm registry, 2026-12-02: `sanity` dist-tags/time/engines/peers/dependencies for 6.27.0, 6.26.0 and 3.99.0; all plugins listed in section 7 (peers, dependencies, `repository`, `time.modified`); `@sanity/cli@8.37.1`; `typescript` dist-tags
- Type declarations read from the packed tarballs: `sanity@6.27.0` (`desk.d.ts`, `structure.d.ts`), `@sanity/icons@5.4.0` (`ComposeIcon` `never` stub), `sanity-plugin-iframe-pane@5.0.45` (`IframeOptions`, `Iframe`)
- `https://raw.githubusercontent.com/sanity-io/sanity/main/CHANGELOG.md`: read 6.12.0 → 6.27.0 and 3.91.0 → 4.0.0
- Release notes: `sanity` v4.0.0, v5.0.0, v6.0.0 (GitHub releases)
- v3 → v4 guide: https://www.sanity.io/docs/help/v3-to-v4 · v6: https://www.sanity.io/blog/sanity-studio-v6 · general: https://www.sanity.io/docs/studio/upgrade
