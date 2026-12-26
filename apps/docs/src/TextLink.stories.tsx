import type { Meta, StoryObj } from "@storybook/react-vite";
import { TextLink, VultoProvider } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { TextLinkPage, TextLinksInBothThemes, TextLinkStateMatrix } from "./TextLink";

const meta = {
  title: "Components/Text link",
  component: TextLink,
  args: { children: "Harbour audit", href: "#/projects/harbour", variant: "inline" },
  argTypes: {
    children: { control: "text" },
    href: { control: "text" },
    variant: { control: "inline-radio", options: ["inline", "standalone"] },
    isExternal: { control: "boolean" },
    externalLabel: { control: "text" },
    routerOptions: { control: false },
  },
} satisfies Meta<typeof TextLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <TextLinkPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const States: Story = {
  parameters: { layout: "padded" },
  render: () => <TextLinkStateMatrix />,
};

/** In a sentence, as a property value, and in every state, in Light and Dark. */
export const SentenceAndValue: Story = {
  parameters: { layout: "padded" },
  render: () => <TextLinksInBothThemes />,
  play: async ({ canvasElement }) => {
    const light = within(
      within(canvasElement).getByRole("group", { name: "light theme" }),
    );
    const external = light.getByRole("link", {
      name: /^client's terms\s*, opens in a new tab$/,
    });
    await expect(external).toHaveAttribute("target", "_blank");
    await expect(external).toHaveAttribute("rel", "noopener noreferrer");
    const [first] = light.getAllByRole("link", { name: "Harbour audit" });
    await userEvent.tab();
    await expect(first).toHaveFocus();
    await expect(first).toHaveAttribute("data-focus-visible");
  },
};

const navigate = fn();

/** With `navigate` on VultoProvider the link asks the app's router, and no page loads. */
export const WithTheAppRouter: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <VultoProvider navigate={navigate}>
      <TextLink {...args} href="/projects/harbour" routerOptions={{ replace: true }} />
    </VultoProvider>
  ),
  play: async ({ canvasElement }) => {
    navigate.mockClear();
    const link = within(canvasElement).getByRole("link", { name: "Harbour audit" });
    await userEvent.click(link);
    await expect(navigate).toHaveBeenCalledWith("/projects/harbour", { replace: true });
    link.focus();
    await userEvent.keyboard("{Enter}");
    await expect(navigate).toHaveBeenCalledTimes(2);
  },
};
