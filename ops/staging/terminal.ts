// Questions in the terminal, some of them without showing what is typed or pasted.
import { createInterface, type Interface } from "node:readline";
import { Writable } from "node:stream";

export type Ask = (question: string, options?: { isHidden?: boolean }) => Promise<string>;

export function openTerminal(): { ask: Ask; close: () => void } {
  let lines: Interface | undefined;
  let isMuted = false;
  const waiting: string[] = [];
  let next: { resolve: (line: string) => void; reject: (error: Error) => void } | null;
  let hasEnded = false;

  // Opened with the first question, because until then the keyboard may be Wrangler's.
  const open = () => {
    const output = new Writable({
      write: (chunk: Buffer, _encoding, done) => {
        if (!isMuted) process.stdout.write(chunk);
        done();
      },
    });
    const isTerminal = process.stdin.isTTY === true;
    lines = createInterface({
      input: process.stdin,
      output,
      terminal: isTerminal,
      historySize: 0,
    });
    lines.on("line", (line) => {
      if (next) next.resolve(line);
      // Typed ahead by a person it would answer a question nobody has read yet.
      else if (!isTerminal) waiting.push(line);
      next = null;
    });
    lines.on("SIGINT", () => process.exit(130));
    lines.on("close", () => {
      hasEnded = true;
      next?.reject(new Error("There was no answer."));
      next = null;
    });
  };

  return {
    ask: async (question, { isHidden = false } = {}) => {
      if (!lines) open();
      process.stdout.write(question);
      isMuted = isHidden;
      try {
        const known = waiting.shift();
        if (known !== undefined) return known.trim();
        if (hasEnded) throw new Error("There was no answer.");
        const line = await new Promise<string>((resolve, reject) => {
          next = { resolve, reject };
        });
        return line.trim();
      } finally {
        isMuted = false;
        if (isHidden) process.stdout.write("\n");
      }
    },
    close: () => lines?.close(),
  };
}
