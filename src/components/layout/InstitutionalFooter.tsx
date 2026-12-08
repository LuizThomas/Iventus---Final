import React from 'react';
import {
  ShieldCheck,
  FileText,
  Cookie,
  RotateCcw,
  Award,
  SlidersHorizontal,
  MapPin,
  Accessibility,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import {
  openCookiePreferencesBanner,
  openLegalDocumentModal,
} from '../../utils/accessibility';

interface InstitutionalFooterProps {
  onValidateCertificateClick?: () => void;
  variant?: 'default' | 'auth-dark';
}

export const InstitutionalFooter: React.FC<InstitutionalFooterProps> = ({
  onValidateCertificateClick,
  variant = 'default',
}) => {
  const isAuthDark = variant === 'auth-dark';

  const handleOpenAccessibility = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('iv:open-a11y'));
    }
  };

  const linkClass = isAuthDark
    ? 'group inline-flex items-center gap-2 text-xs text-blue-100/85 hover:text-white transition-colors cursor-pointer py-0.5'
    : 'group inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 hover:text-emerald-800 dark:hover:text-emerald-400 font-medium transition-colors cursor-pointer py-0.5';

  const headingClass = isAuthDark
    ? 'text-[11px] font-bold uppercase tracking-wider text-sky-200/90 mb-3'
    : 'text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100 mb-3';

  return (
    <footer
      aria-label="Rodapé institucional e documentos legais"
      className={
        isAuthDark
          ? 'w-full border-t border-white/10 bg-[#03102b]/85 backdrop-blur-xl text-blue-100/85 mt-auto'
          : 'w-full mt-6 rounded-2xl border border-slate-300 dark:border-white/10 bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl iv-zenith-card shadow-lg shadow-slate-900/[0.05] dark:shadow-black/25 text-slate-700 dark:text-slate-300 overflow-hidden'
      }
    >
      <div className={isAuthDark ? 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8' : 'px-5 sm:px-8 py-7 sm:py-8'}>
        {/* Main Structured 3-Column Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-8">
          {/* Col 1: Brand & Institutional Identity */}
          <div className="sm:col-span-2 lg:col-span-6 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <Logo size="sm" showText={false} />
              <div>
                <p
                  className={`font-display text-sm font-bold tracking-tight ${
                    isAuthDark ? 'text-white' : 'text-slate-900 dark:text-slate-50'
                  }`}
                >
                  IFCE Iventus
                </p>
                <p
                  className={`text-[11px] font-medium ${
                    isAuthDark ? 'text-blue-200/75' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Gestão Acadêmica & Certificação Digital
                </p>
              </div>
            </div>

            <p
              className={`text-xs leading-relaxed max-w-sm ${
                isAuthDark ? 'text-blue-100/75' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Plataforma institucional dedicada a eventos científicos, registro de presença validada e emissão de certificados digitais verificáveis.
            </p>

            <div
              className={`pt-1 space-y-1 text-[11px] ${
                isAuthDark ? 'text-blue-200/70' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <p className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0 opacity-85" />
                <span>Alameda José Quintino, s/n · Prado, Cedro - CE</span>
              </p>
              <p className="font-mono tabular-nums pl-5">CNPJ Institucional: 10.744.098/0001-45</p>
            </div>
          </div>

          {/* Col 2: Legal Documents */}
          <div className="lg:col-span-3">
            <h2 className={headingClass}>Conformidade & LGPD</h2>
            <nav aria-label="Documentos legais" className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() => openLegalDocumentModal('privacidade')}
                className={linkClass}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover:opacity-100" />
                <span>Política de Privacidade (LGPD)</span>
              </button>
              <button
                type="button"
                onClick={() => openLegalDocumentModal('termos')}
                className={linkClass}
              >
                <FileText className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover:opacity-100" />
                <span>Termos de Uso</span>
              </button>
              <button
                type="button"
                onClick={() => openLegalDocumentModal('cookies')}
                className={linkClass}
              >
                <Cookie className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover:opacity-100" />
                <span>Política de Cookies</span>
              </button>
              <button
                type="button"
                onClick={() => openLegalDocumentModal('cancelamento')}
                className={linkClass}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover:opacity-100" />
                <span>Cancelamento e Reembolso</span>
              </button>
            </nav>
          </div>

          {/* Col 3: Platform & Controls */}
          <div className="lg:col-span-3">
            <h2 className={headingClass}>Plataforma</h2>
            <nav aria-label="Controles da plataforma" className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={openCookiePreferencesBanner}
                className={linkClass}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover:opacity-100" />
                <span>Gerenciar Cookies</span>
              </button>
              <button
                type="button"
                onClick={handleOpenAccessibility}
                className={linkClass}
              >
                <Accessibility className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover:opacity-100" />
                <span>Acessibilidade</span>
              </button>
              {onValidateCertificateClick && (
                <button
                  type="button"
                  onClick={onValidateCertificateClick}
                  className={linkClass}
                >
                  <Award className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover:opacity-100" />
                  <span>Validar Certificado</span>
                </button>
              )}
            </nav>
          </div>
        </div>

        {/* Bottom Copyright & Compliance Strip */}
        <div
          className={`mt-7 pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] ${
            isAuthDark
              ? 'border-white/10 text-blue-200/70'
              : 'border-slate-300 dark:border-white/10 text-slate-600 dark:text-slate-400'
          }`}
        >
          <span>© {new Date().getFullYear()} IFCE Iventus · Todos os direitos reservados.</span>
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-medium">
            <span>LGPD · Lei nº 13.709/2018</span>
            <span aria-hidden="true">·</span>
            <span>Marco Civil</span>
            <span aria-hidden="true">·</span>
            <span>WCAG 2.1 AA</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
