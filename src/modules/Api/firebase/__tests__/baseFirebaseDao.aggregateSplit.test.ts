import { describe, it, expect, vi } from "vitest";

// Records every aggregation spec sent to Firestore (no emulator needed: the
// emulator neither demands composite indexes nor drops documents from a
// count() that rides with a sum(), which is exactly what broke production).
const specs: Array<Record<string, unknown>> = [];

vi.mock("firebase/firestore", async (importOriginal) => {
  const real = await importOriginal<typeof import("firebase/firestore")>();
  return {
    ...real,
    getAggregateFromServer: vi.fn(async (_q: unknown, spec: Record<string, unknown>) => {
      specs.push(spec);
      return { data: () => Object.fromEntries(Object.keys(spec).map((k) => [k, 7])) };
    }),
  };
});
vi.mock("@/config/firebase.config", async () => {
  const { initializeApp } = await import("firebase/app");
  const { getFirestore } = await import("firebase/firestore");
  return { db: getFirestore(initializeApp({ projectId: "demo-split" }, "split")), auth: {}, storage: {} };
});

const { BaseFirebaseDAO } = await import("@/modules/Api/firebase/BaseFirebaseDAO");

class RowDAO extends BaseFirebaseDAO<{ id: string }> {
  constructor() {
    super("rows", { toFirestore: (e) => ({ ...e }), fromFirestore: (s) => s.data() as { id: string } }, "row");
  }
}

describe("BaseFirebaseDAO.aggregate", () => {
  it("sends each count() and each sum() in its own aggregation", async () => {
    const out = await new RowDAO().aggregate(
      { filters: { status: "completed" } as never },
      { n: { op: "count" }, paid: { op: "sum", field: "fare.total" }, driver: { op: "sum", field: "fare.payouts.driver_earnings" } },
    );
    expect(out).toEqual({ n: 7, paid: 7, driver: 7 });
    expect(specs).toHaveLength(3);
    for (const spec of specs) expect(Object.keys(spec)).toHaveLength(1);
  });
});
