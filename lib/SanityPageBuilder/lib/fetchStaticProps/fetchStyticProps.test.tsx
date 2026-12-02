import { mockClient } from "../MockClient";
import fetchStaticProps from "../fetchStaticProps/fetchStaticProps";

const locales = {
  de: { title: "Deutsch", isDefault: true, flag: "🇩🇪" },
  en: { title: "Englisch", flag: "🇺🇸" },
  da: { title: "Dänisch", flag: "🇩🇰" },
};

const database = [
  {
    _type: "page",
    _id: "testPage",
    slug: { current: "testSlug" },
    slug_en: { current: "testSlugEn" },
    title: "testData",
  },
  {
    _type: "page",
    _id: "indexPage",
    slug: { current: "testHome" },
    title: "testData",
  },
  {
    _id: "siteConfig",

    indexPage: { _ref: "indexPage" },
  },
];

describe.only("fetchStaticProps", () => {
  it("should throw without props ", async () => {
    //@ts-ignore
    await expect(fetchStaticProps()).rejects.toThrowError();
    await expect(
      fetchStaticProps({
        query: "any",
        client: mockClient({ mockReturnValue: { test: "test" } }),
        locales,
      })
    ).rejects.toThrowError();
  });

  it("should get the page", async () => {
    const res = await fetchStaticProps({
      query: "...",
      params: { slug: ["testSlug"] },
      client: mockClient({ database }),
      locales,
    });

    //@ts-ignore
    expect(res.props.data._id).toEqual("testPage");
  });

  it("should get the IndexPage", async () => {
    const res = await fetchStaticProps<{ _id: string }>({
      query: "...",
      params: { slug: [""] },
      client: mockClient({ database }),
      locales,
    });

    //@ts-ignore
    expect(res.props.data?._id).toEqual("indexPage");
  });

  it("should get translated Pages", async () => {
    const res = await fetchStaticProps<{ _id: string }>({
      query: "...",
      params: { slug: ["testSlugEn"] },
      client: mockClient({ database }),
      locales,
    });
    //@ts-ignore
    expect(res.props.data?._id).toEqual("testPage");
  });

  // the slug comes from the URL (fallback: "blocking"), so it must stay a literal
  it.each(['nope" || _type == "page', 'nope\\" || true || "', "nope' || true || '"])(
    "treats slug %s as a plain string",
    async (slug) => {
      const res = await fetchStaticProps({
        query: "...",
        params: { slug: [slug] },
        client: mockClient({ database }),
        locales,
      });
      expect(res).toMatchObject({ notFound: true });
    }
  );
});
