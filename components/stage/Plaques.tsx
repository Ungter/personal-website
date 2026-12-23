"use client";

import type { CSSProperties } from "react";
import { Magnetic } from "@/components/motion/magnetic";
import type { Link } from "@/lib/content";
import { cn } from "@/lib/utils";
import { Art } from "./Art";

/** Ticket-edged links. `of` names the project so each link reads on its own. */
export function Plaques({
  links,
  of,
  delay = 0,
  ink = false,
  className,
}: {
  links: Link[];
  of: string;
  delay?: number;
  /** Dark brushwork, for the paper pages. */
  ink?: boolean;
  className?: string;
}) {
  return (
    <ul className={cn("plaques", className)}>
      {links.map((link, i) => (
        <li key={link.href} className="rv rv-up" style={{ "--d": `${delay + i * 70}ms` } as CSSProperties}>
          <Magnetic strength={0.18}>
            <a className={cn("plaque", ink && "plaque-ink")} href={link.href} target="_blank" rel="noreferrer" aria-label={`${of} on ${link.label}`}>
              <Art name={ink ? "swatch-ink" : "swatch-bone"} />
              <Art name="swatch-gold" className="plaque-hot" />
              {link.label}
            </a>
          </Magnetic>
        </li>
      ))}
    </ul>
  );
}
