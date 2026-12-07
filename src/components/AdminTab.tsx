import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Ban,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  Mail,
  Power,
  RefreshCw,
  Search,
  Settings2,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  computeTrialInfo,
  DEFAULT_TRIAL_DAYS,
  deleteCloudUser,
  encodeEmailKey,
  inspectClientMetrics,
  listAllAdmins,
  listAllAuthorizedClients,
  listAllCloudUsers,
  removeAdminMember,
  removeAuthorizedClient,
  saveGlobalAppConfig,
  SUPER_ADMIN_EMAIL,
  updateCloudUserAccess,
  upsertAdminMember,
  upsertAuthorizedClient,
} from '../lib/adminService';
import { formatBRL } from '../lib/formatters';
import type {
  AccountStatus,
  AdminMember,
  AuthorizedClient,
  CloudUserRecord,
  GlobalAppConfig,
  SubscriptionPlan,
  UserRole,
} from '../types/finance';

interface AdminTabProps {
  currentUserUid: string;
  currentUserEmail: string;
  role: UserRole;
  adminRecord: AdminMember | null;
  appConfig: GlobalAppConfig;
  onAppConfigUpdated: (next: GlobalAppConfig) => void;
}

type AdminSection = 'users' | 'add_client' | 'admins' | 'config';

interface UnifiedClientRow {
  key: string;
  email: string;
  displayName: string;
  businessName: string;
  uid: string | null;
  authorizedClientId: string | null;
  status: AccountStatus;
  plan: SubscriptionPlan;
  trialDays: number;
  createdAtMs: number;
  trialDaysLeft: number;
  trialExpired: boolean;
}

const MS_PER_DAY = 86_400_000;

export const AdminTab: React.FC<AdminTabProps> = ({
  currentUserUid,
  currentUserEmail,
  role,
  adminRecord,
  appConfig,
  onAppConfigUpdated,
}) => {
  const isSuperAdmin = role === 'superadmin';
  const canManageUsers = isSuperAdmin || Boolean(adminRecord?.canManageUsers);
  const canManagePlans = isSuperAdmin || Boolean(adminRecord?.canManagePlans);

  const [section, setSection] = useState<AdminSection>('users');
  const [users, setUsers] = useState<CloudUserRecord[]>([]);
  const [authorizedClients, setAuthorizedClients] = useState<AuthorizedClient[]>([]);
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [inspectedMetrics, setInspectedMetrics] = useState<
    Record<string, { productCount: number; transactionCount: number; totalVolume: number }>
  >({});

  // Add Client by Email form
  const [clientEmail, setClientEmail] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientBusiness, setClientBusiness] = useState('');
  const [clientPlan, setClientPlan] = useState<SubscriptionPlan>('free');
  const [clientActive, setClientActive] = useState(true);
  const [savingClient, setSavingClient] = useState(false);

  // New/Manual Admin form (SuperAdmin only)
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');

  // Global App Config form (SuperAdmin only)
  const [cfgAppName, setCfgAppName] = useState(appConfig.appName);
  const [cfgSupport, setCfgSupport] = useState(appConfig.supportContact);
  const [cfgNotice, setCfgNotice] = useState(appConfig.globalNotice);
  const [cfgMaintenance, setCfgMaintenance] = useState(appConfig.maintenanceMode);
  const [cfgSignups, setCfgSignups] = useState(appConfig.allowNewSignups);
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    setCfgAppName(appConfig.appName);
    setCfgSupport(appConfig.supportContact);
    setCfgNotice(appConfig.globalNotice);
    setCfgMaintenance(appConfig.maintenanceMode);
    setCfgSignups(appConfig.allowNewSignups);
  }, [appConfig]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [userList, authList] = await Promise.all([
        listAllCloudUsers(),
        listAllAuthorizedClients(),
      ]);
      setUsers(userList);
      setAuthorizedClients(authList);
      if (isSuperAdmin) {
        const adminList = await listAllAdmins();
        setAdmins(adminList);
      }
    } catch {
      setErrorMsg('Não foi possível carregar os dados administrativos.');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const adminUidSet = useMemo(() => new Set(admins.map((a) => a.uid)), [admins]);

  const unifiedClients = useMemo<UnifiedClientRow[]>(() => {
    const map = new Map<string, UnifiedClientRow>();

    for (const u of users) {
      const normalizedEmail = u.email.trim().toLowerCase();
      const mapKey = normalizedEmail || `uid:${u.uid}`;
      const trial = computeTrialInfo(u.plan, u.createdAtMs, u.trialDays);
      map.set(mapKey, {
        key: mapKey,
        email: normalizedEmail || u.email,
        displayName: u.displayName,
        businessName: u.businessName,
        uid: u.uid,
        authorizedClientId: null,
        status: u.status,
        plan: u.plan,
        trialDays: u.trialDays,
        createdAtMs: u.createdAtMs,
        trialDaysLeft: trial.trialDaysLeft,
        trialExpired: trial.trialExpired,
      });
    }

    for (const c of authorizedClients) {
      const normalizedEmail = c.email.trim().toLowerCase();
      const mapKey = normalizedEmail || `client:${c.id}`;
      const existing = map.get(mapKey);
      const effectiveCreatedAt = c.createdAtMs || existing?.createdAtMs || 0;
      const effectiveStatus: AccountStatus = c.active ? 'active' : 'suspended';
      const trial = computeTrialInfo(c.plan, effectiveCreatedAt, c.trialDays);

      map.set(mapKey, {
        key: mapKey,
        email: normalizedEmail,
        displayName: existing?.displayName || c.name,
        businessName: existing?.businessName || c.businessName,
        uid: existing?.uid || null,
        authorizedClientId: c.id,
        status: effectiveStatus,
        plan: c.plan,
        trialDays: c.trialDays,
        createdAtMs: effectiveCreatedAt,
        trialDaysLeft: trial.trialDaysLeft,
        trialExpired: trial.trialExpired,
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.email === SUPER_ADMIN_EMAIL) return -1;
      if (b.email === SUPER_ADMIN_EMAIL) return 1;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [users, authorizedClients]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedClients.filter((c) => {
      const isEffectivelyActive = c.status === 'active' && !c.trialExpired;
      if (statusFilter === 'active' && !isEffectivelyActive) return false;
      if (statusFilter === 'inactive' && isEffectivelyActive) return false;
      if (!q) return true;
      return (
        c.email.toLowerCase().includes(q) ||
        c.displayName.toLowerCase().includes(q) ||
        c.businessName.toLowerCase().includes(q) ||
        (c.uid || '').toLowerCase().includes(q)
      );
    });
  }, [unifiedClients, search, statusFilter]);

  const kpis = useMemo(() => {
    const total = unifiedClients.length;
    const active = unifiedClients.filter(
      (c) => c.status === 'active' && !c.trialExpired
    ).length;
    const inactive = total - active;
    const paid = unifiedClients.filter((c) => c.plan !== 'free').length;
    return { total, active, inactive, paid };
  }, [unifiedClients]);

  const syncClientRecord = async (
    target: UnifiedClientRow,
    next: { status: AccountStatus; plan: SubscriptionPlan; trialDays: number }
  ) => {
    const tasks: Promise<unknown>[] = [];
    if (target.uid) {
      tasks.push(
        updateCloudUserAccess(target.uid, {
          status: next.status,
          plan: next.plan,
          businessName: target.businessName,
          trialDays: next.trialDays,
        })
      );
    }
    if (target.authorizedClientId) {
      tasks.push(
        upsertAuthorizedClient(currentUserUid, {
          email: target.email,
          name: target.displayName,
          businessName: target.businessName,
          active: next.status === 'active',
          plan: next.plan,
          trialDays: next.trialDays,
        })
      );
    }
    await Promise.all(tasks);
  };

  const handleToggleActive = async (target: UnifiedClientRow) => {
    if (!canManageUsers) return;
    setBusyKey(target.key);
    setFeedback('');
    setErrorMsg('');

    const isCurrentlyDisabled =
      target.status === 'suspended' || (target.plan === 'free' && target.trialExpired);
    const nextStatus: AccountStatus = isCurrentlyDisabled ? 'active' : 'suspended';
    const nextPlan: SubscriptionPlan =
      isCurrentlyDisabled && target.plan === 'free' && target.trialExpired
        ? 'pro'
        : target.plan;

    try {
      await syncClientRecord(target, {
        status: nextStatus,
        plan: nextPlan,
        trialDays: target.trialDays,
      });
      await loadData();
      setFeedback(
        nextStatus === 'active'
          ? nextPlan === 'pro' && target.trialExpired
            ? `Cliente ${target.email} ativado no Plano Pro.`
            : `Cliente ${target.email} ativado.`
          : `Cliente ${target.email} desativado.`
      );
    } catch {
      setErrorMsg('Sem permissão ou erro ao atualizar status do cliente.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleExtendTrial7Days = async (target: UnifiedClientRow) => {
    if (!canManagePlans) return;
    setBusyKey(target.key);
    setFeedback('');
    setErrorMsg('');
    const elapsedDays =
      target.createdAtMs > 0
        ? Math.max(0, Math.floor((Date.now() - target.createdAtMs) / MS_PER_DAY))
        : 0;
    const nextTrialDays = elapsedDays + DEFAULT_TRIAL_DAYS;

    try {
      await syncClientRecord(target, {
        status: 'active',
        plan: 'free',
        trialDays: nextTrialDays,
      });
      await loadData();
      setFeedback(`Trial de ${target.email} renovado por mais 7 dias.`);
    } catch {
      setErrorMsg('Erro ao renovar trial do cliente.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleChangePlan = async (target: UnifiedClientRow, nextPlan: SubscriptionPlan) => {
    if (!canManagePlans) return;
    setBusyKey(target.key);
    setFeedback('');
    setErrorMsg('');
    try {
      await syncClientRecord(target, {
        status: target.status,
        plan: nextPlan,
        trialDays: target.trialDays,
      });
      await loadData();
      setFeedback(`Plano de ${target.email} atualizado para ${nextPlan.toUpperCase()}.`);
    } catch {
      setErrorMsg('Erro ao atualizar o plano do cliente.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddClientByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageUsers) return;
    const cleanEmail = clientEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Informe um e-mail válido do cliente.');
      return;
    }

    setSavingClient(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const saved = await upsertAuthorizedClient(currentUserUid, {
        email: cleanEmail,
        name: clientName.trim() || cleanEmail.split('@')[0] || 'Cliente',
        businessName: clientBusiness.trim() || 'Meu Negócio',
        active: clientActive,
        plan: clientPlan,
        trialDays: DEFAULT_TRIAL_DAYS,
      });

      const matchingCloudUser = users.find(
        (u) => u.email.trim().toLowerCase() === cleanEmail
      );
      if (matchingCloudUser) {
        await updateCloudUserAccess(matchingCloudUser.uid, {
          status: clientActive ? 'active' : 'suspended',
          plan: clientPlan,
          businessName:
            clientBusiness.trim() || matchingCloudUser.businessName || 'Meu Negócio',
          trialDays: DEFAULT_TRIAL_DAYS,
        });
      }

      setClientEmail('');
      setClientName('');
      setClientBusiness('');
      setClientPlan('free');
      setClientActive(true);
      await loadData();
      setFeedback(`Cliente ${saved.email} adicionado com sucesso!`);
    } catch {
      setErrorMsg('Não foi possível adicionar o cliente. Verifique o e-mail informado.');
    } finally {
      setSavingClient(false);
    }
  };

  const handleRemoveClient = async (target: UnifiedClientRow) => {
    setBusyKey(target.key);
    setFeedback('');
    setErrorMsg('');
    try {
      const tasks: Promise<unknown>[] = [];
      if (target.authorizedClientId) {
        tasks.push(removeAuthorizedClient(target.authorizedClientId));
      }
      if (target.uid && isSuperAdmin) {
        tasks.push(deleteCloudUser(target.uid));
      }
      await Promise.all(tasks);
      setConfirmDeleteKey(null);
      await loadData();
      setFeedback(`Cliente ${target.email} removido.`);
    } catch {
      setErrorMsg('Erro ao remover cliente.');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePromoteToAdmin = async (target: UnifiedClientRow) => {
    if (!isSuperAdmin || !target.uid) return;
    setBusyKey(target.key);
    setFeedback('');
    setErrorMsg('');
    try {
      await upsertAdminMember(currentUserUid, {
        uid: target.uid,
        email: target.email,
        name: target.displayName,
        active: true,
        canManageUsers: true,
        canManagePlans: true,
      });
      await loadData();
      setFeedback(`${target.email} promovido a Administrador.`);
    } catch {
      setErrorMsg('Erro ao promover administrador.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddAdminManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const uid = newAdminUid.trim();
    const email = newAdminEmail.trim();
    const name = newAdminName.trim() || 'Administrador';
    if (!uid || !email) {
      setErrorMsg('Informe o UID e o e-mail do administrador.');
      return;
    }
    setBusyKey(uid);
    setErrorMsg('');
    try {
      await upsertAdminMember(currentUserUid, {
        uid,
        email,
        name,
        active: true,
        canManageUsers: true,
        canManagePlans: true,
      });
      setNewAdminUid('');
      setNewAdminName('');
      setNewAdminEmail('');
      await loadData();
      setFeedback(`Administrador ${email} salvo com sucesso.`);
    } catch {
      setErrorMsg('Verifique o UID (apenas letras, números, _ ou -) e o e-mail.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAdminField = async (
    admin: AdminMember,
    field: 'active' | 'canManageUsers' | 'canManagePlans'
  ) => {
    if (!isSuperAdmin) return;
    setBusyKey(admin.uid);
    try {
      const updated = { ...admin, [field]: !admin[field] };
      await upsertAdminMember(currentUserUid, updated);
      setAdmins((prev) => prev.map((a) => (a.uid === admin.uid ? updated : a)));
      setFeedback(`Permissões de ${admin.email} atualizadas.`);
    } catch {
      setErrorMsg('Erro ao atualizar permissões do administrador.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveAdmin = async (admin: AdminMember) => {
    if (!isSuperAdmin) return;
    setBusyKey(admin.uid);
    try {
      await removeAdminMember(admin.uid);
      setAdmins((prev) => prev.filter((a) => a.uid !== admin.uid));
      setFeedback(`${admin.email} removido dos administradores.`);
    } catch {
      setErrorMsg('Erro ao remover administrador.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleInspectMetrics = async (uid: string) => {
    if (!isSuperAdmin) return;
    setBusyKey(uid);
    try {
      const metrics = await inspectClientMetrics(uid);
      setInspectedMetrics((prev) => ({ ...prev, [uid]: metrics }));
    } catch {
      setErrorMsg('Erro ao consultar métricas do cliente.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSavingConfig(true);
    setFeedback('');
    setErrorMsg('');
    const nextConfig: GlobalAppConfig = {
      appName: cfgAppName.trim() || 'Meu Caixa Simples',
      supportContact: cfgSupport.trim(),
      globalNotice: cfgNotice.trim(),
      maintenanceMode: cfgMaintenance,
      allowNewSignups: cfgSignups,
    };
    try {
      await saveGlobalAppConfig(nextConfig);
      onAppConfigUpdated(nextConfig);
      setFeedback('Configurações globais do App salvas com sucesso.');
    } catch {
      setErrorMsg('Erro ao salvar configurações globais.');
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {isSuperAdmin ? (
              <Crown className="h-6 w-6 text-amber-500" />
            ) : (
              <ShieldCheck className="h-6 w-6 text-[#14b898]" />
            )}
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {isSuperAdmin ? 'Painel SuperAdmin' : 'Painel Administrador'}
            </h1>
          </div>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Logado como <span className="font-semibold text-slate-700">{currentUserEmail}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[40px]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Atualizar</span>
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white p-4 border border-slate-200/70">
          <div className="text-xs font-medium text-slate-500">Total de Clientes</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{kpis.total}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200/70">
          <div className="text-xs font-medium text-slate-500">Ativos / Em Trial</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">{kpis.active}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200/70">
          <div className="text-xs font-medium text-slate-500">Desativados / Expirados</div>
          <div className="mt-1 text-2xl font-bold text-rose-600 tabular-nums">{kpis.inactive}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200/70">
          <div className="text-xs font-medium text-slate-500">
            {isSuperAdmin ? 'Administradores' : 'Planos Pagos'}
          </div>
          <div className="mt-1 text-2xl font-bold text-[#14b898] tabular-nums">
            {isSuperAdmin ? admins.length : kpis.paid}
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div
        className={`rounded-2xl bg-slate-200/70 p-1 grid gap-1 ${
          isSuperAdmin ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
        }`}
      >
        <button
          type="button"
          onClick={() => setSection('users')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition min-h-[42px] ${
            section === 'users'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4 shrink-0" />
          <span>Clientes</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('add_client')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition min-h-[42px] ${
            section === 'add_client'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <UserPlus className="h-4 w-4 shrink-0" />
          <span>Add Cliente</span>
        </button>

        {isSuperAdmin && (
          <>
            <button
              type="button"
              onClick={() => setSection('admins')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition min-h-[42px] ${
                section === 'admins'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="h-4 w-4 shrink-0" />
              <span>Admins</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('config')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition min-h-[42px] ${
                section === 'config'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Settings2 className="h-4 w-4 shrink-0" />
              <span>App Global</span>
            </button>
          </>
        )}
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* SECTION 1: CLIENTS EMAIL LIST WITH ACTIVATE / DEACTIVATE */}
      {section === 'users' && (
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por e-mail, nome ou negócio..."
                className="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none min-h-[44px]"
              />
            </div>

            <div className="rounded-2xl bg-slate-200/70 p-1 grid grid-cols-3 gap-1 sm:w-72">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'active', label: 'Ativos' },
                  { id: 'inactive', label: 'Inativos' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`rounded-xl py-1.5 px-2 text-xs font-semibold transition ${
                    statusFilter === f.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="rounded-3xl bg-white p-8 border border-slate-200/70 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#14b898]" />
            </div>
          ) : filteredClients.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 border border-slate-200/70 text-center space-y-3">
              <p className="text-sm text-slate-500">
                Nenhum cliente encontrado. Adicione um cliente pelo e-mail ou aguarde o primeiro login com Google.
              </p>
              <button
                type="button"
                onClick={() => setSection('add_client')}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#14b898] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0f9f83]"
              >
                <UserPlus className="h-4 w-4" />
                <span>Adicionar Cliente por E-mail</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredClients.map((c) => {
                const isTargetSuper = c.email === SUPER_ADMIN_EMAIL;
                const isTargetAdmin = Boolean(c.uid && adminUidSet.has(c.uid));
                const canEditTarget = isSuperAdmin || (!isTargetSuper && !isTargetAdmin);
                const metrics = c.uid ? inspectedMetrics[c.uid] : undefined;
                const isDisabledOrExpired =
                  c.status === 'suspended' || (c.plan === 'free' && c.trialExpired);
                const isBusy = busyKey === c.key || (c.uid ? busyKey === c.uid : false);

                return (
                  <div
                    key={c.key}
                    className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <Mail className="h-4 w-4 text-[#14b898] shrink-0" />
                          <span className="text-sm sm:text-base font-bold text-slate-900 truncate">
                            {c.email || 'Sem e-mail'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">{c.businessName}</span>
                          <span>·</span>
                          <span>{c.displayName}</span>
                          <span>·</span>
                          {isTargetSuper ? (
                            <span className="font-bold text-amber-600">SuperAdmin</span>
                          ) : isTargetAdmin ? (
                            <span className="font-bold text-teal-600">Admin</span>
                          ) : c.status === 'suspended' ? (
                            <span className="font-bold text-rose-600">Desativado</span>
                          ) : c.plan === 'free' && c.trialExpired ? (
                            <span className="font-bold text-rose-600">Trial 7 dias expirado</span>
                          ) : c.plan === 'free' ? (
                            <span className="font-bold text-teal-600">
                              Trial grátis · {c.trialDaysLeft}d restante(s)
                            </span>
                          ) : (
                            <span className="font-bold text-emerald-600">
                              {c.plan === 'reseller' ? 'Revenda · Ativo' : 'Pro · Ativo'}
                            </span>
                          )}
                        </div>
                      </div>

                      {canEditTarget && canManageUsers && !isTargetSuper && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleActive(c)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold transition min-h-[42px] shrink-0 ${
                            isDisabledOrExpired
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                          } disabled:opacity-50`}
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : isDisabledOrExpired ? (
                            <Power className="h-4 w-4" />
                          ) : (
                            <Ban className="h-4 w-4" />
                          )}
                          <span>{isDisabledOrExpired ? 'Ativar' : 'Desativar'}</span>
                        </button>
                      )}
                    </div>

                    {metrics && (
                      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-xs tabular-nums">
                        <div>
                          <span className="text-slate-500">Produtos: </span>
                          <strong className="text-slate-900">{metrics.productCount}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Registros: </span>
                          <strong className="text-slate-900">{metrics.transactionCount}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Entradas: </span>
                          <strong className="text-emerald-600">
                            {formatBRL(metrics.totalVolume)}
                          </strong>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {canEditTarget && canManagePlans && !isTargetSuper && (
                        <select
                          value={c.plan}
                          disabled={isBusy}
                          onChange={(e) =>
                            handleChangePlan(c, e.target.value as SubscriptionPlan)
                          }
                          aria-label={`Plano de ${c.email}`}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#14b898] focus:outline-none min-h-[36px]"
                        >
                          <option value="free">Trial Grátis (7 dias)</option>
                          <option value="pro">Plano Pro</option>
                          <option value="reseller">Plano Revenda</option>
                        </select>
                      )}

                      {canEditTarget && canManagePlans && !isTargetSuper && c.plan === 'free' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleExtendTrial7Days(c)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100 transition min-h-[36px]"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          <span>+7 dias Trial</span>
                        </button>
                      )}

                      {isSuperAdmin && c.uid && !isTargetSuper && !isTargetAdmin && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePromoteToAdmin(c)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition min-h-[36px]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Tornar Admin</span>
                        </button>
                      )}

                      {isSuperAdmin && c.uid && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleInspectMetrics(c.uid!)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition min-h-[36px]"
                        >
                          <Activity className="h-3.5 w-3.5" />
                          <span>Auditar caixa</span>
                        </button>
                      )}

                      {!isTargetSuper && (isSuperAdmin || Boolean(c.authorizedClientId)) && (
                        confirmDeleteKey === c.key ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemoveClient(c)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 min-h-[36px]"
                          >
                            Confirmar exclusão
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(c.key)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 min-h-[36px]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Excluir</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: ADD CLIENT BY EMAIL */}
      {section === 'add_client' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddClientByEmail}
            className="rounded-3xl bg-white p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-[#14b898]" />
                <span>Adicionar Cliente por E-mail</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Cadastre o e-mail Google do cliente para liberar o acesso imediatamente (7 dias de trial grátis ou plano pago).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  E-mail Google do cliente *
                </label>
                <input
                  type="email"
                  required
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="cliente@gmail.com"
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none min-h-[46px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nome do cliente (opcional)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none min-h-[46px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nome do negócio (opcional)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={clientBusiness}
                  onChange={(e) => setClientBusiness(e.target.value)}
                  placeholder="Ex: Loja da Maria"
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none min-h-[46px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Plano inicial
                </label>
                <select
                  value={clientPlan}
                  onChange={(e) => setClientPlan(e.target.value as SubscriptionPlan)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 focus:border-[#14b898] focus:outline-none min-h-[46px]"
                >
                  <option value="free">Trial Grátis (7 dias)</option>
                  <option value="pro">Plano Pro (Ativo)</option>
                  <option value="reseller">Plano Revenda</option>
                </select>
              </div>

              <label className="flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-3 cursor-pointer min-h-[46px]">
                <div>
                  <div className="text-sm font-semibold text-slate-800">Cliente Ativo</div>
                  <div className="text-xs text-slate-500">
                    {clientActive ? 'Liberado para usar na nuvem' : 'Desativado até você ativar'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={clientActive}
                  onChange={(e) => setClientActive(e.target.checked)}
                  className="h-5 w-5 accent-[#14b898]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={savingClient}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-[#14b898] px-6 py-3 text-sm font-bold text-white hover:bg-[#0f9f83] min-h-[46px] disabled:opacity-60"
            >
              {savingClient ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>{savingClient ? 'Salvando...' : 'Salvar Cliente'}</span>
            </button>
          </form>

          {/* List of manually added email clients */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-700 px-1">
              Clientes cadastrados por e-mail ({authorizedClients.length})
            </h3>
            {authorizedClients.length === 0 ? (
              <div className="rounded-3xl bg-white p-6 border border-slate-200/70 text-center text-sm text-slate-500">
                Nenhum cliente adicionado manualmente ainda.
              </div>
            ) : (
              authorizedClients.map((c) => {
                const trial = computeTrialInfo(c.plan, c.createdAtMs, c.trialDays);
                const isInactive = !c.active || (c.plan === 'free' && trial.trialExpired);
                const matchingRow = unifiedClients.find(
                  (row) => row.key === (c.email.trim().toLowerCase() || `client:${c.id}`)
                );
                const isBusy =
                  busyKey === c.id ||
                  (matchingRow ? busyKey === matchingRow.key : false);

                return (
                  <div
                    key={c.id}
                    className="rounded-3xl bg-white p-4 border border-slate-200/70 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-[#14b898] shrink-0" />
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {c.email}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{c.businessName}</span>
                        <span>·</span>
                        {!c.active ? (
                          <span className="font-bold text-rose-600">Desativado</span>
                        ) : c.plan === 'free' && trial.trialExpired ? (
                          <span className="font-bold text-rose-600">Trial 7d expirado</span>
                        ) : c.plan === 'free' ? (
                          <span className="inline-flex items-center gap-1 font-bold text-teal-600">
                            <Clock className="h-3 w-3" />
                            Trial · {trial.trialDaysLeft}d restante(s)
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-600">
                            {c.plan === 'reseller' ? 'Revenda · Ativo' : 'Pro · Ativo'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {matchingRow && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleActive(matchingRow)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition min-h-[38px] ${
                            isInactive
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {isInactive ? 'Ativar' : 'Desativar'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          const key = encodeEmailKey(c.email);
                          setBusyKey(key);
                          try {
                            await removeAuthorizedClient(c.id);
                            await loadData();
                            setFeedback(`Cliente ${c.email} removido da lista manual.`);
                          } catch {
                            setErrorMsg('Erro ao remover cliente.');
                          } finally {
                            setBusyKey(null);
                          }
                        }}
                        aria-label={`Remover ${c.email}`}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 min-h-[38px] min-w-[38px]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: ADMINISTRATORS (SUPERADMIN ONLY) */}
      {section === 'admins' && isSuperAdmin && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-amber-50/70 border border-amber-200/80 p-4 flex items-center gap-3">
            <Crown className="h-6 w-6 text-amber-600 shrink-0" />
            <div>
              <div className="text-sm font-bold text-slate-900">
                SuperAdmin Principal: {SUPER_ADMIN_EMAIL}
              </div>
              <div className="text-xs text-slate-600">
                Controle irrestrito sobre administradores, clientes, planos e configurações globais.
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddAdminManual}
            className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <UserPlus className="h-4 w-4 text-[#14b898]" />
              <span>Adicionar Administrador por UID</span>
            </div>
            <p className="text-xs text-slate-500">
              Você também pode promover qualquer cliente diretamente na aba <strong>Clientes</strong>{' '}
              clicando em <strong>Tornar Admin</strong>.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="UID do usuário"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#14b898] focus:outline-none min-h-[44px]"
              />
              <input
                type="text"
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Nome do admin"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#14b898] focus:outline-none min-h-[44px]"
              />
              <input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="E-mail Google"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#14b898] focus:outline-none min-h-[44px]"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#14b898] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0f9f83] min-h-[44px]"
            >
              <UserPlus className="h-4 w-4" />
              <span>Salvar Administrador</span>
            </button>
          </form>

          <div className="space-y-3">
            {admins.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 border border-slate-200/70 text-center text-sm text-slate-500">
                Nenhum administrador delegado cadastrado ainda.
              </div>
            ) : (
              admins.map((adm) => (
                <div
                  key={adm.uid}
                  className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-base font-bold text-slate-900 truncate">{adm.name}</div>
                      <div className="text-sm text-slate-600 truncate">{adm.email}</div>
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        UID: {adm.uid}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        adm.active ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    >
                      {adm.active ? 'Ativo' : 'Pausado'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={busyKey === adm.uid}
                      onClick={() => handleToggleAdminField(adm, 'active')}
                      className={`rounded-xl px-3 py-2 text-xs font-semibold border transition min-h-[36px] ${
                        adm.active
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      {adm.active ? 'Acesso Ativo' : 'Acesso Pausado'}
                    </button>

                    <button
                      type="button"
                      disabled={busyKey === adm.uid}
                      onClick={() => handleToggleAdminField(adm, 'canManageUsers')}
                      className={`rounded-xl px-3 py-2 text-xs font-semibold border transition min-h-[36px] ${
                        adm.canManageUsers
                          ? 'bg-teal-50 border-teal-200 text-teal-700'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      {adm.canManageUsers ? 'Gerencia Clientes: Sim' : 'Gerencia Clientes: Não'}
                    </button>

                    <button
                      type="button"
                      disabled={busyKey === adm.uid}
                      onClick={() => handleToggleAdminField(adm, 'canManagePlans')}
                      className={`rounded-xl px-3 py-2 text-xs font-semibold border transition min-h-[36px] ${
                        adm.canManagePlans
                          ? 'bg-teal-50 border-teal-200 text-teal-700'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      {adm.canManagePlans ? 'Gerencia Planos: Sim' : 'Gerencia Planos: Não'}
                    </button>

                    <button
                      type="button"
                      disabled={busyKey === adm.uid}
                      onClick={() => handleRemoveAdmin(adm)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 min-h-[36px]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remover</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: GLOBAL WHITE-LABEL CONFIG (SUPERADMIN ONLY) */}
      {section === 'config' && isSuperAdmin && (
        <form
          onSubmit={handleSaveConfig}
          className="rounded-3xl bg-white p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-4"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Controle Global e Revenda (White-label)
            </h2>
            <p className="text-xs text-slate-500">
              Ajuste o nome público do aplicativo, contato de suporte e avisos para todos os usuários.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nome público do App
              </label>
              <input
                type="text"
                maxLength={60}
                value={cfgAppName}
                onChange={(e) => setCfgAppName(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none min-h-[46px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Contato de Suporte (WhatsApp / E-mail / Link)
              </label>
              <input
                type="text"
                maxLength={160}
                value={cfgSupport}
                onChange={(e) => setCfgSupport(e.target.value)}
                placeholder="Ex: WhatsApp (11) 99999-9999 ou suporte@suaempresa.com"
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none min-h-[46px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Aviso global aos clientes (opcional)
              </label>
              <textarea
                rows={2}
                maxLength={280}
                value={cfgNotice}
                onChange={(e) => setCfgNotice(e.target.value)}
                placeholder="Ex: Nova versão disponível com relatórios atualizados!"
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center justify-between rounded-2xl border border-slate-200 p-3.5 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-slate-800">Permitir novos cadastros</div>
                  <div className="text-xs text-slate-500">Libera login Google para novos clientes</div>
                </div>
                <input
                  type="checkbox"
                  checked={cfgSignups}
                  onChange={(e) => setCfgSignups(e.target.checked)}
                  className="h-5 w-5 accent-[#14b898]"
                />
              </label>

              <label className="flex items-center justify-between rounded-2xl border border-slate-200 p-3.5 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-slate-800">Modo Manutenção</div>
                  <div className="text-xs text-slate-500">Pausa sincronização na nuvem</div>
                </div>
                <input
                  type="checkbox"
                  checked={cfgMaintenance}
                  onChange={(e) => setCfgMaintenance(e.target.checked)}
                  className="h-5 w-5 accent-amber-600"
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="w-full sm:w-auto rounded-2xl bg-[#14b898] px-6 py-3 text-sm font-bold text-white hover:bg-[#0f9f83] min-h-[46px] disabled:opacity-60"
          >
            {savingConfig ? 'Salvando...' : 'Salvar Configurações Globais'}
          </button>
        </form>
      )}
    </div>
  );
};
