import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { formatBRL, parseCurrencyInput } from '../lib/formatters';
import type { Product } from '../types/finance';

interface ProductsTabProps {
  products: Product[];
  onAddProduct: (name: string, costPrice: number, salePrice: number) => Promise<void>;
  onUpdateProduct: (id: string, name: string, costPrice: number, salePrice: number) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
}

export const ProductsTab: React.FC<ProductsTabProps> = ({
  products,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
}) => {
  const [name, setName] = useState('');
  const [costInput, setCostInput] = useState('');
  const [saleInput, setSaleInput] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCost, setEditCost] = useState('');
  const [editSale, setEditSale] = useState('');
  const [editError, setEditError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome do produto.');
      return;
    }

    const cost = parseCurrencyInput(costInput);
    const sale = parseCurrencyInput(saleInput);
    if (sale <= 0) {
      setError('Informe o preço de venda maior que R$ 0,00.');
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      await onAddProduct(trimmed.slice(0, 100), cost, sale);
      setName('');
      setCostInput('');
      setSaleInput('');
    } catch {
      setError('Não foi possível adicionar o produto.');
    } finally {
      setIsSaving(false);
    }
  };

  const startEdit = (p: Product) => {
    setEditingId(p.id);
    setEditName(p.name);
    setEditCost(p.costPrice.toFixed(2).replace('.', ','));
    setEditSale(p.salePrice.toFixed(2).replace('.', ','));
    setEditError('');
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      setEditError('Informe o nome do produto.');
      return;
    }
    const cost = parseCurrencyInput(editCost);
    const sale = parseCurrencyInput(editSale);
    if (sale <= 0) {
      setEditError('Informe o preço de venda maior que R$ 0,00.');
      return;
    }
    setEditError('');
    await onUpdateProduct(id, trimmed.slice(0, 100), cost, sale);
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Produtos</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Add Product Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-3"
        >
          <input
            type="text"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do produto"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#14b898] focus:bg-white focus:outline-none min-h-[46px]"
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              inputMode="decimal"
              value={costInput}
              onChange={(e) => setCostInput(e.target.value)}
              placeholder="Custo (R$)"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#14b898] focus:bg-white focus:outline-none min-h-[46px]"
            />
            <input
              type="text"
              inputMode="decimal"
              value={saleInput}
              onChange={(e) => setSaleInput(e.target.value)}
              placeholder="Venda (R$)"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#14b898] focus:bg-white focus:outline-none min-h-[46px]"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#22c9a6] py-3.5 px-4 text-sm font-bold text-white hover:bg-[#19b392] active:scale-[0.99] transition min-h-[48px] disabled:opacity-60"
          >
            <Plus className="h-5 w-5" />
            <span>{isSaving ? 'Adicionando...' : 'Adicionar produto'}</span>
          </button>
        </form>

        {/* Product List */}
        <div className="lg:col-span-7 space-y-3">
          {products.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 border border-slate-200/70 text-center">
              <p className="text-sm font-medium text-slate-500">Nenhum produto cadastrado</p>
              <p className="mt-1 text-xs text-slate-400">
                Cadastre seus produtos ao lado para calcular o lucro automaticamente nas vendas.
              </p>
            </div>
          ) : (
            products.map((product) => {
              const profit = product.salePrice - product.costPrice;
              const marginPct =
                product.salePrice > 0 ? Math.round((profit / product.salePrice) * 100) : 0;

              if (editingId === product.id) {
                return (
                  <div
                    key={product.id}
                    className="rounded-3xl bg-white p-4 sm:p-5 border-2 border-[#14b898] shadow-sm space-y-3"
                  >
                    <div className="text-xs font-bold text-[#0f9f83] uppercase tracking-wide">
                      Editar produto
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Nome do produto
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Nome do produto"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#14b898] focus:bg-white focus:outline-none min-h-[44px]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Custo (R$)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={editCost}
                          onChange={(e) => setEditCost(e.target.value)}
                          placeholder="Custo (R$)"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm tabular-nums focus:border-[#14b898] focus:bg-white focus:outline-none min-h-[44px]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Venda (R$)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={editSale}
                          onChange={(e) => setEditSale(e.target.value)}
                          placeholder="Venda (R$)"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm tabular-nums focus:border-[#14b898] focus:bg-white focus:outline-none min-h-[44px]"
                        />
                      </div>
                    </div>
                    {editError && <p className="text-xs font-medium text-rose-600">{editError}</p>}
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditError('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 min-h-[40px]"
                      >
                        <X className="h-4 w-4" />
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(product.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#14b898] px-4 py-2 text-xs font-bold text-white hover:bg-[#0f9f83] min-h-[40px]"
                      >
                        <Check className="h-4 w-4" />
                        Salvar alterações
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-3 rounded-3xl bg-white p-4 sm:px-5 border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="truncate text-base font-bold text-slate-900">{product.name}</div>
                    <div className="text-xs sm:text-sm text-slate-500 tabular-nums">
                      Custo: {formatBRL(product.costPrice)} • Venda: {formatBRL(product.salePrice)}
                    </div>
                    <div
                      className={`text-xs sm:text-sm font-semibold tabular-nums ${
                        profit >= 0 ? 'text-[#14b898]' : 'text-rose-600'
                      }`}
                    >
                      Lucro: {formatBRL(profit)} ({marginPct}%)
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(product)}
                      aria-label={`Editar ${product.name}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:border-teal-200 hover:text-teal-700 transition-colors min-h-[40px]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProduct(product.id)}
                      aria-label={`Excluir ${product.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
