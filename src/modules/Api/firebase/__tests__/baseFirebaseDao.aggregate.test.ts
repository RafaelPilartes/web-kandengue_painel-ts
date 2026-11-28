import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { doc, setDoc, Timestamp } from "firebase/firestore";
import type { FirestoreDataConverter } from "firebase/firestore";

vi.mock("@/config/firebase.config", async () => {
  const { testDb } = await import("@/test/firebase.emulator");
  return { db: testDb, auth: {}, storage: {} };
});

const { testDb, assertEmulatorRunning, clearCollection } =
  await import("@/test/firebase.emulator");
const { BaseFirebaseDAO } =
  await import("@/modules/Api/firebase/BaseFirebaseDAO");

const COLLECTION = "test_aggregate_search";

type Row = {
  id: string;
  name?: string;
  status?: string;
  amount?: number;
  tags?: string[];
  created_at?: Date;
};

const converter: FirestoreDataConverter<Row> = {
  toFirestore: (entity) => ({ ...entity }),
  fromFirestore: (snapshot, options) => snapshot.data(options) as Row,
};

class RowDAO extends BaseFirebaseDAO<Row> {
  constructor() {
    super(COLLECTION, converter, "row");
  }
}

const ts = (iso: string) => Timestamp.fromDate(new Date(iso));

async function seed(id: string, data: Record<string, unknown>) {
  await setDoc(doc(testDb, `${COLLECTION}/${id}`), { id, ...data });
}

describe("BaseFirebaseDAO — search", () => {
  let dao: RowDAO;

  beforeAll(async () => {
    await assertEmulatorRunning();
  });

  beforeEach(async () => {
    await clearCollection(COLLECTION);
    dao = new RowDAO();
  });

  it("drops the exact id hit when it does not match the equality filters", async () => {
    await seed("usr-1a2b3c4d5e6f", { status: "suspended", search: { name: "x" } });
    expect(
      await dao.search("usr-1a2b3c4d5e6f", { filters: { status: "active" } }),
    ).toEqual([]);
    const ok = await dao.search("usr-1a2b3c4d5e6f", {
      filters: { status: "suspended" },
    });
    expect(ok.map((r) => r.id)).toEqual(["usr-1a2b3c4d5e6f"]);
  });

  it("counts every match (beyond a 50-row read), with a dotted filter plus a status", async () => {
    for (let i = 0; i < 60; i++) {
      await seed(`row-${i}`, { owner: { id: "d1" }, status: "pending" });
    }
    await seed("row-x", { owner: { id: "d1" }, status: "approved" });
    await seed("row-y", { owner: { id: "d2" }, status: "pending" });
    const filters = { "owner.id": "d1", status: "pending" } as unknown as Partial<Row>;
    expect(await dao.count({ filters })).toBe(60);
  });

  it("applies dotted-path filters to the exact id hit", async () => {
    await seed("usr-1a2b3c4d5e6f", { meta: { role: "admin" }, search: { name: "x" } });
    const f = (role: string) =>
      ({ "meta.role": role }) as unknown as Partial<Row>;
    expect(await dao.search("usr-1a2b3c4d5e6f", { filters: f("driver") })).toEqual([]);
    expect(await dao.search("usr-1a2b3c4d5e6f", { filters: f("admin") })).toHaveLength(1);
  });

  it("returns the exact id match first, then prefix hits", async () => {
    await seed("row-ana", { search: { name: "ana silva" } });
    await seed("usr-1a2b3c4d5e6f", { search: { name: "zzz" } });
    await seed("row-other", { search: { name: "usr-1a2b3c4d5e6f-x" } });

    const res = await dao.search("usr-1a2b3c4d5e6f");

    expect(res.map((r) => r.id)).toEqual(["usr-1a2b3c4d5e6f", "row-other"]);
  });

  it("dedupes when the id document also matches the prefix", async () => {
    await seed("usr-1a2b3c4d5e6f", { search: { name: "usr-1a2b3c4d5e6f" } });

    const res = await dao.search("usr-1a2b3c4d5e6f");

    expect(res.map((r) => r.id)).toEqual(["usr-1a2b3c4d5e6f"]);
  });

  it("applies equality filters", async () => {
    await seed("row-a", { status: "ok", search: { name: "ana silva" } });
    await seed("row-b", { status: "bad", search: { name: "ana costa" } });

    const res = await dao.search("ana", { filters: { status: "ok" } });

    expect(res.map((r) => r.id)).toEqual(["row-a"]);
  });

  it("returns [] for terms under 2 characters without querying", async () => {
    await seed("row-a", { search: { name: "ana" } });

    expect(await dao.search("a")).toEqual([]);
    expect(await dao.search("  a ")).toEqual([]);
  });

  it("matches accent-insensitively on the normalised field", async () => {
    await seed("row-a", { search: { name: "joao alvaro" } });

    const res = await dao.search("João Álv");

    expect(res.map((r) => r.id)).toEqual(["row-a"]);
  });

  it("matches a typed phone fragment against the stored 244 form", async () => {
    await seed("row-a", { search: { phone: "244923456789" } });
    await seed("row-b", { search: { phone: "244912000000" } });

    const res = await dao.search("923 4");

    expect(res.map((r) => r.id)).toEqual(["row-a"]);
  });

  it("respects the limit", async () => {
    await seed("row-a", { search: { name: "ana a" } });
    await seed("row-b", { search: { name: "ana b" } });
    await seed("row-c", { search: { name: "ana c" } });

    expect(await dao.search("ana", { limit: 2 })).toHaveLength(2);
  });
});

describe("BaseFirebaseDAO — count and aggregate", () => {
  let dao: RowDAO;

  beforeAll(async () => {
    await assertEmulatorRunning();
  });

  beforeEach(async () => {
    await clearCollection(COLLECTION);
    dao = new RowDAO();
    await seed("row-a", {
      status: "ok",
      amount: 100,
      created_at: ts("2026-01-10"),
    });
    await seed("row-b", {
      status: "ok",
      amount: 50,
      created_at: ts("2026-02-10"),
    });
    await seed("row-c", {
      status: "bad",
      amount: 25,
      created_at: ts("2026-03-10"),
    });
  });

  it("counts with no query, with filters, anyOf and range", async () => {
    expect(await dao.count()).toBe(3);
    expect(await dao.count({ filters: { status: "ok" } })).toBe(2);
    expect(
      await dao.count({ anyOf: { field: "status", values: ["bad", "other"] } }),
    ).toBe(1);
    expect(
      await dao.count({
        range: {
          field: "created_at",
          gte: new Date("2026-02-01"),
          lt: new Date("2026-03-01"),
        },
      }),
    ).toBe(1);
  });

  it("lists and counts with array-contains, combined with equality", async () => {
    await seed("row-a", {
      status: "ok",
      tags: ["any", "distance"],
      created_at: ts("2026-01-10"),
    });
    await seed("row-b", {
      status: "bad",
      tags: ["any", "distance"],
      created_at: ts("2026-02-10"),
    });
    await seed("row-c", {
      status: "ok",
      tags: ["any", "flags"],
      created_at: ts("2026-03-10"),
    });

    const contains = { field: "tags", value: "distance" };
    const page = await dao.getAll({ contains, filters: { status: "ok" } });
    expect(page.data.map((r) => r.id)).toEqual(["row-a"]);
    expect(await dao.count({ contains })).toBe(2);
    expect(await dao.count({ contains, filters: { status: "ok" } })).toBe(1);
    expect(await dao.count({ contains: { field: "tags", value: "any" } })).toBe(
      3,
    );
    expect(
      await dao.count({ contains: { field: "tags", value: "reservation" } }),
    ).toBe(0);
  });

  it("rejects anyOf with 0 or more than 30 values", async () => {
    await expect(
      dao.count({ anyOf: { field: "status", values: [] } }),
    ).rejects.toMatchObject({ code: "failed-precondition" });
    await expect(
      dao.count({
        anyOf: {
          field: "status",
          values: Array.from({ length: 31 }, (_, i) => `s${i}`),
        },
      }),
    ).rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("aggregates count and sum", async () => {
    const res = await dao.aggregate(
      { filters: { status: "ok" } },
      { n: { op: "count" }, total: { op: "sum", field: "amount" } },
    );

    expect(res).toEqual({ n: 2, total: 150 });
  });

  it("averages, and maps empty results to 0", async () => {
    const some = await dao.aggregate(
      {},
      { avg: { op: "average", field: "amount" } },
    );
    expect(some.avg).toBeCloseTo(175 / 3);

    const none = await dao.aggregate(
      { filters: { status: "nope" } },
      {
        n: { op: "count" },
        total: { op: "sum", field: "amount" },
        avg: { op: "average", field: "amount" },
      },
    );
    expect(none).toEqual({ n: 0, total: 0, avg: 0 });
  });

  it("throws with more than 5 aggregates", async () => {
    await expect(
      dao.aggregate(
        {},
        {
          a: { op: "count" },
          b: { op: "count" },
          c: { op: "count" },
          d: { op: "count" },
          e: { op: "count" },
          f: { op: "count" },
        },
      ),
    ).rejects.toMatchObject({ code: "failed-precondition" });
  });
});
