import React from 'react';
import {
  BarChart2,
  Cloud,
  CloudOff,
  Crown,
  History,
  Home,
  Loader2,
  Package,
  QrCode,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import type { TabId, UserRole } from '../types/finance';
import { PWAInstallButton } from './PWAInstallButton';

interface BottomNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  businessName: string;
  appName: string;
  role: UserRole;
  pendingCount: number;
  isOnline: boolean;
  isSignedIn: boolean;
  isSyncing: boolean;
  onSyncClick: () => void;
}

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'pix', label: 'Pix', icon: QrCode },
  { id: 'produtos', label: 'Produtos', icon: Package },
  { id: 'relatorios', label: 'Relatórios', icon: BarChart2 },
  { id: 'historico', label: 'Histórico', icon: History },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onTabChange,
  businessName,
  appName,
  role,
  pendingCount,
  isOnline,
  isSignedIn,
  isSyncing,
  onSyncClick,
}) => {
  const initial = (businessName.trim().charAt(0) || 'M').toUpperCase();

  return (
    <>
      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-safe lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-6 items-center h-16 px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className="flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 transition-colors"
              >
                <span
                  className={`flex h-8 w-10 items-center justify-center rounded-xl transition-colors ${
                    isActive
                      ? 'bg-[#e2f7f2] text-[#14b898]'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  className={`text-[10px] leading-tight whitespace-nowrap ${
                    isActive ? 'font-semibold text-[#14b898]' : 'font-medium text-slate-500'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 bg-white border-r border-slate-200/80 z-30">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-100">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1cc8a4] text-base font-bold text-white">
            {initial}
          </div>
          <div className="min-w-0">
            <div className="truncate text-base font-bold text-slate-900">
              {businessName || 'Meu Negócio'}
            </div>
            <div className="text-xs text-slate-500 truncate">{appName}</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-[#e2f7f2] text-[#0f9f83] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}

          {role !== 'user' && (
            <div className="pt-3 mt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onTabChange('admin')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors min-h-[44px] ${
                  activeTab === 'admin'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'text-amber-700 hover:bg-amber-50/70'
                }`}
              >
                {role === 'superadmin' ? (
                  <Crown className="h-5 w-5 shrink-0 text-amber-600" />
                ) : (
                  <ShieldCheck className="h-5 w-5 shrink-0 text-amber-600" />
                )}
                <span className="whitespace-nowrap">
                  {role === 'superadmin' ? 'Painel SuperAdmin' : 'Painel Admin'}
                </span>
              </button>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2.5">
          <PWAInstallButton variant="sidebar" appName={appName} />

          {pendingCount > 0 && (
            <div className="flex items-center justify-between text-xs text-amber-700 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-2">
              <span className="font-medium">Pendentes locais</span>
              <span className="font-bold tabular-nums">{pendingCount}</span>
            </div>
          )}
          <button
            type="button"
            onClick={onSyncClick}
            disabled={isSyncing}
            className={`w-full flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors min-h-[40px] ${
              !isOnline
                ? 'bg-slate-100 text-slate-600'
                : isSignedIn
                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {isSyncing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isOnline ? (
              <Cloud className="h-4 w-4" />
            ) : (
              <CloudOff className="h-4 w-4" />
            )}
            <span>
              {isSyncing
                ? 'Sincronizando...'
                : !isOnline
                  ? 'Modo Offline (Celular)'
                  : isSignedIn
                    ? pendingCount === 0
                      ? 'Sincronizado'
                      : 'Sincronizar agora'
                    : 'Banco Local Ativo'}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
};
