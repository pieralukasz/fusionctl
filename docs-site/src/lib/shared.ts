import { createGetUrl } from "fumadocs-core/source";

export const appName = "fusionctl";
export const tagline =
  "drive a running Autodesk Fusion session from the terminal";
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Prefixes files from `public/` so they resolve when the site has a base path. */
export function asset(path: string) {
  return `${basePath}${path}`;
}
export const docsRoute = "/docs";
export const docsImageRoute = "/og/docs";
export const docsContentRoute = "/llms.mdx/docs";

export const gitConfig = {
  user: "pieralukasz",
  repo: "fusionctl",
  branch: "main",
};

export const repoUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;
export const agentsUrl = `${repoUrl}/blob/${gitConfig.branch}/AGENTS.md`;
export const authorUrl = "https://lucaspiera.com";
export const siteUrl = "https://fusionctl.lucaspiera.com";

const getContentUrl = createGetUrl(docsContentRoute);

export function getPageMarkdownUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, "content.md"];

  return { segments, url: getContentUrl(segments, page.locale) };
}

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, "image.png"];

  return { segments, url: getImageUrl(segments, page.locale) };
}
