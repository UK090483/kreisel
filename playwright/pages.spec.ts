import { sanityConfig } from "./env";
import { createTestMember, deleteTestMember, sessionCookie } from "./fixtures";
import { fetchStaticPaths } from "../lib/SanityPageBuilder/lib/fetchStaticPaths";
import { createClient } from "@sanity/client";
import { test, expect, type Page } from "@playwright/test";

// Visits every published page of the dataset once.
// Paths come from the same function Next uses for getStaticPaths, so the
// home page and pages with a pageType get the URLs the site really has.
// No token: drafts must not show up here, they 404 on the site.
const publicClient = createClient({
  projectId: sanityConfig.projectId,
  dataset: sanityConfig.dataset,
  apiVersion: sanityConfig.apiVersion,
  useCdn: false,
  perspective: "published",
});

// pages below this segment are only shown to logged-in members
// (client-side check in lib/Auth/AuthContext.tsx)
const isMemberPath = (path: string) =>
  path.split("/")[1] === "mitgliederbereich";

let publicPaths: string[] = [];
let memberPaths: string[] = [];

test.beforeAll(async () => {
  const { paths: params } = await fetchStaticPaths({
    doc: "page",
    client: publicClient,
  });
  const paths = params.map((p) =>
    typeof p === "string" ? p : "/" + (p.params.slug ?? []).join("/")
  );
  publicPaths = paths.filter((path) => !isMemberPath(path));
  memberPaths = paths.filter(isMemberPath);
  expect(publicPaths.length, "dataset has no public pages").toBeGreaterThan(0);
});

// collects uncaught errors of the page, cleared per visited path
const trackErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

const expectPageLoads = async (page: Page, path: string, errors: string[]) => {
  errors.length = 0;
  const response = await page.goto(path);

  expect.soft(response?.status(), `status of ${path}`).toBeLessThan(400);
  await expect.soft(page, `title of ${path}`).toHaveTitle(/KREISEL/);
  expect.soft(page.url(), `${path} was redirected`).toContain(path);
  expect.soft(errors, `uncaught errors on ${path}`).toEqual([]);
};

// one `next dev` compile per page can take a while
const timeoutFor = (count: number) => Math.max(count, 1) * 30_000;

test("every public page loads without errors", async ({ page }) => {
  test.setTimeout(timeoutFor(publicPaths.length));
  const errors = trackErrors(page);

  for (const path of publicPaths) {
    await test.step(path, () => expectPageLoads(page, path, errors));
  }
});

test.describe("member pages", () => {
  test.beforeEach(() => {
    test.skip(memberPaths.length === 0, "no member pages in this dataset");
  });

  test("send logged-out visitors to the login", async ({ page }) => {
    test.setTimeout(timeoutFor(memberPaths.length));

    for (const path of memberPaths) {
      await test.step(path, async () => {
        await page.goto(path);
        await expect
          .soft(page, `${path} without login`)
          .toHaveURL(/\/auth\/login/);
      });
    }
  });

  test("load for a logged-in member", async ({ page, context, baseURL }) => {
    test.setTimeout(timeoutFor(memberPaths.length));
    await createTestMember();
    await context.addCookies([await sessionCookie(baseURL!)]);
    const errors = trackErrors(page);

    try {
      for (const path of memberPaths) {
        await test.step(path, () => expectPageLoads(page, path, errors));
      }
    } finally {
      await deleteTestMember();
    }
  });
});

test("unknown page answers with 404", async ({ page }) => {
  const response = await page.goto("/diese-seite-gibt-es-nicht-e2e");
  expect(response?.status()).toBe(404);
});
