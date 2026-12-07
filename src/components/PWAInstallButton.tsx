import React, { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'banner' | 'card' | 'inline';
  appName?: string;
  onDismissBanner?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  appName = 'Meu Caixa Simples',
  onDismissBanner,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const renderModal = () => {
    if (!showGuide) return null;
    const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) setShowGuide(false);
        }}
      >
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#e6faf6] text-[#14b898]">
                <Smartphone className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Instalar {appName}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Fechar"
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {isIOS ? (
            <div className="space-y-2 text-sm text-slate-600 leading-relaxed">
              <p className="flex items-start gap-2">
                <span className="font-bold text-[#14b898]">1.</span>
                <span>
                  Toque no botão <Share className="inline h-4 w-4 text-slate-700 mx-0.5" />{' '}
                  <strong>Compartilhar</strong> na barra do Safari.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-bold text-[#14b898]">2.</span>
                <span>
                  Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-bold text-[#14b898]">3.</span>
                <span>
                  Toque em <strong>Adicionar</strong> no canto superior direito.
                </span>
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
              {isInIframe && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                  Você está visualizando dentro de uma prévia incorporada. Abra o link direto no
                  navegador (Chrome, Edge ou Safari) para instalar na tela inicial.
                </div>
              )}
              <p className="flex items-start gap-2">
                <span className="font-bold text-[#14b898]">1.</span>
                <span>
                  Toque no menu <MoreVertical className="inline h-4 w-4 text-slate-700" /> do
                  navegador (ou ícone de instalação na barra de endereço).
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-bold text-[#14b898]">2.</span>
                <span>
                  Escolha <strong>Instalar aplicativo</strong> ou{' '}
                  <strong>Adicionar à tela inicial</strong>.
                </span>
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full rounded-2xl bg-[#14b898] py-3 text-sm font-bold text-white hover:bg-[#0f9f83] min-h-[44px]"
          >
            Entendi
          </button>
        </div>
      </div>
    );
  };

  if (variant === 'header') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1 rounded-full bg-[#14b898] px-2.5 py-1 text-xs font-bold text-white shadow-xs hover:bg-[#0f9f83] active:scale-[0.98] transition min-h-[32px] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>Instalar App</span>
        </button>
        {renderModal()}
      </>
    );
  }

  if (variant === 'inline') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#14b898] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#0f9f83] active:scale-[0.98] transition min-h-[42px] whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>Instalar App</span>
        </button>
        {renderModal()}
      </>
    );
  }

  if (variant === 'sidebar') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#14b898] px-3.5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#0f9f83] active:scale-[0.99] transition min-h-[42px]"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>Instalar App</span>
        </button>
        {renderModal()}
      </>
    );
  }

  if (variant === 'banner') {
    return (
      <>
        <div className="flex items-center justify-between gap-3 rounded-3xl border border-teal-200 bg-gradient-to-r from-[#e6faf6] to-white p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,184,152,0.08)]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt={appName}
              className="h-11 w-11 shrink-0 rounded-2xl border border-teal-100 object-cover"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                {appName}
              </div>
              <div className="text-xs text-slate-600 line-clamp-2">
                Instale na tela inicial para abrir rápido e usar offline
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#14b898] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#0f9f83] active:scale-[0.98] transition min-h-[40px] whitespace-nowrap"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>Instalar App</span>
            </button>
            {onDismissBanner && (
              <button
                type="button"
                onClick={onDismissBanner}
                aria-label="Dispensar aviso de instalação"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
        {renderModal()}
      </>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-3xl border border-teal-200 bg-teal-50/50 p-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e2f7f2] text-[#14b898]">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900">Instalar no celular</div>
            <div className="text-xs text-slate-500">
              Use rápido e offline direto da tela inicial
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleInstallClick}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-[#14b898] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0f9f83] transition min-h-[40px]"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>Instalar App</span>
        </button>
      </div>
      {renderModal()}
    </>
  );
};
