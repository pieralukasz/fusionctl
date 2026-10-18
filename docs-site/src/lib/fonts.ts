import { Red_Hat_Mono } from "next/font/google";
import localFont from "next/font/local";

/** Pilcrow Rounded by Indian Type Foundry, from Fontshare (ITF Free Font License), self-hosted. */
export const pilcrow = localFont({
  src: [
    { path: "../fonts/pilcrow-rounded-400.woff2", weight: "400" },
    { path: "../fonts/pilcrow-rounded-500.woff2", weight: "500" },
    { path: "../fonts/pilcrow-rounded-700.woff2", weight: "700" },
  ],
  variable: "--font-fc-sans",
  display: "swap",
});

/** Code only: blocks, inline code and terminal transcripts. */
export const mono = Red_Hat_Mono({
  subsets: ["latin"],
  variable: "--font-fc-mono",
});
