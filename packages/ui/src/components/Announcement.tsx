// One persistent polite live region for the whole page (Linear ENG-006 §8, §19.5; PLT-83,
// PLT-91, PLT-109, audit A-18, A-19). Screen readers often miss a live region that is created
// and filled together, so one polite region is mounted once (when VultoProvider mounts, or on
// the first unprovided Announcement) and reused for every message. Repeated identical messages
// clear first and insert a fresh child node on the next tick so assistive technology announces
// them again. Consecutive messages are spaced apart by `announcementSpacingMs` so screen
// readers do not coalesce them. Keying the store on `Symbol.for` on `globalThis` (matching
// `modalLayer.tsx`) lets duplicate package copies and multiple React roots share one region.
import { createContext, type ReactNode, useContext, useEffect } from "react";
import { devWarn } from "./internal/devWarn";

/**
 * Minimum delay in milliseconds between consecutive polite live-region announcements so
 * screen readers (e.g. VoiceOver, NVDA) do not coalesce or drop back-to-back updates
 * (audit A-19, PLT-109).
 */
export const announcementSpacingMs = 200;

const ANNOUNCER_STORE_KEY = Symbol.for("@vps/ui/announcer-store");

interface QueuedAnnouncement {
  id: number;
  text: string;
}

interface AnnouncerStore {
  region: HTMLDivElement | null;
  refs: number;
  timer: ReturnType<typeof setTimeout> | null;
  queue: QueuedAnnouncement[];
  currentId: number | null;
  nextId: number;
  lastSpokenAt: number;
}

function getAnnouncerStore(): AnnouncerStore {
  const host = globalThis as Record<symbol, AnnouncerStore | undefined>;
  let store = host[ANNOUNCER_STORE_KEY];
  if (!store) {
    store = {
      region: null,
      refs: 0,
      timer: null,
      queue: [],
      currentId: null,
      nextId: 0,
      lastSpokenAt: 0,
    };
    host[ANNOUNCER_STORE_KEY] = store;
  }
  return store;
}

function ensureRegion(): HTMLDivElement | null {
  if (typeof document === "undefined") return null;
  const store = getAnnouncerStore();
  if (!store.region || !store.region.isConnected) {
    const region = document.createElement("div");
    region.className = "vps-announcer";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "true");
    // Marks the region as an announcer so React Aria leaves it audible under a modal.
    region.setAttribute("data-live-announcer", "true");
    document.body.appendChild(region);
    store.region = region;
  }
  return store.region;
}

function acquireRegion(): HTMLDivElement | null {
  if (typeof document === "undefined") return null;
  const store = getAnnouncerStore();
  store.refs += 1;
  return ensureRegion();
}

function releaseRegion(): void {
  const store = getAnnouncerStore();
  store.refs = Math.max(0, store.refs - 1);
  if (store.refs === 0) {
    if (store.timer !== null) {
      clearTimeout(store.timer);
      store.timer = null;
    }
    store.queue = [];
    store.currentId = null;
    store.lastSpokenAt = 0;
    store.region?.remove();
    store.region = null;
  }
}

function flushNext(): void {
  const store = getAnnouncerStore();
  const region = store.region;
  if (!region || !region.isConnected) {
    store.queue = [];
    return;
  }
  const next = store.queue.shift();
  if (!next) return;
  region.textContent = "";
  const node = document.createElement("span");
  node.textContent = next.text;
  region.replaceChildren(node);
  store.currentId = next.id;
  store.lastSpokenAt = Date.now();
  if (store.queue.length > 0) {
    // Wait for screen readers to speak the current announcement before flushing the next.
    store.timer = setTimeout(() => {
      store.timer = null;
      flushNext();
    }, announcementSpacingMs);
  }
}

function scheduleNext(): void {
  const store = getAnnouncerStore();
  if (store.timer !== null || store.queue.length === 0) return;
  const region = store.region;
  if (!region || !region.isConnected) {
    store.queue = [];
    return;
  }
  const elapsed =
    store.lastSpokenAt > 0 ? Date.now() - store.lastSpokenAt : announcementSpacingMs;
  const delay = Math.max(0, announcementSpacingMs - elapsed);
  // Clear first, then insert a fresh child after the spacing delay so that consecutive or
  // repeated identical messages produce distinct live-region mutations screen readers speak.
  if (delay === 0) region.textContent = "";
  store.timer = setTimeout(() => {
    store.timer = null;
    flushNext();
  }, delay);
}

function announce(text: string): () => void {
  const store = getAnnouncerStore();
  // Child effects run before parent effects on initial mount, so ensure the persistent
  // region exists here; PersistentAnnouncerHost's effect immediately adopts it via ref-count.
  const region = ensureRegion();
  if (!region) return () => {};
  const id = ++store.nextId;
  store.queue.push({ id, text });
  scheduleNext();
  return () => {
    store.queue = store.queue.filter((item) => item.id !== id);
    if (store.currentId === id) {
      store.currentId = null;
      if (store.region) store.region.textContent = "";
    }
  };
}

const HasAnnouncerContext = createContext(false);

/**
 * Keeps the single persistent polite live region mounted for the lifetime of VultoProvider.
 * Nested providers reuse the outermost one so there is always at most one region.
 */
export function PersistentAnnouncerHost({ children }: { children: ReactNode }) {
  const alreadyHosted = useContext(HasAnnouncerContext);

  useEffect(() => {
    if (alreadyHosted) return;
    acquireRegion();
    return () => releaseRegion();
  }, [alreadyHosted]);

  if (alreadyHosted) return children;
  return <HasAnnouncerContext value={true}>{children}</HasAnnouncerContext>;
}

export function Announcement({ text }: { text: string }) {
  const hosted = useContext(HasAnnouncerContext);

  useEffect(() => {
    if (hosted) return;
    devWarn(
      "Announcement was rendered without a VultoProvider. Wrap your app in <VultoProvider> so the live region stays mounted and announcements are not lost.",
    );
    acquireRegion();
    return () => releaseRegion();
  }, [hosted]);

  useEffect(() => announce(text), [text]);

  return null;
}
