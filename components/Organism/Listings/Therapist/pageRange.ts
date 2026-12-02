type PageItem = number | "gap";

// at most 7 entries, so the pagination fits on a 320px wide screen:
// 1 … 4 5 6 … 16
const pageRange = (page: number, total: number): PageItem[] => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (page <= 4) {
    return [1, 2, 3, 4, 5, "gap", total];
  }
  if (page >= total - 3) {
    return [1, "gap", total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, "gap", page - 1, page, page + 1, "gap", total];
};

export default pageRange;
