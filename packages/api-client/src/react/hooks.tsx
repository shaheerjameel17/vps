import type { auth, CommandDefinition, QueryDefinition } from "@vps/contracts";
import {
  QueryClientProvider,
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import type { z } from "zod";
import {
  ApiError,
  type CommandInput,
  type CommandResult,
  type QueryInput,
  type QueryResult,
} from "../client";
import { me } from "../shell";
import { editKey, type Api, type Edit } from "./api";

const ApiContext = createContext<Api | null>(null);

export function ApiProvider({ api, children }: { api: Api; children: ReactNode }) {
  return (
    <ApiContext value={api}>
      <QueryClientProvider client={api.cache}>{children}</QueryClientProvider>
    </ApiContext>
  );
}

export function useApi(): Api {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi needs an ApiProvider above it.");
  return api;
}

/** Suspends while it loads and throws when it fails, so each route shows both in one place. */
export function useApiQuery<D extends QueryDefinition>(
  definition: D,
  input: QueryInput<D>,
): QueryResult<D> {
  return useSuspenseQuery(useApi().options(definition, input)).data;
}

type Page = { items: unknown[]; nextCursor: string | null };
type PagedDefinition = QueryDefinition & { result: z.ZodType<Page> };

/** The rows so far, and a way to get the next 100. */
export function useApiPages<D extends PagedDefinition>(
  definition: D,
  input: QueryInput<D>,
) {
  const api = useApi();
  const { queryKey } = api.options(definition, input);
  const query = useSuspenseInfiniteQuery({
    queryKey: [...queryKey, "pages"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      api.client.query(
        definition,
        { ...input, ...(pageParam ? { cursor: pageParam } : {}) },
        { signal },
      ),
    getNextPageParam: (page) => (page as Page).nextCursor ?? undefined,
  });
  return {
    pages: query.data.pages as QueryResult<D>[],
    items: query.data.pages.flatMap(
      (page) => (page as Page).items,
    ) as QueryResult<D> extends { items: (infer Item)[] } ? Item[] : never,
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    loadMore: () => void query.fetchNextPage(),
  };
}

/** Every row, for a field to choose from: a few hundred at most. */
export function useApiList<D extends PagedDefinition>(
  definition: D,
  input: QueryInput<D>,
): QueryResult<D>["items"] {
  const api = useApi();
  const { queryKey } = api.options(definition, input);
  return useSuspenseQuery({
    queryKey: [...queryKey, "list"],
    queryFn: async ({ signal }) => {
      const items: unknown[] = [];
      let cursor: string | null = null;
      do {
        const page: Page = await api.client.query(
          definition,
          { ...input, limit: 500, ...(cursor ? { cursor } : {}) },
          { signal },
        );
        items.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor);
      return { items } as QueryResult<D>;
    },
  }).data.items;
}

/**
 * An answer beside a form that is being filled in: nothing is asked while `input` is `null`,
 * and the last answer stays while the next one is on its way.
 */
export function useApiLookup<D extends QueryDefinition>(
  definition: D,
  input: QueryInput<D> | null,
) {
  const options = useApi().options(definition, input ?? ({} as QueryInput<D>));
  const { data, error, isFetching } = useQuery({
    ...options,
    queryFn: input ? options.queryFn : skipToken,
    placeholderData: keepPreviousData,
  });
  return { data: input ? data : undefined, error, isPending: isFetching };
}

/**
 * Runs a command, then reads again what it changed. Rejects with an `ApiError`.
 *
 * With `edit`, the change shows at once and is taken back if the server refuses it. Edits run
 * one after the other, so that the second one can count on the version the first one made.
 */
export function useCommand<D extends CommandDefinition>(
  definition: D,
  options: { edit?: (input: CommandInput<D>) => Edit } = {},
): (input: CommandInput<D>) => Promise<CommandResult<D>> {
  const api = useApi();
  const { edit } = options;
  const { mutateAsync } = useMutation({
    ...(edit ? { mutationKey: editKey, scope: { id: "edits" } } : {}),
    mutationFn: async (input: CommandInput<D>) => {
      const response = await api.client.command(definition, input);
      await (edit ? api.finishEdit(response) : api.invalidate(response));
      return response.result;
    },
    onMutate: (input) => (edit ? api.edit(definition.invalidates, edit(input)) : null),
    onError: (error, _, takeBack) => {
      takeBack?.();
      if (error instanceof ApiError && error.code === "VERSION_CONFLICT") {
        void api.finishEdit(definition);
      }
    },
  });
  return mutateAsync;
}
/** The signed-in person's sign-in settings. */
export function useAuthQuery<Result extends z.ZodType>(
  endpoint: auth.AuthEndpoint<z.ZodObject<Record<never, never>>, Result>,
): z.output<Result> {
  const api = useApi();
  return useSuspenseQuery({
    queryKey: ["auth", endpoint.path],
    queryFn: () => api.client.auth(endpoint, {}),
  }).data;
}

/** Runs a sign-in request, then reads the sign-in settings again. */
export function useAuthAction<Input extends z.ZodType, Result extends z.ZodType>(
  endpoint: auth.AuthEndpoint<Input, Result>,
): (input: z.input<Input>) => Promise<z.output<Result>> {
  const api = useApi();
  const { mutateAsync } = useMutation({
    mutationFn: async (input: z.input<Input>) => {
      const result = await api.client.auth(endpoint, input);
      await api.refreshSignIn();
      return result;
    },
  });
  return mutateAsync;
}

/** The person's place in the organization this tab works in. Only below a signed-in route. */
export function useActiveMembership() {
  const { active } = useApiQuery(me, {});
  if (!active) throw new Error("There is no active organization.");
  return active;
}

/** Whether the person knows more of a colleague than a name and an email (GOV-006 D-081). */
export function useSeesColleagues(): boolean {
  return useActiveMembership().roles.some((role) => role !== "member");
}
