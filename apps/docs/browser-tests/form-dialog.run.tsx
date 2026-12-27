// Enter in a FormDialog, with a real keyboard (Linear PLT-176). The browser submits a form by
// Enter through its submit button, which here is outside the form; jsdom does not.
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { FormDialog, TextField } from "@vps/ui";
import { userEvent } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NewClientDialog } from "../src/FormDialog";

afterEach(() => cleanup());

async function open() {
  await userEvent.click(screen.getByRole("button", { name: "New client" }));
  const dialog = await screen.findByRole("dialog", { name: "New client" });
  const name = within(dialog).getByRole("textbox", { name: "Name" });
  await waitFor(() => expect(document.activeElement).toBe(name));
  return { dialog, name };
}

describe("FormDialog and Enter", () => {
  it("submits once, and closes", async () => {
    const save = vi.fn(() => Promise.resolve());
    render(<NewClientDialog onSave={save} />);
    await open();
    await userEvent.keyboard("Acorn Books{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(save).toHaveBeenCalledExactlyOnceWith({ name: "Acorn Books", city: "" });
  });

  it("keeps what was typed when the submit is refused, and announces why", async () => {
    render(<NewClientDialog onSave={() => Promise.reject(new Error("Name taken."))} />);
    const { dialog, name } = await open();
    await userEvent.keyboard("Acorn Books{Enter}");
    expect((await within(dialog).findByRole("alert")).textContent).toContain(
      "Name taken.",
    );
    expect((name as HTMLInputElement).value).toBe("Acorn Books");
    expect(document.activeElement).toBe(name);
  });

  it("does not submit again while the first submit is pending", async () => {
    let finish = () => {};
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<NewClientDialog onSave={save} />);
    const { dialog } = await open();
    await userEvent.keyboard("Acorn Books{Enter}");
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await userEvent.keyboard("{Enter}");
    // A form with one field submits by Enter without any button, so ask the form itself too.
    dialog.querySelector("form")?.requestSubmit();
    expect(save).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("does not submit a form around it", async () => {
    const outer = vi.fn();
    const inner = vi.fn((event: { preventDefault: () => void }) =>
      event.preventDefault(),
    );
    render(
      <form onSubmit={outer}>
        <FormDialog title="New client" actionLabel="Create" defaultOpen onSubmit={inner}>
          <TextField label="Name" name="name" />
        </FormDialog>
      </form>,
    );
    const name = await screen.findByRole("textbox", { name: "Name" });
    await waitFor(() => expect(document.activeElement).toBe(name));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(inner).toHaveBeenCalledTimes(1));
    expect(outer).not.toHaveBeenCalled();
  });
});
