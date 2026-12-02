import pageRange from "./pageRange";

describe("pageRange", () => {
  it("shows all pages when there are few", () => {
    expect(pageRange(1, 0)).toEqual([]);
    expect(pageRange(1, 1)).toEqual([1]);
    expect(pageRange(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("collapses the end near the start", () => {
    expect(pageRange(1, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
    expect(pageRange(4, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
  });

  it("collapses both sides in the middle", () => {
    expect(pageRange(5, 20)).toEqual([1, "gap", 4, 5, 6, "gap", 20]);
    expect(pageRange(16, 20)).toEqual([1, "gap", 15, 16, 17, "gap", 20]);
  });

  it("collapses the start near the end", () => {
    expect(pageRange(17, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
    expect(pageRange(20, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
  });

  it("never returns more than 7 entries", () => {
    for (let total = 1; total <= 50; total++) {
      for (let page = 1; page <= total; page++) {
        const range = pageRange(page, total);
        expect(range.length).toBeLessThanOrEqual(7);
        expect(range).toContain(page);
      }
    }
  });
});
