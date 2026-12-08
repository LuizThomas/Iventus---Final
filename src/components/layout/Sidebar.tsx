import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  Calendar,
  Ticket,
  Award,
  Settings,
  ShieldCheck,
  FileCheck2,
  QrCode,
  Users,
  ClipboardCheck,
  MessageSquareText,
  X,
  ChevronLeft,
  ChevronRight,
  BarChart3,
} from 'lucide-react';
import { PerfilUsuario } from '../../types';
import { Logo } from '../common/Logo';

export type ActiveTab =
  | 'dashboard'
  | 'eventos'
  | 'minhas_inscricoes'
  | 'certificados'
  | 'meus_eventos'
  | 'inscritos_frequencia'
  | 'feedbacks_eventos'
  | 'relatorios'
  | 'moderacao_usuarios'
  | 'moderacao_certificados'
  | 'configuracoes'
  | 'validar_certificado';

interface NavItem {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

interface SidebarProps {
  userRole: PerfilUsuario;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  pendingCertificatesCount?: number;
  pendingProfessorsCount?: number;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  isCollapsedDesktop?: boolean;
  onToggleCollapseDesktop?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  userRole,
  activeTab,
  onSelectTab,
  pendingCertificatesCount = 0,
  pendingProfessorsCount = 0,
  isOpenMobile = false,
  onCloseMobile,
  isCollapsedDesktop = false,
  onToggleCollapseDesktop,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpenMobile && onCloseMobile) {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpenMobile, onCloseMobile]);

  useEffect(() => {
    if (isOpenMobile) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpenMobile]);

  const getNavSections = (): NavSection[] => {
    const primarySection: NavSection = {
      title: 'Principal',
      items: [
        {
          id: 'dashboard',
          label: 'Painel',
          icon: LayoutDashboard,
        },
        {
          id: 'eventos',
          label: 'Eventos',
          icon: Calendar,
        },
        {
          id: 'minhas_inscricoes',
          label: 'Inscrições',
          icon: Ticket,
        },
        {
          id: 'certificados',
          label: userRole === 'PARTICIPANTE' ? 'Certificados' : 'Meus Certificados',
          icon: Award,
        },
      ],
    };

    const systemSection: NavSection = {
      title: 'Autenticidade e Conta',
      items: [
        {
          id: 'validar_certificado',
          label: 'Validar Certificado',
          icon: QrCode,
        },
        {
          id: 'configuracoes',
          label: 'Configurações',
          icon: Settings,
        },
      ],
    };

    if (userRole === 'PROFESSOR') {
      return [
        primarySection,
        {
          title: 'Docência',
          items: [
            {
              id: 'inscritos_frequencia',
              label: 'Frequência e Presença',
              icon: ClipboardCheck,
            },
            {
              id: 'relatorios',
              label: 'Dashboard e Relatórios',
              icon: BarChart3,
            },
            {
              id: 'feedbacks_eventos',
              label: 'Feedbacks e Avaliações',
              icon: MessageSquareText,
            },
          ],
        },
        systemSection,
      ];
    }

    if (userRole === 'ADMINISTRADOR') {
      return [
        primarySection,
        {
          title: 'Administração',
          items: [
            {
              id: 'moderacao_usuarios',
              label: 'Aprovação e Usuários',
              icon: Users,
              badge: pendingProfessorsCount,
            },
            {
              id: 'moderacao_certificados',
              label: 'Homologar Certificados',
              icon: FileCheck2,
              badge: pendingCertificatesCount,
            },
            {
              id: 'relatorios',
              label: 'Dashboard e Relatórios',
              icon: BarChart3,
            },
            {
              id: 'feedbacks_eventos',
              label: 'Feedbacks e Avaliações',
              icon: MessageSquareText,
            },
          ],
        },
        systemSection,
      ];
    }

    return [primarySection, systemSection];
  };

  const navSections = getNavSections();

  const handleItemClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const normalizedActiveTab: ActiveTab =
    activeTab === 'meus_eventos' ? 'eventos' : activeTab;

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl p-4 flex flex-col justify-between lg:justify-start shadow-2xl shadow-slate-950/20 dark:shadow-black/50 transition-all duration-300 ease-out shrink-0 lg:sticky lg:top-[76px] lg:self-start lg:z-20 lg:ml-4 lg:my-6 lg:rounded-2xl lg:border lg:border-slate-300 dark:lg:border-white/10 iv-zenith-card lg:shadow-xl lg:shadow-slate-900/[0.06] dark:lg:shadow-black/30 lg:h-fit lg:max-h-[calc(100vh-96px)] lg:overflow-y-auto ${
          isCollapsedDesktop ? 'lg:w-20 lg:p-3' : 'lg:w-64'
        } ${
          isOpenMobile
            ? 'translate-x-0 w-72 max-w-[85vw]'
            : '-translate-x-full lg:translate-x-0 w-72 max-w-[85vw]'
        }`}
      >
        <div>
          {/* Mobile Drawer Header */}
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800 lg:hidden">
            <Logo size="sm" showText={false} />
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-2 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Fechar menu lateral"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Desktop Collapse Toggle */}
          {onToggleCollapseDesktop && (
            <div className="hidden lg:flex items-center justify-end pb-3 mb-2 border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onToggleCollapseDesktop}
                className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title={isCollapsedDesktop ? 'Expandir barra lateral' : 'Recolher barra lateral'}
                aria-label={isCollapsedDesktop ? 'Expandir barra lateral' : 'Recolher barra lateral'}
              >
                {isCollapsedDesktop ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4" />
                )}
              </button>
            </div>
          )}

          {/* Grouped Navigation */}
          <nav className="space-y-4">
            {navSections.map((section, sectionIdx) => (
              <div
                key={section.title}
                className={
                  sectionIdx > 0
                    ? 'pt-3 border-t border-slate-200 dark:border-slate-800/80'
                    : ''
                }
              >
                {!isCollapsedDesktop && (
                  <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    {section.title}
                  </p>
                )}
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const isActive = normalizedActiveTab === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleItemClick(item.id)}
                        title={isCollapsedDesktop ? item.label : undefined}
                        className={`relative w-full flex items-center ${
                          isCollapsedDesktop ? 'lg:justify-center' : 'justify-between'
                        } px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 ease-out cursor-pointer min-h-[42px] whitespace-nowrap group ${
                          isActive
                            ? 'bg-emerald-500/15 dark:bg-emerald-400/12 text-emerald-900 dark:text-emerald-200 font-semibold border border-emerald-600/35 dark:border-emerald-400/25 shadow-sm shadow-emerald-950/5 dark:shadow-black/20'
                            : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:translate-x-0.5 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`w-5 h-5 shrink-0 transition-all duration-300 ${
                              isActive
                                ? 'text-emerald-700 dark:text-emerald-400 drop-shadow-[0_0_8px_rgba(16,185,129,0.45)]'
                                : 'text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
                            }`}
                          />
                          {!isCollapsedDesktop && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </div>
                        {!isCollapsedDesktop &&
                          item.badge !== undefined &&
                          item.badge > 0 && (
                            <span className="ml-2 px-2 py-0.5 text-xs font-mono font-bold tabular-nums bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/50 rounded-md shrink-0">
                              {item.badge}
                            </span>
                          )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Institutional Footer Note */}
        {!isCollapsedDesktop ? (
          <div className="p-3.5 bg-slate-100/90 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card text-xs text-slate-700 dark:text-slate-300 mt-6">
            <div className="flex items-center gap-2 mb-1">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="font-display font-bold text-xs text-slate-900 dark:text-slate-100">
                IFCE Campus Cedro
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Gestão de eventos científicos e emissão de certificados digitais.
            </p>
          </div>
        ) : (
          <div
            className="hidden lg:flex justify-center p-2 text-emerald-700 dark:text-emerald-400"
            title="IFCE Campus Cedro"
          >
            <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          </div>
        )}
      </aside>
    </>
  );
};
