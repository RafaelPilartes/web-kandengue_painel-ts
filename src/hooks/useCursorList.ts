import { useInfiniteQuery } from "@tanstack/react-query";
import type { InfiniteData, Query, QueryKey } from "@tanstack/react-query";
import type { ListResponseType } from "@/interfaces/IApiResponse";

interface UseCursorListArgs<T extends { id: string }> {
  queryKey: QueryKey;
  /** Fetches one page; `after` is the id cursor of the previous page. */
  fetchPage: (after: string | undefined) => Promise<ListResponseType<T[]>>;
  enabled?: boolean;
  refetchInterval?:
    | number
    | false
    | ((
        query: Query<
          ListResponseType<T[]>,
          Error,
          InfiniteData<ListResponseType<T[]>>,
          QueryKey
        >,
      ) => number | false);
}

/** Cursor-paginated list on `useInfiniteQuery`; items are deduped by id. */
export function useCursorList<T extends { id: string }>({
  queryKey,
  fetchPage,
  enabled,
  refetchInterval,
}: UseCursorListArgs<T>) {
  const q = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) =>
      p.pagination?.hasMore ? (p.pagination.cursor ?? undefined) : undefined,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    enabled,
    refetchInterval: refetchInterval as never,
  });

  const seen = new Set<string>();
  const items: T[] = [];
  for (const page of q.data?.pages ?? []) {
    for (const item of page.data ?? []) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        items.push(item);
      }
    }
  }

  return {
    items,
    fetchNextPage: q.fetchNextPage,
    hasNextPage: q.hasNextPage,
    isFetchingNextPage: q.isFetchingNextPage,
    isLoading: q.isLoading,
    error: q.error,
    refetch: q.refetch,
  };
}
