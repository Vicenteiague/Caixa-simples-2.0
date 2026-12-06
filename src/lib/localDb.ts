import type { BusinessSettings, Product, Transaction } from '../types/finance';

const DB_NAME = 'meu-caixa-simples-db';
const DB_VERSION = 1;
const STORE_PRODUCTS = 'products';
const STORE_TRANSACTIONS = 'transactions';
const STORE_SETTINGS = 'settings';

const DEFAULT_SETTINGS: BusinessSettings = {
  id: 'business',
  businessName: 'Meu Negócio',
  ownerName: '',
  lastSyncAt: null,
  updatedAt: Date.now(),
  syncStatus: 'pending',
  cloudCreated: false,
};

const memoryFallback = {
  products: new Map<string, Product>(),
  transactions: new Map<string, Transaction>(),
  settings: { ...DEFAULT_SETTINGS },
};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openLocalDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
          db.createObjectStore(STORE_PRODUCTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_TRANSACTIONS)) {
          db.createObjectStore(STORE_TRANSACTIONS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
          db.createObjectStore(STORE_SETTINGS, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

async function getAllFromStore<T>(storeName: string, fallback: T[]): Promise<T[]> {
  const db = await openLocalDb();
  if (!db) return fallback;

  return new Promise((resolve) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => resolve(fallback);
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openLocalDb();
  if (!db) return;

  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openLocalDb();
  if (!db) return;

  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getAllLocalProducts(): Promise<Product[]> {
  const list = await getAllFromStore<Product>(
    STORE_PRODUCTS,
    Array.from(memoryFallback.products.values())
  );
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveLocalProduct(product: Product): Promise<void> {
  memoryFallback.products.set(product.id, product);
  await putInStore(STORE_PRODUCTS, product);
}

export async function hardDeleteLocalProduct(id: string): Promise<void> {
  memoryFallback.products.delete(id);
  await deleteFromStore(STORE_PRODUCTS, id);
}

export async function getAllLocalTransactions(): Promise<Transaction[]> {
  const list = await getAllFromStore<Transaction>(
    STORE_TRANSACTIONS,
    Array.from(memoryFallback.transactions.values())
  );
  return list.sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function saveLocalTransaction(transaction: Transaction): Promise<void> {
  memoryFallback.transactions.set(transaction.id, transaction);
  await putInStore(STORE_TRANSACTIONS, transaction);
}

export async function hardDeleteLocalTransaction(id: string): Promise<void> {
  memoryFallback.transactions.delete(id);
  await deleteFromStore(STORE_TRANSACTIONS, id);
}

export async function getLocalSettings(): Promise<BusinessSettings> {
  const db = await openLocalDb();
  if (!db) return memoryFallback.settings;

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SETTINGS, 'readonly');
    const store = tx.objectStore(STORE_SETTINGS);
    const req = store.get('business');
    req.onsuccess = () => {
      resolve((req.result as BusinessSettings) || { ...DEFAULT_SETTINGS });
    };
    req.onerror = () => resolve({ ...DEFAULT_SETTINGS });
  });
}

export async function saveLocalSettings(settings: BusinessSettings): Promise<void> {
  memoryFallback.settings = settings;
  await putInStore(STORE_SETTINGS, settings);
}

export async function clearAllLocalRecords(): Promise<void> {
  memoryFallback.products.clear();
  memoryFallback.transactions.clear();
  memoryFallback.settings = { ...DEFAULT_SETTINGS };

  const db = await openLocalDb();
  if (!db) return;

  await Promise.all([
    new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
      tx.objectStore(STORE_PRODUCTS).clear().onsuccess = () => resolve();
    }),
    new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_TRANSACTIONS, 'readwrite');
      tx.objectStore(STORE_TRANSACTIONS).clear().onsuccess = () => resolve();
    }),
    new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_SETTINGS, 'readwrite');
      tx.objectStore(STORE_SETTINGS).clear().onsuccess = () => resolve();
    }),
  ]);
}
