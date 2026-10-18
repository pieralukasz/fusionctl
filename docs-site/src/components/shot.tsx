import type { ReactNode } from "react";
import { asset } from "@/lib/shared";

/** A real Fusion viewport capture from `fusionctl screenshot`, 1600x1200. */
export function Shot({
  src,
  alt,
  caption,
}: {
  src: string;
  alt: string;
  caption?: ReactNode;
}) {
  return (
    <figure className="fc-shot not-prose my-6">
      {/* biome-ignore lint/performance/noImgElement: static export, images are unoptimized anyway */}
      <img
        src={asset(src)}
        alt={alt}
        width={1600}
        height={1200}
        loading="lazy"
        decoding="async"
      />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

export function Shots({ children }: { children: ReactNode }) {
  return <div className="fc-shots not-prose">{children}</div>;
}
