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
  AuthorizedClient,
  CloudUserRecord,
  GlobalAppConfig,
  SubscriptionPlan,
  UserAccessState,
} from '../types/finance';
import { db, handleFirestoreError, OperationType } from './firebase';
import { sanitizeField } from './formatters';

export const SUPER_ADMIN_EMAIL = 'iaguedev@gmail.com';
export const DEFAULT_TRIAL_DAYS = 7;
const MS_PER_DAY = 86_400_000;

export const DEFAULT_APP_CONFIG: GlobalAppConfig = {
  appName: 'Meu Caixa Simples',
  supportContact: 'Suporte oficial no app',
  globalNotice: '',
  maintenanceMode: false,
  allowNewSignups: true,
};

export function encodeEmailKey(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/@/g, '_at_')
    .replace(/\./g, '_dot_')
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 128);
}

function toMillis(ts: unknown): number {
  if (ts && typeof (ts as { toMillis?: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function computeTrialInfo(
  plan: SubscriptionPlan,
  createdAtMs: number,
  trialDays: number
): { trialDaysLeft: number; trialExpired: boolean } {
  if (plan !== 'free') {
    return { trialDaysLeft: 0, trialExpired: false };
  }
  const safeDays = Math.max(0, Number.isFinite(trialDays) ? trialDays : DEFAULT_TRIAL_DAYS);
  if (!createdAtMs || createdAtMs <= 0) {
    return { trialDaysLeft: safeDays, trialExpired: safeDays <= 0 };
  }
  const expiresAtMs = createdAtMs + safeDays * MS_PER_DAY;
  const remainingMs = expiresAtMs - Date.now();
  if (remainingMs <= 0) {
    return { trialDaysLeft: 0, trialExpired: true };
  }
  return {
    trialDaysLeft: Math.max(1, Math.ceil(remainingMs / MS_PER_DAY)),
    trialExpired: false,
  };
}

export function isSuperAdminUser(user: User | null): boolean {
  return Boolean(
    user?.email &&
      user.emailVerified &&
      user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL
  );
}

export async function fetchUserAccessState(user: User | null): Promise<UserAccessState> {
  if (!user) {
    return {
      role: 'user',
      adminRecord: null,
      accountStatus: 'active',
      accountPlan: 'free',
      trialDays: DEFAULT_TRIAL_DAYS,
      trialDaysLeft: DEFAULT_TRIAL_DAYS,
      trialExpired: false,
      isAuthorizedClient: false,
      hasCloudProfile: false,
    };
  }

  if (isSuperAdminUser(user)) {
    return {
      role: 'superadmin',
      adminRecord: null,
      accountStatus: 'active',
      accountPlan: 'reseller',
      trialDays: DEFAULT_TRIAL_DAYS,
      trialDaysLeft: 0,
      trialExpired: false,
      isAuthorizedClient: true,
      hasCloudProfile: true,
    };
  }

  let accountStatus: AccountStatus = 'active';
  let accountPlan: SubscriptionPlan = 'free';
  let trialDays = DEFAULT_TRIAL_DAYS;
  let userCreatedAtMs = 0;
  let hasCloudProfile = false;

  try {
    const userSnap = await getDoc(doc(db, 'users', user.uid));
    if (userSnap.exists()) {
      hasCloudProfile = true;
      const data = userSnap.data();
      accountStatus = data.status === 'suspended' ? 'suspended' : 'active';
      accountPlan =
        data.plan === 'pro' || data.plan === 'reseller' ? data.plan : 'free';
      trialDays =
        typeof data.trialDays === 'number' ? data.trialDays : DEFAULT_TRIAL_DAYS;
      userCreatedAtMs = toMillis(data.createdAt);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }

  let isAuthorizedClient = false;
  let authCreatedAtMs = 0;

  if (user.email) {
    const emailKey = encodeEmailKey(user.email);
    try {
      const authClientSnap = await getDoc(doc(db, 'authorizedClients', emailKey));
      if (authClientSnap.exists()) {
        isAuthorizedClient = true;
        const data = authClientSnap.data();
        accountStatus = data.active === false ? 'suspended' : 'active';
        accountPlan =
          data.plan === 'pro' || data.plan === 'reseller' ? data.plan : 'free';
        trialDays =
          typeof data.trialDays === 'number' ? data.trialDays : DEFAULT_TRIAL_DAYS;
        authCreatedAtMs = toMillis(data.createdAt);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `authorizedClients/${emailKey}`);
    }
  }

  const effectiveCreatedAtMs = isAuthorizedClient
    ? authCreatedAtMs || userCreatedAtMs
    : userCreatedAtMs;
  const trialInfo = computeTrialInfo(accountPlan, effectiveCreatedAtMs, trialDays);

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
          trialDays,
          trialDaysLeft: 0,
          trialExpired: false,
          isAuthorizedClient,
          hasCloudProfile,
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
    trialDays,
    trialDaysLeft: trialInfo.trialDaysLeft,
    trialExpired: trialInfo.trialExpired,
    isAuthorizedClient,
    hasCloudProfile,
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
        trialDays:
          typeof data.trialDays === 'number' ? data.trialDays : DEFAULT_TRIAL_DAYS,
        createdAtMs: toMillis(data.createdAt),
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
    trialDays?: number;
  }
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    const payload: Record<string, unknown> = {
      status: updates.status,
      plan: updates.plan,
      businessName: sanitizeField(updates.businessName, 80) || 'Meu Negócio',
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.trialDays === 'number') {
      payload.trialDays = Math.max(0, Math.min(3650, Math.round(updates.trialDays)));
    }
    await updateDoc(doc(db, 'users', targetUid), payload);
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

export async function listAllAuthorizedClients(): Promise<AuthorizedClient[]> {
  const path = 'authorizedClients';
  try {
    const q = query(collection(db, 'authorizedClients'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        email: String(data.email || '').toLowerCase(),
        name: String(data.name || 'Cliente'),
        businessName: String(data.businessName || 'Meu Negócio'),
        active: data.active !== false,
        plan: data.plan === 'pro' || data.plan === 'reseller' ? data.plan : 'free',
        trialDays:
          typeof data.trialDays === 'number' ? data.trialDays : DEFAULT_TRIAL_DAYS,
        createdBy: String(data.createdBy || ''),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertAuthorizedClient(
  actorUid: string,
  client: {
    email: string;
    name: string;
    businessName: string;
    active: boolean;
    plan: SubscriptionPlan;
    trialDays?: number;
  }
): Promise<AuthorizedClient> {
  const cleanEmail = sanitizeField(client.email, 200).toLowerCase();
  const id = encodeEmailKey(cleanEmail);
  if (!cleanEmail || !cleanEmail.includes('@') || !id) {
    throw new Error('E-mail inválido.');
  }
  const cleanName =
    sanitizeField(client.name, 100) || cleanEmail.split('@')[0] || 'Cliente';
  const cleanBusiness = sanitizeField(client.businessName, 80) || 'Meu Negócio';
  const cleanTrialDays = Math.max(
    0,
    Math.min(
      3650,
      Math.round(
        typeof client.trialDays === 'number' ? client.trialDays : DEFAULT_TRIAL_DAYS
      )
    )
  );
  const path = `authorizedClients/${id}`;
  const ref = doc(db, 'authorizedClients', id);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        email: cleanEmail,
        name: cleanName,
        businessName: cleanBusiness,
        active: Boolean(client.active),
        plan: client.plan,
        trialDays: cleanTrialDays,
        updatedAt: serverTimestamp(),
      });
      const existingData = existing.data();
      return {
        id,
        email: cleanEmail,
        name: cleanName,
        businessName: cleanBusiness,
        active: Boolean(client.active),
        plan: client.plan,
        trialDays: cleanTrialDays,
        createdBy: String(existingData.createdBy || actorUid),
        createdAtMs: toMillis(existingData.createdAt) || Date.now(),
      };
    }

    await setDoc(ref, {
      id,
      email: cleanEmail,
      name: cleanName,
      businessName: cleanBusiness,
      active: Boolean(client.active),
      plan: client.plan,
      trialDays: cleanTrialDays,
      createdBy: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      email: cleanEmail,
      name: cleanName,
      businessName: cleanBusiness,
      active: Boolean(client.active),
      plan: client.plan,
      trialDays: cleanTrialDays,
      createdBy: actorUid,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAuthorizedClient(clientId: string): Promise<void> {
  const path = `authorizedClients/${clientId}`;
  try {
    await deleteDoc(doc(db, 'authorizedClients', clientId));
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
