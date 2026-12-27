import type { Meta, StoryObj } from "@storybook/react-vite";
import { Avatar, AvatarGroup, space } from "@vps/ui";
import { avatarSizes } from "@vps/ui/internal";
import { expect, waitFor, within } from "storybook/test";
import {
  AvatarColourGrid,
  AvatarColourSizes,
  AvatarPage,
  AvatarStateMatrix,
  AvatarSurfaceMatrix,
  brokenPhoto,
  colourPeople,
  people,
  photo,
} from "./Avatar";

const meta = {
  title: "Components/Avatar",
  component: Avatar,
  args: { name: "Wei Ming", size: "sm", decorative: false },
  argTypes: {
    name: { control: "text" },
    src: { control: "text" },
    size: { control: "inline-radio", options: avatarSizes },
    decorative: { control: "boolean" },
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <AvatarPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <>
      <AvatarStateMatrix />
      <AvatarSurfaceMatrix />
    </>
  ),
};

/** A seat that nobody has yet: a dashed circle, named by its words, at every size. */
export const Unfilled: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <span style={{ display: "flex", alignItems: "center", gap: space["8"] }}>
      {avatarSizes.map((size) => (
        <Avatar key={size} name="Unfilled" size={size} isUnfilled />
      ))}
    </span>
  ),
  play: async ({ canvasElement }) => {
    const seats = within(canvasElement).getAllByRole("img", { name: "Unfilled" });
    await expect(seats).toHaveLength(avatarSizes.length);
    // No initials: nobody is there.
    await expect(canvasElement).toHaveTextContent(/^$/);
  },
};

/** The widest pairs of initials: WM, GH and MW. */
const widePeople = [
  { name: "William Morris" },
  { name: "Grace Hopper" },
  { name: "Maya Walker" },
];

/**
 * Wide capitals at every size, alone and in a group: each initials box is centred inside the
 * inscribed area of its own circle, and no avatar in a group overlaps its neighbour.
 */
export const WideInitials: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom: "Needs layout: jsdom has no geometry for elements.",
  },
  render: () => (
    <div style={{ display: "grid", gap: space["16"], justifyItems: "start" }}>
      {avatarSizes.map((size) => (
        <div
          key={size}
          style={{ display: "flex", gap: space["16"], alignItems: "center" }}
        >
          {widePeople.map((person) => (
            <Avatar key={person.name} name={person.name} size={size} />
          ))}
          <AvatarGroup
            aria-label={`Wide initials, ${size}`}
            people={widePeople}
            max={widePeople.length}
            size={size}
          />
          <AvatarGroup
            aria-label={`Wide initials with overflow, ${size}`}
            people={[...widePeople, ...people]}
            max={2}
            size={size}
          />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const view = within(canvasElement);
    // Every avatar keeps the full name: three alone, three in a group and two before a +N.
    for (const [index, { name }] of widePeople.entries()) {
      await expect(view.getAllByRole("img", { name })).toHaveLength(
        avatarSizes.length * (index < 2 ? 3 : 2),
      );
    }

    for (const avatar of view.getAllByRole("img")) {
      const circle = avatar.getBoundingClientRect();
      const initials = avatar.querySelector(".vps-avatar__initials") as HTMLElement;
      const box = initials.getBoundingClientRect();
      const label = `${avatar.dataset.size} ${initials.textContent}`;
      const radius =
        circle.width / 2 - Number.parseFloat(getComputedStyle(avatar).borderLeftWidth);
      const centreX = circle.left + circle.width / 2;
      const centreY = circle.top + circle.height / 2;
      // The corner of the text box furthest from the centre is still inside the circle.
      const corner = Math.hypot(
        Math.max(centreX - box.left, box.right - centreX),
        Math.max(centreY - box.top, box.bottom - centreY),
      );
      await expect(box.width, `${label} has a box`).toBeGreaterThan(0);
      await expect(corner, `${label} inside the circle`).toBeLessThanOrEqual(radius);
      // Centred on both axes, to within half a pixel.
      await expect(
        Math.abs(box.left + box.width / 2 - centreX),
        `${label} horizontal centre`,
      ).toBeLessThanOrEqual(0.5);
      await expect(
        Math.abs(box.top + box.height / 2 - centreY),
        `${label} vertical centre`,
      ).toBeLessThanOrEqual(0.5);
      await expect(circle.width).toBeCloseTo(circle.height, 1);
    }

    for (const group of view.getAllByRole("group")) {
      const rects = within(group)
        .getAllByRole("img")
        .map((avatar) => avatar.getBoundingClientRect());
      await expect(rects).toHaveLength(3);
      for (const [index, rect] of rects.entries()) {
        for (const other of rects.slice(index + 1)) {
          const intersect =
            rect.left < other.right &&
            other.left < rect.right &&
            rect.top < other.bottom &&
            other.top < rect.bottom;
          await expect(intersect, `${group.ariaLabel} overlaps`).toBe(false);
        }
      }
    }
  },
};

/** Ten names, ten colours; the same name gets the same colour every time. */
export const Colours: Story = {
  parameters: { layout: "padded" },
  render: () => <AvatarColourGrid />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const found = colourPeople.map(
      (name) => view.getAllByRole("img", { name })[0]?.getAttribute("data-color") ?? "",
    );
    await expect(new Set(found).size).toBe(10);
  },
};

/** All ten solid colours in every size, in Light and Dark; the colours do not change (§22.4). */
export const ColoursInEverySize: Story = {
  parameters: { layout: "padded" },
  render: () => <AvatarColourSizes />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const painted = (theme: string) =>
      within(view.getByRole("group", { name: `${theme} theme` }))
        .getAllByRole("img")
        .filter((avatar) => avatar.dataset.color)
        .map((avatar) => getComputedStyle(avatar).backgroundColor);
    await expect(painted("dark")).toEqual(painted("light"));
    for (const avatar of view.getAllByRole("img")) {
      await expect(Number.parseFloat(getComputedStyle(avatar).borderTopWidth)).toBe(0);
    }
  },
};

/** A photo covers the initials once it loads; one that fails leaves the initials. */
export const ImageAndFallback: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs image loading: jsdom fetches no images, so neither load nor error fires.",
  },
  render: () => (
    <div style={{ display: "flex", gap: space["16"], alignItems: "center" }}>
      <Avatar name="Ada Lovelace" size="lg" src={photo} />
      <Avatar name="Grace Hopper" size="lg" src={brokenPhoto} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const ada = view.getByRole("img", { name: "Ada Lovelace" });
    await waitFor(() => expect(ada).toHaveAttribute("data-image", "loaded"));
    await expect(ada.querySelector("img")).toBeVisible();
    const grace = view.getByRole("img", { name: "Grace Hopper" });
    await waitFor(() => expect(grace.querySelector("img")).toBeNull());
    await expect(grace.querySelector(".vps-avatar__initials")).toBeVisible();
    await expect(grace.querySelector(".vps-avatar__initials")).toHaveTextContent("GH");
  },
};

/** A decorative avatar is hidden from assistive technology; the name beside it is read. */
export const Decorative: Story = {
  args: { decorative: true },
  render: (args) => (
    <span style={{ display: "inline-flex", gap: space["8"], alignItems: "center" }}>
      <Avatar {...args} />
      <span>Wei Ming</span>
    </span>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("img")).toBeNull();
    await expect(canvasElement.querySelector(".vps-avatar")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  },
};

/** The group spaces its avatars apart and names the people it hides. */
export const Group: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout: jsdom gives every element an empty rectangle, so the spacing cannot be measured.",
  },
  render: () => <AvatarGroup aria-label="Assignees" people={people} max={3} size="md" />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const group = view.getByRole("group", { name: "Assignees" });
    await expect(within(group).getAllByRole("img")).toHaveLength(4);
    const overflow = within(group).getByRole("img", { name: "3 more" });
    await expect(overflow).toHaveTextContent("+3");
    await expect(overflow).toHaveAttribute(
      "title",
      "Marie Curie, Priya Raman, Tomás Silva",
    );
    // Each avatar, the +N included, starts space.2 after the one before it.
    const gap = Number.parseFloat(getComputedStyle(group).columnGap);
    await expect(gap).toBe(2);
    const rects = within(group)
      .getAllByRole("img")
      .map((avatar) => avatar.getBoundingClientRect());
    for (const [index, rect] of rects.slice(1).entries()) {
      await expect(rect.left - (rects[index]?.right ?? 0)).toBeCloseTo(gap, 1);
    }
  },
};
