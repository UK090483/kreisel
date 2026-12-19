import { previewClient } from "@services/SanityService/sanity.server";
import { IronSessionOptions, getIronSession } from "iron-session";
import { NextResponse, NextRequest } from "next/server";
import { v4 as uuid } from "uuid";
const memberType = "member";

export type User = {
  isLoggedIn: boolean;
  email?: string;
  member?: boolean;
  profile?: boolean;
};

export const sessionOptions: IronSessionOptions = {
  password: process.env.AUTH_SECRET,
  cookieName: "session/kreisel",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
  },
};

export const TTL_IN_MINUTES_MAGIC_LINK = 60;

// member emails are stored lowercase (see createNewUser)
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const eraseOneTimePassword = async ({ email }: { email: string }) => {
  if (email) {
    const { _id } = await previewClient.fetch<{ _id: string }>(
      `*[_type == '${memberType}' && email.current == $email ][0]{_id}`,
      { email }
    );

    if (_id) {
      await previewClient.patch(_id).unset(["oneTimePassword"]).commit();
    }
  }
};

export const getUserByEmail = async ({
  email,
  password,
}: {
  email: string;
  password?: string;
}) => {
  email = normalizeEmail(email);
  if (password) {
    return await previewClient.fetch<User>(
      `*[_type == '${memberType}' && email.current == $email && oneTimePassword.current == $password ][0]{'member':allowMember,'profile':allowProfile, 'email':email.current}`,
      { email, password }
    );
  }
  return await previewClient.fetch<User>(
    `*[_type == '${memberType}' && email.current == $email ][0]{'member':allowMember,'profile':allowProfile, 'email':email.current}`,
    { email }
  );
};

export const createNewUser = async ({
  email,
  name,
  firstName,
}: {
  email: string;
  name: string;
  firstName: string;
}) => {
  return previewClient.create({
    _id: `${memberType}.${uuid()}`,
    _type: memberType,
    email: { current: email, _type: "slug" },
    name,
    firstName,
  });
};

declare module "iron-session" {
  interface IronSessionData {
    user?: User;
  }
}

// without trailing slash, links append "/api/…" (KREISEL_DEV_URL is often
// set as "http://localhost:3000/")
export const baseUrl = (
  process.env.KREISEL_DEV_URL ||
  (process.env.VERCEL_ENV === "production"
    ? process.env.KREISEL_PROD_URL
    : `https://${process.env.VERCEL_URL}`) ||
  ""
).replace(/\/+$/, "");

export const getUser = async (req: NextRequest, res: NextResponse) => {
  const session = await getIronSession(req, res, sessionOptions);
  if (session.user) {
    return session.user as User;
  }
  return;
};
