import type { Offer } from './domain/parsers/oferta';

/**
 * Mapas de oferta do SIGA são de uso restrito: ficam só no IndexedDB deste aparelho,
 * fora do estado do app (que vai para o Supabase) e fora dos backups.
 */
const DB = 'planner-ofertas', STORE = 'semestres';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((res, rej) => {
      const tx = db.transaction(STORE, mode), req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => res(req.result as T);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  } finally { db.close(); }
}

export const loadOffers = async (sem: string) => (await run<Offer[] | undefined>('readonly', (s) => s.get(sem))) ?? [];
export const saveOffers = (sem: string, offers: Offer[]) => run<IDBValidKey>('readwrite', (s) => s.put(offers, sem));
export const clearOffers = (sem: string) => run<undefined>('readwrite', (s) => s.delete(sem));
export const offerSemesters = async () => (await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())).map(String);
