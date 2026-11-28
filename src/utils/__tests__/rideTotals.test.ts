import { describe, expect, it } from "vitest";
import type { RideEntity } from "@/core/entities/Ride";
import {
  calculateCompanyProfit,
  calculateDriverEarnings,
  calculatePassengerExpenses,
} from "../rideTotals";

const ride = (
  status: string,
  fare?: { total?: number; driver?: number; company?: number },
) =>
  ({
    status,
    fare: fare && {
      total: fare.total,
      payouts: {
        driver_earnings: fare.driver,
        company_earnings: fare.company,
      },
    },
  }) as unknown as RideEntity;

const rides = [
  ride("completed", { total: 1000, driver: 800, company: 150 }),
  ride("completed", { total: 500, driver: 400, company: 75 }),
  ride("canceled", { total: 9999, driver: 9999, company: 9999 }),
  ride("completed"),
  ride("completed", {}),
];

describe("rideTotals", () => {
  it("sums the company earnings of completed rides only", () => {
    expect(calculateCompanyProfit(rides)).toBe(225);
  });

  it("sums the passenger spend of completed rides only", () => {
    expect(calculatePassengerExpenses(rides)).toBe(1500);
  });

  it("sums the driver earnings of completed rides only", () => {
    expect(calculateDriverEarnings(rides)).toBe(1200);
  });

  it("returns zero for an empty list", () => {
    expect(calculateCompanyProfit([])).toBe(0);
    expect(calculatePassengerExpenses([])).toBe(0);
    expect(calculateDriverEarnings([])).toBe(0);
  });
});
