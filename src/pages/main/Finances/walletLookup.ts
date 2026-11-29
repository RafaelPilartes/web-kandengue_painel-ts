import type { WalletEntity } from '@/core/entities/Wallet'

/**
 * A wallet is owned by the driver whose id is in `user.id` (that is what the
 * wallet documents store), so that is the field the existence check reads.
 * `user.email` was the old key: it breaks when the email changes or is empty.
 */
export function findWalletOfDriver(
  fetchOne: (field: keyof WalletEntity, value: string) => Promise<unknown>,
  driverId: string
) {
  // The repository types the field as a top-level key, but it accepts the
  // dotted path (the Firestore `where` takes it as is).
  return fetchOne('user.id' as keyof WalletEntity, driverId)
}
