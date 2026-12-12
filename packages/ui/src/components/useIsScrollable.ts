import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

/**
 * Whether the element's content is taller than the element, so that it scrolls. Axe wants a
 * scrolling region to be reachable by the keyboard (scrollable-region-focusable), so a region
 * with nothing focusable of its own is a tab stop only while it scrolls.
 */
export function useIsScrollable(ref: RefObject<HTMLElement | null>): boolean {
  const [scrolls, setScrolls] = useState(false);
  // After every render, so content that grows or shrinks is measured even where the browser
  // pauses resize observers (a page in the background).
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally re-measure scrollHeight/clientHeight after every render when ResizeObserver may be paused
  useLayoutEffect(() => {
    const element = ref.current;
    if (element) setScrolls(element.scrollHeight > element.clientHeight);
  });
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const measure = () => setScrolls(element.scrollHeight > element.clientHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, [ref]);
  return scrolls;
}
