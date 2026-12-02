import { loadEnvConfig } from "@next/env";

// same files `next dev` reads, so .env.development.local wins over .env.local
loadEnvConfig(process.cwd(), true);

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

export const sanityConfig = {
  projectId: required("SANITY_PROJECT_ID"),
  dataset: required("SANITY_PROJECT_DATASET"),
  token: required("SANITY_API_TOKEN"),
  apiVersion: "2021-03-25",
  useCdn: false,
};

// these tests create and delete documents, never point them at live data
if (sanityConfig.dataset === "production") {
  throw new Error(
    "Playwright tests must not run against the production dataset"
  );
}

export const sessionPassword = required("AUTH_SECRET");
