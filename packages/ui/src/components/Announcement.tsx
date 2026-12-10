// One polite announcement (Linear ENG-006 §8; PLT-83). A live region says only what changes
// inside it, so it is put on the page empty and filled a moment later.
import { useEffect, useState } from "react";
import { VisuallyHidden } from "react-aria-components";

export function Announcement({ text }: { text: string }) {
  const [said, setSaid] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSaid(text));
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <VisuallyHidden elementType="span" role="status">
      {said}
    </VisuallyHidden>
  );
}
