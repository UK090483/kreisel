import { previewClient } from "@services/SanityService/sanity.server";
import { getUser } from "@lib/Auth/IronSession/IronSession";
import { NextResponse, NextRequest } from "next/server";
import { SanityClient } from "@sanity/client";

// same types the upload input accepts
const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
const maxBytes = 1_000_000;

type MemberDoc = {
  _id: string;
  _type: string;
  allowProfile?: boolean;
  image?: { asset?: { _ref?: string } };
};

const error = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

// eslint-disable-next-line import/no-unused-modules
export const POST = async (req: NextRequest, res: NextResponse) => {
  const user = await getUser(req, res);

  if (!user || !user.email) {
    return error("unauthorized", 401);
  }

  const items = await getMemberDocs(previewClient, user.email);
  const original = items.find((i) => !i._id.startsWith("drafts"));
  // only approved profiles show an image, don't collect assets for others
  if (!original?.allowProfile) {
    return error("profile not allowed", 403);
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof Blob)) {
    return error("No files received.", 400);
  }

  if (!allowedTypes.includes(file.type)) {
    return error("only png, jpeg or webp images are allowed", 415);
  }

  if (file.size > maxBytes) {
    return error("File to Big max 1mb allowed", 413);
  }

  const imageResult = await previewClient.assets.upload("image", file);

  // keep pending profile edits: build on the draft when there is one
  const draft = items.find((i) => i._id.startsWith("drafts"));
  await previewClient
    .transaction()
    .createOrReplace({
      ...(draft ?? original),
      image: {
        _type: "image",
        asset: { _ref: imageResult._id, _type: "reference" },
      },
      _id: "drafts." + original._id,
    })
    .patch(previewClient.patch(original._id).set({ approved: false }))
    .commit();

  return NextResponse.json({ ok: true });
};

// eslint-disable-next-line import/no-unused-modules
export const DELETE = async (req: NextRequest, res: NextResponse) => {
  const user = await getUser(req, res);

  if (!user || !user.email) {
    return error("unauthorized", 401);
  }
  await eraseImage(previewClient, user.email);
  return NextResponse.json({ ok: true });
};

const getMemberDocs = (client: SanityClient, email: string) =>
  client.fetch<MemberDoc[]>(
    `*[_type == 'member' && email.current == $email ][]`,
    { email }
  );

const eraseImage = async (client: SanityClient, email: string) => {
  const items = await getMemberDocs(client, email);

  const original = items.find((i) => !i._id.startsWith("drafts"));
  const draft = items.find((i) => i._id.startsWith("drafts"));
  const target = draft ?? original;
  const assetId = target?.image?.asset?._ref;

  if (!target || !assetId) {
    return;
  }

  await client.patch(target._id).unset(["image"]).commit();

  // the published document may still reference the asset until the draft
  // is approved; Sanity refuses to delete it then, which is fine
  await client.delete(assetId).catch(() => undefined);
};
