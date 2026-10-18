import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { appName, repoUrl } from "./shared";

/** The bracket's L profile (front view), the site's one motif. */
export function ProfileMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="fc-mark"
    >
      <path
        d="M0 0 H11 V27 A3 3 0 0 0 14 30 H40 V38 L38 40 H2 L0 38 Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        <span className="flex items-center gap-2 font-semibold text-fd-primary">
          <ProfileMark />
          <span className="text-fd-foreground">{appName}</span>
        </span>
      ),
    },
    githubUrl: repoUrl,
    links: [
      { text: "Docs", url: "/docs" },
      { text: "Commands", url: "/docs/commands" },
      { text: "For agents", url: "/docs/agents" },
    ],
  };
}
