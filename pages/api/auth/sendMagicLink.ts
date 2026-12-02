// pages/api/sendEmail.ts
import {
  getUserByEmail,
  sessionOptions,
  baseUrl,
  normalizeEmail,
} from "@lib/Auth/IronSession/IronSession";
import sendMail, { templates } from "@lib/Email/sendMail";
import { previewClient } from "@services/SanityService/sanity.server";
import { NextApiRequest, NextApiResponse } from "next";
import { sealData } from "iron-session";

// one mail per member and minute, stored on the member so it holds across
// serverless instances; stops the form from being used to flood a mailbox
const MAGIC_LINK_INTERVAL_MS = 60_000;

const claimSendSlot = async (email: string) => {
  const member = await previewClient.fetch<{
    _id: string;
    lastMagicLinkAt?: string;
  } | null>(
    `*[_type == 'member' && email.current == $email && !(_id in path("drafts.**"))][0]{_id, lastMagicLinkAt}`,
    { email }
  );
  if (!member) return false;
  const last = member.lastMagicLinkAt
    ? new Date(member.lastMagicLinkAt).getTime()
    : 0;
  if (Date.now() - last < MAGIC_LINK_INTERVAL_MS) return false;
  await previewClient
    .patch(member._id)
    .set({ lastMagicLinkAt: new Date().toISOString() })
    .commit();
  return true;
};

// eslint-disable-next-line import/no-unused-modules
export default async function sendMagicLinkRoute(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).send({});
  }

  const email =
    typeof req.query.email === "string" && normalizeEmail(req.query.email);

  if (!email) {
    return res.status(400).send({});
  }

  const user = await getUserByEmail({ email });
  const seal = await sealData(
    {
      email,
      created_at: Date.now(),
    },
    {
      password: sessionOptions.password,
    }
  );

  if (user) {
    if (!(await claimSendSlot(email))) {
      return res.status(429).send({});
    }
    await sendMail({
      to: email,
      template: templates["magicLink"](
        `${baseUrl}/api/auth/magicLogin?seal=${seal}`
      ),
    });
    return res.status(200).send({ ok: true });
  }

  if (!user) {
    res.status(404).send({});
  }
}
