import type { ParsedUrlQuery } from "querystring";

// link to the current listing page, keeping the search filters (plz, ...)
// so opening and closing a profile does not reset the search
const listHref = (query: ParsedUrlQuery, therapist?: string) => {
  // slug is the catch-all route param, not part of the url query
  const { slug, therapist: _open, ...filters } = query;
  const path = Array.isArray(slug) ? slug.map((i) => i.trim()).join("/") : "";
  return {
    pathname: "/" + path,
    query: therapist ? { ...filters, therapist } : filters,
  };
};

export default listHref;
