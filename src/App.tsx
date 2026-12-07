import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AlertTriangle, Megaphone } from 'lucide-react';
import { AdminTab } from './components/AdminTab';
import { BottomNav } from './components/BottomNav';
import { HeaderBar } from './components/HeaderBar';
import { HistoryTab } from './components/HistoryTab';
import { HomeTab } from './components/HomeTab';
import { PixTab } from './components/PixTab';
import { ProductsTab } from './components/ProductsTab';
import { ReportsTab } from './components/ReportsTab';
import { SettingsTab } from './components/SettingsTab';
import { TransactionModal, type TransactionSubmitPayload } from './components/TransactionModal';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  DEFAULT_APP_CONFIG,
  fetchGlobalAppConfig,
  fetchUserAccessState,
  isSuperAdminUser,
} from './lib/adminService';
import {
  auth,
  checkGoogleRedirectResult,
  googleProvider,
  signInWithGoogle,
  signOutAccount,
} from './lib/firebase';
import { signInWithRedirect } from 'firebase/auth';
import { generateId } from './lib/formatters';
import {
  clearAllLocalRecords,
  getAllLocalProducts,
  getAllLocalTransactions,
  getLocalSettings,
  hardDeleteLocalProduct,
  hardDeleteLocalTransaction,
  saveLocalProduct,
  saveLocalSettings,
  saveLocalTransaction,
} from './lib/localDb';
import { pullFromCloud, pushPendingToCloud } from './lib/syncService';
import type {
  AccountStatus,
  AdminMember,
  BusinessSettings,
  GlobalAppConfig,
  Product,
  SubscriptionPlan,
  TabId,
  Transaction,
  TransactionType,
  UserRole,
} from './types/finance';

const INITIAL_SETTINGS: BusinessSettings = {
  id: 'business',
  businessName: 'Meu Negócio',
  ownerName: '',
  lastSyncAt: null,
  updatedAt: Date.now(),
  syncStatus: 'pending',
  cloudCreated: false,
};

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<TabId>('inicio');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [role, setRole] = useState<UserRole>('user');
  const [adminRecord, setAdminRecord] = useState<AdminMember | null>(null);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('active');
  const [accountPlan, setAccountPlan] = useState<SubscriptionPlan>('free');
  const [trialDaysLeft, setTrialDaysLeft] = useState(7);
  const [trialExpired, setTrialExpired] = useState(false);
  const [appConfig, setAppConfig] = useState<GlobalAppConfig>(DEFAULT_APP_CONFIG);

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [settings, setSettings] = useState<BusinessSettings>(INITIAL_SETTINGS);
  const [dbLoaded, setDbLoaded] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<TransactionType>('sale');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

  const refreshLocalState = useCallback(async () => {
    const [prods, txs, cfg] = await Promise.all([
      getAllLocalProducts(),
      getAllLocalTransactions(),
      getLocalSettings(),
    ]);
    setAllProducts(prods);
    setAllTransactions(txs);
    setSettings(cfg);
    setDbLoaded(true);
  }, []);

  useEffect(() => {
    void refreshLocalState();
  }, [refreshLocalState]);

  useEffect(() => {
    if (!isOnline) return;
    void fetchGlobalAppConfig().then((cfg) => {
      setAppConfig(cfg);
      if (cfg.appName) document.title = cfg.appName;
    });
  }, [isOnline]);

  useEffect(() => {
    void checkGoogleRedirectResult()
      .then(async (cred) => {
        if (cred?.user && navigator.onLine) {
          try {
            const [access, cfg] = await Promise.all([
              fetchUserAccessState(cred.user),
              fetchGlobalAppConfig(),
            ]);
            setRole(access.role);
            setAdminRecord(access.adminRecord);
            setAccountStatus(access.accountStatus);
            setAccountPlan(access.accountPlan);
            setTrialDaysLeft(access.trialDaysLeft);
            setTrialExpired(access.trialExpired);
            setAppConfig(cfg);
            const signupAllowed =
              cfg.allowNewSignups || access.hasCloudProfile || access.isAuthorizedClient;
            if (
              access.role !== 'user' ||
              (!cfg.maintenanceMode &&
                access.accountStatus === 'active' &&
                !access.trialExpired &&
                signupAllowed)
            ) {
              await pushPendingToCloud(cred.user);
              await pullFromCloud(cred.user);
              await refreshLocalState();
            }
          } catch (syncErr) {
            console.error('Post-redirect sync warning:', syncErr);
          }
        }
      })
      .catch((err) => {
        console.error('Redirect auth error:', err);
      });

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setRole('user');
        setAdminRecord(null);
        setAccountStatus('active');
        setAccountPlan('free');
        setTrialDaysLeft(7);
        setTrialExpired(false);
        setAuthReady(true);
        return;
      }

      if (isSuperAdminUser(firebaseUser)) {
        setRole('superadmin');
      }

      if (navigator.onLine) {
        try {
          const access = await fetchUserAccessState(firebaseUser);
          setRole(access.role);
          setAdminRecord(access.adminRecord);
          setAccountStatus(access.accountStatus);
          setAccountPlan(access.accountPlan);
          setTrialDaysLeft(access.trialDaysLeft);
          setTrialExpired(access.trialExpired);
        } catch {
          if (isSuperAdminUser(firebaseUser)) {
            setRole('superadmin');
          }
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, [refreshLocalState]);

  const visibleProducts = useMemo(
    () => allProducts.filter((p) => p.syncStatus !== 'deleted'),
    [allProducts]
  );

  const visibleTransactions = useMemo(
    () => allTransactions.filter((t) => t.syncStatus !== 'deleted'),
    [allTransactions]
  );

  const pendingCount = useMemo(() => {
    const prodPending = allProducts.filter((p) => p.syncStatus !== 'synced').length;
    const txPending = allTransactions.filter((t) => t.syncStatus !== 'synced').length;
    const settingsPending =
      settings.syncStatus === 'pending' && settings.businessName !== 'Meu Negócio' ? 1 : 0;
    return prodPending + txPending + settingsPending;
  }, [allProducts, allTransactions, settings]);

  const firstName = useMemo(() => {
    const rawName = user?.displayName || settings.ownerName || '';
    if (!rawName.trim()) return 'Empreendedor';
    return rawName.trim().split(/\s+/)[0];
  }, [user, settings.ownerName]);

  const checkCloudAllowed = useCallback((): boolean => {
    if (role === 'superadmin' || role === 'admin') return true;
    if (appConfig.maintenanceMode) {
      setSyncMessage('Sincronização em manutenção pelo administrador.');
      return false;
    }
    if (accountStatus === 'suspended') {
      setSyncMessage('Conta desativada pelo administrador. Entre em contato com o suporte.');
      return false;
    }
    if (trialExpired) {
      setSyncMessage(
        'Seu período de teste grátis de 7 dias expirou. Peça a ativação da sua licença ao suporte.'
      );
      return false;
    }
    return true;
  }, [role, appConfig.maintenanceMode, accountStatus, trialExpired]);

  const handlePushSync = useCallback(async () => {
    if (!user || !isOnline) return;
    if (!checkCloudAllowed()) return;
    setIsSyncing(true);
    setSyncMessage('');
    try {
      const { pushedCount } = await pushPendingToCloud(user);
      await refreshLocalState();
      setSyncMessage(
        pushedCount > 0
          ? `${pushedCount} registro(s) enviado(s) para a nuvem.`
          : 'Tudo já está atualizado na nuvem.'
      );
    } catch {
      setSyncMessage('Erro ao enviar dados. Verifique sua conexão.');
    } finally {
      setIsSyncing(false);
    }
  }, [user, isOnline, checkCloudAllowed, refreshLocalState]);

  const handlePullSync = useCallback(async () => {
    if (!user || !isOnline) return;
    if (!checkCloudAllowed()) return;
    setIsSyncing(true);
    setSyncMessage('');
    try {
      const { pulledCount } = await pullFromCloud(user);
      await refreshLocalState();
      setSyncMessage(
        pulledCount > 0
          ? `${pulledCount} registro(s) baixado(s) da nuvem.`
          : 'Nenhum registro novo encontrado na nuvem.'
      );
    } catch {
      setSyncMessage('Erro ao baixar dados da nuvem.');
    } finally {
      setIsSyncing(false);
    }
  }, [user, isOnline, checkCloudAllowed, refreshLocalState]);

  const handleHeaderSyncClick = useCallback(async () => {
    if (!user || !isOnline) {
      setActiveTab('ajustes');
      return;
    }
    if (!checkCloudAllowed()) {
      setActiveTab('ajustes');
      return;
    }
    setIsSyncing(true);
    setSyncMessage('');
    try {
      await pushPendingToCloud(user);
      await pullFromCloud(user);
      await refreshLocalState();
      setSyncMessage('Sincronização concluída.');
    } catch {
      setSyncMessage('Falha na sincronização.');
    } finally {
      setIsSyncing(false);
    }
  }, [user, isOnline, checkCloudAllowed, refreshLocalState]);

  const handleGoogleSignIn = useCallback(async () => {
    const cred = await signInWithGoogle();
    if (cred?.user && navigator.onLine) {
      setIsSyncing(true);
      try {
        const [access, cfg] = await Promise.all([
          fetchUserAccessState(cred.user),
          fetchGlobalAppConfig(),
        ]);
        setRole(access.role);
        setAdminRecord(access.adminRecord);
        setAccountStatus(access.accountStatus);
        setAccountPlan(access.accountPlan);
        setTrialDaysLeft(access.trialDaysLeft);
        setTrialExpired(access.trialExpired);
        setAppConfig(cfg);

        const signupAllowed =
          cfg.allowNewSignups || access.hasCloudProfile || access.isAuthorizedClient;

        if (
          access.role !== 'user' ||
          (!cfg.maintenanceMode &&
            access.accountStatus === 'active' &&
            !access.trialExpired &&
            signupAllowed)
        ) {
          await pushPendingToCloud(cred.user);
          await pullFromCloud(cred.user);
          await refreshLocalState();
        } else if (!signupAllowed) {
          setSyncMessage(
            'Novos cadastros estão pausados. Solicite ao administrador a liberação do seu e-mail.'
          );
        } else if (access.trialExpired) {
          setSyncMessage(
            'Seu teste grátis de 7 dias expirou. Seus dados locais continuam salvos no aparelho.'
          );
        } else if (access.accountStatus === 'suspended') {
          setSyncMessage('Conta desativada pelo administrador.');
        }
      } catch (syncErr) {
        console.error('Post-login sync warning:', syncErr);
        setSyncMessage('Conectado! Toque em Enviar para concluir a primeira sincronização.');
      } finally {
        setIsSyncing(false);
      }
    }
  }, [refreshLocalState]);

  const handleGoogleRedirectSignIn = useCallback(async () => {
    await signInWithRedirect(auth, googleProvider);
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutAccount();
    setSyncMessage('');
    if (activeTab === 'admin') {
      setActiveTab('inicio');
    }
  }, [activeTab]);

  const handleOpenModal = useCallback((mode: TransactionType) => {
    setEditingTransaction(null);
    setModalMode(mode);
    setModalOpen(true);
  }, []);

  const handleEditTransaction = useCallback((tx: Transaction) => {
    setEditingTransaction(tx);
    setModalMode(tx.type);
    setModalOpen(true);
  }, []);

  const handleSaveTransaction = useCallback(
    async (input: TransactionSubmitPayload | TransactionSubmitPayload[]) => {
      const now = Date.now();
      const list = Array.isArray(input) ? input : [input];

      if (editingTransaction && list.length === 1) {
        const payload = list[0];
        const updated: Transaction = {
          ...editingTransaction,
          type: payload.type,
          title: payload.title,
          description: payload.description,
          category: payload.category,
          paymentMethod: payload.paymentMethod,
          productId: payload.productId,
          productName: payload.productName,
          quantity: payload.quantity,
          unitCost: payload.unitCost,
          unitPrice: payload.unitPrice,
          amount: payload.amount,
          updatedAt: now,
          syncStatus: 'pending',
        };
        await saveLocalTransaction(updated);
      } else {
        for (let i = 0; i < list.length; i += 1) {
          const payload = list[i];
          const ts = now + i;
          const tx: Transaction = {
            id: generateId('tx'),
            type: payload.type,
            title: payload.title,
            description: payload.description,
            category: payload.category,
            paymentMethod: payload.paymentMethod,
            productId: payload.productId,
            productName: payload.productName,
            quantity: payload.quantity,
            unitCost: payload.unitCost,
            unitPrice: payload.unitPrice,
            amount: payload.amount,
            occurredAt: ts,
            createdAt: ts,
            updatedAt: ts,
            syncStatus: 'pending',
            cloudCreated: false,
          };
          await saveLocalTransaction(tx);
        }
      }
      await refreshLocalState();
    },
    [editingTransaction, refreshLocalState]
  );

  const handleDeleteTransaction = useCallback(
    async (id: string) => {
      const target = allTransactions.find((t) => t.id === id);
      if (!target) return;
      if (target.cloudCreated) {
        await saveLocalTransaction({
          ...target,
          updatedAt: Date.now(),
          syncStatus: 'deleted',
        });
      } else {
        await hardDeleteLocalTransaction(id);
      }
      await refreshLocalState();
    },
    [allTransactions, refreshLocalState]
  );

  const handleAddProduct = useCallback(
    async (name: string, costPrice: number, salePrice: number) => {
      const now = Date.now();
      const prod: Product = {
        id: generateId('prod'),
        name,
        costPrice,
        salePrice,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'pending',
        cloudCreated: false,
      };
      await saveLocalProduct(prod);
      await refreshLocalState();
    },
    [refreshLocalState]
  );

  const handleUpdateProduct = useCallback(
    async (id: string, name: string, costPrice: number, salePrice: number) => {
      const target = allProducts.find((p) => p.id === id);
      if (!target) return;
      await saveLocalProduct({
        ...target,
        name,
        costPrice,
        salePrice,
        updatedAt: Date.now(),
        syncStatus: 'pending',
      });
      await refreshLocalState();
    },
    [allProducts, refreshLocalState]
  );

  const handleDeleteProduct = useCallback(
    async (id: string) => {
      const target = allProducts.find((p) => p.id === id);
      if (!target) return;
      if (target.cloudCreated) {
        await saveLocalProduct({
          ...target,
          updatedAt: Date.now(),
          syncStatus: 'deleted',
        });
      } else {
        await hardDeleteLocalProduct(id);
      }
      await refreshLocalState();
    },
    [allProducts, refreshLocalState]
  );

  const handleSaveBusinessName = useCallback(
    async (businessName: string) => {
      await saveLocalSettings({
        ...settings,
        businessName,
        updatedAt: Date.now(),
        syncStatus: 'pending',
      });
      await refreshLocalState();
    },
    [settings, refreshLocalState]
  );

  const handleClearLocalData = useCallback(async () => {
    await clearAllLocalRecords();
    await refreshLocalState();
  }, [refreshLocalState]);

  if (!dbLoaded || !authReady) {
    return (
      <div className="min-h-screen bg-[#f6f8fa] flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#14b898] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8fa] text-slate-900">
      <HeaderBar
        businessName={settings.businessName}
        appName={appConfig.appName}
        pendingCount={pendingCount}
        isOnline={isOnline}
        isSignedIn={!!user}
        isSyncing={isSyncing}
        role={role}
        onSyncClick={handleHeaderSyncClick}
        onPendingClick={() => setActiveTab('ajustes')}
        onAdminClick={() => setActiveTab('admin')}
      />

      <BottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        businessName={settings.businessName}
        appName={appConfig.appName}
        role={role}
        pendingCount={pendingCount}
        isOnline={isOnline}
        isSignedIn={!!user}
        isSyncing={isSyncing}
        onSyncClick={handleHeaderSyncClick}
      />

      <main className="lg:pl-64 pb-24 lg:pb-10">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 space-y-4">
          {accountStatus === 'suspended' && role === 'user' && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs sm:text-sm text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <strong>Conta desativada pelo administrador.</strong> Seus registros locais
                continuam salvos no aparelho. {appConfig.supportContact && `Suporte: ${appConfig.supportContact}`}
              </div>
            </div>
          )}

          {accountStatus !== 'suspended' && trialExpired && role === 'user' && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs sm:text-sm text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <strong>Seu período de teste grátis de 7 dias expirou.</strong> Seus registros
                locais continuam salvos no aparelho. Solicite a ativação para continuar usando a nuvem.{' '}
                {appConfig.supportContact && `Suporte: ${appConfig.supportContact}`}
              </div>
            </div>
          )}

          {appConfig.globalNotice && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-teal-50/80 border border-teal-200 p-3.5 text-xs sm:text-sm text-teal-900">
              <Megaphone className="h-4 w-4 shrink-0 text-[#14b898] mt-0.5" />
              <span>{appConfig.globalNotice}</span>
            </div>
          )}

          {activeTab === 'inicio' && (
            <HomeTab
              firstName={firstName}
              appName={appConfig.appName}
              transactions={visibleTransactions}
              onOpenModal={handleOpenModal}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onGoToHistory={() => setActiveTab('historico')}
            />
          )}

          {activeTab === 'pix' && (
            <PixTab
              transactions={visibleTransactions}
              onOpenModal={handleOpenModal}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {activeTab === 'produtos' && (
            <ProductsTab
              products={visibleProducts}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
            />
          )}

          {activeTab === 'relatorios' && <ReportsTab transactions={visibleTransactions} />}

          {activeTab === 'historico' && (
            <HistoryTab
              transactions={visibleTransactions}
              pendingCount={pendingCount}
              onOpenSaleModal={() => handleOpenModal('sale')}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {activeTab === 'ajustes' && (
            <SettingsTab
              user={user}
              role={role}
              accountStatus={accountStatus}
              accountPlan={accountPlan}
              trialDaysLeft={trialDaysLeft}
              trialExpired={trialExpired}
              appConfig={appConfig}
              settings={settings}
              pendingCount={pendingCount}
              isOnline={isOnline}
              isSyncing={isSyncing}
              syncMessage={syncMessage}
              transactions={visibleTransactions}
              onGoogleSignIn={handleGoogleSignIn}
              onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
              onSignOut={handleSignOut}
              onPushSync={handlePushSync}
              onPullSync={handlePullSync}
              onSaveBusinessName={handleSaveBusinessName}
              onClearLocalData={handleClearLocalData}
              onOpenAdminPanel={() => setActiveTab('admin')}
            />
          )}

          {activeTab === 'admin' && role !== 'user' && user && (
            <AdminTab
              currentUserUid={user.uid}
              currentUserEmail={user.email || ''}
              role={role}
              adminRecord={adminRecord}
              appConfig={appConfig}
              onAppConfigUpdated={(next) => {
                setAppConfig(next);
                if (next.appName) document.title = next.appName;
              }}
            />
          )}
        </div>
      </main>

      <TransactionModal
        isOpen={modalOpen}
        mode={modalMode}
        editingTransaction={editingTransaction}
        products={visibleProducts}
        onClose={() => {
          setModalOpen(false);
          setEditingTransaction(null);
        }}
        onSubmit={handleSaveTransaction}
      />
    </div>
  );
}
