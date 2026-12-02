/**
 * @jest-environment node
 */
import { getHandler } from "./endpoint";
import { createTestClient } from "@sanity-labs/client-fake-for-test";
import { createMocks } from "node-mocks-http";
import type { NextApiRequest, NextApiResponse } from "next";

jest.unmock("@sanity/client");

let client: ReturnType<typeof createTestClient>;

jest.mock("@services/SanityService/sanity.server", () => ({
  get previewClient() {
    return client;
  },
}));

const member = (_id: string, zipCode?: string | null) => ({
  _id,
  _type: "member",
  show: true,
  name: _id,
  ...(zipCode === undefined ? {} : { zipCode }),
});

describe("/api/therapist", () => {
  it("lists members by zip code, members without zip code last", async () => {
    client = createTestClient({
      documents: [
        member("none"),
        member("empty", ""),
        member("null", null),
        member("hamburg", "22767"),
        member("berlin", "10318"),
      ],
    });
    const { req, res } = createMocks();
    await getHandler()(
      req as unknown as NextApiRequest,
      res as unknown as NextApiResponse
    );
    const names = res
      ._getJSONData()
      .member.map((i: { name: string }) => i.name);
    expect(names.slice(0, 2)).toEqual(["berlin", "hamburg"]);
    expect(names.slice(2).sort()).toEqual(["empty", "none", "null"]);
  });
});
