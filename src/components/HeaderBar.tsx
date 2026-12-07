import React from 'react';
import { Cloud, CloudOff, Crown, Loader2, ShieldCheck } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { UserRole } from '../types/finance';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderBarProps {
  businessName: string;
  appName: string;
  pendingCount: number;
  isOnline: boolean;
  isSignedIn: boolean;
  isSyncing: boolean;
  role: UserRole;
  onSyncClick: () => void;
  onPendingClick: () => void;
  onAdminClick: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  businessName,
  appName,
  pendingCount,
  isOnline,
  isSignedIn,
  isSyncing,
  role,
  onSyncClick,
  onPendingClick,
  onAdminClick,
}) => {
  const { isInstalled } = usePWAInstall();
  const initial = (businessName.trim().charAt(0) || 'M').toUpperCase();

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80 lg:hidden">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between px-3 sm:px-4 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1cc8a4] text-sm font-bold text-white shadow-xs">
            {initial}
          </div>
          <span className="truncate text-sm sm:text-base font-semibold text-slate-900">
            {businessName || 'Meu Negócio'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton variant="header" appName={appName} />

          {role !== 'user' && (
            <button
              type="button"
              onClick={onAdminClick}
              title={role === 'superadmin' ? 'Painel SuperAdmin' : 'Painel Admin'}
              className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors min-h-[32px] whitespace-nowrap shrink-0"
            >
              {role === 'superadmin' ? (
                <Crown className="h-3.5 w-3.5 text-amber-600" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
              )}
              <span className="hidden sm:inline">
                {role === 'superadmin' ? 'SuperAdmin' : 'Admin'}
              </span>
            </button>
          )}

          {pendingCount > 0 && (
            <button
              type="button"
              onClick={onPendingClick}
              title="Registros aguardando sincronização"
              className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/80 px-2 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition-colors min-h-[32px] whitespace-nowrap shrink-0 tabular-nums"
            >
              <CloudOff className="h-3.5 w-3.5" />
              <span>{pendingCount}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSyncClick}
            disabled={isSyncing}
            title={
              isSyncing
                ? 'Sincronizando'
                : !isOnline
                  ? 'Offline'
                  : isSignedIn
                    ? pendingCount === 0
                      ? 'Sincronizado'
                      : 'Sincronizar'
                    : 'Local'
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors min-h-[32px] whitespace-nowrap shrink-0 ${
              !isOnline
                ? 'bg-slate-100 text-slate-600 border border-slate-200'
                : isSignedIn
                  ? pendingCount === 0
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70 hover:bg-emerald-100'
                    : 'bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100'
                  : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200/70'
            }`}
          >
            {isSyncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isOnline ? (
              <Cloud className="h-3.5 w-3.5" />
            ) : (
              <CloudOff className="h-3.5 w-3.5" />
            )}
            <span className={isInstalled ? 'inline' : 'hidden sm:inline'}>
              {isSyncing
                ? 'Sincronizando'
                : !isOnline
                  ? 'Offline'
                  : isSignedIn
                    ? pendingCount === 0
                      ? 'Sincronizado'
                      : 'Sincronizar'
                    : 'Local'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
