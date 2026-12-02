// Next.js API route support: https://nextjs.org/docs/api-routes/introduction
import UpdateEventManager from "@lib/onSanityUpdate/EventManager";
import parser from "@lib/onSanityUpdate/DataParser";
import {
  memberLocked,
  memberUnlocked,
  profileLocked,
  profileUnlocked,
  profileChanged,
  profileApproved,
  memberCreated,
  memberErased,
} from "@lib/onSanityUpdate/Events";
import sendMail, { templates } from "@lib/Email/sendMail";
import testUser from "testUser";
import { isValidSignature, SIGNATURE_HEADER_NAME } from "@sanity/webhook";
import type { NextApiRequest, NextApiResponse, PageConfig } from "next";

// the signature is computed over the raw body
// eslint-disable-next-line import/no-unused-modules
export const config: PageConfig = { api: { bodyParser: false } };

const readBody = (req: NextApiRequest) =>
  new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer | string) =>
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk)
    );
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });

// eslint-disable-next-line import/no-unused-modules
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<any>
) {
  const secret = process.env.SANITY_WEBHOOK_SECRET;
  if (!secret) {
    // eslint-disable-next-line no-console
    console.error("SANITY_WEBHOOK_SECRET is not set");
    return res.status(500).json({ message: "webhook not configured" });
  }

  if (req.method !== "POST") {
    return res.status(405).end();
  }

  const body = await readBody(req);
  const signature = req.headers[SIGNATURE_HEADER_NAME];
  if (
    typeof signature !== "string" ||
    !isValidSignature(body, signature, secret)
  ) {
    return res.status(401).json({ message: "invalid signature" });
  }

  const manager = new UpdateEventManager(
    [
      memberLocked,
      memberUnlocked,
      profileLocked,
      profileUnlocked,
      profileChanged,
      profileApproved,
      memberCreated,
      memberErased,
    ],
    async (e, data) => {
      //console.log({ e, data });
      if (e.includes("memberCreated")) {
        const name = data?.after?.name || "";
        const firstName = data?.after?.firstName;
        const email = data?.after?.email?.current;
        if (
          firstName === testUser.firstName ||
          email === "konradullrich@me.com"
        ) {
          await sendMail({
            to: "konradullrich@me.com",
            template: templates.memberCreated({
              name: `${firstName} ${name}`,
            }),
          });
          return;
        }
        await sendMail({
          to: "web@konradullrich.com",
          template: templates.memberCreated({ name: `${firstName} ${name}` }),
        });
        await sendMail({
          to: "mariekeklein@kreiselhh.de",
          template: templates.memberCreated({ name: `${firstName} ${name}` }),
        });
      }
      if (e.includes("profileChanged")) {
        const name = data?.after?.name || "";
        const firstName = data?.after?.firstName;
        const email = data?.after?.email?.current;
        if (
          firstName === testUser.firstName ||
          email === "konradullrich@me.com"
        ) {
          await sendMail({
            to: "konradullrich@me.com",
            template: templates.profileChangesNeedsReview({
              name: `${firstName} ${name}`,
            }),
          });
          return;
        }
        await sendMail({
          to: "mariekeklein@kreiselhh.de",
          template: templates.profileChangesNeedsReview({
            name: `${firstName} ${name}`,
          }),
        });
      }
    },
    () => {
      console.error("error");
    }
  );
  await manager.run(parser(JSON.parse(body)));
  res.status(200).json({});
}
