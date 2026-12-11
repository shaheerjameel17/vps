// One persistent polite live region for the whole page (Linear ENG-006 §8, §19.5; PLT-83,
// PLT-91, audit A-18). Screen readers often miss a live region that is created and filled
// together, so one polite region is mounted once (when VultoProvider mounts, or on the first
// unprovided Announcement) and reused for every message. Repeated identical messages clear
// first and insert a fresh child node on the next tick so assistive technology announces them
// again.
import { createContext, type ReactNode, useContext, useEffect } from "react";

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
}

const store: AnnouncerStore = {
  region: null,
  refs: 0,
  timer: null,
  queue: [],
  currentId: null,
  nextId: 0,
};

function ensureRegion(): HTMLDivElement | null {
  if (typeof document === "undefined") return null;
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
  store.refs += 1;
  return ensureRegion();
}

function releaseRegion(): void {
  store.refs = Math.max(0, store.refs - 1);
  if (store.refs === 0) {
    if (store.timer !== null) {
      clearTimeout(store.timer);
      store.timer = null;
    }
    store.queue = [];
    store.currentId = null;
    store.region?.remove();
    store.region = null;
  }
}

function scheduleNext(): void {
  if (store.timer !== null || store.queue.length === 0) return;
  const region = store.region;
  if (!region || !region.isConnected) {
    store.queue = [];
    return;
  }
  // Clear first, then insert a fresh child on the next macrotask so that even an identical
  // repeated message produces a live-region mutation that screen readers announce again.
  region.textContent = "";
  store.timer = setTimeout(() => {
    store.timer = null;
    const next = store.queue.shift();
    if (!next) return;
    if (region.isConnected) {
      const node = document.createElement("span");
      node.textContent = next.text;
      region.replaceChildren(node);
      store.currentId = next.id;
    }
    if (store.queue.length > 0) {
      // Leave one macrotask for AT to observe the current announcement before flushing the next.
      store.timer = setTimeout(() => {
        store.timer = null;
        scheduleNext();
      });
    }
  });
}

function announce(text: string): () => void {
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
    acquireRegion();
    return () => releaseRegion();
  }, [hosted]);

  useEffect(() => announce(text), [text]);

  return null;
}
