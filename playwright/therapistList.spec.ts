import { sanityClient } from "./fixtures";
import { test, expect } from "@playwright/test";

// read-only: uses the members and the page that exist in the dataset
let path: string;

test.beforeAll(async () => {
  const slug = await sanityClient.fetch<string | null>(
    `*[_type == "page" && !(_id in path("drafts.**"))
      && count(content[_type == "listing" && contentType == "therapist"]) > 0][0].slug.current`
  );
  test.skip(!slug, "no page with a therapist listing in this dataset");
  path = "/" + slug;
});

test.use({ viewport: { width: 320, height: 640 } });

test("pagination fits on a small phone", async ({ page }) => {
  await page.goto(path);
  await expect(page.getByTestId("therapistCount")).toHaveText(/\d+ Einträge?/);

  const nav = page.getByRole("navigation", { name: "Seiten" }).first();
  await expect(nav).toBeVisible();
  expect(await nav.getByRole("button", { name: /^Seite / }).count()).toBe(
    // 1 2 3 4 5 … last
    6
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("pagination below the list jumps back to the list", async ({ page }) => {
  await page.goto(path);
  const bottom = page.getByRole("navigation", { name: "Seiten" }).last();
  await bottom.getByRole("button", { name: "Nächste Seite" }).click();

  await expect(
    bottom.getByRole("button", { name: "Seite 2", exact: true })
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByTestId("therapistCount")).toBeInViewport();
});

test("profile closes with Escape and the close button, filter stays", async ({
  page,
}) => {
  await page.goto(path);
  await page.getByRole("listitem").first().getByRole("link").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/therapist=/);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/therapist=/);

  // with an active plz filter
  const prefix = await sanityClient.fetch<string>(
    `*[_type == "member" && show == true && defined(zipCode)][0].zipCode`
  );
  await page.goto(`${path}?plz=${prefix.slice(0, 2)}`);
  await page.getByRole("listitem").first().getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`plz=${prefix.slice(0, 2)}`));
  await dialog.getByRole("button", { name: "Schließen" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`plz=${prefix.slice(0, 2)}`));
  await expect(page).not.toHaveURL(/therapist=/);
});

test("selected plz show as chips, removable one by one or all", async ({
  page,
}) => {
  const zips = await sanityClient.fetch<string[]>(
    `array::unique(*[_type == "member" && show == true && defined(zipCode)].zipCode)`
  );
  const [a, b] = Array.from(
    new Set(zips.filter((z) => /^\d{2}/.test(z)).map((z) => z.slice(0, 2)))
  );
  await page.goto(`${path}?plz=${a},${b}`);

  const chips = page.getByTestId("selectedPlz");
  await expect(chips).toContainText(`${a}...`);
  await expect(chips).toContainText(`${b}...`);

  await chips.getByRole("button", { name: `PLZ ${a}... entfernen` }).click();
  await expect(chips).not.toContainText(`${a}...`);
  await expect(page).toHaveURL(new RegExp(`plz=${b}$`));

  await chips.getByRole("button", { name: "Alle zurücksetzen" }).click();
  await expect(chips).toBeHidden();
  await expect(page).not.toHaveURL(/plz=/);
});
