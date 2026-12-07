import React, { useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Pencil, Plus, QrCode, Trash2 } from 'lucide-react';
import { formatBRL, formatShortDate, formatTime } from '../lib/formatters';
import type { Transaction, TransactionType } from '../types/finance';

interface PixTabProps {
  transactions: Transaction[];
  onOpenModal: (mode: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
}

export const PixTab: React.FC<PixTabProps> = ({
  transactions,
  onOpenModal,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const pixTransactions = transactions.filter(
    (tx) => tx.type === 'pix_in' || tx.type === 'pix_out'
  );

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pix</h1>

      <div className="flex items-center gap-3.5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <QrCode className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 leading-tight">Pix</h2>
          <p className="text-sm text-slate-500">Registre entradas e saídas via Pix</p>
        </div>
      </div>

      {/* 2 Dashed Cards */}
      <div className="grid grid-cols-2 gap-3.5">
        <div className="flex flex-col items-center justify-between rounded-3xl border-2 border-dashed border-blue-200/90 bg-white/80 p-4 sm:p-5 text-center shadow-[0_2px_10px_rgba(15,23,42,0.02)]">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100/80 text-blue-600 mb-3">
            <ArrowDownCircle className="h-7 w-7" />
          </div>
          <div className="space-y-0.5 mb-4">
            <div className="text-base font-bold text-slate-900">Pix Recebido</div>
            <div className="text-xs text-slate-500">Registrar entrada</div>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal('pix_in')}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-blue-200 bg-white px-3 py-2.5 text-sm font-semibold text-blue-600 hover:bg-blue-50 active:scale-[0.98] transition min-h-[44px]"
          >
            <Plus className="h-4 w-4" />
            <span>Adicionar</span>
          </button>
        </div>

        <div className="flex flex-col items-center justify-between rounded-3xl border-2 border-dashed border-blue-200/90 bg-white/80 p-4 sm:p-5 text-center shadow-[0_2px_10px_rgba(15,23,42,0.02)]">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100/80 text-blue-600 mb-3">
            <ArrowUpCircle className="h-7 w-7" />
          </div>
          <div className="space-y-0.5 mb-4">
            <div className="text-base font-bold text-slate-900">Pix Enviado</div>
            <div className="text-xs text-slate-500">Registrar saída</div>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal('pix_out')}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-blue-200 bg-white px-3 py-2.5 text-sm font-semibold text-blue-600 hover:bg-blue-50 active:scale-[0.98] transition min-h-[44px]"
          >
            <Plus className="h-4 w-4" />
            <span>Adicionar</span>
          </button>
        </div>
      </div>

      {/* Info Box */}
      <div className="flex items-start gap-3 rounded-3xl border border-slate-200/80 bg-blue-50/40 p-4 text-sm text-slate-600">
        <QrCode className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
        <p className="leading-relaxed">
          As transações Pix são registradas junto com seus outros movimentos. Você pode visualizá-las no{' '}
          <strong className="font-semibold text-slate-800">Histórico</strong> e nos{' '}
          <strong className="font-semibold text-slate-800">Relatórios</strong>.
        </p>
      </div>

      {pixTransactions.length > 0 && (
        <section className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Movimentações Pix recentes</h3>
          <div className="divide-y divide-slate-100">
            {pixTransactions.slice(0, 6).map((tx) => {
              const isIn = tx.type === 'pix_in';
              const isConfirming = confirmDeleteId === tx.id;
              return (
                <div key={tx.id} className="py-2.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                        {isIn ? (
                          <ArrowDownCircle className="h-4 w-4" />
                        ) : (
                          <ArrowUpCircle className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900">{tx.title}</div>
                        <div className="truncate text-xs text-slate-500">
                          {formatShortDate(tx.occurredAt)} · {formatTime(tx.occurredAt)}
                          {tx.description ? ` • ${tx.description}` : ''}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`shrink-0 text-sm font-bold tabular-nums ${
                        isIn ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isIn ? '+' : '-'}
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
        </section>
      )}
    </div>
  );
};
