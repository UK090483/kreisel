import { fetchStaticPropsProps, PageProps } from "../../types";
import { withTimeLog } from "@lib/utils";
import { GetStaticPropsResult } from "next";

async function fetchStaticProps<P>(
  props: fetchStaticPropsProps
): Promise<GetStaticPropsResult<PageProps<P>>> {
  const {
    params,
    client,
    locale,
    preview,
    query,
    locales,
    revalidate,
    previewQuery,
  } = props;

  if (!params) {
    throw new Error("No params in getStaticProps");
  }

  const slug = params && params.slug && params.slug[params.slug.length - 1];

  const pageType = params.slug && params.slug.length > 1 && params.slug[0];

  const type = pageType === "person" ? "person" : "page";

  // the slug comes from the URL, and the query string is also handed to the
  // preview client, so inline it as an escaped literal instead of a param.
  // JSON string literals are valid GROQ string literals.
  const localizedQuery = (slug: string) => {
    const literal = JSON.stringify(slug);
    return Object.keys(locales).reduce((acc, item) => {
      //@ts-ignore
      if (!locales[item].isDefault) {
        return `${acc} || slug_${item}.current == ${literal}`;
      }
      return acc;
    }, `slug.current == ${literal}`);
  };

  const filter = slug
    ? `_type == "${type}" && (${localizedQuery(slug)})`
    : `_id == *[_id == 'siteConfig'][0].indexPage._ref`;

  const fetch = `*[${filter}][0]{
   ${query}
  }`;

  const previewFetch = `*[${filter}][0]{
    ${previewQuery}
   }`;

  const data = await withTimeLog(
    (query: string) => {
      return client.fetch(query);
    },
    (id) => `fetch page ${slug} ____${id}_pageFolder`
  )(fetch);

  if (!data) {
    return { notFound: true, revalidate };
  }

  return {
    props: {
      data,
      preview: preview || false,
      query: preview ? (previewQuery ? previewFetch : fetch) : "",
      id: slug || "noId",
    },
    revalidate,
  };
}

export default fetchStaticProps;
