// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const { useSearchTerm } = await import("@/hooks/useSearchTerm");

describe("useSearchTerm", () => {
  afterEach(() => vi.useRealTimers());

  it("is active only for a debounced term of 2+ characters", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useSearchTerm(300));
    expect(result.current.active).toBe(false);

    act(() => result.current.setTerm(" a "));
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.debounced).toBe("a");
    expect(result.current.active).toBe(false);

    act(() => result.current.setTerm("ana"));
    expect(result.current.active).toBe(false); // not debounced yet
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.debounced).toBe("ana");
    expect(result.current.active).toBe(true);
  });
});
