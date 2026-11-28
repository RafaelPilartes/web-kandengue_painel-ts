// modules/Api/firebase/wallet.dao.ts
import type { IWalletRepository } from '@/core/interfaces/IWalletRepository'
import { WalletEntity, walletConverter } from '@/core/entities/Wallet'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { ReadOnlyDAO } from './ReadOnlyDAO'

export class FirebaseWalletDAO
  extends ReadOnlyDAO<WalletEntity>
  implements IWalletRepository
{
  constructor() {
    // No `searchField`: wallets are found by exact id (see the wallets list).
    super(firebaseCollections.wallets.root, walletConverter, 'wal')
  }
}
