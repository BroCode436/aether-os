const DB_NAME = 'aether_os_db';
const DB_VERSION = 1;

export const STORES = {
  VFS: 'vfs',
  KV: 'kv',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.VFS)) {
        const vfsStore = db.createObjectStore(STORES.VFS, { keyPath: 'id' });
        vfsStore.createIndex('parentId', 'parentId', { unique: false });
        vfsStore.createIndex('path', 'path', { unique: true });
      }
      if (!db.objectStoreNames.contains(STORES.KV)) {
        db.createObjectStore(STORES.KV);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });

  return dbPromise;
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.KV, 'readonly');
    const store = tx.objectStore(STORES.KV);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.KV, 'readwrite');
    const store = tx.objectStore(STORES.KV);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function vfsGetAll<T>(): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.VFS, 'readonly');
    const store = tx.objectStore(STORES.VFS);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

export async function vfsPutMany<T>(items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.VFS, 'readwrite');
    const store = tx.objectStore(STORES.VFS);
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function vfsDeleteMany(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.VFS, 'readwrite');
    const store = tx.objectStore(STORES.VFS);
    for (const id of ids) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllStorage(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.VFS, STORES.KV], 'readwrite');
    tx.objectStore(STORES.VFS).clear();
    tx.objectStore(STORES.KV).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function estimateStorageUsage(): Promise<{
  vfsCount: number;
  vfsBytes: number;
}> {
  const nodes = await vfsGetAll<{ size?: number }>();
  const vfsBytes = nodes.reduce((sum, n) => sum + (n.size ?? 0), 0);
  return { vfsCount: nodes.length, vfsBytes };
}
