import { defineCliConfig } from "sanity/cli";
import path from "path";

// eslint-disable-next-line import/no-unused-modules
export default defineCliConfig({
  api: {
    projectId: "jgnu3d9f",
    dataset: "production",
  },
  vite: (prevConfig) => {
    return {
      ...prevConfig,

      resolve: {
        ...prevConfig.resolve,
        // ../PageBuilder would otherwise resolve these from the root node_modules
        dedupe: [
          ...(prevConfig.resolve?.dedupe ?? []),
          "react",
          "react-dom",
          "react-icons",
          "styled-components",
          "sanity",
        ],
        alias: {
          ...prevConfig.resolve?.alias,
          "@": __dirname,
          PageBuilder: path.join(path.dirname(__dirname), "./PageBuilder"),
        },
      },
    };
  },
});
