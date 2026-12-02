/**
 * @jest-environment node
 */
import { POST, DELETE } from "../../app/api/profileImage/route";
import { getUser } from "@lib/Auth/IronSession/IronSession";
import { createTestClient } from "@sanity-labs/client-fake-for-test";
import { NextRequest, NextResponse } from "next/server";

jest.unmock("@sanity/client");

const email = "member@example.com";
let client: ReturnType<typeof createTestClient> & {
  assets: { upload: jest.Mock };
};

jest.mock("@services/SanityService/sanity.server", () => ({
  get previewClient() {
    return client;
  },
}));

jest.mock("@lib/Auth/IronSession/IronSession", () => ({
  getUser: jest.fn(),
}));

const member = (overwrite: Record<string, unknown> = {}) => ({
  _id: "member.test",
  _type: "member",
  email: { _type: "slug", current: email },
  allowProfile: true,
  firstName: "Erika",
  ...overwrite,
});

const setup = (documents: Record<string, unknown>[]) => {
  client = Object.assign(
    createTestClient({
      documents: documents as { _id: string; _type: string }[],
    }),
    { assets: { upload: jest.fn(async () => ({ _id: "image-new-png" })) } }
  );
  jest.mocked(getUser).mockResolvedValue({ isLoggedIn: true, email });
};

const upload = (file?: Blob) => {
  const body = new FormData();
  if (file) body.append("file", file, "file");
  return POST(
    new NextRequest("http://localhost/api/profileImage", {
      method: "POST",
      body,
    }),
    new NextResponse()
  );
};

const png = (bytes = 10) =>
  new Blob([new Uint8Array(bytes)], { type: "image/png" });

describe("POST /api/profileImage", () => {
  it("answers 401 without session", async () => {
    setup([member()]);
    jest.mocked(getUser).mockResolvedValue(undefined);
    expect((await upload(png())).status).toBe(401);
  });

  it("answers 403 for members without allowProfile", async () => {
    setup([member({ allowProfile: false })]);
    expect((await upload(png())).status).toBe(403);
    expect(client.assets.upload).not.toHaveBeenCalled();
  });

  it.each([
    ["no file", undefined, 400],
    ["a pdf", new Blob(["%PDF"], { type: "application/pdf" }), 415],
    ["a file over 1 MB", png(1_000_001), 413],
  ])("rejects %s", async (_, file, status) => {
    setup([member()]);
    expect((await upload(file)).status).toBe(status);
    expect(client.assets.upload).not.toHaveBeenCalled();
  });

  it("writes the image into the draft and keeps pending edits", async () => {
    setup([
      member(),
      member({ _id: "drafts.member.test", firstName: "Erika (pending)" }),
    ]);
    const res = await upload(png());
    expect(res.status).toBe(200);

    const draft = await client.getDocument("drafts.member.test");
    expect(draft).toMatchObject({
      firstName: "Erika (pending)",
      image: { asset: { _ref: "image-new-png" } },
    });
    const original = await client.getDocument("member.test");
    expect(original).toMatchObject({ approved: false });
  });
});

describe("DELETE /api/profileImage", () => {
  const erase = () =>
    DELETE(
      new NextRequest("http://localhost/api/profileImage", {
        method: "DELETE",
      }),
      new NextResponse()
    );

  it("answers 401 without session", async () => {
    setup([member()]);
    jest.mocked(getUser).mockResolvedValue(undefined);
    expect((await erase()).status).toBe(401);
  });

  it("removes the image from the draft", async () => {
    const image = { _type: "image", asset: { _ref: "image-old-png" } };
    setup([member({ image }), member({ _id: "drafts.member.test", image })]);
    expect((await erase()).status).toBe(200);
    const draft = await client.getDocument("drafts.member.test");
    expect(draft).not.toHaveProperty("image");
  });
});
