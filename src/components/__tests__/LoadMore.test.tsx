// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { LoadMore } from "@/components/LoadMore";

afterEach(cleanup);

describe("LoadMore", () => {
  it("shows the button and calls onClick when there is more", () => {
    const onClick = vi.fn();
    render(<LoadMore hasMore loading={false} onClick={onClick} />);

    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("shows a busy, disabled button while loading", () => {
    render(<LoadMore hasMore loading onClick={() => {}} />);

    const button = screen.getByRole("button", { name: "A carregar…" });
    expect(button).toHaveProperty("disabled", true);
  });

  it("shows the end marker when there is nothing more", () => {
    render(<LoadMore hasMore={false} loading={false} onClick={() => {}} />);

    expect(screen.getByText("Não há mais resultados")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
