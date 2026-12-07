import React, { useMemo, useState } from 'react';
import { Calendar, Package, Percent, TrendingUp, Trophy } from 'lucide-react';
import { endOfLocalDay, formatBRL, startOfLocalDay } from '../lib/formatters';
import type { Transaction } from '../types/finance';

type PeriodFilter = 'day' | 'week' | 'month' | 'custom';

interface ReportsTabProps {
  transactions: Transaction[];
}

export const ReportsTab: React.FC<ReportsTabProps> = ({ transactions }) => {
  const [period, setPeriod] = useState<PeriodFilter>('day');
  const todayStr = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    let startMs = startOfLocalDay(now.getTime());
    let endMs = endOfLocalDay(now.getTime());

    if (period === 'week') {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 6);
      startMs = startOfLocalDay(weekAgo.getTime());
    } else if (period === 'month') {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      startMs = startOfLocalDay(monthStart.getTime());
    } else if (period === 'custom') {
      const parsedStart = startDate ? new Date(`${startDate}T00:00:00`).getTime() : startMs;
      const parsedEnd = endDate ? new Date(`${endDate}T23:59:59`).getTime() : endMs;
      startMs = Number.isFinite(parsedStart) ? parsedStart : startMs;
      endMs = Number.isFinite(parsedEnd) ? parsedEnd : endMs;
    }

    return transactions.filter((tx) => tx.occurredAt >= startMs && tx.occurredAt <= endMs);
  }, [transactions, period, startDate, endDate]);

  const stats = useMemo(() => {
    let sales = 0;
    let expenses = 0;
    let cogs = 0;

    const productMap = new Map<
      string,
      { name: string; quantity: number; sales: number; cost: number }
    >();

    for (const tx of filteredTransactions) {
      if (tx.type === 'sale' || tx.type === 'pix_in') {
        sales += tx.amount;
      } else {
        expenses += tx.amount;
      }

      if (tx.type === 'sale') {
        const qty = tx.quantity ?? 1;
        const unitCost = tx.unitCost ?? 0;
        const txCost = unitCost * qty;
        cogs += txCost;

        if (tx.productName) {
          const key = tx.productId || tx.productName;
          const prev = productMap.get(key) || {
            name: tx.productName,
            quantity: 0,
            sales: 0,
            cost: 0,
          };
          prev.quantity += qty;
          prev.sales += tx.amount;
          prev.cost += txCost;
          productMap.set(key, prev);
        }
      }
    }

    const soldProducts = Array.from(productMap.values()).sort((a, b) => b.quantity - a.quantity);
    const bestSeller = soldProducts[0] || null;
    const profit = sales - cogs - expenses;
    const profitPercent = sales > 0 ? (profit / sales) * 100 : 0;

    return { sales, expenses, cogs, profit, profitPercent, soldProducts, bestSeller };
  }, [filteredTransactions]);

  const profitLabel =
    period === 'day'
      ? 'Lucro Hoje'
      : period === 'week'
        ? 'Lucro na Semana'
        : period === 'month'
          ? 'Lucro no Mês'
          : 'Lucro no Período';

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Relatórios</h1>

      {/* Period Filter */}
      <div className="rounded-2xl bg-slate-200/70 p-1 grid grid-cols-4 gap-1">
        {(
          [
            { id: 'day', label: 'Dia' },
            { id: 'week', label: 'Semana' },
            { id: 'month', label: 'Mês' },
            { id: 'custom', label: 'Período' },
          ] as const
        ).map((tab) => {
          const active = period === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition-all min-h-[40px] whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.id === 'custom' && <Calendar className="h-3.5 w-3.5 shrink-0" />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {period === 'custom' && (
        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white p-3.5 border border-slate-200/70">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">De</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Até</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#14b898] focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Profit Highlight Banner (R$ and %) */}
      <div
        className={`rounded-3xl p-5 sm:p-6 text-white shadow-sm ${
          stats.profit >= 0
            ? 'bg-gradient-to-r from-[#22c55e] to-[#16a34a]'
            : 'bg-gradient-to-r from-rose-500 to-rose-600'
        }`}
      >
        <div className="text-sm font-semibold text-white/90">{profitLabel}</div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
          <div className="rounded-2xl bg-white/10 px-4 py-3 flex flex-col justify-center">
            <div className="text-xs font-medium text-white/85">Lucro em Reais (R$)</div>
            <div className="mt-1 flex items-center gap-2">
              <TrendingUp className="h-6 w-6 shrink-0 text-white" />
              <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                {formatBRL(stats.profit)}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/15 px-4 py-3 flex flex-col justify-center">
            <div className="text-xs font-medium text-white/85">Lucro em Porcentagem (%)</div>
            <div className="mt-1 flex items-center gap-2">
              <Percent className="h-6 w-6 shrink-0 text-white" />
              <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                {stats.profitPercent.toFixed(1).replace('.', ',')}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Vendas vs Despesas */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="text-xs sm:text-sm font-medium text-slate-500">Vendas</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold text-emerald-600 tabular-nums">
            {formatBRL(stats.sales)}
          </div>
        </div>

        <div className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="text-xs sm:text-sm font-medium text-slate-500">Despesas</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold text-rose-600 tabular-nums">
            {formatBRL(stats.expenses)}
          </div>
        </div>
      </div>

      {/* Mais Vendido & Produtos Vendidos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <Trophy className="h-4 w-4 text-[#14b898]" />
            <span>Mais vendido</span>
          </div>

          {stats.bestSeller ? (
            <div className="mt-3">
              <div className="text-lg font-bold text-slate-900">{stats.bestSeller.name}</div>
              <div className="mt-0.5 text-sm text-slate-500 tabular-nums">
                {stats.bestSeller.quantity}{' '}
                {stats.bestSeller.quantity === 1 ? 'unidade vendida' : 'unidades vendidas'}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-400">
              Nenhuma venda de produto registrada neste período.
            </p>
          )}
        </section>

        <section className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2 mb-3">
            <Package className="h-5 w-5 text-[#14b898]" />
            <h2 className="text-base font-bold text-slate-900">Produtos Vendidos</h2>
          </div>

          {stats.soldProducts.length === 0 ? (
            <p className="text-sm text-slate-400">Sem produtos vendidos no período.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.soldProducts.map((item) => {
                const prodProfit = item.sales - item.cost;
                const margin = item.sales > 0 ? ((prodProfit / item.sales) * 100).toFixed(1) : '0.0';
                return (
                  <div key={item.name} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 truncate">{item.name}</span>
                      <span className="rounded-full bg-[#e6faf6] px-2.5 py-0.5 text-xs font-bold text-[#0f9f83] tabular-nums shrink-0">
                        {item.quantity}x
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:text-sm tabular-nums">
                      <div className="text-slate-500">
                        Vendas:{' '}
                        <span className="font-semibold text-slate-900">{formatBRL(item.sales)}</span>
                      </div>
                      <div className="text-slate-500">
                        Custo:{' '}
                        <span className="font-semibold text-slate-900">{formatBRL(item.cost)}</span>
                      </div>
                      <div className="text-emerald-600 font-semibold">
                        Lucro: {formatBRL(prodProfit)}
                      </div>
                      <div className="text-emerald-600 font-semibold">{margin}%</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
