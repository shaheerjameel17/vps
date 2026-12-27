/**
 * Opens an address as a new page. Used whenever the person or the organization changes: the
 * cache, every form and every request of the old one end with the old page (ARC-002 §5).
 */
export function startOver(address: string): void {
  window.location.assign(address);
}

/** The sign-in page, which comes back to where the person was. */
export function signInAddress({
  pathname,
  search,
}: Pick<Location, "pathname" | "search">): string {
  const next = `${pathname}${search}`;
  return next === "/" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(next)}`;
}

/** Only an address of this app: a link must not send a person who signs in elsewhere. */
export function safeAddress(address: unknown, origin: string): string {
  if (typeof address !== "string" || !address.startsWith("/")) return "/";
  try {
    const url = new URL(address, origin);
    return url.origin === origin ? `${url.pathname}${url.search}` : "/";
  } catch {
    return "/";
  }
}

const tokenPattern = /^#token=([^&]{1,2000})$/;

/**
 * Takes the one-time token out of the address, so that it is not left in the history or in a
 * copied link (ARC-007 §2). It is after the "#", which the browser never sends.
 */
export function takeToken(): string | null {
  const token = tokenPattern.exec(window.location.hash)?.[1] ?? null;
  if (token) {
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }
  return token;
}

const invitationKey = "vps.invitation";

/**
 * An invitation outlives signing up and confirming the address, which may end in another tab.
 * The token works once, for a few days, and only for the invited address.
 */
export const pendingInvitation = {
  read: () => localStorage.getItem(invitationKey),
  keep: (token: string) => localStorage.setItem(invitationKey, token),
  forget: () => localStorage.removeItem(invitationKey),
};
