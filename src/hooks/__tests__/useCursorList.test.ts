// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import type { ReactNode } from "react";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { useCursorList } = await import("@/hooks/useCursorList");

type Item = { id: string };

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
}

const page = (ids: string[], hasMore: boolean) => ({
  data: ids.map((id) => ({ id })),
  pagination: {
    limit: 2,
    count: ids.length,
    cursor: ids[ids.length - 1] ?? null,
    hasMore,
  },
});

describe("useCursorList", () => {
  it("loads the first page", async () => {
    const fetchPage = vi.fn().mockResolvedValue(page(["a", "b"], true));
    const { result } = renderHook(
      () => useCursorList<Item>({ queryKey: ["t1"], fetchPage }),
      { wrapper: wrapper() },
    );

    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(fetchPage).toHaveBeenCalledWith(undefined);
    expect(result.current.hasNextPage).toBe(true);
  });

  it("passes the previous cursor and concatenates pages", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(page(["a", "b"], true))
      .mockResolvedValueOnce(page(["c"], false));
    const { result } = renderHook(
      () => useCursorList<Item>({ queryKey: ["t2"], fetchPage }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.items).toHaveLength(2));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.items).toHaveLength(3));
    expect(fetchPage).toHaveBeenLastCalledWith("b");
    expect(result.current.items.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });

  it("reports no next page when hasMore is false", async () => {
    const fetchPage = vi.fn().mockResolvedValue(page(["a"], false));
    const { result } = renderHook(
      () => useCursorList<Item>({ queryKey: ["t3"], fetchPage }),
      { wrapper: wrapper() },
    );

    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.hasNextPage).toBe(false);
  });

  it("dedupes items by id across pages", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(page(["a", "b"], true))
      .mockResolvedValueOnce(page(["b", "c"], false));
    const { result } = renderHook(
      () => useCursorList<Item>({ queryKey: ["t4"], fetchPage }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.items).toHaveLength(2));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.isFetchingNextPage).toBe(false));
    expect(result.current.items.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });
});
