"use client";

import { Tooltip } from "@/components/motion/tooltip";
import { EMAIL, PROFILES } from "@/lib/content";
import { STOPS } from "@/lib/journey";
import { Art } from "./Art";
import { useActive, useStage } from "./Stage";

const ICONS: Record<string, string> = {
  github:
    "M12 1.8a10.4 10.4 0 0 0-3.3 20.3c.5.1.7-.2.7-.5v-1.900c-2.900.600-3.500-1.300-3.500-1.300-.500-1.200-1.200-1.500-1.200-1.500-.900-.600.100-.600.100-.600 1 .100 1.600 1.100 1.600 1.100.900 1.600 2.500 1.100 3.100.900.100-.700.400-1.100.700-1.400-2.300-.300-4.800-1.200-4.800-5.200 0-1.100.400-2.100 1.100-2.800-.100-.300-.500-1.400.100-2.800 0 0 .900-.300 2.900 1.100a9.800 9.800 0 0 1 5.200 0c2-1.400 2.900-1.100 2.900-1.100.600 1.400.200 2.500.100 2.800.700.700 1.100 1.700 1.100 2.800 0 4-2.500 4.900-4.800 5.200.400.300.700 1 .700 1.900v2.900c0 .300.200.600.700.500A10.400 10.400 0 0 0 12 1.800Z",
  linkedin:
    "M4.200 9h3.500v11.200H4.200ZM5.900 3.500a2 2 0 1 1 0 4.100 2 2 0 0 1 0-4.100ZM9.900 9h3.300v1.500c.500-.900 1.600-1.800 3.300-1.800 3.500 0 4.100 2.300 4.100 5.300v6.200h-3.500v-5.500c0-1.300 0-3-1.800-3s-2.100 1.400-2.100 2.900v5.600H9.900Z",
  x: "M17.600 3h3.200l-7 8L22 21h-6.400l-5-6.600L4.800 21H1.600l7.500-8.600L1.300 3h6.600l4.500 6ZM16.500 19.100h1.800L6.900 4.800H5Z",
  mail: "M2.500 5h19v14h-19ZM4.300 6.800v.700l7.700 5.700 7.700-5.700v-.700ZM19.700 9.700 12 15.400 4.300 9.700v7.500h15.400Z",
};

export function Fixtures() {
  const active = useActive();
  const { goTo } = useStage();
  const last = active === STOPS.length - 1;
  const contacts = [...PROFILES, { id: "mail", label: "Email", href: `mailto:${EMAIL}` }];

  return (
    <>
      <nav aria-label="Profiles" className="profiles" data-hidden={last} inert={last}>
        {contacts.map((c) => (
          <a key={c.id} href={c.href} aria-label={c.label} target={c.id === "mail" ? undefined : "_blank"} rel="noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path fillRule="evenodd" d={ICONS[c.id]} />
            </svg>
          </a>
        ))}
      </nav>
      <nav aria-label="Scenes" className="rail">
        <ol>
          {STOPS.map((stop, i) => (
            <li key={stop.id}>
              <Tooltip content={stop.name} side="top">
                <button type="button" aria-label={stop.name} aria-current={i === active ? "true" : undefined} onClick={() => goTo(i)}>
                  <span />
                </button>
              </Tooltip>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="compass"
          aria-label={last ? "Back to the start" : `Next: ${STOPS[active + 1].name}`}
          onClick={() => goTo(last ? 0 : active + 1)}
        >
          <Art name="compass" />
          <span className="needle" style={{ transform: `rotate(${STOPS[active].bearing}deg)` }}>
            <Art name="needle" />
          </span>
        </button>
      </nav>
    </>
  );
}
