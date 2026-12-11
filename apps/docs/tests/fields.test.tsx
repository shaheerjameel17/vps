// The Text field, Text area, Checkbox, Radio, Switch and Select of PLT-60 (Linear ENG-006
// §5, §6, §8, §14). Stylesheets are read as text and checked rule by rule, because a
// browser would apply exactly these rules; markup comes from the server renderer. Press,
// focus and typeahead behaviour belong to React Aria (ADR-013 §4); the stories' play
// functions walk through it in a browser.
import {
  Checkbox,
  CheckboxGroup,
  Circle,
  Description,
  FieldError,
  Label,
  Radio,
  RadioGroup,
  Search,
  Select,
  Switch,
  TextArea,
  TextField,
} from "@vps/ui";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const componentsDirectory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
const sheet = (name: string): string =>
  readFileSync(join(componentsDirectory, `${name}.css`), "utf8").replaceAll(
    /\/\*[\s\S]*?\*\//g,
    "",
  );

/** The declarations of the first rule whose selector list includes this selector. */
function rule(css: string, selector: string): Map<string, string> {
  const wanted = selector.replaceAll(/\s+/g, " ").trim();
  for (const [, selectors = "", body = ""] of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const listed = selectors.split(",").map((one) => one.replaceAll(/\s+/g, " ").trim());
    if (listed.includes(wanted)) {
      return new Map(
        [...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, name = "", value = ""]) => [
          name,
          value.replaceAll(/\s+/g, " ").trim(),
        ]),
      );
    }
  }
  throw new Error(`No rule for ${selector}`);
}

const field = sheet("Field");
const text = sheet("TextField");
const checkbox = sheet("Checkbox");
const radio = sheet("Radio");
const toggle = sheet("Switch");
const select = sheet("Select");
const popoverSheet = sheet("Popover");

const markup = (element: React.ReactElement) => renderToStaticMarkup(element);
const attr = (html: string, name: string) =>
  [...html.matchAll(new RegExp(`${name}="([^"]*)"`, "g"))].map(([, value = ""]) => value);
const hasId = (html: string, id: string) => html.includes(`id="${id}"`);

/**
 * The ids an element's aria-describedby (or labelledby) points at that exist in the
 * markup. The server render lists every slot React Aria may fill, such as the error
 * while the field is valid; the browser drops the ones with no element.
 */
function linkedIds(html: string, name: string): string[] {
  return attr(html, name)
    .flatMap((value) => value.split(" "))
    .filter((id) => hasId(html, id));
}

describe("PLT-60 shared field pieces", () => {
  it("links the label to the input, so the label is the accessible name", () => {
    const html = markup(<TextField label="Task title" />);
    const [labelFor] = attr(html, "for");
    expect(html).toContain(`id="${labelFor}"`);
    expect(html).toContain("Task title</label>");
    expect(linkedIds(html, "aria-labelledby")).toHaveLength(1);
  });

  it("links the hint to the input as its description", () => {
    const html = markup(<TextField label="Title" description="Shown in lists." />);
    expect(html).toContain('slot="description"');
    const described = linkedIds(html, "aria-describedby");
    expect(described.length).toBeGreaterThan(0);
    expect(html).toMatch(
      /class="vps-description" id="[^"]+" slot="description">Shown in lists\./,
    );
  });

  it("shows no error while valid, and an icon and words while invalid (§8)", () => {
    expect(
      markup(<TextField label="Title" errorMessage="Enter a title." />),
    ).not.toContain("vps-field-error");
    const html = markup(
      <TextField label="Title" errorMessage="Enter a title." isInvalid />,
    );
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('slot="errorMessage"');
    expect(html).toMatch(
      /vps-field-error[^>]*>.*<svg[^>]*aria-hidden="true".*<span>Enter a title\.<\/span>/,
    );
    // The error is linked as part of the input's description.
    const error = /class="vps-field-error" id="([^"]+)"/.exec(html)?.[1];
    expect(attr(html, "aria-describedby").join(" ")).toContain(error);
  });

  it("exports the pieces for the components that follow", () => {
    expect(Label).toBeTypeOf("function");
    expect(Description).toBeTypeOf("function");
    expect(FieldError).toBeTypeOf("function");
  });

  it("marks a required field in text, outside the accessible name", () => {
    const html = markup(<TextField label="Email" isRequired />);
    expect(html).toContain("required");
    expect(html).toContain('data-required="true"');
    const star = rule(field, ".vps-field[data-required] > .vps-label::after");
    expect(star.get("content")).toBe('"*" / ""');
  });
});

describe("PLT-60 text field and text area", () => {
  it("renders an input of the given type", () => {
    expect(markup(<TextField label="Email" type="email" />)).toContain('type="email"');
    expect(markup(<TextField label="Name" />)).toContain('type="text"');
  });

  it("holds a value, a placeholder, a name", () => {
    const html = markup(
      <TextField label="Name" defaultValue="Ada" placeholder="Your name" name="name" />,
    );
    expect(html).toContain('value="Ada"');
    expect(html).toContain('placeholder="Your name"');
    expect(html).toContain('name="name"');
  });

  it("is disabled, read-only and required through the attributes", () => {
    expect(markup(<TextField label="Name" isDisabled />)).toMatch(/<input[^>]*disabled/);
    expect(markup(<TextField label="Name" isReadOnly />)).toMatch(/<input[^>]*readonly/i);
    expect(markup(<TextArea label="Notes" isReadOnly />)).toMatch(
      /<textarea[^>]*readonly/i,
    );
    expect(markup(<TextArea label="Notes" isDisabled />)).toMatch(
      /<textarea[^>]*disabled/,
    );
    expect(markup(<TextArea label="Notes" isRequired />)).toMatch(
      /<textarea[^>]*required/,
    );
  });

  it("shows a leading icon on a text field only (§6)", () => {
    const html = markup(<TextField label="Search" icon={Search} />);
    expect(html).toContain("vps-text-input__icon");
    expect(html).toContain("data-has-icon");
    expect(markup(<TextField label="Search" />)).not.toContain("vps-text-input__icon");
    // @ts-expect-error PLT-60: a text area has no leading icon
    const area = <TextArea label="Notes" icon={Search} />;
    expect(markup(area)).not.toContain("vps-text-input__icon");
  });

  it("keeps the icon out of the way of the pointer and the text", () => {
    expect(rule(text, ".vps-text-input__icon").get("pointer-events")).toBe("none");
    expect(
      rule(text, ".vps-text-input[data-has-icon] > .vps-control").get(
        "padding-inline-start",
      ),
    ).toContain("var(--size-icon-md)");
  });

  it("is a field, not a pill: radius.control and border.field (§14.1)", () => {
    const box = rule(field, ".vps-control");
    expect(box.get("border-radius")).toBe("var(--radius-control)");
    expect(box.get("border")).toBe(
      "var(--border-width-default) solid var(--color-border-field)",
    );
    expect(box.get("background")).toBe("var(--color-bg-surface)");
  });

  it("takes its height from size.control.md, which follows the density", () => {
    expect(rule(text, ".vps-text-input > .vps-control").get("block-size")).toBe(
      "var(--size-control-md)",
    );
    expect(rule(text, ".vps-text-area").get("min-block-size")).toContain(
      "var(--size-control-md)",
    );
  });

  it("focuses with the ring, its offset and the halo (§5)", () => {
    const focus = rule(field, ".vps-control[data-focus-visible]");
    expect(focus.get("outline")).toBe("var(--focus-ring)");
    expect(focus.get("outline-offset")).toBe("var(--focus-ring-offset)");
    expect(focus.get("box-shadow")).toContain("var(--color-focus-halo)");
  });

  it("styles invalid with the danger text colour, read-only quietly, disabled with text.disabled", () => {
    expect(rule(field, ".vps-field[data-invalid] .vps-control").get("border-color")).toBe(
      "var(--color-status-danger-text)",
    );
    expect(rule(field, ".vps-control[readonly]").get("background")).toBe(
      "var(--color-bg-subtle)",
    );
    const disabled = rule(field, ".vps-control[data-disabled]");
    expect(disabled.get("color")).toBe("var(--color-text-disabled)");
    expect(disabled.get("cursor")).toBe("not-allowed");
  });

  it("gives touch screens the mobile target (§8)", () => {
    expect(field).toMatch(
      /@media \(pointer: coarse\)\s*\{\s*\.vps-control\s*\{\s*min-block-size: var\(--size-touch\)/,
    );
  });
});

describe("PLT-60 checkbox", () => {
  it("renders a checkbox input named by its label, with a description and error", () => {
    const html = markup(
      <Checkbox description="Sent once a day." errorMessage="Choose one." isInvalid>
        Email me
      </Checkbox>,
    );
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("Email me");
    expect(html).toContain('aria-invalid="true"');
    expect(linkedIds(html, "aria-describedby").length).toBeGreaterThanOrEqual(2);
    expect(html).toContain("Sent once a day.");
    expect(html).toContain("Choose one.");
  });

  it("draws unchecked, checked and indeterminate differently, by shape (§8)", () => {
    const box = (element: React.ReactElement) =>
      /vps-checkbox__box">(.*?)<\/span><span class="vps-choice__label/.exec(
        markup(element),
      )?.[1];
    expect(box(<Checkbox>A</Checkbox>)).toBe("");
    const tick = box(<Checkbox isSelected>A</Checkbox>);
    const dash = box(<Checkbox isIndeterminate>A</Checkbox>);
    expect(tick).toContain("<path");
    expect(dash).toContain("<path");
    expect(tick).not.toBe(dash);
    expect(dash).toContain('d="M4 8h8"');
  });

  it("marks the states with React Aria's attributes", () => {
    expect(markup(<Checkbox isSelected>A</Checkbox>)).toContain('data-selected="true"');
    expect(markup(<Checkbox isIndeterminate>A</Checkbox>)).toContain(
      'data-indeterminate="true"',
    );
    expect(markup(<Checkbox isDisabled>A</Checkbox>)).toContain('data-disabled="true"');
    expect(markup(<Checkbox isDisabled>A</Checkbox>)).toMatch(/<input[^>]*disabled/);
    expect(markup(<Checkbox isRequired>A</Checkbox>)).toMatch(/<input[^>]*required/);
  });

  it("is a radius.mark square at size.icon.md; checked is the accent selection fill", () => {
    const box = rule(checkbox, ".vps-checkbox__box");
    expect(box.get("border-radius")).toBe("var(--radius-mark)");
    expect(box.get("inline-size")).toBe("var(--size-icon-md)");
    expect(box.get("block-size")).toBe("var(--size-icon-md)");
    expect(box.get("border")).toBe(
      "var(--border-width-default) solid var(--color-border-field)",
    );
    const checked = rule(
      checkbox,
      ".vps-checkbox__button[data-selected] .vps-checkbox__box",
    );
    expect(checked.get("background")).toBe("var(--color-accent-default)");
  });

  it("styles hover, pressed, focus-visible, invalid and disabled", () => {
    for (const state of [
      "data-hovered",
      "data-pressed",
      "data-focus-visible",
      "data-invalid",
      "data-disabled",
    ]) {
      expect(() =>
        rule(checkbox, `.vps-checkbox__button[${state}] .vps-checkbox__box`),
      ).not.toThrow();
    }
    expect(
      rule(checkbox, ".vps-checkbox__button[data-focus-visible] .vps-checkbox__box").get(
        "outline",
      ),
    ).toBe("var(--focus-ring)");
  });

  it("makes the whole row the target, at least size.control.sm tall (§8)", () => {
    expect(rule(field, ".vps-choice__button").get("min-block-size")).toBe(
      "var(--size-control-sm)",
    );
  });
});

describe("PLT-60 checkbox group", () => {
  const html = markup(
    <CheckboxGroup
      label="Notify me about"
      description="Pick any."
      isInvalid
      errorMessage="Pick one."
    >
      <Checkbox value="a">A</Checkbox>
      <Checkbox value="b">B</Checkbox>
    </CheckboxGroup>,
  );

  it("is a group named by its label, with its hint and error as the description", () => {
    expect(html).toContain('role="group"');
    expect(linkedIds(html, "aria-labelledby").length).toBeGreaterThan(0);
    expect(html).toContain("Notify me about");
    expect(html).toContain("Pick any.");
    expect(html).toContain("Pick one.");
  });

  it("holds one checkbox per value", () => {
    expect(html.match(/type="checkbox"/g)).toHaveLength(2);
    expect(html).toContain('value="a"');
    expect(html).toContain('value="b"');
  });

  it("takes orientation and required", () => {
    expect(
      markup(
        <CheckboxGroup label="Days" orientation="horizontal">
          <Checkbox value="a">A</Checkbox>
        </CheckboxGroup>,
      ),
    ).toContain('data-orientation="horizontal"');
    expect(
      markup(
        <CheckboxGroup label="Days" isRequired>
          <Checkbox value="a">A</Checkbox>
        </CheckboxGroup>,
      ),
    ).toContain('data-required="true"');
  });
});

describe("PLT-60 radio group", () => {
  const html = markup(
    <RadioGroup
      label="Plan"
      description="Pick one."
      defaultSelectedKey="team"
      isInvalid
      errorMessage="Choose a plan."
    >
      <Radio value="solo">Solo</Radio>
      <Radio value="team" description="Up to 20 people.">
        Team
      </Radio>
      <Radio value="org" isDisabled>
        Organisation
      </Radio>
    </RadioGroup>,
  );

  it("is a radiogroup named by its label, with one name shared by its radios", () => {
    expect(html).toContain('role="radiogroup"');
    expect(linkedIds(html, "aria-labelledby").length).toBeGreaterThan(0);
    const names = attr(html, "name");
    expect(names).toHaveLength(3);
    expect(new Set(names).size).toBe(1);
  });

  it("selects the default and disables the disabled radio", () => {
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html).toMatch(
      /<input[^>]*type="radio"[^>]*value="team"[^>]*checked|<input[^>]*checked[^>]*value="team"/,
    );
    expect(html).toMatch(
      /<input[^>]*type="radio"[^>]*disabled=""[^>]*value="org"|<input[^>]*disabled=""[^>]*value="org"/,
    );
  });

  it("links the radio description and the group's error to each radio", () => {
    expect(html).toContain("Up to 20 people.");
    expect(html).toContain("Choose a plan.");
    expect(html).toContain('aria-invalid="true"');
    const team = /<input[^>]*value="team"[^>]*>/.exec(html)?.[0] ?? "";
    expect(team).toMatch(/aria-describedby="[^"]+ [^"]+/);
  });

  it("is a circle with a dot when selected, filled with the accent", () => {
    expect(rule(radio, ".vps-radio__mark").get("border-radius")).toBe(
      "var(--radius-pill)",
    );
    expect(rule(radio, ".vps-radio__mark").get("inline-size")).toBe(
      "var(--size-icon-md)",
    );
    expect(
      rule(radio, ".vps-radio__button[data-selected] .vps-radio__mark").get("background"),
    ).toBe("var(--color-accent-default)");
    expect(
      rule(radio, ".vps-radio__button[data-selected] .vps-radio__mark::after").get(
        "opacity",
      ),
    ).toBe("1");
    expect(rule(radio, ".vps-radio__mark::after").get("opacity")).toBe("0");
  });

  it("styles every state", () => {
    for (const state of [
      "data-hovered",
      "data-pressed",
      "data-focus-visible",
      "data-invalid",
      "data-disabled",
    ]) {
      expect(() =>
        rule(radio, `.vps-radio__button[${state}] .vps-radio__mark`),
      ).not.toThrow();
    }
  });
});

describe("PLT-60 switch", () => {
  it("is an input with role switch, named by its label", () => {
    const html = markup(
      <Switch description="Applies at once." isSelected>
        Weekly digest
      </Switch>,
    );
    expect(html).toContain('role="switch"');
    expect(html).toContain("Weekly digest");
    expect(html).toMatch(/<input[^>]*role="switch"[^>]*checked/);
    expect(linkedIds(html, "aria-describedby").length).toBeGreaterThan(0);
  });

  it("takes disabled and invalid, with an error as icon and words", () => {
    expect(markup(<Switch isDisabled>A</Switch>)).toMatch(/<input[^>]*disabled/);
    const html = markup(
      <Switch isInvalid errorMessage="Not saved.">
        A
      </Switch>,
    );
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain("Not saved.");
    expect(html).toContain("<svg");
  });

  it("is a pill track at size.icon.lg with a round thumb; on moves the thumb (§8)", () => {
    expect(rule(toggle, ".vps-switch__track").get("border-radius")).toBe(
      "var(--radius-pill)",
    );
    expect(rule(toggle, ".vps-switch").get("--vps-switch-height")).toBe(
      "var(--size-icon-lg)",
    );
    expect(rule(toggle, ".vps-switch__thumb").get("border-radius")).toBe(
      "var(--radius-pill)",
    );
    expect(
      rule(toggle, ".vps-switch__button[data-selected] .vps-switch__thumb").get(
        "transform",
      ),
    ).toContain("translateX(");
    expect(
      rule(toggle, ".vps-switch__button[data-selected] .vps-switch__track").get(
        "background",
      ),
    ).toBe("var(--color-accent-default)");
  });

  it("slides within the fast token and jumps under reduced motion (§5)", () => {
    expect(rule(toggle, ".vps-switch__thumb").get("transition")).toBe(
      "transform var(--motion-fast) var(--motion-easing-standard)",
    );
    const reduced =
      /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?\})\s*\}/.exec(toggle);
    expect(reduced?.[1]).toContain(".vps-switch__thumb");
    expect(reduced?.[1]).toContain("transition: none");
  });
});

describe("PLT-60 select", () => {
  const options = [
    { id: "todo", label: "To do", icon: Circle },
    { id: "done", label: "Done" },
  ];

  it("is a button with a listbox popup, named by its label, with a hidden native select", () => {
    const html = markup(
      <Select label="Status" description="Where it is." options={options} />,
    );
    expect(html).toMatch(/<button[^>]*aria-haspopup="listbox"/);
    expect(html).toMatch(/<button[^>]*aria-expanded="false"/);
    expect(linkedIds(html, "aria-labelledby").length).toBeGreaterThan(0);
    expect(html).toContain("Status");
    expect(html).toContain("<select");
    expect(linkedIds(html, "aria-describedby").length).toBeGreaterThan(0);
  });

  it("shows the placeholder when empty and the chosen label, with its icon, when chosen", () => {
    const empty = markup(
      <Select label="Status" options={options} placeholder="Select a status" />,
    );
    expect(empty).toContain('data-placeholder="true"');
    expect(empty).toContain("Select a status");
    const chosen = markup(
      <Select label="Status" options={options} defaultSelectedKey="todo" />,
    );
    expect(chosen).not.toContain('data-placeholder="true"');
    expect(chosen).toMatch(/vps-select__icon/);
    expect(chosen).toContain("To do");
  });

  it("shows an invalid select's error with an icon and words", () => {
    const html = markup(
      <Select
        label="Status"
        options={options}
        isInvalid
        errorMessage="Choose a status."
      />,
    );
    expect(html).toContain("Choose a status.");
    expect(html).toMatch(/vps-field-error[^>]*>.*<svg/);
  });

  it("is disabled through the button", () => {
    expect(markup(<Select label="Status" options={options} isDisabled />)).toMatch(
      /<button[^>]*disabled/,
    );
  });

  it("has a trigger that is a field, with the height of the text field", () => {
    expect(rule(select, ".vps-select__trigger").get("block-size")).toBe(
      "var(--size-control-md)",
    );
    expect(markup(<Select label="Status" options={options} />)).toContain(
      "vps-control vps-select__trigger",
    );
  });

  it("styles the list as a menu (§14.3): the shared popover surface, as wide as the trigger", () => {
    // The card is the Popover of PLT-64: overlay fill, hairline, elevation 2, radius card, 4 px.
    const surface = rule(popoverSheet, ".vps-popover");
    expect(surface.get("background")).toBe("var(--color-bg-overlay)");
    expect(surface.get("border")).toBe(
      "var(--border-width-default) solid var(--color-border-default)",
    );
    expect(surface.get("box-shadow")).toBe("var(--elevation-2)");
    expect(surface.get("border-radius")).toBe("var(--radius-card)");
    expect(surface.get("padding")).toBe("var(--space-4)");
    expect(rule(select, ".vps-select__popover").get("min-inline-size")).toBe(
      "var(--trigger-width)",
    );
    // Select no longer draws its own card.
    expect(select).not.toMatch(/box-shadow|--elevation|--color-bg-overlay|--radius-card/);
  });

  it("styles items as 32 px rows with an inset hover at radius.control (§14.3, §19.2)", () => {
    const item = rule(select, ".vps-select__item");
    expect(item.get("min-block-size")).toBe("var(--size-menu-item)");
    expect(item.get("border-radius")).toBe("var(--radius-control)");
    expect(rule(select, ".vps-select__item[data-hovered]").get("background")).toBe(
      "var(--color-bg-hover)",
    );
  });

  it("keeps the focus ring inside an item, because the card clips outside it", () => {
    const focus = rule(select, ".vps-select__item[data-focus-visible]");
    expect(focus.get("outline")).toBe("var(--focus-ring)");
    expect(focus.get("outline-offset")).toBe("calc(var(--focus-ring-offset) * -1)");
  });

  it("fades in and out within the fast token, in the shared popover", () => {
    expect(rule(popoverSheet, ".vps-popover[data-entering]").get("animation")).toBe(
      "vps-popover-in var(--motion-fast) var(--motion-easing-standard)",
    );
    expect(rule(popoverSheet, ".vps-popover[data-exiting]").get("animation")).toBe(
      "vps-popover-out var(--motion-fast) var(--motion-easing-exit) forwards",
    );
    expect(popoverSheet).toMatch(
      /@keyframes vps-popover-in\s*\{\s*from\s*\{\s*opacity: 0/,
    );
    expect(popoverSheet).not.toMatch(/translate|scale\(/);
  });
});
