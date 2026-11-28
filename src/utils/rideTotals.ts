import type { RideEntity } from "@/core/entities/Ride";

/** Only completed rides count towards any of the totals below. */
const completed = (rides: RideEntity[]) =>
  rides.filter((ride) => ride.status === "completed");

/** Total earned by the company on completed rides. */
export function calculateCompanyProfit(rides: RideEntity[]): number {
  return completed(rides).reduce(
    (total, ride) => total + (ride.fare?.payouts?.company_earnings || 0),
    0,
  );
}

/** Total spent by a passenger on completed rides. */
export function calculatePassengerExpenses(rides: RideEntity[]): number {
  return completed(rides).reduce(
    (total, ride) => total + (ride.fare?.total || 0),
    0,
  );
}

/** Total earned by a driver on completed rides. */
export function calculateDriverEarnings(rides: RideEntity[]): number {
  return completed(rides).reduce(
    (total, ride) => total + (ride.fare?.payouts?.driver_earnings || 0),
    0,
  );
}
