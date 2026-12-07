import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cloud,
  CloudDownload,
  Crown,
  Download,
  HelpCircle,
  Loader2,
  LogIn,
  LogOut,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { formatAuthError } from '../lib/firebase';
import { formatSyncTimestamp } from '../lib/formatters';
import type {
  AccountStatus,
  BusinessSettings,
  GlobalAppConfig,
  SubscriptionPlan,
  Transaction,
  UserRole,
} from '../types/finance';

interface SettingsTabProps {
  user: User | null;
  role: UserRole;
  accountStatus: AccountStatus;
  accountPlan: SubscriptionPlan;
  trialDaysLeft: number;
  trialExpired: boolean;
  appConfig: GlobalAppConfig;
  settings: BusinessSettings;
  pendingCount: number;
  isOnline: boolean;
  isSyncing: boolean;
  syncMessage: string;
  transactions: Transaction[];
  onGoogleSignIn: () => Promise<void>;
  onGoogleRedirectSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onPushSync: () => Promise<void>;
  onPullSync: () => Promise<void>;
  onSaveBusinessName: (name: string) => Promise<void>;
  onClearLocalData: () => Promise<void>;
  onOpenAdminPanel: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  user,
  role,
  accountStatus,
  accountPlan,
  trialDaysLeft,
  trialExpired,
  appConfig,
  settings,
  pendingCount,
  isOnline,
  isSyncing,
  syncMessage,
  transactions,
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  onSignOut,
  onPushSync,
  onPullSync,
  onSaveBusinessName,
  onClearLocalData,
  onOpenAdminPanel,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showBusinessForm, setShowBusinessForm] = useState(false);
  const [businessInput, setBusinessInput] = useState(settings.businessName);
  const [confirmClear, setConfirmClear] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await onGoogleSignIn();
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setAuthError(formatAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRedirectSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await onGoogleRedirectSignIn();
    } catch (err) {
      console.error('Google Redirect Sign-In failed:', err);
      setAuthError(formatAuthError(err));
      setAuthLoading(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = businessInput.trim();
    if (!trimmed) return;
    await onSaveBusinessName(trimmed.slice(0, 80));
    setShowBusinessForm(false);
  };

  const handleExportCSV = () => {
    const header = ['Data', 'Tipo', 'Titulo', 'Descricao', 'Quantidade', 'Valor'].join(',');
    const rows = transactions.map((tx) => {
      const dateStr = new Date(tx.occurredAt).toLocaleString('pt-BR').replace(',', '');
      const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
      return [
        escape(dateStr),
        tx.type,
        escape(tx.title),
        escape(tx.description || ''),
        tx.quantity ?? 1,
        tx.amount.toFixed(2),
      ].join(',');
    });
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `meu-caixa-simples-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const isTrialExpiredUser = role === 'user' && accountPlan === 'free' && trialExpired;
  const planLabel =
    accountPlan === 'reseller'
      ? 'Revenda'
      : accountPlan === 'pro'
        ? 'Pro'
        : isTrialExpiredUser
          ? 'Trial 7d Expirado'
          : role === 'user'
            ? `Trial Grátis (${trialDaysLeft}d restante${trialDaysLeft === 1 ? '' : 's'})`
            : 'Gratuito';

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Configurações</h1>

      {role !== 'user' && (
        <button
          type="button"
          onClick={onOpenAdminPanel}
          className="w-full flex items-center justify-between rounded-3xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 p-4 sm:p-5 text-left hover:from-amber-100/70 hover:to-orange-100/70 transition"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white">
              {role === 'superadmin' ? (
                <Crown className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900">
                {role === 'superadmin' ? 'Painel SuperAdmin' : 'Painel Administrador'}
              </div>
              <div className="text-xs text-slate-600 truncate">
                {role === 'superadmin'
                  ? 'Controlar clientes, administradores, planos e marca do App'
                  : 'Gerenciar contas de clientes e licenças'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-amber-700 shrink-0" />
        </button>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Account & Cloud Sync Card */}
        <section className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-4">
          {user ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Usuário'}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#e6faf6] text-[#14b898]">
                      <UserIcon className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold text-slate-900">
                      {user.displayName || 'Minha Conta'}
                    </div>
                    <div className="truncate text-sm text-slate-500">{user.email}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      Plano: <strong className="text-slate-700">{planLabel}</strong> ·{' '}
                      <strong
                        className={
                          accountStatus === 'active' && !isTrialExpiredUser
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }
                      >
                        {accountStatus === 'suspended'
                          ? 'Desativado'
                          : isTrialExpiredUser
                            ? 'Expirado'
                            : 'Ativo'}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-800">Status da sincronização</span>
                  <Cloud
                    className={`h-4 w-4 ${
                      isOnline ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                </div>
                <div className="text-xs text-slate-500">
                  {settings.lastSyncAt
                    ? `Última sync: ${formatSyncTimestamp(settings.lastSyncAt)}`
                    : 'Ainda não sincronizado com a nuvem'}
                </div>
                {pendingCount > 0 ? (
                  <div className="text-xs font-semibold text-amber-600 tabular-nums">
                    {pendingCount} registro(s) pendente(s)
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-emerald-600">
                    Todos os registros estão sincronizados
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onPushSync}
                  disabled={isSyncing || !isOnline}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-3 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition min-h-[46px] disabled:opacity-50"
                >
                  {isSyncing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>Enviar</span>
                </button>

                <button
                  type="button"
                  onClick={onPullSync}
                  disabled={isSyncing || !isOnline}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-3 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition min-h-[46px] disabled:opacity-50"
                >
                  {isSyncing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CloudDownload className="h-4 w-4" />
                  )}
                  <span>Baixar</span>
                </button>
              </div>

              {syncMessage && (
                <p className="text-center text-xs font-medium text-teal-700">{syncMessage}</p>
              )}

              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors min-h-[44px]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sair da conta</span>
              </button>
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#e6faf6] text-[#14b898]">
                  <Cloud className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-base font-bold text-slate-900">Sincronize na nuvem</div>
                  <div className="text-xs text-slate-500">
                    Seus dados já funcionam offline no celular. Entre com o Google para salvar backup.
                  </div>
                </div>
              </div>

              {pendingCount > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200/70 px-3.5 py-2.5 text-xs font-semibold text-amber-700 tabular-nums">
                  {pendingCount} registro(s) salvo(s) apenas neste aparelho
                </div>
              )}

              {authError && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 space-y-2">
                  <p className="text-xs font-medium text-rose-700 break-words">{authError}</p>
                  <button
                    type="button"
                    onClick={handleRedirectSignIn}
                    disabled={authLoading}
                    className="text-xs font-bold text-rose-800 underline hover:text-rose-900"
                  >
                    Tentar login alternativo (redirecionamento)
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleSignIn}
                disabled={authLoading}
                className="w-full flex items-center justify-center gap-2.5 rounded-2xl bg-slate-900 py-3.5 px-4 text-sm font-bold text-white hover:bg-slate-800 active:scale-[0.99] transition min-h-[48px] disabled:opacity-60"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                <span>{authLoading ? 'Conectando...' : 'Entrar com Google'}</span>
              </button>
            </div>
          )}
        </section>

        {/* Secondary Cards Column */}
        <div className="space-y-3.5">
          {/* Suporte */}
          <div className="rounded-3xl bg-white p-3.5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              className="w-full flex items-center justify-center gap-2 rounded-2xl border border-slate-200 py-3 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition min-h-[46px]"
            >
              <MessageCircle className="h-4 w-4 text-emerald-600" />
              <span>Suporte</span>
            </button>
          </div>

          {/* App Instalado / Instalar App (PWA) */}
          {isInstalled ? (
            <div className="flex items-center gap-3.5 rounded-3xl border border-emerald-200/90 bg-emerald-50/40 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-emerald-700">App Instalado!</div>
                <div className="text-xs text-slate-500">Você está usando o app instalado</div>
              </div>
            </div>
          ) : isInstallable ? (
            <div className="flex items-center justify-between gap-3 rounded-3xl border border-teal-200 bg-teal-50/50 p-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e2f7f2] text-[#14b898]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900">Instalar no celular</div>
                  <div className="text-xs text-slate-500">Use rápido e offline na tela inicial</div>
                </div>
              </div>
              <button
                type="button"
                onClick={install}
                className="shrink-0 rounded-2xl bg-[#14b898] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0f9f83] transition min-h-[40px]"
              >
                Instalar
              </button>
            </div>
          ) : isIOS ? (
            <div className="flex items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">Instalar no iPhone</div>
                  <div className="text-xs text-slate-500">Adicione à tela inicial do Safari</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="shrink-0 rounded-2xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[40px]"
              >
                Como instalar
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3.5 rounded-3xl border border-slate-200/70 bg-white p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e6faf6] text-[#14b898]">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">Banco Local no Celular Ativo</div>
                <div className="text-xs text-slate-500">
                  Dados salvos no navegador e disponíveis mesmo offline
                </div>
              </div>
            </div>
          )}

          {/* Meu Negócio */}
          <div className="rounded-3xl bg-white border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setBusinessInput(settings.businessName);
                setShowBusinessForm((prev) => !prev);
              }}
              className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50/60 transition-colors min-h-[64px]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e6faf6] text-[#14b898]">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-base font-bold text-slate-900">Meu Negócio</div>
                  <div className="text-xs text-slate-500">{settings.businessName}</div>
                </div>
              </div>
              <ChevronDown
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  showBusinessForm ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showBusinessForm && (
              <div className="border-t border-slate-100 p-4 space-y-4">
                <form onSubmit={handleSaveBusiness} className="space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Nome do negócio
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={businessInput}
                      onChange={(e) => setBusinessInput(e.target.value)}
                      placeholder="Ex: Superlimpo"
                      className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none min-h-[44px]"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#14b898] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0f9f83] min-h-[44px]"
                    >
                      Salvar
                    </button>
                  </div>
                </form>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[40px]"
                  >
                    <Download className="h-4 w-4" />
                    Exportar CSV
                  </button>

                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 min-h-[40px]"
                    >
                      <Trash2 className="h-4 w-4" />
                      Limpar dados locais
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearLocalData();
                        setConfirmClear(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 min-h-[40px]"
                    >
                      Confirmar limpeza local
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Support Modal */}
      {showSupportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSupportModal(false);
          }}
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-[#14b898]" />
                <h3 className="text-lg font-bold text-slate-900">Ajuda e Suporte — {appConfig.appName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm text-slate-600">
              <p>
                <strong>Como funciona o banco no celular?</strong> Todas as vendas, despesas, Pix e
                produtos são gravados instantaneamente no IndexedDB do seu aparelho, mesmo sem
                internet.
              </p>
              <p>
                <strong>Como sincronizar?</strong> Conecte sua conta Google e use os botões{' '}
                <strong>Enviar</strong> e <strong>Baixar</strong> para manter seus dados salvos na
                nuvem e acessar de outros dispositivos.
              </p>
              {appConfig.supportContact && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-700">
                  <strong>Contato de atendimento:</strong> {appConfig.supportContact}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowSupportModal(false)}
              className="w-full rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800 min-h-[44px]"
            >
              Entendi
            </button>
          </div>
        </div>
      )}

      {/* iOS Install Guide Modal */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIOSGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl space-y-3">
            <h3 className="text-lg font-bold text-slate-900">Instalar no iPhone / iPad</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
              <br />
              2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full rounded-2xl bg-slate-100 py-3 text-sm font-bold text-slate-800 hover:bg-slate-200 min-h-[44px]"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
