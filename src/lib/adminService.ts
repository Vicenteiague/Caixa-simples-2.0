import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type {
  AccountStatus,
  AdminMember,
  CloudUserRecord,
  GlobalAppConfig,
  SubscriptionPlan,
  UserRole,
} from '../types/finance';
import { db, handleFirestoreError, OperationType } from './firebase';
import { sanitizeField } from './formatters';

export const SUPER_ADMIN_EMAIL = 'iaguedev@gmail.com';

export const DEFAULT_APP_CONFIG: GlobalAppConfig = {
  appName: 'Meu Caixa Simples',
  supportContact: 'Suporte oficial no app',
  globalNotice: '',
  maintenanceMode: false,
  allowNewSignups: true,
};

export function isSuperAdminUser(user: User | null): boolean {
  return Boolean(
    user?.email &&
      user.emailVerified &&
      user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL
  );
}

export async function fetchUserAccessState(user: User | null): Promise<{
  role: UserRole;
  adminRecord: AdminMember | null;
  accountStatus: AccountStatus;
  accountPlan: SubscriptionPlan;
}> {
  if (!user) {
    return {
      role: 'user',
      adminRecord: null,
      accountStatus: 'active',
      accountPlan: 'free',
    };
  }

  let accountStatus: AccountStatus = 'active';
  let accountPlan: SubscriptionPlan = 'free';

  try {
    const userSnap = await getDoc(doc(db, 'users', user.uid));
    if (userSnap.exists()) {
      const data = userSnap.data();
      accountStatus = data.status === 'suspended' ? 'suspended' : 'active';
      accountPlan =
        data.plan === 'pro' || data.plan === 'reseller' ? data.plan : 'free';
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }

  if (isSuperAdminUser(user)) {
    return {
      role: 'superadmin',
      adminRecord: null,
      accountStatus: 'active',
      accountPlan: 'reseller',
    };
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      const data = adminSnap.data();
      if (data.active === true) {
        return {
          role: 'admin',
          adminRecord: {
            uid: String(data.uid || user.uid),
            email: String(data.email || user.email || ''),
            name: String(data.name || user.displayName || 'Admin'),
            active: true,
            canManageUsers: Boolean(data.canManageUsers),
            canManagePlans: Boolean(data.canManagePlans),
            createdBy: String(data.createdBy || ''),
          },
          accountStatus,
          accountPlan,
        };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${user.uid}`);
  }

  return {
    role: 'user',
    adminRecord: null,
    accountStatus,
    accountPlan,
  };
}

export async function fetchGlobalAppConfig(): Promise<GlobalAppConfig> {
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'global'));
    if (!snap.exists()) return { ...DEFAULT_APP_CONFIG };
    const data = snap.data();
    return {
      appName: String(data.appName || DEFAULT_APP_CONFIG.appName),
      supportContact: String(data.supportContact ?? DEFAULT_APP_CONFIG.supportContact),
      globalNotice: String(data.globalNotice || ''),
      maintenanceMode: Boolean(data.maintenanceMode),
      allowNewSignups: data.allowNewSignups !== false,
    };
  } catch {
    return { ...DEFAULT_APP_CONFIG };
  }
}

export async function saveGlobalAppConfig(config: GlobalAppConfig): Promise<void> {
  const path = 'appConfig/global';
  const ref = doc(db, 'appConfig', 'global');
  const payload = {
    appName: sanitizeField(config.appName, 60) || DEFAULT_APP_CONFIG.appName,
    supportContact: sanitizeField(config.supportContact, 160),
    globalNotice: sanitizeField(config.globalNotice, 280),
    maintenanceMode: Boolean(config.maintenanceMode),
    allowNewSignups: Boolean(config.allowNewSignups),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listAllCloudUsers(): Promise<CloudUserRecord[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Sem nome'),
        email: String(data.email || ''),
        businessName: String(data.businessName || 'Meu Negócio'),
        status: data.status === 'suspended' ? 'suspended' : 'active',
        plan: data.plan === 'pro' || data.plan === 'reseller' ? data.plan : 'free',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCloudUserAccess(
  targetUid: string,
  updates: {
    status: AccountStatus;
    plan: SubscriptionPlan;
    businessName: string;
  }
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      status: updates.status,
      plan: updates.plan,
      businessName: sanitizeField(updates.businessName, 80) || 'Meu Negócio',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudUser(targetUid: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'users', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listAllAdmins(): Promise<AdminMember[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, 'admins'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        name: String(data.name || 'Administrador'),
        active: Boolean(data.active),
        canManageUsers: Boolean(data.canManageUsers),
        canManagePlans: Boolean(data.canManagePlans),
        createdBy: String(data.createdBy || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertAdminMember(
  superAdminUid: string,
  member: {
    uid: string;
    email: string;
    name: string;
    active: boolean;
    canManageUsers: boolean;
    canManagePlans: boolean;
  }
): Promise<void> {
  const path = `admins/${member.uid}`;
  const ref = doc(db, 'admins', member.uid);
  const cleanEmail = sanitizeField(member.email, 200);
  const cleanName = sanitizeField(member.name, 100) || 'Administrador';

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        email: cleanEmail,
        name: cleanName,
        active: Boolean(member.active),
        canManageUsers: Boolean(member.canManageUsers),
        canManagePlans: Boolean(member.canManagePlans),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: member.uid,
        email: cleanEmail,
        name: cleanName,
        active: Boolean(member.active),
        canManageUsers: Boolean(member.canManageUsers),
        canManagePlans: Boolean(member.canManagePlans),
        createdBy: superAdminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAdminMember(adminUid: string): Promise<void> {
  const path = `admins/${adminUid}`;
  try {
    await deleteDoc(doc(db, 'admins', adminUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function inspectClientMetrics(targetUid: string): Promise<{
  productCount: number;
  transactionCount: number;
  totalVolume: number;
}> {
  try {
    const [prodSnap, txSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', targetUid, 'products'), limit(200))),
      getDocs(query(collection(db, 'users', targetUid, 'transactions'), limit(200))),
    ]);
    const totalVolume = txSnap.docs.reduce((sum, d) => {
      const data = d.data();
      if (data.type === 'sale' || data.type === 'pix_in') {
        return sum + (Number(data.amount) || 0);
      }
      return sum;
    }, 0);
    return {
      productCount: prodSnap.size,
      transactionCount: txSnap.size,
      totalVolume,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${targetUid}/transactions`);
  }
}
