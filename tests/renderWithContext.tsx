import { AppContextProvider } from "PageBuilder/AppContext/AppContext";
import { render, type RenderOptions } from "@testing-library/react";
import { parse, evaluate } from "groq-js";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import type { NextRouter } from "next/router";
import type { ComponentType, ReactElement } from "react";

// Jest replacement for the old Cypress helpers mountWithContext and
// mountPageBuilderComponent: renders with a mocked Next router and the
// AppContext, and can run a block's GROQ query against an in-memory dataset.

// one image asset in the dataset, so image references resolve without Sanity
export const testImageAsset = {
  _id: "image-8f369b8fdc944e6cb064bd9d89c9ca203baa6fc6-1300x339-png",
  _type: "sanity.imageAsset",
  url: "https://cdn.sanity.io/images/test/test/8f369b8fdc944e6cb064bd9d89c9ca203baa6fc6-1300x339.png",
  metadata: {
    dimensions: { width: 1300, height: 339, aspectRatio: 1300 / 339 },
    lqip: "data:image/png;base64,iVBORw0KGgo=",
  },
};

export const testImageRef = {
  asset: { _ref: testImageAsset._id, _type: "reference" },
};

const createRouter = (params?: Partial<NextRouter>): NextRouter =>
  ({
    route: "/",
    pathname: "/",
    query: {},
    asPath: "/",
    basePath: "",
    back: jest.fn(),
    beforePopState: jest.fn(),
    forward: jest.fn(),
    prefetch: jest.fn().mockResolvedValue(undefined),
    push: jest.fn().mockResolvedValue(true),
    reload: jest.fn(),
    replace: jest.fn().mockResolvedValue(true),
    events: { emit: jest.fn(), off: jest.fn(), on: jest.fn() },
    isFallback: false,
    isLocaleDomain: false,
    isReady: true,
    defaultLocale: "de",
    domainLocales: [],
    isPreview: false,
    ...params,
  }) as NextRouter;

type ContextOptions = {
  router?: Partial<NextRouter>;
  // partial page data for the AppContext
  data?: Record<string, any>;
  hostName?: string;
  options?: Omit<RenderOptions, "wrapper">;
};

export const renderWithContext = (
  ui: ReactElement,
  { router, data, hostName = "testHostname", options }: ContextOptions = {}
) => {
  const routerValue = createRouter(router);
  const pageData = { _id: "testid", content: [], navigation: [], ...data };
  const result = render(ui, {
    ...options,
    wrapper: ({ children }) => (
      <RouterContext.Provider value={routerValue}>
        {/* @ts-ignore partial page data is enough for component tests */}
        <AppContextProvider hostName={hostName} data={pageData}>
          {children}
        </AppContextProvider>
      </RouterContext.Provider>
    ),
  });
  return { ...result, router: routerValue };
};

// runs `blockQuery` on one content item, the way composedQueries does it
const runBlockQuery = async <T = any,>({
  blockQuery,
  blockData,
  dataSet = [],
}: {
  blockQuery: string;
  blockData?: Record<string, any>;
  dataSet?: any[];
}): Promise<T> => {
  const query = `*[_type == "testitem"][0]{'content':content[]{
    ${blockQuery}
  }}`;
  const dataset = [
    testImageAsset,
    ...dataSet,
    { _type: "testitem", content: [blockData] },
  ];
  const value = await evaluate(parse(query), { dataset });
  const result = await value.get();
  return result?.content?.[0];
};

export const renderPageBuilderComponent = async <P,>({
  Component,
  blockQuery,
  blockData,
  dataSet,
  props,
  ...context
}: {
  Component: ComponentType<any>;
  blockQuery?: string;
  blockData?: Record<string, any>;
  dataSet?: any[];
  props?: Partial<P>;
} & ContextOptions) => {
  const queried = blockQuery
    ? await runBlockQuery({ blockQuery, blockData, dataSet })
    : {};
  return renderWithContext(<Component {...queried} {...props} />, context);
};
