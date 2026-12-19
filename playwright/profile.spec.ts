import {
  createTestMember,
  deleteTestMember,
  sanityClient,
  sessionCookie,
  testMember,
} from "./fixtures";
import { test, expect } from "@playwright/test";

test.describe("profile save", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([await sessionCookie(baseURL!)]);
  });

  test.afterEach(async () => {
    await deleteTestMember();
  });

  test("explains why saving is blocked when stored data is invalid", async ({
    page,
  }) => {
    // stored data like this comes from edits in the Studio, which has no
    // validation for these fields
    await createTestMember({ zipCode: "10 115" });

    let profilePosts = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/profile"))
        profilePosts++;
    });

    await page.goto("/profile");
    await expect(
      page.locator("#zipCode"),
      "no profile form: the app server reads another dataset than the test setup"
    ).toBeVisible();
    await expect(page.getByText("es sind nur Nummern zugelassen")).toBeVisible();

    const save = page.getByRole("button", { name: "Speichern" });
    const hint = page.locator("#formInvalidHint");
    await expect(save).not.toBeVisible();

    await page.locator("#city").fill("Hamburg");
    await expect(save).toBeVisible();
    await expect(hint).toBeVisible();

    await save.click();
    await expect(page.locator("#zipCode")).toBeFocused();
    expect(profilePosts).toBe(0);

    await page.locator("#zipCode").fill("10115");
    await expect(hint).not.toBeVisible();

    const response = page.waitForResponse(
      (res) =>
        res.request().method() === "POST" && res.url().endsWith("/profile")
    );
    await save.click();
    expect((await response).ok()).toBe(true);

    // the API answers only after the draft is written
    const draft = await sanityClient.getDocument(`drafts.${testMember._id}`);
    expect(draft).toMatchObject({ zipCode: "10115", city: "Hamburg" });
  });
  test("saves profile fields as draft and withdraws the approval", async ({
    page,
  }) => {
    await createTestMember({ approved: true });

    await page.goto("/profile");
    await expect(page.locator("#practice")).toBeVisible();

    await page.locator("#practice").fill("Praxis E2E");
    await page.locator("#zipCode").fill("20095");
    await page.locator("#focus").click();
    await page.getByRole("option", { name: "Dyslexie" }).click();
    await page.keyboard.press("Escape");
    await page.locator("#offersInternship").click();

    const response = page.waitForResponse(
      (res) =>
        res.request().method() === "POST" && res.url().endsWith("/profile")
    );
    await page.getByRole("button", { name: "Speichern" }).click();
    expect((await response).ok()).toBe(true);

    // changes wait as a draft for review in the Studio; the published
    // profile goes offline until it is approved again
    const draft = await sanityClient.getDocument(`drafts.${testMember._id}`);
    expect(draft).toMatchObject({
      practice: "Praxis E2E",
      zipCode: "20095",
      offersInternship: true,
      focus: ["dyslexie"],
    });
    const published = await sanityClient.getDocument(testMember._id);
    expect(published).toMatchObject({ approved: false });
    expect(published).not.toHaveProperty("practice");

    // the form starts clean again after the save
    await expect(
      page.getByRole("button", { name: "Speichern" })
    ).not.toBeVisible();
  });
});
