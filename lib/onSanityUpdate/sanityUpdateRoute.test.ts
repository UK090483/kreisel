/**
 * @jest-environment node
 */
import handler from "../../pages/api/sanityUpdate";
import sendMail from "@lib/Email/sendMail";
import { encodeSignatureHeader, SIGNATURE_HEADER_NAME } from "@sanity/webhook";
import { createMocks } from "node-mocks-http";
import type { NextApiRequest, NextApiResponse } from "next";

jest.mock("@lib/Email/sendMail", () => ({
  __esModule: true,
  default: jest.fn(async () => true),
  templates: new Proxy({}, { get: () => () => ({}) }),
}));

const secret = "webhook-test-secret";

// a member that was just created, which mails the office
const payload = JSON.stringify({
  before: null,
  after: {
    _type: "member",
    name: "Muster",
    firstName: "Erika",
    email: { current: "erika@example.de" },
  },
});

const call = async (headers: Record<string, string>, body = payload) => {
  const { req, res } = createMocks({ method: "POST", headers });
  const done = handler(
    req as unknown as NextApiRequest,
    res as unknown as NextApiResponse
  );
  // bodyParser is off, the handler reads the stream
  req.emit("data", Buffer.from(body));
  req.emit("end");
  await done;
  return res;
};

const signed = (body = payload, key = secret) => ({
  [SIGNATURE_HEADER_NAME]: encodeSignatureHeader(body, Date.now(), key),
});

describe("/api/sanityUpdate", () => {
  beforeEach(() => {
    process.env.SANITY_WEBHOOK_SECRET = secret;
    jest.mocked(sendMail).mockClear();
  });

  it("rejects requests without signature and sends no mail", async () => {
    const res = await call({});
    expect(res._getStatusCode()).toBe(401);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("rejects requests signed with another secret", async () => {
    const res = await call(signed(payload, "guessed"));
    expect(res._getStatusCode()).toBe(401);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("rejects a valid signature over a different body", async () => {
    const res = await call(signed(), payload.replace("Erika", "Mallory"));
    expect(res._getStatusCode()).toBe(401);
  });

  it("handles correctly signed events", async () => {
    const res = await call(signed());
    expect(res._getStatusCode()).toBe(200);
    expect(sendMail).toHaveBeenCalled();
  });

  it("fails closed when the secret is not configured", async () => {
    delete process.env.SANITY_WEBHOOK_SECRET;
    const res = await call(signed());
    expect(res._getStatusCode()).toBe(500);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
