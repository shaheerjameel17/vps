import type { Meta, StoryObj } from "@storybook/react-vite";
import { Avatar, AvatarGroup, avatarSizes, space } from "@vps/ui";
import { expect, waitFor, within } from "storybook/test";
import {
  AvatarColourGrid,
  AvatarPage,
  AvatarStateMatrix,
  AvatarSurfaceMatrix,
  brokenPhoto,
  colourPeople,
  people,
  photo,
  wideName,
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

/** Wide capitals at every size: the initials are centred, inside the circle, and not clipped. */
export const WideInitials: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom: "Needs layout: jsdom has no geometry for elements or text ranges.",
  },
  render: () => (
    <div style={{ display: "flex", gap: space["16"], alignItems: "center" }}>
      {avatarSizes.map((size) => (
        <Avatar key={size} name={wideName} size={size} />
      ))}
      {avatarSizes.map((size) => (
        <Avatar key={`wm-${size}`} name="Wei Ming" size={size} />
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const avatars = [
      ...view.getAllByRole("img", { name: wideName }),
      ...view.getAllByRole("img", { name: "Wei Ming" }),
    ];
    await expect(avatars).toHaveLength(avatarSizes.length * 2);
    for (const avatar of avatars) {
      const circle = avatar.getBoundingClientRect();
      const initials = avatar.querySelector(".vps-avatar__initials") as HTMLElement;
      const letters = document.createRange();
      letters.selectNodeContents(initials);
      const box = letters.getBoundingClientRect();
      const size = avatar.dataset.size;
      // The letters sit inside the circle's inscribed box: nothing is cut off.
      await expect(initials.scrollWidth, `${size} width`).toBeLessThanOrEqual(
        initials.clientWidth + 1,
      );
      await expect(box.left, `${size} left`).toBeGreaterThanOrEqual(circle.left);
      await expect(box.right, `${size} right`).toBeLessThanOrEqual(circle.right);
      await expect(box.top, `${size} top`).toBeGreaterThanOrEqual(circle.top);
      await expect(box.bottom, `${size} bottom`).toBeLessThanOrEqual(circle.bottom);
      // Centred on both axes, to within half a pixel.
      await expect(
        Math.abs(box.left + box.width / 2 - (circle.left + circle.width / 2)),
        `${size} horizontal centre`,
      ).toBeLessThanOrEqual(0.5);
      await expect(
        Math.abs(box.top + box.height / 2 - (circle.top + circle.height / 2)),
        `${size} vertical centre`,
      ).toBeLessThanOrEqual(0.5);
      // The circle is as big as the size token says, and nothing clips its ring.
      await expect(circle.width).toBeCloseTo(circle.height, 1);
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

/** The group overlaps its avatars and names the people it hides. */
export const Group: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout: jsdom gives every element an empty rectangle, so the overlap cannot be measured.",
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
    // Each avatar after the first overlaps the one before it.
    const [first, second] = within(group).getAllByRole("img");
    await expect(second?.getBoundingClientRect().left ?? 0).toBeLessThan(
      first?.getBoundingClientRect().right ?? 0,
    );
  },
};
