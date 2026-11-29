import { describe, expect, it } from "vitest";
import type { DriverEntity } from "@/core/entities/Driver";
import type { RideEntity } from "@/core/entities/Ride";
import {
  getRideStatusLabel,
  getRideTypeLabel,
  getUserStatusLabel,
} from "../gettersLabels";
import { toDriverExportRows, toRideExportRows } from "../exportRows";

const created = new Date("2026-01-02T10:00:00Z");
const updated = new Date("2026-01-03T10:00:00Z");

describe("toDriverExportRows", () => {
  it("keeps the exact column set and order", () => {
    const driver = {
      id: "d1",
      name: "Ana",
      email: "ana@example.com",
      phone: "+244900000000",
      status: "active",
      created_at: created,
      updated_at: updated,
    } as unknown as DriverEntity;

    const [row] = toDriverExportRows([driver]);

    expect(Object.keys(row)).toEqual([
      "Id",
      "Nome",
      "Email",
      "Telefone",
      "Status",
      "Data de criação",
      "Última atualização",
    ]);
    expect(row).toEqual({
      Id: "d1",
      Nome: "Ana",
      Email: "ana@example.com",
      Telefone: "+244900000000",
      Status: getUserStatusLabel("active" as DriverEntity["status"]),
      "Data de criação": created,
      "Última atualização": updated,
    });
  });

  it("returns no rows for no drivers", () => {
    expect(toDriverExportRows([])).toEqual([]);
  });
});

describe("toRideExportRows", () => {
  const full = {
    id: "r1",
    user: { name: "Bruno" },
    driver: { name: "Ana", phone: "+244900000000" },
    status: "completed",
    type: "standard",
    pickup: { description: "A" },
    dropoff: { description: "B" },
    fare: {
      total: 1000,
      payouts: {
        driver_earnings: 800,
        company_earnings: 150,
        pension_fund: 50,
      },
    },
    created_at: created,
    updated_at: updated,
  } as unknown as RideEntity;

  it("keeps the exact column set and order", () => {
    const [row] = toRideExportRows([full]);

    expect(Object.keys(row)).toEqual([
      "Id",
      "Nome do Passageiro",
      "Nome do Motorista",
      "Telefone do Motorista",
      "Status",
      "Recolha",
      "Destino",
      "Tipo de corrida",
      "Ganhos do motorista",
      "Ganhos da empresa",
      "Fundo de emergencia",
      "Total da corrida",
      "Data de criação",
      "Última atualização",
    ]);
    expect(row).toMatchObject({
      Id: "r1",
      "Nome do Passageiro": "Bruno",
      "Nome do Motorista": "Ana",
      Status: getRideStatusLabel(full.status),
      "Tipo de corrida": getRideTypeLabel(full.type),
      "Ganhos do motorista": 800,
      "Ganhos da empresa": 150,
      "Fundo de emergencia": 50,
      "Total da corrida": 1000,
    });
  });

  it("leaves driver and fare columns empty when the ride has neither", () => {
    const [row] = toRideExportRows([
      { ...full, driver: undefined, fare: undefined } as unknown as RideEntity,
    ]);

    expect(row["Nome do Motorista"]).toBeUndefined();
    expect(row["Total da corrida"]).toBeUndefined();
  });
});
