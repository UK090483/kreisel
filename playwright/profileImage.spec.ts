import {
  createTestMember,
  deleteTestMember,
  sanityClient,
  sessionCookie,
  testMember,
} from "./fixtures";
import { test, expect } from "@playwright/test";

// 1x1 transparent png
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

test.afterEach(async () => {
  await deleteTestMember();
});

test("profile image upload and delete", async ({ context, baseURL }) => {
  await createTestMember();

  const anonymous = await context.request.post("/api/profileImage", {
    multipart: { file: { name: "a.png", mimeType: "image/png", buffer: png } },
  });
  expect(anonymous.status()).toBe(401);

  await context.addCookies([await sessionCookie(baseURL!)]);

  const wrongType = await context.request.post("/api/profileImage", {
    multipart: {
      file: { name: "a.pdf", mimeType: "application/pdf", buffer: png },
    },
  });
  expect(wrongType.status()).toBe(415);

  const uploaded = await context.request.post("/api/profileImage", {
    multipart: { file: { name: "a.png", mimeType: "image/png", buffer: png } },
  });
  expect(uploaded.status()).toBe(200);

  const draft = await sanityClient.getDocument(`drafts.${testMember._id}`);
  const assetId = draft?.image?.asset?._ref as string;
  expect(assetId).toMatch(/^image-/);

  const deleted = await context.request.delete("/api/profileImage");
  expect(deleted.status()).toBe(200);
  expect(
    (await sanityClient.getDocument(`drafts.${testMember._id}`))?.image
  ).toBeUndefined();
  // nothing else references it, so the asset is gone as well
  expect(await sanityClient.getDocument(assetId)).toBeUndefined();
});
