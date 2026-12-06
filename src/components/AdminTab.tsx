import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Ban,
  CheckCircle2,
  Crown,
  Loader2,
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
  deleteCloudUser,
  inspectClientMetrics,
  listAllAdmins,
  listAllCloudUsers,
  removeAdminMember,
  saveGlobalAppConfig,
  SUPER_ADMIN_EMAIL,
  updateCloudUserAccess,
  upsertAdminMember,
} from '../lib/adminService';
import { formatBRL } from '../lib/formatters';
import type {
  AdminMember,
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

type AdminSection = 'users' | 'admins' | 'config';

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
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [inspectedMetrics, setInspectedMetrics] = useState<
    Record<string, { productCount: number; transactionCount: number; totalVolume: number }>
  >({});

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
      const userList = await listAllCloudUsers();
      setUsers(userList);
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

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.businessName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, search, statusFilter]);

  const kpis = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.status === 'active').length;
    const suspended = total - active;
    const paid = users.filter((u) => u.plan !== 'free').length;
    return { total, active, suspended, paid };
  }, [users]);

  const handleToggleStatus = async (target: CloudUserRecord) => {
    if (!canManageUsers) return;
    setBusyUid(target.uid);
    setFeedback('');
    setErrorMsg('');
    const nextStatus = target.status === 'active' ? 'suspended' : 'active';
    try {
      await updateCloudUserAccess(target.uid, {
        status: nextStatus,
        plan: target.plan,
        businessName: target.businessName,
      });
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, status: nextStatus } : u))
      );
      setFeedback(
        nextStatus === 'active'
          ? `Conta de ${target.email} reativada.`
          : `Conta de ${target.email} suspensa.`
      );
    } catch {
      setErrorMsg('Sem permissão ou erro ao atualizar status da conta.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleChangePlan = async (target: CloudUserRecord, nextPlan: SubscriptionPlan) => {
    if (!canManagePlans) return;
    setBusyUid(target.uid);
    setFeedback('');
    setErrorMsg('');
    try {
      await updateCloudUserAccess(target.uid, {
        status: target.status,
        plan: nextPlan,
        businessName: target.businessName,
      });
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, plan: nextPlan } : u))
      );
      setFeedback(`Plano de ${target.email} atualizado para ${nextPlan.toUpperCase()}.`);
    } catch {
      setErrorMsg('Erro ao atualizar o plano do cliente.');
    } finally {
      setBusyUid(null);
    }
  };

  const handlePromoteToAdmin = async (target: CloudUserRecord) => {
    if (!isSuperAdmin) return;
    setBusyUid(target.uid);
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
      setBusyUid(null);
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
    setBusyUid(uid);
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
      setBusyUid(null);
    }
  };

  const handleToggleAdminField = async (
    admin: AdminMember,
    field: 'active' | 'canManageUsers' | 'canManagePlans'
  ) => {
    if (!isSuperAdmin) return;
    setBusyUid(admin.uid);
    try {
      const updated = { ...admin, [field]: !admin[field] };
      await upsertAdminMember(currentUserUid, updated);
      setAdmins((prev) => prev.map((a) => (a.uid === admin.uid ? updated : a)));
      setFeedback(`Permissões de ${admin.email} atualizadas.`);
    } catch {
      setErrorMsg('Erro ao atualizar permissões do administrador.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleRemoveAdmin = async (admin: AdminMember) => {
    if (!isSuperAdmin) return;
    setBusyUid(admin.uid);
    try {
      await removeAdminMember(admin.uid);
      setAdmins((prev) => prev.filter((a) => a.uid !== admin.uid));
      setFeedback(`${admin.email} removido dos administradores.`);
    } catch {
      setErrorMsg('Erro ao remover administrador.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteUser = async (target: CloudUserRecord) => {
    if (!isSuperAdmin) return;
    setBusyUid(target.uid);
    try {
      await deleteCloudUser(target.uid);
      setUsers((prev) => prev.filter((u) => u.uid !== target.uid));
      setConfirmDeleteUid(null);
      setFeedback(`Registro de ${target.email} removido da nuvem.`);
    } catch {
      setErrorMsg('Erro ao excluir usuário.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleInspectMetrics = async (uid: string) => {
    if (!isSuperAdmin) return;
    setBusyUid(uid);
    try {
      const metrics = await inspectClientMetrics(uid);
      setInspectedMetrics((prev) => ({ ...prev, [uid]: metrics }));
    } catch {
      setErrorMsg('Erro ao consultar métricas do cliente.');
    } finally {
      setBusyUid(null);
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
          <div className="text-xs font-medium text-slate-500">Total de Contas</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{kpis.total}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200/70">
          <div className="text-xs font-medium text-slate-500">Licenças Ativas</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">{kpis.active}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200/70">
          <div className="text-xs font-medium text-slate-500">Contas Suspensas</div>
          <div className="mt-1 text-2xl font-bold text-rose-600 tabular-nums">{kpis.suspended}</div>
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

      {/* Sub-navigation for SuperAdmin */}
      {isSuperAdmin && (
        <div className="rounded-2xl bg-slate-200/70 p-1 grid grid-cols-3 gap-1">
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
        </div>
      )}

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

      {/* SECTION 1: USERS / CLIENTS */}
      {section === 'users' && (
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente por nome, e-mail, negócio ou UID..."
                className="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none min-h-[44px]"
              />
            </div>

            <div className="rounded-2xl bg-slate-200/70 p-1 grid grid-cols-3 gap-1 sm:w-64">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'active', label: 'Ativos' },
                  { id: 'suspended', label: 'Suspensos' },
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
          ) : filteredUsers.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 border border-slate-200/70 text-center text-sm text-slate-500">
              Nenhum usuário encontrado na nuvem ainda. Os clientes aparecem aqui após sincronizarem com Google.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map((u) => {
                const isTargetSuper = u.email.toLowerCase() === SUPER_ADMIN_EMAIL;
                const isTargetAdmin = adminUidSet.has(u.uid);
                const canEditTarget = isSuperAdmin || (!isTargetSuper && !isTargetAdmin);
                const metrics = inspectedMetrics[u.uid];

                return (
                  <div
                    key={u.uid}
                    className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-bold text-slate-900 truncate">
                            {u.businessName}
                          </span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs font-semibold text-slate-600">
                            {isTargetSuper
                              ? 'SuperAdmin'
                              : isTargetAdmin
                                ? 'Admin'
                                : 'Cliente'}
                          </span>
                          <span className="text-xs text-slate-400">·</span>
                          <span
                            className={`text-xs font-bold ${
                              u.status === 'active' ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {u.status === 'active' ? 'Ativo' : 'Suspenso'}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm text-slate-600 truncate">
                          {u.displayName} · {u.email}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 truncate">
                          UID: {u.uid}
                        </div>
                      </div>

                      {canEditTarget && canManagePlans && (
                        <div className="flex items-center gap-2">
                          <select
                            value={u.plan}
                            disabled={busyUid === u.uid}
                            onChange={(e) =>
                              handleChangePlan(u, e.target.value as SubscriptionPlan)
                            }
                            aria-label={`Plano de ${u.email}`}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#14b898] focus:outline-none min-h-[38px]"
                          >
                            <option value="free">Plano Gratuito</option>
                            <option value="pro">Plano Pro</option>
                            <option value="reseller">Plano Revenda</option>
                          </select>
                        </div>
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

                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                      {canEditTarget && canManageUsers && !isTargetSuper && (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => handleToggleStatus(u)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition min-h-[36px] ${
                            u.status === 'active'
                              ? 'border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                              : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {u.status === 'active' ? (
                            <>
                              <Ban className="h-3.5 w-3.5" />
                              <span>Suspender</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Reativar</span>
                            </>
                          )}
                        </button>
                      )}

                      {isSuperAdmin && !isTargetSuper && !isTargetAdmin && (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => handlePromoteToAdmin(u)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100 transition min-h-[36px]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Tornar Admin</span>
                        </button>
                      )}

                      {isSuperAdmin && (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => handleInspectMetrics(u.uid)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition min-h-[36px]"
                        >
                          <Activity className="h-3.5 w-3.5" />
                          <span>Auditar caixa</span>
                        </button>
                      )}

                      {isSuperAdmin && !isTargetSuper && (
                        confirmDeleteUid === u.uid ? (
                          <button
                            type="button"
                            disabled={busyUid === u.uid}
                            onClick={() => handleDeleteUser(u)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 min-h-[36px]"
                          >
                            Confirmar exclusão
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUid(u.uid)}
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

      {/* SECTION 2: ADMINISTRATORS (SUPERADMIN ONLY) */}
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
                      disabled={busyUid === adm.uid}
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
                      disabled={busyUid === adm.uid}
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
                      disabled={busyUid === adm.uid}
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
                      disabled={busyUid === adm.uid}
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

      {/* SECTION 3: GLOBAL WHITE-LABEL CONFIG (SUPERADMIN ONLY) */}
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
