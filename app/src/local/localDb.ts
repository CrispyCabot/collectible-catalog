import type { LocalCatalog } from './LocalCatalog.js';
import type { LocalPhoto } from './LocalPhoto.js';

const DB_NAME = 'collectible-catalog';
const CATALOG_STORE = 'catalog';
const PHOTO_STORE = 'photos';
const CATALOG_KEY = 'catalog';

let opened: Promise<IDBDatabase> | null = null;

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function db(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(CATALOG_STORE);
      req.result.createObjectStore(PHOTO_STORE, { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return opened;
}

async function store(name: string, mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return (await db()).transaction(name, mode).objectStore(name);
}

export async function readCatalog(): Promise<LocalCatalog | undefined> {
  return request<LocalCatalog | undefined>((await store(CATALOG_STORE, 'readonly')).get(CATALOG_KEY));
}

export async function writeCatalog(catalog: LocalCatalog): Promise<void> {
  await request((await store(CATALOG_STORE, 'readwrite')).put(catalog, CATALOG_KEY));
}

export async function readPhotos(): Promise<LocalPhoto[]> {
  return request<LocalPhoto[]>((await store(PHOTO_STORE, 'readonly')).getAll());
}

export async function writePhoto(photo: LocalPhoto): Promise<void> {
  await request((await store(PHOTO_STORE, 'readwrite')).put(photo));
}

export async function deletePhoto(key: string): Promise<void> {
  await request((await store(PHOTO_STORE, 'readwrite')).delete(key));
}

export async function clearLocalDb(): Promise<void> {
  await request((await store(CATALOG_STORE, 'readwrite')).clear());
  await request((await store(PHOTO_STORE, 'readwrite')).clear());
}
