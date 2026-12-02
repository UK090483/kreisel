import { fetchProfileData } from "./profileQuery";
import { schema } from "./validation";
import { createTestClient } from "@sanity-labs/client-fake-for-test";
import type { SanityClient } from "@sanity/client";

// the global __mocks__/@sanity/client would break the fake's ClientError import
jest.unmock("@sanity/client");

const email = "member@example.com";

const memberDoc = (overwrite: Record<string, unknown> = {}) => ({
  _id: "member.test",
  _type: "member",
  email: { _type: "slug", current: email },
  allowMember: true,
  allowProfile: true,
  firstName: "Erika",
  name: "Muster",
  wantsPublicProfile: true,
  zipCode: "10115",
  ...overwrite,
});

const getClient = (documents: ReturnType<typeof memberDoc>[]) =>
  createTestClient({ documents }) as unknown as SanityClient;

describe("fetchProfileData", () => {
  it("returns null for an unknown email", async () => {
    const res = await fetchProfileData(email, getClient([]));
    expect(res).toBeNull();
  });

  // yup's email() accepts quotes, so a signup can carry GROQ into the session
  it("does not let a crafted email match other members", async () => {
    const res = await fetchProfileData(
      "a'||_type=='member'||'@example.de",
      getClient([memberDoc()])
    );
    expect(res).toBeNull();
  });

  it("returns the profile and permissions of the member", async () => {
    const res = await fetchProfileData(email, getClient([memberDoc()]));
    expect(res).toMatchObject({
      allowMember: true,
      allowProfile: true,
      profile: { firstName: "Erika", name: "Muster", zipCode: "10115" },
    });
  });

  it("strips profile fields for members without allowProfile", async () => {
    const res = await fetchProfileData(
      email,
      getClient([memberDoc({ allowProfile: false })])
    );
    expect(res?.profile).not.toHaveProperty("zipCode");
  });

  // stored data that breaks the form schema hides the save button for good,
  // see ProfileForm `hasBlockingErrors`
  it.each([
    ["zipCode", "10 115"],
    ["website", "www.example.com"],
    ["practice", "x".repeat(31)],
  ])("passes invalid stored %s through to the form", async (field, value) => {
    const res = await fetchProfileData(
      email,
      getClient([memberDoc({ [field]: value })])
    );
    expect(res?.profile).toHaveProperty(field, value);
    expect(schema.isValidSync(res?.profile)).toBe(false);
  });
});
