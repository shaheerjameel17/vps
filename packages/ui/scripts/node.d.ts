// The few Node APIs the token scripts and tests use. The repository has no Node
// type package, and PLT-39 adds no dependency.
declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string;
  export function readdirSync(
    path: string,
    options?: { recursive: true; encoding: "utf8" },
  ): string[];
  export function writeFileSync(path: string, data: string): void;
  export function mkdirSync(path: string, options: { recursive: true }): void;
  export function mkdtempSync(prefix: string): string;
  export function rmSync(path: string, options: { recursive: true; force: true }): void;
  export function existsSync(path: string): boolean;
}

declare module "node:os" {
  export function tmpdir(): string;
}

declare module "node:path" {
  export function join(...paths: string[]): string;
  export function relative(from: string, to: string): string;
}

declare const process: { argv: string[]; exitCode?: number };

declare const console: {
  log(message: string): void;
  error(message: string): void;
};

interface ImportMeta {
  readonly dirname: string;
}
