import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Check,
  ChevronDown,
  CreditCard,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Smartphone,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { formatBRL, parseCurrencyInput } from '../lib/formatters';
import type {
  PaymentMethod,
  Product,
  SaleCategory,
  Transaction,
  TransactionType,
} from '../types/finance';

export interface TransactionSubmitPayload {
  type: TransactionType;
  title: string;
  description: string;
  amount: number;
  category?: SaleCategory;
  paymentMethod?: PaymentMethod;
  productId?: string;
  productName?: string;
  quantity?: number;
  unitCost?: number;
  unitPrice?: number;
}

interface TransactionModalProps {
  isOpen: boolean;
  mode: TransactionType;
  editingTransaction?: Transaction | null;
  products: Product[];
  onClose: () => void;
  onSubmit: (payload: TransactionSubmitPayload | TransactionSubmitPayload[]) => Promise<void>;
}

interface SaleLineItem {
  product: Product;
  quantity: number;
}

const DEFAULT_DESCRIPTIONS = new Set([
  'Venda avulsa',
  'Saída de caixa',
  'Entrada via Pix',
  'Saída via Pix',
]);

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'cash', label: 'Dinheiro', icon: Banknote },
  { id: 'pix', label: 'Pix', icon: QrCode },
  { id: 'debit', label: 'Débito', icon: Smartphone },
  { id: 'credit', label: 'Crédito', icon: CreditCard },
];

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Dinheiro',
  pix: 'Pix',
  debit: 'Débito',
  credit: 'Crédito',
};

function formatDecimalInput(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

function stripPaymentPrefix(raw: string, paymentMethod?: PaymentMethod): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (DEFAULT_DESCRIPTIONS.has(trimmed)) return '';

  const prefixes = paymentMethod
    ? [PAYMENT_LABELS[paymentMethod]]
    : Object.values(PAYMENT_LABELS);

  for (const label of prefixes) {
    if (trimmed === label) return '';
    if (trimmed.startsWith(`${label} · `)) {
      const rest = trimmed.slice(label.length + 3).trim();
      if (rest === 'Venda avulsa' || rest === 'Serviço') return '';
      return rest;
    }
  }
  return trimmed;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  mode,
  editingTransaction = null,
  products,
  onClose,
  onSubmit,
}) => {
  const [category, setCategory] = useState<SaleCategory>('product');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [saleItems, setSaleItems] = useState<SaleLineItem[]>([]);
  const [amountInput, setAmountInput] = useState<string>('');
  const [manualAmountEdited, setManualAmountEdited] = useState(false);
  const [description, setDescription] = useState<string>('');
  const [productSearch, setProductSearch] = useState<string>('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setPickerOpen(false);
    setProductSearch('');
    setError('');
    setIsSaving(false);

    if (editingTransaction) {
      const matchedProduct = editingTransaction.productId
        ? products.find((p) => p.id === editingTransaction.productId)
        : undefined;

      setCategory(
        editingTransaction.category ||
          (editingTransaction.title === 'Serviço' && !editingTransaction.productId
            ? 'service'
            : 'product')
      );
      setPaymentMethod(editingTransaction.paymentMethod || 'cash');
      setSelectedProductId(matchedProduct ? matchedProduct.id : '');
      setQuantity(matchedProduct ? editingTransaction.quantity ?? 1 : 1);
      setSaleItems([]);
      setAmountInput(formatDecimalInput(editingTransaction.amount));
      setManualAmountEdited(true);

      const cleanedDesc = stripPaymentPrefix(
        editingTransaction.description || '',
        editingTransaction.paymentMethod
      );
      const shouldClearDesc =
        matchedProduct && cleanedDesc === editingTransaction.productName;
      setDescription(shouldClearDesc ? '' : cleanedDesc);
    } else {
      setCategory('product');
      setPaymentMethod('cash');
      setSelectedProductId('');
      setQuantity(1);
      setSaleItems([]);
      setAmountInput('');
      setManualAmountEdited(false);
      setDescription('');
    }
  }, [isOpen, mode, editingTransaction, products]);

  useEffect(() => {
    if (pickerOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [pickerOpen]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, productSearch]);

  const recalcAmountFromItems = (items: SaleLineItem[], pendingProd: Product | null, pendingQty: number) => {
    let total = items.reduce((sum, item) => sum + item.product.salePrice * item.quantity, 0);
    if (pendingProd) {
      total += pendingProd.salePrice * pendingQty;
    }
    setAmountInput(total > 0 ? formatDecimalInput(total) : '');
    setManualAmountEdited(false);
  };

  if (!isOpen) return null;

  const handleSelectProduct = (prodId: string) => {
    setSelectedProductId(prodId);
    setPickerOpen(false);
    setProductSearch('');
    const prod = products.find((p) => p.id === prodId) || null;
    if (!manualAmountEdited || prod) {
      recalcAmountFromItems(saleItems, prod, quantity);
    }
  };

  const handleQuantityChange = (delta: number) => {
    const nextQty = Math.max(1, quantity + delta);
    setQuantity(nextQty);
    if (selectedProduct) {
      recalcAmountFromItems(saleItems, selectedProduct, nextQty);
    }
  };

  const handleAddLineItem = () => {
    if (!selectedProduct) {
      setPickerOpen(true);
      return;
    }
    const existingIdx = saleItems.findIndex((item) => item.product.id === selectedProduct.id);
    let nextItems: SaleLineItem[];
    if (existingIdx >= 0) {
      nextItems = saleItems.map((item, idx) =>
        idx === existingIdx ? { ...item, quantity: item.quantity + quantity } : item
      );
    } else {
      nextItems = [...saleItems, { product: selectedProduct, quantity }];
    }
    setSaleItems(nextItems);
    setSelectedProductId('');
    setQuantity(1);
    setPickerOpen(false);
    setProductSearch('');
    recalcAmountFromItems(nextItems, null, 1);
  };

  const handleLineItemQtyChange = (productId: string, delta: number) => {
    const nextItems = saleItems.map((item) =>
      item.product.id === productId
        ? { ...item, quantity: Math.max(1, item.quantity + delta) }
        : item
    );
    setSaleItems(nextItems);
    recalcAmountFromItems(nextItems, selectedProduct, quantity);
  };

  const handleRemoveLineItem = (productId: string) => {
    const nextItems = saleItems.filter((item) => item.product.id !== productId);
    setSaleItems(nextItems);
    recalcAmountFromItems(nextItems, selectedProduct, quantity);
  };

  const handleCategoryChange = (nextCategory: SaleCategory) => {
    setCategory(nextCategory);
    if (nextCategory === 'service') {
      setPickerOpen(false);
      setSelectedProductId('');
      setSaleItems([]);
      setQuantity(1);
      if (!manualAmountEdited) {
        setAmountInput('');
      }
    }
  };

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
        const paymentLabel = PAYMENT_LABELS[paymentMethod];
        const note = description.trim();

        if (category === 'product') {
          const combinedItems: SaleLineItem[] = saleItems.map((i) => ({ ...i }));
          if (selectedProduct) {
            const idx = combinedItems.findIndex((i) => i.product.id === selectedProduct.id);
            if (idx >= 0) {
              combinedItems[idx] = {
                ...combinedItems[idx],
                quantity: combinedItems[idx].quantity + quantity,
              };
            } else {
              combinedItems.push({ product: selectedProduct, quantity });
            }
          }

          if (!editingTransaction && combinedItems.length > 1) {
            const catalogSum = combinedItems.reduce(
              (sum, i) => sum + i.product.salePrice * i.quantity,
              0
            );
            const payloads: TransactionSubmitPayload[] = [];
            let allocatedCents = 0;
            const totalCents = Math.round(parsedAmount * 100);

            combinedItems.forEach((item, index) => {
              const isLast = index === combinedItems.length - 1;
              let itemCents: number;
              if (isLast) {
                itemCents = Math.max(1, totalCents - allocatedCents);
              } else if (catalogSum > 0) {
                const ratio = (item.product.salePrice * item.quantity) / catalogSum;
                itemCents = Math.max(1, Math.round(totalCents * ratio));
                allocatedCents += itemCents;
              } else {
                itemCents = Math.max(1, Math.round(totalCents / combinedItems.length));
                allocatedCents += itemCents;
              }

              payloads.push({
                type: 'sale',
                title: item.product.name,
                description: note ? `${paymentLabel} · ${note}` : paymentLabel,
                category: 'product',
                paymentMethod,
                amount: itemCents / 100,
                productId: item.product.id,
                productName: item.product.name,
                quantity: item.quantity,
                unitCost: item.product.costPrice,
                unitPrice: item.product.salePrice,
              });
            });

            await onSubmit(payloads);
            onClose();
            return;
          }

          const singleItem = combinedItems[0];
          if (singleItem) {
            await onSubmit({
              type: 'sale',
              title: singleItem.product.name,
              description: note ? `${paymentLabel} · ${note}` : paymentLabel,
              category: 'product',
              paymentMethod,
              amount: parsedAmount,
              productId: singleItem.product.id,
              productName: singleItem.product.name,
              quantity: singleItem.quantity,
              unitCost: singleItem.product.costPrice,
              unitPrice: singleItem.product.salePrice,
            });
            onClose();
            return;
          }

          await onSubmit({
            type: 'sale',
            title: note || 'Venda',
            description: note ? `${paymentLabel} · ${note}` : `${paymentLabel} · Venda avulsa`,
            category: 'product',
            paymentMethod,
            amount: parsedAmount,
          });
          onClose();
          return;
        }

        // Serviço
        await onSubmit({
          type: 'sale',
          title: note || 'Serviço',
          description: note ? `${paymentLabel} · ${note}` : `${paymentLabel} · Serviço`,
          category: 'service',
          paymentMethod,
          amount: parsedAmount,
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

  // Dedicated "Nova Venda" / "Editar Venda" UI matching the design
  if (mode === 'sale') {
    const saleHeading = editingTransaction ? 'Editar Venda' : 'Nova Venda';
    const submitLabel = editingTransaction ? 'Salvar Alterações' : 'Registrar Venda';

    return (
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200/80 max-h-[92vh] flex flex-col overflow-hidden">
          {/* Green Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-[#22c55e] to-[#16a34a] px-5 py-4 text-white shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                <ShoppingBag className="h-5 w-5 text-white" />
              </div>
              <h3 className="text-lg font-bold tracking-tight">{saleHeading}</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="p-5 space-y-4 overflow-y-auto">
            {/* Valor */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Valor</label>
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-100/80 px-4 py-3 focus-within:border-[#22c55e] focus-within:bg-white transition-colors">
                <span className="text-xl font-bold text-slate-600 select-none">R$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setManualAmountEdited(true);
                  }}
                  placeholder="0,00"
                  className="w-full bg-transparent text-right text-2xl font-bold text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Categoria */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Categoria</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleCategoryChange('product')}
                  className={`flex items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-sm transition-all min-h-[50px] ${
                    category === 'product'
                      ? 'border-2 border-[#22c55e] bg-[#eafaf0] font-bold text-slate-900'
                      : 'border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Package
                    className={`h-5 w-5 ${
                      category === 'product' ? 'text-amber-700' : 'text-slate-500'
                    }`}
                  />
                  <span>Produto</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCategoryChange('service')}
                  className={`flex items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-sm transition-all min-h-[50px] ${
                    category === 'service'
                      ? 'border-2 border-[#22c55e] bg-[#eafaf0] font-bold text-slate-900'
                      : 'border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Wrench
                    className={`h-5 w-5 ${
                      category === 'service' ? 'text-sky-600' : 'text-slate-500'
                    }`}
                  />
                  <span>Serviço</span>
                </button>
              </div>
            </div>

            {/* Forma de Pagamento */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Forma de Pagamento
              </label>
              <div className="grid grid-cols-4 gap-2">
                {PAYMENT_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = paymentMethod === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setPaymentMethod(option.id)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-xs transition-all min-h-[64px] ${
                        active
                          ? 'border-2 border-[#22c55e] bg-[#eafaf0]/60 font-bold text-emerald-700'
                          : 'border border-slate-200 bg-white font-semibold text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 ${active ? 'text-emerald-600' : 'text-slate-500'}`}
                      />
                      <span className="truncate max-w-full">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Produtos vendidos (com quantidade) */}
            {category === 'product' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                  <Package className="h-4 w-4 text-slate-500" />
                  <span>Produtos vendidos (com quantidade)</span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Searchable product dropdown trigger */}
                  <button
                    type="button"
                    onClick={() => setPickerOpen((prev) => !prev)}
                    className="flex-1 min-w-0 flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-left text-sm text-slate-900 hover:border-slate-300 focus:border-[#22c55e] focus:outline-none min-h-[46px]"
                  >
                    <span
                      className={`truncate ${
                        selectedProduct ? 'font-semibold text-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {selectedProduct ? selectedProduct.name : 'Escolha o produto'}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        pickerOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* - / + Quantity Stepper */}
                  <div className="flex items-center rounded-2xl border border-slate-200 bg-white px-1 min-h-[46px] shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuantityChange(-1)}
                      aria-label="Diminuir quantidade"
                      className="flex h-9 w-8 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 active:scale-95 transition"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold text-slate-900 tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuantityChange(1)}
                      aria-label="Aumentar quantidade"
                      className="flex h-9 w-8 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 active:scale-95 transition"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  {/* + Add product line button (when creating) */}
                  {!editingTransaction && (
                    <button
                      type="button"
                      onClick={handleAddLineItem}
                      aria-label="Adicionar produto à venda"
                      className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl bg-[#22c9a6] text-white hover:bg-[#19b392] active:scale-95 transition shadow-xs"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  )}
                </div>

                {/* Inline Searchable Product List */}
                {pickerOpen && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Procurar produto..."
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#22c55e] focus:outline-none min-h-[40px]"
                      />
                    </div>

                    <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 rounded-xl bg-white border border-slate-200/70">
                      <button
                        type="button"
                        onClick={() => handleSelectProduct('')}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold transition-colors min-h-[40px] ${
                          selectedProductId === ''
                            ? 'bg-[#eafaf0] text-emerald-700'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span>Venda avulsa (sem produto)</span>
                      </button>

                      {filteredProducts.length === 0 ? (
                        <div className="px-3.5 py-3 text-center text-xs text-slate-400">
                          {products.length === 0
                            ? 'Nenhum produto cadastrado na guia Produtos.'
                            : 'Nenhum produto encontrado.'}
                        </div>
                      ) : (
                        filteredProducts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleSelectProduct(p.id)}
                            className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition-colors min-h-[44px] ${
                              selectedProductId === p.id
                                ? 'bg-[#eafaf0] font-bold text-emerald-800'
                                : 'text-slate-800 hover:bg-slate-50'
                            }`}
                          >
                            <span className="truncate font-medium">{p.name}</span>
                            <span className="shrink-0 text-xs font-bold text-emerald-600 tabular-nums">
                              {formatBRL(p.salePrice)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* Added Products Cart List */}
                {saleItems.length > 0 && (
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2.5 space-y-2">
                    {saleItems.map((item) => (
                      <div
                        key={item.product.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 border border-slate-200/60"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-900">
                            {item.product.name}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {formatBRL(item.product.salePrice)} un · Subtotal{' '}
                            <strong className="text-emerald-600">
                              {formatBRL(item.product.salePrice * item.quantity)}
                            </strong>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
                            <button
                              type="button"
                              onClick={() => handleLineItemQtyChange(item.product.id, -1)}
                              aria-label={`Diminuir ${item.product.name}`}
                              className="flex h-8 w-7 items-center justify-center text-slate-600 hover:bg-slate-200/60 rounded-l-xl"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold text-slate-900 tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleLineItemQtyChange(item.product.id, 1)}
                              aria-label={`Aumentar ${item.product.name}`}
                              className="flex h-8 w-7 items-center justify-center text-slate-600 hover:bg-slate-200/60 rounded-r-xl"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveLineItem(item.product.id)}
                            aria-label={`Remover ${item.product.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Observação (opcional) */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Observação (opcional)
              </label>
              <input
                type="text"
                maxLength={200}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  category === 'service'
                    ? 'Ex: Troca de tela, corte, entrega...'
                    : 'Ex: Venda para João'
                }
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#22c55e] focus:bg-white focus:outline-none min-h-[46px]"
              />
            </div>

            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

            <button
              type="submit"
              disabled={isSaving}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#22c55e] py-3.5 px-4 text-sm sm:text-base font-bold text-white shadow-sm hover:bg-[#16a34a] active:scale-[0.99] transition min-h-[52px] disabled:opacity-60"
            >
              <Check className="h-5 w-5" />
              <span>{isSaving ? 'Salvando...' : submitLabel}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Expense & Pix modes
  const modalTitle = editingTransaction
    ? mode === 'expense'
      ? 'Editar Despesa'
      : mode === 'pix_in'
        ? 'Editar Pix Recebido'
        : 'Editar Pix Enviado'
    : mode === 'expense'
      ? 'Nova Despesa'
      : mode === 'pix_in'
        ? 'Pix Recebido'
        : 'Pix Enviado';

  const buttonColor =
    mode === 'expense' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-blue-600 hover:bg-blue-700';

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
                  : 'Destinatário ou observação (opcional)'}
            </label>
            <input
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                mode === 'expense'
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
