import {
  createTestMember,
  deleteMembersByEmail,
  deleteTestMember,
  expiredTimestamp,
  magicLink,
  sanityClient,
  sessionCookie,
  signupLink,
  testMember,
} from "./fixtures";
import { test, expect } from "@playwright/test";

const signOut = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: "Sign out" });

test.afterEach(async () => {
  await deleteTestMember();
});

test.describe("removed endpoints", () => {
  // both created sessions or members without any credential check
  for (const path of ["/api/auth/login", "/api/test/userTest"]) {
    test(`${path} is gone`, async ({ request }) => {
      const res = await request.post(path, {
        data: { email: testMember.email },
      });
      // no API route left; the [[...slug]] page answers POST with 405
      expect([404, 405]).toContain(res.status());
    });
  }
});

test("unsigned sanity webhook is not processed", async ({ request }) => {
  const res = await request.post("/api/sanityUpdate", {
    data: { before: null, after: { _type: "member", name: "x" } },
  });
  // 500 when SANITY_WEBHOOK_SECRET is missing locally, 401 otherwise
  expect([401, 500]).toContain(res.status());
});

test.describe("logged out", () => {
  test("profile redirects to login", async ({ page }) => {
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test("member area redirects to login", async ({ page }) => {
    await page.goto("/mitgliederbereich");
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test("unknown email gets no magic link", async ({ page }) => {
    await page.goto("/auth/login");
    await page.locator("#email").fill("nobody-e2e@example.com");
    await page.locator("button[type='submit']").click();
    await expect(page.getByText("der user ist nicht zu finden")).toBeVisible();
  });
});

test.describe("login", () => {
  test("magic link logs in and sign out logs out", async ({ page }) => {
    await createTestMember();
    await page.goto(await magicLink());
    await expect(signOut(page)).toBeVisible();

    await signOut(page).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("magic link works when the email was typed in other case", async ({
    page,
  }) => {
    await createTestMember();
    await page.goto(await magicLink(testMember.email.toUpperCase()));
    await expect(signOut(page)).toBeVisible();
  });

  test("login form sends the email url-encoded", async ({ page }) => {
    // fulfilled here, so no mail goes out
    let sentEmail: string | null = null;
    await page.route("**/api/auth/sendMagicLink*", (route) => {
      sentEmail = new URL(route.request().url()).searchParams.get("email");
      return route.fulfill({ status: 200, json: { ok: true } });
    });
    await page.goto("/auth/login");
    await page.locator("#email").fill("Erika+Praxis@Example.de");
    await page.locator("button[type='submit']").click();
    await expect(page).toHaveURL(/\/auth\/checkMail/);
    expect(sentEmail).toBe("Erika+Praxis@Example.de");
  });

  test("login form explains the mail throttle", async ({ page }) => {
    await page.route("**/api/auth/sendMagicLink*", (route) =>
      route.fulfill({ status: 429, json: {} })
    );
    await page.goto("/auth/login");
    await page.locator("#email").fill(testMember.email);
    await page.locator("button[type='submit']").click();
    await expect(
      page.getByText("Es wurde gerade schon ein Link verschickt")
    ).toBeVisible();
  });

  test("one time password works exactly once", async ({ page }) => {
    const password = `e2e-${Date.now()}`;
    await createTestMember({
      oneTimePassword: { _type: "slug", current: password },
    });

    const login = async () => {
      await page.goto("/auth/login_credentials");
      await page.locator("#email").fill(testMember.email);
      await page.locator("#password").fill(password);
      await page.getByRole("button", { name: "Login" }).click();
    };

    await login();
    await expect(signOut(page)).toBeVisible();
    const member = await sanityClient.getDocument(testMember._id);
    expect(member?.oneTimePassword).toBeUndefined();

    await signOut(page).click();
    await login();
    await expect(
      page.getByText("Email und Password passen leider nicht zusammen")
    ).toBeVisible();
  });

  test("expired magic link does not log in", async ({ page }) => {
    await createTestMember();
    await page.goto(await magicLink(testMember.email, expiredTimestamp()));
    await expect(page).toHaveURL(/\/auth\/error\?error=linkExpired/);
    await expect(signOut(page)).toHaveCount(0);
  });

  test("tampered magic link does not log in", async ({ page }) => {
    await createTestMember();
    const link = await magicLink();
    // flip one character inside the seal's signature at the end
    const tampered =
      link.slice(0, -2) + (link.at(-2) === "a" ? "b" : "a") + link.at(-1);
    expect(tampered).not.toBe(link);
    await page.goto(tampered);
    await page.goto("/");
    await expect(signOut(page)).toHaveCount(0);
  });
});

test.describe("signup", () => {
  const newMember = {
    email: "e2e-signup@example.com",
    firstName: "E2E",
    name: "Signup",
  };

  test.beforeEach(async () => {
    await deleteMembersByEmail(newMember.email);
  });
  test.afterEach(async () => {
    await deleteMembersByEmail(newMember.email);
  });

  test("verification link creates the member and logs in", async ({ page }) => {
    await page.goto(
      await signupLink({ ...newMember, email: "E2E-Signup@Example.com " })
    );
    await expect(signOut(page)).toBeVisible();

    const created = await sanityClient.fetch(
      `*[_type == "member" && email.current == $email]{firstName, name}`,
      { email: newMember.email }
    );
    // stored once and lowercase, whatever was typed
    expect(created).toEqual([{ firstName: "E2E", name: "Signup" }]);
  });

  test("expired verification link creates nothing", async ({ page }) => {
    await page.goto(await signupLink(newMember, expiredTimestamp()));
    await expect(page).toHaveURL(/\/auth\/error\?error=verification/);
    const count = await sanityClient.fetch(
      `count(*[_type == "member" && email.current == $email])`,
      { email: newMember.email }
    );
    expect(count).toBe(0);
  });

  test("verification link without seal shows the expired page", async ({
    page,
  }) => {
    await page.goto("/api/auth/signup");
    await expect(page).toHaveURL(/\/auth\/error\?error=linkExpired/);
  });
});

test.describe("profile status", () => {
  test("not yet approved member sees the status, no profile fields", async ({
    page,
    context,
    baseURL,
  }) => {
    await createTestMember({ allowMember: false, allowProfile: false });
    await context.addCookies([
      await sessionCookie(baseURL!, { member: false, profile: false }),
    ]);
    await page.goto("/profile");
    await expect(
      page.getByText(
        "Sie sind noch nicht für den Mitgliederbereich frei geschaltet."
      )
    ).toBeVisible();
    await expect(page.locator('input[type="file"]')).toHaveCount(0);
  });

  test("a crafted session email cannot read another member's profile", async ({
    page,
    context,
    baseURL,
  }) => {
    await createTestMember();
    // passes yup's email(); used to break out of the GROQ string literal
    await context.addCookies([
      await sessionCookie(baseURL!, { email: "a'||_type=='member'||'@x.de" }),
    ]);
    await page.goto("/profile");
    await expect(page.locator("h1")).toHaveText("Dein Kreisel Profil");
    await expect(page.locator("#firstName")).toHaveCount(0);
  });

  test("approved member sees the status and can open the member area", async ({
    page,
    context,
    baseURL,
  }) => {
    await createTestMember();
    await context.addCookies([await sessionCookie(baseURL!)]);
    await page.goto("/profile");
    await expect(page.getByText("Mitgliedsstatus: bestätigt")).toBeVisible();

    await page.goto("/mitgliederbereich");
    await expect(page).toHaveURL(/\/mitgliederbereich/);
  });
});
