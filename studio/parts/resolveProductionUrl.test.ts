const loadResolver = (hostname: string) => {
  process.env.SANITY_STUDIO_PREVIEW_SECRET = "test-secret";
  (globalThis as { window?: unknown }).window = { location: { hostname } };
  let mod: typeof import("./resolveProductionUrl") | undefined;
  // the secret is read when the module loads
  jest.isolateModules(() => {
    mod = require("./resolveProductionUrl");
  });
  return mod!.resolveProductionUrlDocument;
};

const page = {
  _id: "drafts.abc-123",
  _type: "page",
  slug: { current: "ueber-uns" },
};

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
  Reflect.deleteProperty(process.env, "SANITY_STUDIO_PREVIEW_SECRET");
});

describe("resolveProductionUrlDocument", () => {
  it("builds the preview link with the secret and the published id", () => {
    const url = new URL(loadResolver("kreisel.sanity.studio")(page)!);
    expect(url.origin).toBe("https://kreisel.vercel.app");
    expect(url.pathname).toBe("/api/preview/start");
    expect(url.searchParams.get("secret")).toBe("test-secret");
    expect(url.searchParams.get("id")).toBe("abc-123");
  });

  it("points to the local app when the studio runs on localhost", () => {
    const url = new URL(loadResolver("localhost")(page)!);
    expect(url.origin).toBe("http://localhost:3000");
  });

  it("builds a link for persons", () => {
    expect(
      loadResolver("localhost")({ ...page, _type: "person" })
    ).toBeDefined();
  });

  it.each(["member", "siteConfig", "post"])(
    "returns nothing for %s documents",
    (_type) => {
      expect(loadResolver("localhost")({ ...page, _type })).toBeUndefined();
    }
  );

  it("returns nothing without a slug", () => {
    expect(
      loadResolver("localhost")({ ...page, slug: undefined })
    ).toBeUndefined();
  });
});
