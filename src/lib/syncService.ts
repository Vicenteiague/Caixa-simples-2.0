import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { BusinessSettings, Product, Transaction } from '../types/finance';
import { db, handleFirestoreError, OperationType } from './firebase';
import { sanitizeField } from './formatters';
import {
  getAllLocalProducts,
  getAllLocalTransactions,
  getLocalSettings,
  hardDeleteLocalProduct,
  hardDeleteLocalTransaction,
  saveLocalProduct,
  saveLocalSettings,
  saveLocalTransaction,
} from './localDb';

const ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

function assertValidId(id: string) {
  if (!ID_REGEX.test(id)) {
    throw new Error(`Invalid document ID: ${id}`);
  }
}

export async function pushPendingToCloud(user: User): Promise<{ pushedCount: number }> {
  const uid = user.uid;
  const email = sanitizeField(user.email || 'usuario@local.app', 200);
  const displayName = sanitizeField(user.displayName || 'Empreendedor', 100) || 'Empreendedor';

  let pushedCount = 0;

  // 1. Sync user profile / business settings
  const localSettings = await getLocalSettings();
  const safeBusinessName = sanitizeField(localSettings.businessName || 'Meu Negócio', 80) || 'Meu Negócio';
  const userDocPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    const existingProfile = await getDoc(userRef);
    if (!existingProfile.exists()) {
      await setDoc(userRef, {
        uid,
        displayName,
        email: email.toLowerCase(),
        businessName: safeBusinessName,
        status: 'active',
        plan: 'free',
        trialDays: 7,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (localSettings.syncStatus === 'pending') pushedCount += 1;
    } else if (localSettings.syncStatus === 'pending') {
      await updateDoc(userRef, {
        displayName,
        email,
        businessName: safeBusinessName,
        updatedAt: serverTimestamp(),
      });
      pushedCount += 1;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userDocPath);
  }

  // 2. Sync products
  const products = await getAllLocalProducts();
  for (const product of products) {
    if (product.syncStatus === 'synced') continue;
    assertValidId(product.id);
    const productPath = `users/${uid}/products/${product.id}`;
    const productRef = doc(db, 'users', uid, 'products', product.id);

    try {
      if (product.syncStatus === 'deleted') {
        await deleteDoc(productRef);
        await hardDeleteLocalProduct(product.id);
        pushedCount += 1;
      } else {
        const safeName = sanitizeField(product.name, 100) || 'Produto';
        const safeCost = Math.max(0, Number(product.costPrice) || 0);
        const safeSale = Math.max(0, Number(product.salePrice) || 0);

        if (product.cloudCreated) {
          try {
            await updateDoc(productRef, {
              name: safeName,
              costPrice: safeCost,
              salePrice: safeSale,
              updatedAt: serverTimestamp(),
            });
          } catch {
            await setDoc(productRef, {
              id: product.id,
              ownerId: uid,
              name: safeName,
              costPrice: safeCost,
              salePrice: safeSale,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          await setDoc(productRef, {
            id: product.id,
            ownerId: uid,
            name: safeName,
            costPrice: safeCost,
            salePrice: safeSale,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await saveLocalProduct({
          ...product,
          name: safeName,
          costPrice: safeCost,
          salePrice: safeSale,
          syncStatus: 'synced',
          cloudCreated: true,
        });
        pushedCount += 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, productPath);
    }
  }

  // 3. Sync transactions
  const transactions = await getAllLocalTransactions();
  for (const tx of transactions) {
    if (tx.syncStatus === 'synced') continue;
    assertValidId(tx.id);
    const txPath = `users/${uid}/transactions/${tx.id}`;
    const txRef = doc(db, 'users', uid, 'transactions', tx.id);

    try {
      if (tx.syncStatus === 'deleted') {
        await deleteDoc(txRef);
        await hardDeleteLocalTransaction(tx.id);
        pushedCount += 1;
      } else {
        const safeTitle = sanitizeField(tx.title, 120) || 'Movimentação';
        const safeDesc = sanitizeField(tx.description || '', 240);
        const safeAmount = Math.max(0.01, Number(tx.amount) || 0.01);
        const safeOccurredAt = Math.max(1, Number(tx.occurredAt) || Date.now());

        const createPayload: Record<string, unknown> = {
          id: tx.id,
          ownerId: uid,
          type: tx.type,
          title: safeTitle,
          description: safeDesc,
          amount: safeAmount,
          occurredAt: safeOccurredAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (tx.category) {
          createPayload.category = tx.category;
        }
        if (tx.paymentMethod) {
          createPayload.paymentMethod = tx.paymentMethod;
        }
        if (tx.productId && ID_REGEX.test(tx.productId)) {
          createPayload.productId = tx.productId;
        }
        if (tx.productName) {
          createPayload.productName = sanitizeField(tx.productName, 100);
        }
        if (typeof tx.quantity === 'number' && tx.quantity >= 1) {
          createPayload.quantity = tx.quantity;
        }
        if (typeof tx.unitCost === 'number' && tx.unitCost >= 0) {
          createPayload.unitCost = tx.unitCost;
        }
        if (typeof tx.unitPrice === 'number' && tx.unitPrice >= 0) {
          createPayload.unitPrice = tx.unitPrice;
        }

        if (tx.cloudCreated) {
          try {
            await updateDoc(txRef, {
              title: safeTitle,
              description: safeDesc,
              category: tx.category || deleteField(),
              paymentMethod: tx.paymentMethod || deleteField(),
              productId: tx.productId && ID_REGEX.test(tx.productId) ? tx.productId : deleteField(),
              productName: tx.productName ? sanitizeField(tx.productName, 100) : deleteField(),
              quantity:
                typeof tx.quantity === 'number' && tx.quantity >= 1 ? tx.quantity : deleteField(),
              unitCost:
                typeof tx.unitCost === 'number' && tx.unitCost >= 0 ? tx.unitCost : deleteField(),
              unitPrice:
                typeof tx.unitPrice === 'number' && tx.unitPrice >= 0 ? tx.unitPrice : deleteField(),
              amount: safeAmount,
              occurredAt: safeOccurredAt,
              updatedAt: serverTimestamp(),
            });
          } catch {
            await setDoc(txRef, createPayload);
          }
        } else {
          await setDoc(txRef, createPayload);
        }

        await saveLocalTransaction({
          ...tx,
          title: safeTitle,
          description: safeDesc,
          amount: safeAmount,
          occurredAt: safeOccurredAt,
          syncStatus: 'synced',
          cloudCreated: true,
        });
        pushedCount += 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, txPath);
    }
  }

  const now = Date.now();
  await saveLocalSettings({
    ...localSettings,
    businessName: safeBusinessName,
    ownerName: displayName,
    lastSyncAt: now,
    syncStatus: 'synced',
    cloudCreated: true,
  });

  return { pushedCount };
}

export async function pullFromCloud(user: User): Promise<{ pulledCount: number }> {
  const uid = user.uid;
  let pulledCount = 0;

  // 1. Profile / Business settings
  const userPath = `users/${uid}`;
  const localSettings = await getLocalSettings();
  let updatedSettings: BusinessSettings = { ...localSettings };

  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    if (profileSnap.exists()) {
      const data = profileSnap.data();
      if (localSettings.syncStatus !== 'pending') {
        updatedSettings = {
          id: 'business',
          businessName: String(data.businessName || localSettings.businessName || 'Meu Negócio'),
          ownerName: String(data.displayName || user.displayName || ''),
          lastSyncAt: Date.now(),
          updatedAt: Date.now(),
          syncStatus: 'synced',
          cloudCreated: true,
        };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  // 2. Products
  const productsPath = `users/${uid}/products`;
  const localProducts = await getAllLocalProducts();
  const localProductMap = new Map(localProducts.map((p) => [p.id, p]));

  try {
    const pq = query(
      collection(db, 'users', uid, 'products'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const pSnap = await getDocs(pq);
    for (const docSnap of pSnap.docs) {
      const data = docSnap.data();
      const existingLocal = localProductMap.get(docSnap.id);
      if (existingLocal && existingLocal.syncStatus !== 'synced') {
        continue; // Preserve local pending edit/delete
      }
      const cloudProduct: Product = {
        id: docSnap.id,
        name: String(data.name || 'Produto'),
        costPrice: Number(data.costPrice) || 0,
        salePrice: Number(data.salePrice) || 0,
        createdAt: existingLocal?.createdAt || Date.now(),
        updatedAt: Date.now(),
        syncStatus: 'synced',
        cloudCreated: true,
      };
      await saveLocalProduct(cloudProduct);
      pulledCount += 1;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, productsPath);
  }

  // 3. Transactions
  const txPath = `users/${uid}/transactions`;
  const localTransactions = await getAllLocalTransactions();
  const localTxMap = new Map(localTransactions.map((t) => [t.id, t]));

  try {
    const tq = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      limit(1000)
    );
    const tSnap = await getDocs(tq);
    for (const docSnap of tSnap.docs) {
      const data = docSnap.data();
      const existingLocal = localTxMap.get(docSnap.id);
      if (existingLocal && existingLocal.syncStatus !== 'synced') {
        continue; // Preserve local pending edit/delete
      }
      const cloudTx: Transaction = {
        id: docSnap.id,
        type: data.type,
        title: String(data.title || 'Movimentação'),
        description: String(data.description || ''),
        category:
          data.category === 'product' || data.category === 'service' ? data.category : undefined,
        paymentMethod:
          data.paymentMethod === 'cash' ||
          data.paymentMethod === 'pix' ||
          data.paymentMethod === 'debit' ||
          data.paymentMethod === 'credit'
            ? data.paymentMethod
            : undefined,
        productId: data.productId ? String(data.productId) : undefined,
        productName: data.productName ? String(data.productName) : undefined,
        quantity: typeof data.quantity === 'number' ? data.quantity : undefined,
        unitCost: typeof data.unitCost === 'number' ? data.unitCost : undefined,
        unitPrice: typeof data.unitPrice === 'number' ? data.unitPrice : undefined,
        amount: Number(data.amount) || 0,
        occurredAt: Number(data.occurredAt) || Date.now(),
        createdAt: existingLocal?.createdAt || Date.now(),
        updatedAt: Date.now(),
        syncStatus: 'synced',
        cloudCreated: true,
      };
      await saveLocalTransaction(cloudTx);
      pulledCount += 1;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, txPath);
  }

  updatedSettings.lastSyncAt = Date.now();
  await saveLocalSettings(updatedSettings);

  return { pulledCount };
}
