/**
 * Shows, in every part of the timeline's header, the longest label that fits in the part of it
 * that is in view, or none (Linear PLT-178). What fits depends on the language, the font and
 * how far the timeline is scrolled, so it is measured. It writes to the page directly: this
 * runs with every scroll, and nothing else in the timeline depends on it.
 */
export function fitLabels(view: HTMLElement, isRtl: boolean): void {
  const corner = view.querySelector(".vps-timeline__corner")?.getBoundingClientRect();
  if (!corner) return;
  // The dates are in view between the names, which stay in place, and the far edge.
  const near = view.getBoundingClientRect().left + view.clientLeft;
  const left = isRtl ? near : corner.right;
  const right = isRtl ? corner.left : near + view.clientWidth;
  // All of the reading comes before the writing, so the browser lays the page out once.
  const fitting = [...view.querySelectorAll(".vps-timeline__part")].map((part) => {
    const box = part.getBoundingClientRect();
    const room = Math.min(box.right, right) - Math.max(box.left, left);
    const labels = [...part.querySelectorAll(".vps-timeline__part-text")];
    return {
      labels,
      shown: labels.find((label) => label.getBoundingClientRect().width <= room),
    };
  });
  for (const { labels, shown } of fitting) {
    for (const label of labels) label.toggleAttribute("data-shown", label === shown);
  }
}
