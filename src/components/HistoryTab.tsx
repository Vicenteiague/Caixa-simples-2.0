import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
} from 'lucide-react';
import { formatBRL, formatDayHeader, formatTime } from '../lib/formatters';
import type { Transaction } from '../types/finance';

type HistoryFilter = 'all' | 'sales' | 'expenses' | 'pix';

interface HistoryTabProps {
  transactions: Transaction[];
  pendingCount: number;
  onOpenSaleModal: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  transactions,
  pendingCount,
  onOpenSaleModal,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filter === 'sales' && tx.type !== 'sale') return false;
      if (filter === 'expenses' && tx.type !== 'expense') return false;
      if (filter === 'pix' && tx.type !== 'pix_in' && tx.type !== 'pix_out') return false;
      if (!q) return true;
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.description.toLowerCase().includes(q) ||
        (tx.productName && tx.productName.toLowerCase().includes(q))
      );
    });
  }, [transactions, filter, searchQuery]);

  const groupedByDay = useMemo(() => {
    const groups: { label: string; items: Transaction[] }[] = [];
    const map = new Map<string, Transaction[]>();

    for (const tx of filtered) {
      const label = formatDayHeader(tx.occurredAt);
      const list = map.get(label) || [];
      list.push(tx);
      map.set(label, list);
    }

    for (const [label, items] of map.entries()) {
      groups.push({ label, items });
    }
    return groups;
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Histórico</h1>
        {filter === 'sales' && (
          <button
            type="button"
            onClick={onOpenSaleModal}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#22c55e] px-3.5 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#16a34a] active:scale-[0.98] transition min-h-[40px]"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Venda</span>
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar..."
          className="w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#14b898] focus:outline-none min-h-[48px]"
        />
      </div>

      {/* Filter Segmented Bar */}
      <div className="rounded-2xl bg-slate-200/70 p-1 grid grid-cols-4 gap-1">
        {(
          [
            { id: 'all', label: 'Tudo' },
            { id: 'sales', label: 'Vendas' },
            { id: 'expenses', label: 'Despesas' },
            { id: 'pix', label: 'Pix' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition-all min-h-[40px] whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Grouped Transactions */}
      {groupedByDay.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 border border-slate-200/70 text-center">
          <p className="text-sm font-medium text-slate-500">Nenhuma movimentação encontrada</p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDay.map((group) => (
            <div key={group.label} className="space-y-2">
              <h2 className="text-xs font-semibold text-slate-500 px-1">{group.label}</h2>
              <div className="space-y-2.5">
                {group.items.map((tx) => {
                  const isIncoming = tx.type === 'sale' || tx.type === 'pix_in';
                  const isPix = tx.type === 'pix_in' || tx.type === 'pix_out';
                  const isConfirming = confirmDeleteId === tx.id;

                  return (
                    <div
                      key={tx.id}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-3xl bg-white p-3.5 sm:px-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex items-center justify-between gap-3 min-w-0 flex-1">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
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
                            <div className="truncate text-sm sm:text-base font-bold text-slate-900">
                              {tx.title}
                            </div>
                            <div className="truncate text-xs text-slate-500 tabular-nums">
                              {formatTime(tx.occurredAt)}
                              {tx.description ? ` • ${tx.description}` : ''}
                              {tx.quantity && tx.quantity > 1 ? ` (${tx.quantity}x)` : ''}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 text-sm sm:text-base font-bold tabular-nums ${
                            isIncoming ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {isIncoming ? '+' : '-'}
                          {formatBRL(tx.amount)}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5 sm:border-t-0 sm:pt-0 shrink-0">
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors min-h-[38px]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteTransaction(tx.id);
                                setConfirmDeleteId(null);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 transition-colors min-h-[38px]"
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
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:border-teal-200 hover:text-teal-700 transition-colors min-h-[38px]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              aria-label={`Apagar ${tx.title}`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 transition-colors min-h-[38px]"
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
            </div>
          ))}
        </div>
      )}

      {pendingCount > 0 && (
        <div className="flex items-center justify-center gap-2 pt-2 text-xs font-medium text-slate-500">
          <Clock className="h-3.5 w-3.5 text-amber-500" />
          <span>Alguns registros aguardam sincronização</span>
        </div>
      )}
    </div>
  );
};
