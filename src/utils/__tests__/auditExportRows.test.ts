import { describe, expect, it } from "vitest";
import type { AuditLogInterface } from "@/interfaces/IAuditLog";
import { toAuditLogExportRows } from "../exportRows";

const base = { id: "a1", description: "x", severity: "low", success: true } as unknown as AuditLogInterface;

describe("toAuditLogExportRows location", () => {
  it("shows city and country when known", () => {
    const [row] = toAuditLogExportRows([{ ...base, location: { city: "Luanda", country: "Angola" } } as AuditLogInterface]);
    expect(row["Localização"]).toBe("Luanda, Angola");
  });

  it("shows the coordinates when only they are known", () => {
    const [row] = toAuditLogExportRows([{ ...base, location: { latitude: -8.8383, longitude: 13.2344 } } as AuditLogInterface]);
    expect(row["Localização"]).toBe("-8.8383, 13.2344");
  });

  it("shows N/A with no location", () => {
    const [row] = toAuditLogExportRows([base]);
    expect(row["Localização"]).toBe("N/A");
  });
});
