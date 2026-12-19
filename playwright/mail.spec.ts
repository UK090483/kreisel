// Mails that really go out: the app sends them to the testmail.app inbox
// (EMAIL_REDIRECT_TO), and these tests read them back from there.
import { createTestMember, deleteTestMember, testMember } from "./fixtures";
import { linkFromMail, mailCheckEnabled, waitForMail } from "./testmail";
import { test, expect } from "@playwright/test";

test.skip(
  !mailCheckEnabled,
  "TESTMAIL_API_KEY and TESTMAIL_NAMESPACE not set, mail tests skipped"
);

test.afterEach(async () => {
  await deleteTestMember();
});

test("login form mails a magic link that logs in", async ({ page }) => {
  // the mail takes a few seconds to arrive
  test.setTimeout(120_000);
  // createOrReplace also clears lastMagicLinkAt, so the throttle lets it through
  await createTestMember();
  // a little slack for clock differences between here and testmail.app
  const since = Date.now() - 10_000;

  await page.goto("/auth/login");
  await page.locator("#email").fill(testMember.email);
  await page.locator("button[type='submit']").click();
  await expect(page).toHaveURL(/\/auth\/checkMail/);

  const mail = await waitForMail({
    recipient: testMember.email,
    subject: "Magic Link",
    since,
  });

  await page.goto(linkFromMail(mail, "/api/auth/magicLogin"));
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});
