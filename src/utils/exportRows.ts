import {
  getAdminRoleLabel,
  getApplicationStatusLabel,
  getRideStatusLabel,
  getRideTypeLabel,
  getUserStatusLabel,
} from "@/utils/gettersLabels";
import type { AdminEntity } from "@/core/entities/Admin";
import type { ApplicationEntity } from "@/core/entities/Application";
import type { AuditLogInterface } from "@/interfaces/IAuditLog";
import type { DriverEntity } from "@/core/entities/Driver";
import type { RideEntity } from "@/core/entities/Ride";
import type { UserEntity } from "@/core/entities/User";
import type { WalletTopupRequestEntity } from "@/core/entities/WalletTopupRequest";
import type { WalletEntity } from "@/core/entities/Wallet";

// Pure row builders for the spreadsheet/PDF exports. Kept out of the view
// models so any list (offset or cursor based) can export the rows it holds.

export function toAdminExportRows(items: AdminEntity[]) {
  return items.map((doc) => ({
    Id: doc.id,
    Nome: doc.name,
    Email: doc.email,
    Telefone: doc.phone,
    Status: getUserStatusLabel(doc.status),
    Permissão: getAdminRoleLabel(doc.role),
    "Data de criação": doc.created_at,
    "Última atualização": doc.updated_at,
  }));
}

export function toApplicationExportRows(items: ApplicationEntity[]) {
  return items.map((doc) => ({
    Id: doc.id,
    Nome: doc.first_name,
    Sobrenome: doc.last_name,
    Email: doc.email,
    Telefone: doc.phone,
    Status: getApplicationStatusLabel(doc.status),
    "Data de criação": doc.created_at,
    "Última atualização": doc.updated_at,
  }));
}

export function toAuditLogExportRows(items: AuditLogInterface[]) {
  return items.map((log) => ({
    Data: log.created_at
      ? new Date(log.created_at).toLocaleString("pt-AO")
      : "",
    Admin: log.admin_name,
    Email: log.admin_email,
    Ação: log.action,
    Módulo: log.module,
    Descrição: log.description,
    Severidade: log.severity,
    Sucesso: log.success ? "Sim" : "Não",
    IP: log.ip_address,
    Localização: auditLocationText(log.location),
  }));
}

export function toDriverExportRows(items: DriverEntity[]) {
  return items.map((doc) => ({
    Id: doc.id,
    Nome: doc.name,
    Email: doc.email,
    Telefone: doc.phone,
    Status: getUserStatusLabel(doc.status),
    "Data de criação": doc.created_at,
    "Última atualização": doc.updated_at,
  }));
}

export function toRideExportRows(items: RideEntity[]) {
  return items.map((doc) => ({
    Id: doc.id,
    "Nome do Passageiro": doc.user.name,
    /*
     * ⚠️ **O telefone do passageiro saiu da exportação a 2026-10-24.** A API
     * deixou de escrever `user.phone` na corrida; o número vive em
     * `rides/{id}/private/contacts`, um documento por corrida. Numa
     * exportação de centenas de corridas isso eram centenas de leituras — e
     * uma coluna vazia é pior do que coluna nenhuma. Quem precisa de um
     * número abre o detalhe da corrida, que já o carrega.
     */
    "Nome do Motorista": doc.driver?.name,
    "Telefone do Motorista": doc.driver?.phone,
    Status: getRideStatusLabel(doc.status),
    Recolha: doc.pickup.description,
    Destino: doc.dropoff.description,
    "Tipo de corrida": getRideTypeLabel(doc.type),
    "Ganhos do motorista": doc.fare?.payouts?.driver_earnings,
    "Ganhos da empresa": doc.fare?.payouts?.company_earnings,
    "Fundo de emergencia": doc.fare?.payouts?.pension_fund,
    "Total da corrida": doc.fare?.total,
    "Data de criação": doc.created_at,
    "Última atualização": doc.updated_at,
  }));
}

export function toUserExportRows(items: UserEntity[]) {
  return items.map((doc) => ({
    Id: doc.id,
    Nome: doc.name,
    Email: doc.email,
    Telefone: doc.phone,
    Status: getUserStatusLabel(doc.status),
    "Data de criação": doc.created_at,
    "Última atualização": doc.updated_at,
  }));
}

export function toWalletTopupRequestExportRows(
  items: WalletTopupRequestEntity[],
) {
  return items.map((doc) => ({
    ID: doc.id,
    Carteira: doc.wallet_id,
    Status: doc.status,
    Quantidade: doc.amount,
    "Data de solicitação": doc.created_at,
    "Última atualização": doc.updated_at,
  }));
}

export function toWalletExportRows(items: WalletEntity[]) {
  return items.map((doc) => ({
    Id: doc.id,
    Nome: doc.user.name,
    Email: doc.user.email,
    Telefone: doc.user.phone,
    "Data de criação": doc.created_at,
    "Última atualização": doc.updated_at,
  }));
}

// City and country when known, else the coordinates, else "N/A".
function auditLocationText(location?: { city?: string; country?: string; latitude?: number; longitude?: number }): string {
  const place = [location?.city, location?.country].filter(Boolean).join(", ")
  if (place) return place
  if (location?.latitude != null && location?.longitude != null) {
    return `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`
  }
  return "N/A"
}
