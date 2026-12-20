const DATABASE = 'alma-tokens-builder';
const STORE = 'projects';
const KEY = 'draft';
const DRAFT_VERSION = 2;

interface DraftRecord { version: 1 | 2; config: unknown }

export interface DraftStorage {
  read(): Promise<DraftRecord | undefined>;
  write(config: unknown): Promise<void>;
  clear(): Promise<void>;
}

export function createDraftStorage(): DraftStorage {
  let connection: Promise<IDBDatabase> | undefined;
  function open(): Promise<IDBDatabase> {
    return connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Close other Alma Tokens tabs to update draft storage.'));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = undefined; };
        resolve(db);
      };
    }).catch(error => { connection = undefined; throw error; });
  }
  async function transact(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest): Promise<unknown> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? request.error ?? new Error('Draft storage transaction aborted.'));
      tx.onerror = () => reject(tx.error ?? request.error);
    });
  }
  return {
    async read() {
      const record = await transact('readonly', store => store.get(KEY)) as DraftRecord | undefined;
      if (record && record.version !== 1 && record.version !== DRAFT_VERSION) throw new Error('This draft was saved by a newer version of Alma Tokens Builder.');
      return record;
    },
    async write(config) { await transact('readwrite', store => store.put({ version: DRAFT_VERSION, config }, KEY)); },
    async clear() { await transact('readwrite', store => store.delete(KEY)); },
  };
}
