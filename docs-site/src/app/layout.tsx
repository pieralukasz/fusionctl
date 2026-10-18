import type { Metadata } from "next";
import { Provider } from "@/components/provider";
import { mono, pilcrow } from "@/lib/fonts";
import { appName, siteUrl as productionUrl } from "@/lib/shared";
import "./global.css";

/** DOCS_SITE_URL wins, then the Vercel production domain, then the public URL. */
function siteUrl() {
  if (process.env.DOCS_SITE_URL) return process.env.DOCS_SITE_URL;
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercelHost ? `https://${vercelHost}` : productionUrl;
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${appName}: Autodesk Fusion from the terminal`,
    template: `%s · ${appName}`,
  },
  description:
    "A Bun CLI and a small Fusion add-in: run Python in the open design, read the timeline, bodies and parameters back as numbers, take screenshots, export STEP, STL and 3MF. For people who prefer a shell and for coding agents.",
};

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${pilcrow.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
