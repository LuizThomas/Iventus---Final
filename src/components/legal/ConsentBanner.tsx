import React, { useEffect, useState } from 'react';
import { Cookie, SlidersHorizontal, Check, Shield, X } from 'lucide-react';
import {
  loadCookieConsent,
  saveCookieConsent,
  openLegalDocumentModal,
} from '../../utils/accessibility';

export const ConsentBanner: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(false);
  const [isCustomizing, setIsCustomizing] = useState<boolean>(false);
  const [prefToggle, setPrefToggle] = useState<boolean>(true);
  const [analyticsToggle, setAnalyticsToggle] = useState<boolean>(false);

  useEffect(() => {
    const existing = loadCookieConsent();
    if (!existing) {
      setVisible(true);
    } else {
      setPrefToggle(existing.preferences);
      setAnalyticsToggle(existing.analytics);
    }

    const handleReopen = () => {
      const current = loadCookieConsent();
      if (current) {
        setPrefToggle(current.preferences);
        setAnalyticsToggle(current.analytics);
      }
      setIsCustomizing(true);
      setVisible(true);
    };

    window.addEventListener('iv:open-cookies', handleReopen);
    return () => window.removeEventListener('iv:open-cookies', handleReopen);
  }, []);

  if (!visible) return null;

  const handleAcceptAll = () => {
    saveCookieConsent(true, true);
    setPrefToggle(true);
    setAnalyticsToggle(true);
    setIsCustomizing(false);
    setVisible(false);
  };

  const handleEssentialsOnly = () => {
    saveCookieConsent(false, false);
    setPrefToggle(false);
    setAnalyticsToggle(false);
    setIsCustomizing(false);
    setVisible(false);
  };

  const handleSaveCustom = () => {
    saveCookieConsent(prefToggle, analyticsToggle);
    setIsCustomizing(false);
    setVisible(false);
  };

  return (
    <aside
      role="region"
      aria-label="Aviso de cookies e privacidade"
      className="fixed bottom-[4.75rem] lg:bottom-5 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-1.25rem)] max-w-2xl bg-white dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-300 dark:border-white/15 rounded-2xl shadow-2xl shadow-slate-950/25 dark:shadow-black/75 p-4 sm:p-5 iv-fade-up"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800/70 flex items-center justify-center text-emerald-800 dark:text-emerald-400 shrink-0 mt-0.5">
            <Cookie className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50">
              Privacidade e Preferências de Cookies (LGPD)
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Utilizamos cookies essenciais de sessão para autenticação segura e armazenamento local opcional para memorizar suas preferências de tema e acessibilidade. Consulte nossa{' '}
              <button
                type="button"
                onClick={() => openLegalDocumentModal('cookies')}
                className="font-bold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Política de Cookies
              </button>{' '}
              e{' '}
              <button
                type="button"
                onClick={() => openLegalDocumentModal('privacidade')}
                className="font-bold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Política de Privacidade
              </button>
              .
            </p>
          </div>
        </div>

        {isCustomizing && (
          <button
            type="button"
            onClick={() => setVisible(false)}
            aria-label="Fechar painel de cookies"
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isCustomizing && (
        <div className="mt-3.5 pt-3.5 border-t border-slate-300 dark:border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-300 dark:border-white/10">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                Cookies Estritamente Necessários
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Autenticação, proteção contra fraude e validade de certificados (sempre ativo).
              </p>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 shrink-0">
              Obrigatório
            </span>
          </div>

          <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-300 dark:border-white/10 cursor-pointer">
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Preferências de Interface & Acessibilidade
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 block">
                Salva tema claro/escuro e ajustes de contraste, fonte e redução de movimento.
              </span>
            </div>
            <input
              type="checkbox"
              checked={prefToggle}
              onChange={(e) => setPrefToggle(e.target.checked)}
              className="w-4 h-4 rounded text-emerald-600 border-slate-400 dark:border-slate-600 focus:ring-emerald-500 cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-300 dark:border-white/10 cursor-pointer">
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Diagnóstico e Melhoria Acadêmica
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 block">
                Ajuda a aprimorar a experiência de navegação sem rastreamento publicitário.
              </span>
            </div>
            <input
              type="checkbox"
              checked={analyticsToggle}
              onChange={(e) => setAnalyticsToggle(e.target.checked)}
              className="w-4 h-4 rounded text-emerald-600 border-slate-400 dark:border-slate-600 focus:ring-emerald-500 cursor-pointer shrink-0"
            />
          </label>
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2">
        {isCustomizing ? (
          <>
            <button
              type="button"
              onClick={handleEssentialsOnly}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Apenas Essenciais
            </button>
            <button
              type="button"
              onClick={handleSaveCustom}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Salvar Preferências</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setIsCustomizing(true)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Personalizar Preferências</span>
            </button>
            <button
              type="button"
              onClick={handleEssentialsOnly}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
            >
              Apenas Essenciais
            </button>
            <button
              type="button"
              onClick={handleAcceptAll}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              Aceitar Todos
            </button>
          </>
        )}
      </div>
    </aside>
  );
};
