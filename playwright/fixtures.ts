import { sanityConfig, sessionPassword } from "./env";
import { createClient } from "@sanity/client";
import { sealData } from "iron-session";

export const testMember = {
  _id: "member.e2e-playwright",
  email: "e2e-playwright@example.com",
};

export const sanityClient = createClient(sanityConfig);

export const createTestMember = (fields: Record<string, unknown> = {}) =>
  sanityClient.createOrReplace({
    _id: testMember._id,
    _type: "member",
    email: { _type: "slug", current: testMember.email },
    allowMember: true,
    allowProfile: true,
    firstName: "E2E",
    name: "Playwright",
    wantsPublicProfile: true,
    ...fields,
  });

export const deleteTestMember = () =>
  sanityClient
    .transaction()
    .delete(testMember._id)
    .delete(`drafts.${testMember._id}`)
    .commit();

// same cookie the login routes set via iron-session
export const sessionCookie = async (
  baseURL: string,
  user: Record<string, unknown> = {}
) => ({
  name: "session/kreisel",
  value: await sealData(
    {
      user: {
        isLoggedIn: true,
        email: testMember.email,
        member: true,
        profile: true,
        ...user,
      },
    },
    { password: sessionPassword }
  ),
  url: baseURL,
});

// the link sendMagicLink mails, without going through a mailbox
export const magicLink = async (email = testMember.email) =>
  `/api/auth/magicLogin?seal=${await sealData(
    { email, created_at: Date.now() },
    { password: sessionPassword }
  )}`;
