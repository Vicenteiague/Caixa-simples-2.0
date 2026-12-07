import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ChevronRight,
  Minus,
  Pencil,
  Plus,
  QrCode,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatBRL, formatShortDate, isSameLocalDay } from '../lib/formatters';
import type { Transaction, TransactionType } from '../types/finance';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeTabProps {
  firstName: string;
  appName: string;
  transactions: Transaction[];
  onOpenModal: (mode: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
  onGoToHistory: () => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  firstName,
  appName,
  transactions,
  onOpenModal,
  onEditTransaction,
  onDeleteTransaction,
  onGoToHistory,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const now = Date.now();
  const todayTransactions = transactions.filter((tx) => isSameLocalDay(tx.occurredAt, now));

  const salesToday = todayTransactions
    .filter((tx) => tx.type === 'sale' || tx.type === 'pix_in')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const expensesToday = todayTransactions
    .filter((tx) => tx.type === 'expense' || tx.type === 'pix_out')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const cogsToday = todayTransactions
    .filter((tx) => tx.type === 'sale')
    .reduce((sum, tx) => sum + (tx.unitCost ?? 0) * (tx.quantity ?? 1), 0);

  const profitToday = salesToday - cogsToday - expensesToday;

  const totalBalance = transactions.reduce((acc, tx) => {
    if (tx.type === 'sale' || tx.type === 'pix_in') return acc + tx.amount;
    return acc - tx.amount;
  }, 0);

  const recentTransactions = transactions.slice(0, 5);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 truncate">
            Olá, {firstName || 'Empreendedor'}! 👋
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">Veja como está seu caixa hoje</p>
        </div>

        <PWAInstallButton variant="inline" appName={appName} />
      </div>

      {/* 2x2 Mobile / 4-col Desktop KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <ArrowUpCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 truncate">Vendas Hoje</div>
            <div className="mt-0.5 text-base font-bold text-emerald-600 tabular-nums truncate">
              {formatBRL(salesToday)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <ArrowDownCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 truncate">Despesas Hoje</div>
            <div className="mt-0.5 text-base font-bold text-rose-600 tabular-nums truncate">
              {formatBRL(expensesToday)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e6faf6] text-[#14b898]">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 truncate">Lucro do Dia</div>
            <div
              className={`mt-0.5 text-base font-bold tabular-nums truncate ${
                profitToday >= 0 ? 'text-[#14b898]' : 'text-rose-600'
              }`}
            >
              {formatBRL(profitToday)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-800">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 truncate">Saldo Total</div>
            <div
              className={`mt-0.5 text-base font-bold tabular-nums truncate ${
                totalBalance >= 0 ? 'text-slate-900' : 'text-rose-600'
              }`}
            >
              {formatBRL(totalBalance)}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onOpenModal('sale')}
          className="flex items-center justify-center gap-2 rounded-2xl bg-[#eaf9f0] border border-emerald-200/80 py-3.5 px-4 text-sm font-bold text-emerald-700 hover:bg-emerald-100/80 active:scale-[0.98] transition min-h-[54px]"
        >
          <Plus className="h-5 w-5" />
          <span>Venda</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('expense')}
          className="flex items-center justify-center gap-2 rounded-2xl bg-[#fef1f1] border border-rose-200/80 py-3.5 px-4 text-sm font-bold text-rose-700 hover:bg-rose-100/80 active:scale-[0.98] transition min-h-[54px]"
        >
          <Minus className="h-5 w-5" />
          <span>Despesa</span>
        </button>
      </div>

      {/* Recentes */}
      <section className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900">Recentes</h2>
          <button
            type="button"
            onClick={onGoToHistory}
            className="inline-flex items-center gap-0.5 text-sm font-semibold text-[#14b898] hover:text-[#0f9f83] transition-colors min-h-[36px] px-1"
          >
            <span>Ver tudo</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-slate-500">Nenhuma movimentação registrada ainda</p>
            <p className="mt-1 text-xs text-slate-400">
              Toque em + Venda ou − Despesa para começar seu caixa.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentTransactions.map((tx) => {
              const isIncoming = tx.type === 'sale' || tx.type === 'pix_in';
              const isPix = tx.type === 'pix_in' || tx.type === 'pix_out';
              const isConfirming = confirmDeleteId === tx.id;

              return (
                <div key={tx.id} className="py-3 first:pt-1 last:pb-1 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                          isPix
                            ? 'bg-blue-50 text-blue-600'
                            : isIncoming
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-rose-50 text-rose-600'
                        }`}
                      >
                        {isPix ? (
                          <QrCode className="h-5 w-5" />
                        ) : isIncoming ? (
                          <ArrowUpCircle className="h-5 w-5" />
                        ) : (
                          <ArrowDownCircle className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900">{tx.title}</div>
                        <div className="truncate text-xs text-slate-500">
                          {formatShortDate(tx.occurredAt)}
                          {tx.description ? ` • ${tx.description}` : ''}
                          {tx.quantity && tx.quantity > 1 ? ` (${tx.quantity}x)` : ''}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`shrink-0 text-sm font-bold tabular-nums ${
                        isIncoming ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isIncoming ? '+' : '-'}
                      {formatBRL(tx.amount)}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 min-h-[34px]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteTransaction(tx.id);
                            setConfirmDeleteId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 min-h-[34px]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Confirmar</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onEditTransaction(tx);
                          }}
                          aria-label={`Editar ${tx.title}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:border-teal-200 hover:text-teal-700 transition-colors min-h-[34px]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tx.id)}
                          aria-label={`Apagar ${tx.title}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200/80 bg-rose-50/70 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 transition-colors min-h-[34px]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Apagar</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
