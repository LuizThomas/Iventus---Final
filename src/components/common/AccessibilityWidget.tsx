import React, { useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  X,
  RotateCcw,
  Eye,
  Contrast,
  Link2,
  Type,
  Sparkles,
} from 'lucide-react';
import {
  AccessibilityPreferences,
  FontScaleStep,
  applyAccessibilityPreferences,
  clearAccessibilityPreferences,
  getFontPercentLabel,
  loadAccessibilityPreferences,
  saveAccessibilityPreferences,
} from '../../utils/accessibility';

export const AccessibilityWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [prefs, setPrefs] = useState<AccessibilityPreferences>(() => {
    const initial = loadAccessibilityPreferences();
    applyAccessibilityPreferences(initial);
    return initial;
  });
  const [announcement, setAnnouncement] = useState<string>('');
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    applyAccessibilityPreferences(prefs);
    saveAccessibilityPreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('iv:open-a11y', handleOpen);
    return () => window.removeEventListener('iv:open-a11y', handleOpen);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const updateFontStep = (next: FontScaleStep) => {
    setPrefs((prev) => ({ ...prev, fontStep: next }));
    setAnnouncement(`Tamanho da fonte ajustado para ${getFontPercentLabel(next)}`);
  };

  const toggleOption = (
    key: keyof Omit<AccessibilityPreferences, 'fontStep'>,
    label: string
  ) => {
    setPrefs((prev) => {
      const nextVal = !prev[key];
      setAnnouncement(`${label} ${nextVal ? 'ativado' : 'desativado'}`);
      return { ...prev, [key]: nextVal };
    });
  };

  const handleReset = () => {
    const reset = clearAccessibilityPreferences();
    setPrefs(reset);
    setAnnouncement('Configurações de acessibilidade restauradas para o padrão.');
  };

  const activeCount =
    (prefs.fontStep !== 0 ? 1 : 0) +
    (prefs.highContrast ? 1 : 0) +
    (prefs.grayscale ? 1 : 0) +
    (prefs.highlightLinks ? 1 : 0) +
    (prefs.dyslexiaFont ? 1 : 0) +
    (prefs.reduceMotion ? 1 : 0);

  return (
    <div
      data-a11y-widget="true"
      className="fixed bottom-20 left-4 lg:bottom-6 lg:left-6 z-[55] flex flex-col items-start gap-3"
    >
      {/* Screen reader live region */}
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>

      {isOpen && (
        <section
          id="iv-a11y-panel"
          role="dialog"
          aria-modal="false"
          aria-label="Painel de acessibilidade universal"
          className="w-[calc(100vw-2rem)] sm:w-80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/90 dark:border-white/15 rounded-2xl shadow-2xl shadow-slate-950/30 dark:shadow-black/75 overflow-hidden iv-modal-in"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-blue-700 to-indigo-700 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Accessibility className="w-4.5 h-4.5 shrink-0" />
              <div className="min-w-0">
                <h2 className="font-display text-xs sm:text-sm font-bold leading-tight truncate">
                  Acessibilidade Universal
                </h2>
                <p className="text-[10px] text-blue-100/90 truncate">
                  Controles visuais e leitura (WCAG 2.1 AA)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fechar painel de acessibilidade"
              className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 space-y-3 max-h-[65vh] overflow-y-auto">
            {/* Font size controls */}
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  Tamanho do Texto
                </span>
                <span className="font-mono font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                  {getFontPercentLabel(prefs.fontStep)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Controle de tamanho da fonte">
                <button
                  type="button"
                  onClick={() =>
                    updateFontStep(Math.max(-1, prefs.fontStep - 1) as FontScaleStep)
                  }
                  disabled={prefs.fontStep <= -1}
                  aria-label="Diminuir tamanho da fonte"
                  className="py-1.5 px-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => updateFontStep(0)}
                  aria-label="Restaurar tamanho padrão da fonte"
                  className={`py-1.5 px-2 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                    prefs.fontStep === 0
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  A
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateFontStep(Math.min(2, prefs.fontStep + 1) as FontScaleStep)
                  }
                  disabled={prefs.fontStep >= 2}
                  aria-label="Aumentar tamanho da fonte"
                  className="py-1.5 px-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  A+
                </button>
              </div>
            </div>

            {/* Visual & Motor toggles */}
            <div className="space-y-1.5">
              {[
                {
                  key: 'highContrast' as const,
                  label: 'Alto Contraste',
                  desc: 'Fundo escuro e texto de alto destaque',
                  icon: Contrast,
                },
                {
                  key: 'grayscale' as const,
                  label: 'Escala de Cinza',
                  desc: 'Remove cores saturadas da interface',
                  icon: Eye,
                },
                {
                  key: 'highlightLinks' as const,
                  label: 'Destacar Links e Botões',
                  desc: 'Sublinhado e contorno nos comandos',
                  icon: Link2,
                },
                {
                  key: 'dyslexiaFont' as const,
                  label: 'Fonte Legível (Dislexia)',
                  desc: 'Espaçamento ampliado e traço aberto',
                  icon: Type,
                },
                {
                  key: 'reduceMotion' as const,
                  label: 'Reduzir Animações',
                  desc: 'Desativa transições e efeitos visuais',
                  icon: Sparkles,
                },
              ].map(({ key, label, desc, icon: Icon }) => {
                const enabled = prefs[key];
                return (
                  <button
                    key={key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleOption(key, label)}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                      enabled
                        ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500/60 text-blue-950 dark:text-blue-100'
                        : 'bg-white dark:bg-slate-800/50 border-slate-200/80 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          enabled ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-bold block leading-tight">{label}</span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          {desc}
                        </span>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                        enabled ? 'bg-blue-600 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar Padrão</span>
            </button>
          </div>
        </section>
      )}

      {/* Floating Accessibility Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="iv-a11y-panel"
        aria-label={isOpen ? 'Fechar menu de acessibilidade' : 'Abrir menu de acessibilidade universal'}
        title="Acessibilidade Universal"
        className="relative flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 hover:from-blue-500 hover:to-indigo-600 text-white shadow-2xl shadow-blue-950/35 dark:shadow-black/65 border border-blue-400/40 ring-1 ring-white/15 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:scale-105 active:scale-95 cursor-pointer"
      >
        <Accessibility className="w-6 h-6" />
        {activeCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center border-2 border-white dark:border-slate-900 shadow-xs"
          >
            {activeCount}
          </span>
        )}
      </button>
    </div>
  );
};
