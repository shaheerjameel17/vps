// Home page of the Vulto UI docs site (Linear PLT-90). Links to the guides and key
// sections of the Storybook site. Token variables only, so the page follows the toolbar.
import { border, color, radius, space, type } from "@vps/ui";
import type { CSSProperties } from "react";
import { Section, styles, textStyle } from "./foundation-page";

interface DocLink {
  title: string;
  description: string;
  href: string;
}

export const guideLinks: readonly DocLink[] = [
  {
    title: "Add a component",
    description:
      "Step-by-step checklist for adding a component to @vps/ui: files, tokens, icons, public API, docs, tests, guards, and changelog.",
    href: "/?path=/story/guides-add-a-component--add-a-component",
  },
  {
    title: "How to consume",
    description:
      "Install pinned releases of @vps/ui from GitHub Packages, import styles.css and VultoProvider, and upgrade safely.",
    href: "/?path=/story/guides-how-to-consume--how-to-consume",
  },
  {
    title: "API conventions",
    description:
      "Shared prop vocabulary and public types from ENG-006 §19.7 that every @vps/ui component follows.",
    href: "/?path=/story/guides-api-conventions--api-conventions",
  },
];

export const foundationLinks: readonly DocLink[] = [
  {
    title: "Colour",
    description: "Semantic colour roles and contrast checks for Light and Dark themes.",
    href: "/?path=/story/foundations-colour--colour",
  },
  {
    title: "Type",
    description: "Type scale, weights, and tabular figures in Geist.",
    href: "/?path=/story/foundations-type--type",
  },
  {
    title: "Density",
    description: "Comfortable (default) and Compact control and row heights.",
    href: "/?path=/story/foundations-density--density",
  },
  {
    title: "Icons",
    description: "Searchable gallery of the Lucide icon registry and custom glyphs.",
    href: "/?path=/story/foundations-icons--icons",
  },
];

const local = {
  grid: {
    display: "grid",
    gap: space["12"],
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  card: {
    display: "grid",
    gap: space["4"],
    padding: space["16"],
    backgroundColor: color.bg.subtle,
    border: `${border.width.default} solid ${color.border.subtle}`,
    borderRadius: radius.card,
  },
  link: {
    ...textStyle(type["body-strong"]),
    color: color.text.link,
    textDecoration: "underline",
    justifySelf: "start",
  },
  desc: {
    margin: 0,
    color: color.text.secondary,
  },
} satisfies Record<string, CSSProperties>;

function LinkList({ items }: { items: readonly DocLink[] }) {
  return (
    <ul style={local.grid}>
      {items.map((item) => (
        <li key={item.href} style={local.card}>
          <a href={item.href} target="_top" style={local.link}>
            {item.title}
          </a>
          <p style={local.desc}>{item.description}</p>
        </li>
      ))}
    </ul>
  );
}

export function HomePage() {
  return (
    <main style={styles.page}>
      <header>
        <h1 style={styles.title}>Vulto UI</h1>
        <p style={styles.note}>
          Design system tokens, components, and guides for Vulto products. Use the toolbar
          above to switch between Light and Dark themes and Comfortable and Compact
          density. Canonical rules live in Linear ENG-006.
        </p>
      </header>

      <Section
        id="home-guides"
        title="Guides"
        note="Start here to contribute a component, consume @vps/ui, or check the public API rules."
      >
        <LinkList items={guideLinks} />
      </Section>

      <Section
        id="home-foundations"
        title="Foundations"
        note="Semantic tokens generated from packages/ui/tokens/."
      >
        <LinkList items={foundationLinks} />
      </Section>
    </main>
  );
}
