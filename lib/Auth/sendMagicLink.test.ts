/**
 * @jest-environment node
 */
import sendMail from "@lib/Email/sendMail";
import { createTestClient } from "@sanity-labs/client-fake-for-test";
import { createMocks } from "node-mocks-http";
import type { NextApiRequest, NextApiResponse } from "next";

jest.unmock("@sanity/client");

// sessionOptions reads AUTH_SECRET at import time
process.env.AUTH_SECRET = "x".repeat(32);
const handler: typeof import("../../pages/api/auth/sendMagicLink").default =
  require("../../pages/api/auth/sendMagicLink").default;

const mockClient = createTestClient({
  documents: [
    {
      _id: "member.test",
      _type: "member",
      email: { _type: "slug", current: "erika+praxis@example.de" },
      allowMember: true,
    },
  ],
});

jest.mock("@services/SanityService/sanity.server", () => ({
  get previewClient() {
    return mockClient;
  },
}));

jest.mock("@lib/Email/sendMail", () => ({
  __esModule: true,
  default: jest.fn(async () => true),
  templates: { magicLink: (link: string) => ({ link }) },
}));

const send = async (email: string) => {
  const { req, res } = createMocks({ method: "POST", query: { email } });
  await handler(
    req as unknown as NextApiRequest,
    res as unknown as NextApiResponse
  );
  return res;
};

describe("sendMagicLink", () => {
  beforeEach(() => jest.mocked(sendMail).mockClear());

  // members are stored lowercase, people type whatever their phone suggests
  it.each([
    "erika+praxis@example.de",
    "Erika+Praxis@Example.DE",
    " erika+praxis@example.de ",
  ])("finds the member for %j", async (email) => {
    const res = await send(email);
    expect(res._getStatusCode()).toBe(200);
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "erika+praxis@example.de" })
    );
  });

  it("answers 404 and sends nothing for unknown emails", async () => {
    const res = await send("nobody@example.de");
    expect(res._getStatusCode()).toBe(404);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
