import type { useForm } from "@vps/api-client/react";
import { TextField } from "@vps/ui";
import { useState } from "react";
import { codeFor } from "./text";

/** A short code, which follows the name until somebody types their own. */
export function CodeField({
  field,
  name,
  code,
  description = "Letters, digits and dashes, such as ACME.",
}: {
  field: ReturnType<ReturnType<typeof useForm>["field"]>;
  name: string;
  code?: string;
  description?: string;
}) {
  const [typed, setTyped] = useState(code ?? null);
  return (
    <TextField
      {...field}
      label="Code"
      description={description}
      value={typed ?? codeFor(name)}
      onChange={(text) => setTyped(text.toUpperCase())}
      autoComplete="off"
    />
  );
}
