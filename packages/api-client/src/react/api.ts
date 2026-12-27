import type { CommandResponse, QueryDefinition } from "@vps/contracts";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  queryOptions,
  type Query,
} from "@tanstack/react-query";
import { ApiError, createApiClient, type QueryInput, type QueryResult } from "../client";
import { keys } from "../keys";
import { me as meDefinition } from "../shell";

export type ApiEvents = {
  /** The session ended while the person was working. */
  onSignedOut: () => void;
  /** The person's place in the organization ended (DOM-002 I-ID-4). */
  onAccessEnded: () => void;
  fetch?: typeof fetch;
};

export type Api = ReturnType<typeof createApi>;

/** The client and the cache of one tab. In memory only: nothing is stored (ARC-002 §5). */
export function createApi(events: ApiEvents) {
  /**
   * Set once, when the tab starts working in an organization. Another organization means a new
   * page, so nothing read or typed in one can end up in the other.
   */
  let organizationId: string | null = null;
  let isSignedIn = false;
  /** What finished edits changed, while later ones are still on their way. */
  const unread = new Set<Name>();

  const client = createApiClient({
    ...(events.fetch ? { fetch: events.fetch } : {}),
    organizationId: () => organizationId,
    onMembershipChange: forgetWhatChanged,
  });

  const notice = (error: Error) => {
    if (!(error instanceof ApiError) || !isSignedIn) return;
    if (error.code === "UNAUTHENTICATED") events.onSignedOut();
    if (error.code === "ACCESS_ENDED") events.onAccessEnded();
  };
  const cache = new QueryClient({
    queryCache: new QueryCache({ onError: notice }),
    mutationCache: new MutationCache({ onError: notice }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (count, error) =>
          count < 2 && error instanceof ApiError && error.isRetryable,
      },
    },
  });

  /** Other roles see other things: drop what is not on screen and read the rest again. */
  function forgetWhatChanged(): void {
    cache.removeQueries({ type: "inactive" });
    void cache.invalidateQueries();
  }

  const options = <D extends QueryDefinition>(definition: D, input: QueryInput<D>) =>
    queryOptions<QueryResult<D>>({
      queryKey: keys.query(
        definition.scope === "user" ? null : organizationId,
        definition,
        input,
      ),
      queryFn: ({ signal }) => client.query(definition, input, { signal }),
    });

  return {
    client,
    cache,
    options,

    /** The signed-in person. Throws UNAUTHENTICATED when there is none. */
    async start(): Promise<QueryResult<typeof meDefinition>> {
      const me = await cache.ensureQueryData(options(meDefinition, {}));
      isSignedIn = true;
      organizationId ??= me.active?.organizationId ?? null;
      return me;
    },

    /** The organization this tab works in, whatever another tab has chosen since. */
    organizationId: () => organizationId,

    /** Reads the person's sign-in settings again. */
    async refreshSignIn(): Promise<void> {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["auth"] }),
        this.invalidate({ invalidates: ["me"] }),
      ]);
    },

    /**
     * Shows a change to one record before the server has answered, wherever that record is
     * on screen (ARC-002 §5). Returns what takes it back.
     */
    async edit(names: readonly string[], edit: Edit): Promise<() => void> {
      const filter = { predicate: ({ queryKey }: Query) => isNamed(queryKey, names) };
      await cache.cancelQueries(filter);
      const before = cache.getQueriesData(filter);
      for (const [key, data] of before) cache.setQueryData(key, withEdit(data, edit));
      return () => {
        for (const [key, data] of before) cache.setQueryData(key, data);
      };
    },

    /** Reads again what a command says it changed. */
    async invalidate({ invalidates }: Changed): Promise<void> {
      await cache.invalidateQueries({
        predicate: ({ queryKey }: Query) => isNamed(queryKey, invalidates),
      });
    },

    /**
     * The same after an edit, once it is the last one: the answer to an earlier edit does not
     * know of the later ones, and would put the old values back on screen for a moment.
     */
    async finishEdit({ invalidates }: Changed): Promise<void> {
      for (const name of invalidates) unread.add(name);
      if (cache.isMutating({ mutationKey: editKey }) > 1) return;
      const names = [...unread];
      unread.clear();
      await this.invalidate({ invalidates: names });
    },
  };
}

type Name = CommandResponse<unknown>["invalidates"][number];
type Changed = { invalidates: readonly Name[] };

/** Marks the edits that show before the server has answered. */
export const editKey = ["edit"];

/** New values for the record with this id. */
export type Edit = { id: string; changes: Record<string, unknown> };

const isNamed = (queryKey: readonly unknown[], names: readonly string[]) =>
  names.includes(String(queryKey[2]));

/** An answer is the record itself, a list of `items`, or `pages` of such lists. */
function withEdit(data: unknown, edit: Edit): unknown {
  if (typeof data !== "object" || data === null) return data;
  const each = (list: unknown[]) => list.map((entry) => withEdit(entry, edit));
  if ("id" in data) return data.id === edit.id ? { ...data, ...edit.changes } : data;
  if ("items" in data && Array.isArray(data.items)) {
    return { ...data, items: each(data.items) };
  }
  if ("pages" in data && Array.isArray(data.pages)) {
    return { ...data, pages: each(data.pages) };
  }
  return data;
}
