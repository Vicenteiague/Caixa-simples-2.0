import React, { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { formatBRL, parseCurrencyInput } from '../lib/formatters';
import type { Product, Transaction, TransactionType } from '../types/finance';

interface TransactionModalProps {
  isOpen: boolean;
  mode: TransactionType;
  editingTransaction?: Transaction | null;
  products: Product[];
  onClose: () => void;
  onSubmit: (payload: {
    type: TransactionType;
    title: string;
    description: string;
    amount: number;
    productId?: string;
    productName?: string;
    quantity?: number;
    unitCost?: number;
    unitPrice?: number;
  }) => Promise<void>;
}

const DEFAULT_DESCRIPTIONS = new Set([
  'Venda avulsa',
  'Saída de caixa',
  'Entrada via Pix',
  'Saída via Pix',
]);

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  mode,
  editingTransaction = null,
  products,
  onClose,
  onSubmit,
}) => {
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [amountInput, setAmountInput] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTransaction) {
      const matchedProduct = editingTransaction.productId
        ? products.find((p) => p.id === editingTransaction.productId)
        : undefined;
      setSelectedProductId(matchedProduct ? matchedProduct.id : '');
      setQuantity(matchedProduct ? editingTransaction.quantity ?? 1 : 1);
      setAmountInput(editingTransaction.amount.toFixed(2).replace('.', ','));

      const rawDesc = editingTransaction.description || '';
      const shouldClearDesc =
        DEFAULT_DESCRIPTIONS.has(rawDesc) ||
        (matchedProduct && rawDesc === editingTransaction.productName);
      setDescription(shouldClearDesc ? '' : rawDesc);
    } else {
      setSelectedProductId('');
      setQuantity(1);
      setAmountInput('');
      setDescription('');
    }
    setError('');
    setIsSaving(false);
  }, [isOpen, mode, editingTransaction, products]);

  if (!isOpen) return null;

  const selectedProduct = products.find((p) => p.id === selectedProductId);

  const handleSelectProduct = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find((p) => p.id === prodId);
    if (prod) {
      const total = prod.salePrice * quantity;
      setAmountInput(total.toFixed(2).replace('.', ','));
    } else {
      setAmountInput('');
    }
  };

  const handleQuantityChange = (delta: number) => {
    const nextQty = Math.max(1, quantity + delta);
    setQuantity(nextQty);
    if (selectedProduct) {
      const total = selectedProduct.salePrice * nextQty;
      setAmountInput(total.toFixed(2).replace('.', ','));
    }
  };

  const modalTitle = editingTransaction
    ? mode === 'sale'
      ? 'Editar Venda'
      : mode === 'expense'
        ? 'Editar Despesa'
        : mode === 'pix_in'
          ? 'Editar Pix Recebido'
          : 'Editar Pix Enviado'
    : mode === 'sale'
      ? 'Nova Venda'
      : mode === 'expense'
        ? 'Nova Despesa'
        : mode === 'pix_in'
          ? 'Pix Recebido'
          : 'Pix Enviado';

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseCurrencyInput(amountInput);
    if (parsedAmount <= 0) {
      setError('Informe um valor maior que R$ 0,00.');
      return;
    }

    setIsSaving(true);
    setError('');

    try {
      if (mode === 'sale') {
        const title = selectedProduct ? 'Produto' : description.trim() || 'Venda';
        await onSubmit({
          type: 'sale',
          title,
          description: selectedProduct
            ? description.trim() || selectedProduct.name
            : description.trim() || 'Venda avulsa',
          amount: parsedAmount,
          productId: selectedProduct?.id,
          productName: selectedProduct?.name,
          quantity: selectedProduct ? quantity : undefined,
          unitCost: selectedProduct?.costPrice,
          unitPrice: selectedProduct?.salePrice,
        });
      } else if (mode === 'expense') {
        await onSubmit({
          type: 'expense',
          title: description.trim() || 'Despesa',
          description: description.trim() || 'Saída de caixa',
          amount: parsedAmount,
        });
      } else if (mode === 'pix_in') {
        await onSubmit({
          type: 'pix_in',
          title: 'Pix Recebido',
          description: description.trim() || 'Entrada via Pix',
          amount: parsedAmount,
        });
      } else {
        await onSubmit({
          type: 'pix_out',
          title: 'Pix Enviado',
          description: description.trim() || 'Saída via Pix',
          amount: parsedAmount,
        });
      }
      onClose();
    } catch {
      setError('Não foi possível salvar o registro.');
    } finally {
      setIsSaving(false);
    }
  };

  const buttonColor =
    mode === 'sale'
      ? 'bg-emerald-600 hover:bg-emerald-700'
      : mode === 'expense'
        ? 'bg-rose-600 hover:bg-rose-700'
        : 'bg-blue-600 hover:bg-blue-700';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 pb-7 shadow-2xl border border-slate-200/80 max-h-[90vh] overflow-y-auto">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">{modalTitle}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          {mode === 'sale' && products.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Selecionar produto (opcional)
              </label>
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pb-1">
                <button
                  type="button"
                  onClick={() => handleSelectProduct('')}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold border transition-colors min-h-[38px] ${
                    selectedProductId === ''
                      ? 'bg-[#e2f7f2] border-[#14b898] text-[#0f9f83]'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Venda avulsa
                </button>
                {products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProduct(p.id)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold border transition-colors min-h-[38px] ${
                      selectedProductId === p.id
                        ? 'bg-[#e2f7f2] border-[#14b898] text-[#0f9f83]'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {p.name} · {formatBRL(p.salePrice)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'sale' && selectedProduct && (
            <div className="flex items-center justify-between rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">{selectedProduct.name}</div>
                <div className="text-xs text-slate-500 tabular-nums">
                  Unitário: {formatBRL(selectedProduct.salePrice)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleQuantityChange(-1)}
                  aria-label="Diminuir quantidade"
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 active:scale-95 transition"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-base font-bold text-slate-900 tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => handleQuantityChange(1)}
                  aria-label="Aumentar quantidade"
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 active:scale-95 transition"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Valor (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0,00"
              autoFocus
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-xl font-bold text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#14b898] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              {mode === 'expense'
                ? 'Descrição da despesa'
                : mode === 'pix_in'
                  ? 'Pagador ou observação (opcional)'
                  : mode === 'pix_out'
                    ? 'Destinatário ou observação (opcional)'
                    : 'Observação (opcional)'}
            </label>
            <input
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                mode === 'sale'
                  ? selectedProduct
                    ? selectedProduct.name
                    : 'Ex: Venda balcão'
                  : mode === 'expense'
                    ? 'Ex: Embalagens, frete, energia...'
                    : mode === 'pix_in'
                      ? 'Ex: Cliente Maria'
                      : 'Ex: Fornecedor'
              }
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#14b898] focus:bg-white focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={isSaving}
            className={`w-full rounded-2xl py-3.5 text-sm font-bold text-white shadow-sm transition active:scale-[0.99] min-h-[48px] disabled:opacity-60 ${buttonColor}`}
          >
            {isSaving
              ? 'Salvando...'
              : editingTransaction
                ? 'Salvar Alterações'
                : `Confirmar ${modalTitle}`}
          </button>
        </form>
      </div>
    </div>
  );
};
