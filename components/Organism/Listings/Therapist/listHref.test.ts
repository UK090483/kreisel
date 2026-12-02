import listHref from "./listHref";

describe("listHref", () => {
  it("opens a profile and keeps the filters", () => {
    expect(
      listHref({ slug: ["therapeuten", "liste "], plz: "10,12" }, "abc")
    ).toEqual({
      pathname: "/therapeuten/liste",
      query: { plz: "10,12", therapist: "abc" },
    });
  });

  it("closes a profile and keeps the filters", () => {
    expect(
      listHref({ slug: ["therapeuten"], plz: "10", therapist: "abc" })
    ).toEqual({ pathname: "/therapeuten", query: { plz: "10" } });
  });

  it("works on the start page without slug", () => {
    expect(listHref({ therapist: "abc" })).toEqual({
      pathname: "/",
      query: {},
    });
  });
});
