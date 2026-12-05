/**
 * @jest-environment node
 */
import sendMail, { resolveEnvelope } from "./sendMail";
import MailerSendAdapter from "./sendAdapter/MailerSend.Adapter";

jest.mock("./sendAdapter/MailerSend.Adapter", () => ({
  __esModule: true,
  default: jest.fn(async () => true),
}));

const adapter = jest.mocked(MailerSendAdapter);
const template = { subject: "Magic Link", text: "text", html: "<p>html</p>" };
const realAddress = "erika@example.de";
const testInbox = "kreisel.dev@inbox.testmail.app";

describe("resolveEnvelope", () => {
  it("leaves the mail unchanged without redirect outside development", () => {
    expect(
      resolveEnvelope(
        { to: [realAddress], subject: "Hallo" },
        { SANITY_PROJECT_DATASET: "production" }
      )
    ).toEqual({ to: [realAddress], subject: "Hallo" });
  });

  it("redirects to EMAIL_REDIRECT_TO and lists the original recipients in the subject", () => {
    expect(
      resolveEnvelope(
        { to: [realAddress, "max@example.de"], subject: "Hallo" },
        { EMAIL_REDIRECT_TO: testInbox, SANITY_PROJECT_DATASET: "production" }
      )
    ).toEqual({
      to: [testInbox],
      subject: `[an: ${realAddress}, max@example.de] Hallo`,
    });
  });

  it("redirects on development when EMAIL_REDIRECT_TO is set", () => {
    expect(
      resolveEnvelope(
        { to: [realAddress], subject: "Hallo" },
        { EMAIL_REDIRECT_TO: testInbox, SANITY_PROJECT_DATASET: "development" }
      )?.to
    ).toEqual([testInbox]);
  });

  it("drops the mail on development without EMAIL_REDIRECT_TO", () => {
    expect(
      resolveEnvelope(
        { to: [realAddress], subject: "Hallo" },
        { SANITY_PROJECT_DATASET: "development" }
      )
    ).toBeNull();
  });

  it("treats a blank EMAIL_REDIRECT_TO as not set", () => {
    expect(
      resolveEnvelope(
        { to: [realAddress], subject: "Hallo" },
        { EMAIL_REDIRECT_TO: "  ", SANITY_PROJECT_DATASET: "development" }
      )
    ).toBeNull();
  });
});

describe("sendMail", () => {
  const env = process.env;

  beforeEach(() => {
    adapter.mockClear();
    process.env = { ...env };
    delete process.env.EMAIL_REDIRECT_TO;
    delete process.env.SANITY_PROJECT_DATASET;
  });

  afterAll(() => {
    process.env = env;
  });

  it("never hands the real address to the adapter when EMAIL_REDIRECT_TO is set", async () => {
    process.env.EMAIL_REDIRECT_TO = testInbox;

    await sendMail({ to: realAddress, template });

    expect(adapter).toHaveBeenCalledTimes(1);
    const sent = adapter.mock.calls[0][0];
    expect(sent.to).toEqual([{ email: testInbox }]);
    expect(sent.subject).toBe(`[an: ${realAddress}] Magic Link`);
    expect(JSON.stringify(sent.to)).not.toContain(realAddress);
  });

  it("sends nothing and warns on development without EMAIL_REDIRECT_TO", async () => {
    process.env.SANITY_PROJECT_DATASET = "development";
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

    const result = await sendMail({ to: realAddress, template });

    expect(result).toBe(false);
    expect(adapter).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("sends to the real recipients in production without redirect", async () => {
    process.env.SANITY_PROJECT_DATASET = "production";

    await sendMail({ to: [realAddress], template });

    expect(adapter.mock.calls[0][0].to).toEqual([{ email: realAddress }]);
    expect(adapter.mock.calls[0][0].subject).toBe("Magic Link");
  });
});
