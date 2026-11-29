// modules/Api/firebase/missionProgress.dao.ts
import { getDocs, limit as fbLimit, query, where } from 'firebase/firestore'
import type { IMissionProgressRepository } from '@/core/interfaces/IMissionProgressRepository'
import {
  MissionProgressEntity,
  missionProgressConverter
} from '@/core/entities/MissionProgress'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { BaseFirebaseDAO } from './BaseFirebaseDAO'

const DRIVER_PROGRESS_LIMIT = 100

/**
 * **Só leitura.** O `updateProgress` saiu daqui para a API — ver
 * `IMissionProgressRepository` para o porquê.
 *
 * Ao contrário do resto das entidades deste projecto, esta colecção não tem
 * `created_at` — `getAll`/`listenAll` herdados (que ordenam por `created_at`
 * por omissão) devolveriam sempre vazio aqui. Usar os métodos próprios
 * abaixo para ler progresso, ou passar `orderBy: 'last_updated'` a `getAll`.
 */
export class FirebaseMissionProgressDAO
  extends BaseFirebaseDAO<MissionProgressEntity>
  implements IMissionProgressRepository
{
  constructor() {
    // Sem searchField: não há prefix-search sobre progresso de missões.
    super(
      firebaseCollections.missionProgress.root,
      missionProgressConverter,
      'mprog',
      // Sem campo de pesquisa: a entidade não tem nenhum de texto útil.
      undefined,
      // Esta colecção NÃO tem `created_at` — as suas datas são `completed_at`
      // e `last_updated`. Sem declarar isto, a ordenação por omissão do motor
      // excluiria todos os documentos e o `getAll` devolveria vazio.
      'last_updated'
    )
  }

  async getAllProgressByDriver(
    driverId: string
  ): Promise<MissionProgressEntity[]> {
    try {
      const snap = await getDocs(
        query(
          this.ref,
          where('driver_id', '==', driverId),
          // One row per mission the driver has touched; the active missions
          // read is capped at 100 too.
          fbLimit(DRIVER_PROGRESS_LIMIT)
        )
      )
      return snap.docs.map(d => this.toEntity(d))
    } catch (err) {
      this.fail('getAllProgressByDriver', err)
    }
  }
}
