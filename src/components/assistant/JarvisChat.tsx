import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Sparkles,
  CalendarPlus,
  ExternalLink,
  Trash2,
  Loader2,
  CheckCircle2,
  Clock,
  MapPin,
  Tag,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  Download,
  RefreshCw,
  Wand2,
  Award,
  Compass,
  Image as ImageIcon,
  FileText,
  SlidersHorizontal,
  ClipboardCheck,
  AlertTriangle,
} from 'lucide-react';
import {
  CategoriaEvento,
  Certificado,
  Evento,
  EventoFeedback,
  Inscricao,
  TipoEvento,
  Usuario,
} from '../../types';
import { ActiveTab } from '../layout/Sidebar';
import { CreateEventPrefill } from '../modals/CreateEventModal';
import {
  AssistantCopilotCopy,
  AssistantCopilotCover,
  EventDraftData,
  JarvisEventWizardState,
  LdsAction,
  LdsMessage,
  advanceEventCreationWizard,
  findMatchingEvento,
  getOpenAvailableEvents,
  isCreateEventWizardIntent,
  resolveLocalLdsAssistant,
  startEventCreationWizard,
} from '../../services/ldsAssistantEngine';
import { gerarCertificadoPDF } from '../../utils/pdfGenerator';
import {
  getEventTheme,
  normalizeEventTypeValue,
  suggestCategoryForEventType,
} from '../../utils/eventThemes';
import {
  buildEventScheduleText,
  buildPersuasiveDescription,
  generateEventCoverDataUrl,
} from '../../utils/eventCoverGenerator';
import { getEventBannerSrc } from '../../utils/eventImages';
import { normalizeCategoryValue } from '../../utils/gamification';
import { JarvisLogoMark } from './JarvisLogoMark';

const JARVIS_FULLBODY_AVATAR =
  '/assets/aistudio/Estudante_3D_com_Mochila_e_Caderno_Verde_f6b1f6a7.png';
const JARVIS_FACE_ICON =
  '/assets/aistudio/Imagem_do_ChatGPT_6_de_dez._de_2026__14_51_56_16b0f285.png';

export interface JarvisChatProps {
  currentUser: Usuario;
  currentTab: ActiveTab;
  eventos: Evento[];
  inscricoes: Inscricao[];
  certificados: Certificado[];
  allUsers?: Usuario[];
  feedbacks?: EventoFeedback[];
  apiFetch: (url: string, options?: RequestInit) => Promise<Response>;
  onNavigateTab: (tab: ActiveTab) => void;
  onInscrever: (id_evento: number) => Promise<void> | void;
  onOpenDetails: (evento: Evento) => void;
  onOpenCreateModal: () => void;
  onOpenCreateWithPrefill?: (prefill: CreateEventPrefill) => void;
  onCreateEvento?: (
    eventoData: Omit<Evento, 'id_evento' | 'created_at' | 'inscritos_count'>
  ) => Promise<void>;
  onOpenAttendanceForEvent: (eventoId: number) => void;
}

const VALID_TABS = new Set<ActiveTab>([
  'dashboard',
  'eventos',
  'minhas_inscricoes',
  'certificados',
  'meus_eventos',
  'inscritos_frequencia',
  'feedbacks_eventos',
  'relatorios',
  'moderacao_usuarios',
  'moderacao_certificados',
  'configuracoes',
  'validar_certificado',
]);

const INITIAL_WIZARD_STATE: JarvisEventWizardState = {
  active: false,
  step: 'titulo',
  draft: {},
};

function buildFriendlyAssistantFallbackNotice(
  status: number,
  data: any
): { notice: string; tone: 'warning' | 'info' } {
  const code = String(data?.errorCode || '').toUpperCase();
  const rawMessage = String(data?.message || '');

  if (
    code === 'GEMINI_QUOTA_EXCEEDED' ||
    code === 'RATE_LIMITED' ||
    status === 429 ||
    /resource_exhausted|exceeded the quota|quota|rate.?limit|too many requests/i.test(rawMessage)
  ) {
    return {
      tone: 'warning',
      notice:
        'O limite temporário de requisições da IA foi atingido no momento. Tente novamente em instantes ou, se persistir, verifique a chave e o plano da API no servidor. Enquanto isso, o modo local do Edu segue ativo para você.',
    };
  }

  if (
    code === 'GEMINI_AUTH_ERROR' ||
    status === 401 ||
    status === 403 ||
    /acesso n[aã]o autorizado|permission_denied|api[_\s-]?key|unauthenticated|unauthorized/i.test(
      rawMessage
    )
  ) {
    return {
      tone: 'warning',
      notice:
        'Não foi possível validar a credencial da IA no servidor no momento. Verifique a chave e o plano da API no painel do servidor; enquanto isso, os recursos locais do Edu continuam disponíveis.',
    };
  }

  if (code === 'GEMINI_NOT_CONFIGURED') {
    return {
      tone: 'info',
      notice:
        'A integração de IA ainda não foi configurada no servidor. Estou respondendo pelo modo autônomo local do Edu.',
    };
  }

  return {
    tone: 'info',
    notice:
      'O serviço de IA está temporariamente indisponível no momento. Ativei o modo autônomo local do Edu para que você continue navegando e utilizando os recursos essenciais sem interrupções.',
  };
}

function renderFormattedText(content: string, isUser = false): React.ReactNode {
  const lines = content.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <React.Fragment key={`ln-${lineIdx}`}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong
                key={`pt-${partIdx}`}
                className={
                  isUser ? 'font-semibold text-white' : 'font-semibold text-slate-950 dark:text-white'
                }
              >
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={`pt-${partIdx}`}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const JarvisChat: React.FC<JarvisChatProps> = ({
  currentUser,
  currentTab,
  eventos,
  inscricoes,
  certificados,
  allUsers = [],
  feedbacks = [],
  apiFetch,
  onNavigateTab,
  onInscrever,
  onOpenDetails,
  onOpenCreateModal,
  onOpenCreateWithPrefill,
  onCreateEvento,
  onOpenAttendanceForEvent,
}) => {
  const firstName = (currentUser.nome || 'Usuário').split(' ')[0];
  const canCreateEvents =
    currentUser.perfil === 'PROFESSOR' || currentUser.perfil === 'ADMINISTRADOR';

  const getInitialWelcomeMessage = (): LdsMessage => ({
    id: `welcome-${currentUser.id_usuario}`,
    role: 'assistant',
    timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    content: canCreateEvents
      ? `Olá, ${firstName}! Sou o **Edu** — *Conectando você à Educação*, seu assistente acadêmico e copiloto no IFCE Iventus. Posso criar eventos completos pelo chat, gerar capas personalizadas em PNG, redigir descrições e abrir sua frequência.`
      : `Olá, ${firstName}! Sou o **Edu** — *Conectando você à Educação*, seu assistente acadêmico no IFCE Iventus. Posso acompanhar suas horas complementares, consultar seus selos de conquista, localizar certificados e inscrever você em eventos.`,
  });

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const [faceIconFailed, setFaceIconFailed] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isPublishingDraft, setIsPublishingDraft] = useState(false);
  const [wizardState, setWizardState] = useState<JarvisEventWizardState>(INITIAL_WIZARD_STATE);
  const [messages, setMessages] = useState<LdsMessage[]>(() => [getInitialWelcomeMessage()]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMessages([getInitialWelcomeMessage()]);
    setWizardState(INITIAL_WIZARD_STATE);
    setHasUserInteracted(false);
  }, [currentUser.id_usuario]);

  useEffect(() => {
    if (!isOpen) return;
    const el = scrollContainerRef.current;

    if (!hasUserInteracted) {
      if (el) {
        el.scrollTo({ top: 0, behavior: 'auto' });
      }
      if (isExpanded && typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isOpen, isExpanded, isSending, isPublishingDraft, hasUserInteracted]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
      }, 140);
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          if (isExpanded) {
            setIsExpanded(false);
          } else {
            setIsOpen(false);
          }
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('keydown', onKeyDown);
      };
    }
  }, [isOpen, isExpanded]);

  const subscribedEventIds = new Set(
    inscricoes
      .filter((i) => i.id_usuario === currentUser.id_usuario && i.status === 'CONFIRMADA')
      .map((i) => i.evento_id)
      .filter((id): id is number => typeof id === 'number')
  );

  const quickPrompts =
    currentUser.perfil === 'ADMINISTRADOR'
      ? [
          'Criar um novo evento',
          'Gerar capa para Oficina de IA',
          'Gerar descrição persuasiva',
          'Abrir feedbacks recebidos',
          'Quais eventos posso me inscrever?',
        ]
      : currentUser.perfil === 'PROFESSOR'
      ? [
          'Criar um novo evento',
          'Gerar capa para Workshop Web',
          'Criar cronograma do evento',
          'Abrir frequência dos meus eventos',
          'Abrir feedbacks recebidos',
        ]
      : [
          'Meus selos e progresso',
          'Quantas horas faltam?',
          'Quais eventos posso me inscrever?',
          'Ver meus certificados',
        ];

  const starterShowcaseCards = canCreateEvents
    ? [
        {
          title: 'Criar Evento pelo Chat',
          subtitle: 'Fluxo guiado em 6 passos com capa e publicação direta.',
          prompt: 'Criar um novo evento',
          icon: Wand2,
          accentBorder: 'hover:border-emerald-500/60 dark:hover:border-emerald-400/45',
          iconTint:
            'text-emerald-700 bg-emerald-100 border-emerald-300 dark:text-emerald-400 dark:bg-emerald-500/15 dark:border-emerald-400/25',
        },
        {
          title: 'Gerar Capa em PNG',
          subtitle: 'Banners exclusivos personalizados para o formato do evento.',
          prompt: 'Gerar capa para Oficina de Inteligência Artificial',
          icon: ImageIcon,
          accentBorder: 'hover:border-sky-500/60 dark:hover:border-sky-400/45',
          iconTint:
            'text-sky-700 bg-sky-100 border-sky-300 dark:text-sky-400 dark:bg-sky-500/15 dark:border-sky-400/25',
        },
        {
          title: 'Descrição & Cronograma',
          subtitle: 'Textos de divulgação e programação por horários prontos.',
          prompt: 'Gerar descrição persuasiva para Minicurso de Inovação',
          icon: FileText,
          accentBorder: 'hover:border-violet-500/60 dark:hover:border-violet-400/45',
          iconTint:
            'text-violet-700 bg-violet-100 border-violet-300 dark:text-violet-400 dark:bg-violet-500/15 dark:border-violet-400/25',
        },
        {
          title: 'Frequência & Inscritos',
          subtitle: 'Acesse a lista de participantes, presença e feedbacks.',
          prompt: 'Abrir frequência dos meus eventos',
          icon: ClipboardCheck,
          accentBorder: 'hover:border-amber-500/60 dark:hover:border-amber-400/45',
          iconTint:
            'text-amber-700 bg-amber-100 border-amber-300 dark:text-amber-400 dark:bg-amber-500/15 dark:border-amber-400/25',
        },
      ]
    : [
        {
          title: 'Selos & Conquistas',
          subtitle: 'Veja seus selos acadêmicos desbloqueados, divisão atual e evolução.',
          prompt: 'Meus selos e progresso',
          icon: Compass,
          accentBorder: 'hover:border-emerald-500/60 dark:hover:border-emerald-400/45',
          iconTint:
            'text-emerald-700 bg-emerald-100 border-emerald-300 dark:text-emerald-400 dark:bg-emerald-500/15 dark:border-emerald-400/25',
        },
        {
          title: 'Meus Certificados',
          subtitle: 'Consulte certificados emitidos e baixe seus PDFs com código oficial.',
          prompt: 'Ver meus certificados',
          icon: Award,
          accentBorder: 'hover:border-sky-500/60 dark:hover:border-sky-400/45',
          iconTint:
            'text-sky-700 bg-sky-100 border-sky-300 dark:text-sky-400 dark:bg-sky-500/15 dark:border-sky-400/25',
        },
        {
          title: 'Horas Complementares',
          subtitle: 'Calcule sua carga horária validada e descubra oportunidades abertas.',
          prompt: 'Quantas horas faltam?',
          icon: Sparkles,
          accentBorder: 'hover:border-violet-500/60 dark:hover:border-violet-400/45',
          iconTint:
            'text-violet-700 bg-violet-100 border-violet-300 dark:text-violet-400 dark:bg-violet-500/15 dark:border-violet-400/25',
        },
        {
          title: 'Eventos Abertos',
          subtitle: 'Explore atividades publicadas e inscreva-se em 1 clique.',
          prompt: 'Quais eventos posso me inscrever?',
          icon: CalendarPlus,
          accentBorder: 'hover:border-amber-500/60 dark:hover:border-amber-400/45',
          iconTint:
            'text-amber-700 bg-amber-100 border-amber-300 dark:text-amber-400 dark:bg-amber-500/15 dark:border-amber-400/25',
        },
      ];

  const handleResetConversation = () => {
    setWizardState(INITIAL_WIZARD_STATE);
    setMessages([getInitialWelcomeMessage()]);
    setHasUserInteracted(false);
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCycleDraftCover = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || !m.eventDraftPreview) return m;
        const nextVariant = ((m.eventDraftPreview.coverVariant ?? 0) + 1) % 3;
        const nextUrl =
          generateEventCoverDataUrl({
            titulo: m.eventDraftPreview.titulo,
            tipoEvento: m.eventDraftPreview.tipo_evento,
            categoria: m.eventDraftPreview.categoria,
            cargaHoraria: m.eventDraftPreview.carga_horaria,
            modalidade: m.eventDraftPreview.modalidade,
            variant: nextVariant,
          }) || m.eventDraftPreview.banner_url;
        return {
          ...m,
          eventDraftPreview: {
            ...m.eventDraftPreview,
            coverVariant: nextVariant,
            banner_url: nextUrl,
          },
        };
      })
    );
  };

  const handleCycleCopilotCover = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || !m.copilotCover) return m;
        const nextVariant = (m.copilotCover.variant + 1) % 3;
        const nextUrl =
          generateEventCoverDataUrl({
            titulo: m.copilotCover.title,
            tipoEvento: m.copilotCover.tipoEvento,
            categoria: m.copilotCover.categoria,
            cargaHoraria: 8,
            modalidade: 'Presencial',
            variant: nextVariant,
          }) || m.copilotCover.bannerUrl;
        return {
          ...m,
          copilotCover: {
            ...m.copilotCover,
            variant: nextVariant,
            bannerUrl: nextUrl,
          },
        };
      })
    );
  };


  const handleApplyToCreateModal = (prefill: CreateEventPrefill) => {
    if (onOpenCreateWithPrefill) {
      onOpenCreateWithPrefill(prefill);
    } else {
      onOpenCreateModal();
    }
    setIsExpanded(false);
    setIsOpen(false);
  };

  const publishEventDraft = async (
    msgId: string,
    draft: EventDraftData,
    targetStatus: 'PUBLICADO' | 'RASCUNHO'
  ) => {
    if (!onCreateEvento || isPublishingDraft) return;
    setIsPublishingDraft(true);
    try {
      await onCreateEvento({
        id_organizador: currentUser.id_usuario,
        titulo: draft.titulo,
        descricao: draft.descricao,
        banner_url: draft.banner_url,
        data_inicio: '2026-11-25 14:00:00',
        data_fim: '2026-11-25 18:00:00',
        inicio_inscricoes: '2026-09-01 00:00:00',
        fim_inscricoes: '2026-11-24 23:59:59',
        status: targetStatus,
        local: draft.local,
        modalidade: draft.modalidade,
        categoria: draft.categoria,
        tipo_evento: draft.tipo_evento,
        carga_horaria: draft.carga_horaria,
        limite_vagas: draft.limite_vagas || 100,
        data_formatada: draft.data_formatada,
        horario_formatado: draft.horario_formatado,
      });

      setWizardState(INITIAL_WIZARD_STATE);
      setMessages((prev) =>
        prev
          .map((m) =>
            m.id === msgId && m.eventDraftPreview
              ? {
                  ...m,
                  eventDraftPreview: { ...m.eventDraftPreview, submittedStatus: targetStatus },
                  actionAppliedLabel:
                    targetStatus === 'PUBLICADO'
                      ? 'Evento publicado no catálogo!'
                      : 'Rascunho salvo com sucesso!',
                }
              : m
          )
          .concat({
            id: `jrv-created-${Date.now()}`,
            role: 'assistant',
            timestamp: new Date().toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            content:
              targetStatus === 'PUBLICADO'
                ? `Pronto! O evento **"${draft.titulo}"** (${draft.tipo_evento} · ${draft.carga_horaria}h) foi criado e publicado no catálogo do IFCE Iventus!`
                : `Evento **"${draft.titulo}"** salvo como rascunho em "Meus Eventos".`,
            quickOptions: ['Ver meus eventos'],
          })
      );
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `jrv-err-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          content:
            err?.message ||
            'Não foi possível criar o evento agora. Verifique os dados e tente novamente.',
          isError: true,
        },
      ]);
    } finally {
      setIsPublishingDraft(false);
    }
  };

  const cancelDraftCreation = (msgId: string) => {
    setWizardState(INITIAL_WIZARD_STATE);
    setMessages((prev) =>
      prev
        .map((m) =>
          m.id === msgId && m.eventDraftPreview
            ? {
                ...m,
                eventDraftPreview: {
                  ...m.eventDraftPreview,
                  submittedStatus: 'CANCELLED' as const,
                },
              }
            : m
        )
        .concat({
          id: `jrv-cancel-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          content: 'Criação cancelada. Quando quiser criar um novo evento, é só chamar!',
        })
    );
  };

  const executeUiAction = async (
    action: LdsAction,
    promptText: string
  ): Promise<{ label?: string; suggestedEvents?: Evento[] }> => {
    const role = currentUser.perfil;

    switch (action.type) {
      case 'LIST_OPEN_EVENTS': {
        const open = getOpenAvailableEvents(eventos, inscricoes, currentUser.id_usuario).slice(
          0,
          4
        );
        return {
          label: open.length > 0 ? `${open.length} evento(s) disponível(is)` : undefined,
          suggestedEvents: open,
        };
      }

      case 'INSCRIBE_EVENT': {
        const target =
          (action.eventId ? eventos.find((e) => e.id_evento === action.eventId) : null) ||
          (action.eventTitle ? findMatchingEvento(action.eventTitle, eventos) : null) ||
          findMatchingEvento(promptText, eventos);

        if (!target) return {};
        if (target.status !== 'PUBLICADO') return {};
        if (subscribedEventIds.has(target.id_evento)) {
          onNavigateTab('minhas_inscricoes');
          return { label: `Navegado para Inscrições (${target.titulo})` };
        }
        await onInscrever(target.id_evento);
        return { label: `Inscrição executada: ${target.titulo}` };
      }

      case 'OPEN_EVENT_DETAILS': {
        const target =
          (action.eventId ? eventos.find((e) => e.id_evento === action.eventId) : null) ||
          (action.eventTitle ? findMatchingEvento(action.eventTitle, eventos) : null);
        if (target) {
          onOpenDetails(target);
          return { label: `Detalhes abertos: ${target.titulo}` };
        }
        return {};
      }

      case 'OPEN_CREATE_EVENT': {
        if (role === 'PROFESSOR' || role === 'ADMINISTRADOR') {
          onOpenCreateModal();
          setIsExpanded(false);
          return { label: 'Modal de criação de evento aberto' };
        }
        return {};
      }

      case 'OPEN_ATTENDANCE': {
        if (role === 'PROFESSOR' || role === 'ADMINISTRADOR') {
          const target =
            (action.eventId ? eventos.find((e) => e.id_evento === action.eventId) : null) ||
            eventos.find((e) => e.id_organizador === currentUser.id_usuario) ||
            eventos[0];
          if (target) {
            onOpenAttendanceForEvent(target.id_evento);
            setIsExpanded(false);
            return { label: `Frequência aberta: ${target.titulo}` };
          }
          onNavigateTab('inscritos_frequencia');
          setIsExpanded(false);
          return { label: 'Aba Inscritos e Presença aberta' };
        }
        return {};
      }

      case 'DOWNLOAD_CERTIFICATE': {
        const myCerts = certificados.filter(
          (c) =>
            (c.id_usuario && c.id_usuario === currentUser.id_usuario) ||
            c.participante_nome?.trim().toLowerCase() === currentUser.nome.trim().toLowerCase()
        );
        const targetCert =
          (action.certificateId
            ? myCerts.find((c) => c.id_certificado === action.certificateId)
            : null) || myCerts[0];
        if (targetCert) {
          gerarCertificadoPDF(targetCert);
          onNavigateTab('certificados');
          return { label: `PDF gerado: ${targetCert.evento_titulo}` };
        }
        onNavigateTab('certificados');
        return { label: 'Aba Certificados aberta' };
      }

      case 'NAVIGATE': {
        if (!action.targetTab || !VALID_TABS.has(action.targetTab)) return {};
        if (
          (action.targetTab === 'moderacao_usuarios' ||
            action.targetTab === 'moderacao_certificados') &&
          role !== 'ADMINISTRADOR'
        ) {
          return {};
        }
        if (
          (action.targetTab === 'meus_eventos' ||
            action.targetTab === 'inscritos_frequencia' ||
            action.targetTab === 'feedbacks_eventos') &&
          role === 'PARTICIPANTE'
        ) {
          return {};
        }
        onNavigateTab(action.targetTab);
        setIsExpanded(false);
        return { label: 'Tela atualizada automaticamente' };
      }

      default:
        return {};
    }
  };

  const buildRemoteRichFields = (
    data: any
  ): {
    copilotCopy?: AssistantCopilotCopy;
    copilotCover?: AssistantCopilotCover;
  } => {

    let copilotCopy: AssistantCopilotCopy | undefined;
    let copilotCover: AssistantCopilotCover | undefined;
    if (canCreateEvents && data?.copilot && data.copilot.kind && data.copilot.kind !== 'NONE') {
      const tipoEvento: TipoEvento =
        normalizeEventTypeValue(data.copilot.tipoEvento) || 'Palestra';
      const categoria: CategoriaEvento =
        normalizeCategoryValue(data.copilot.categoria) || suggestCategoryForEventType(tipoEvento);
      const title = data.copilot.title || 'Novo Evento IFCE';

      if (data.copilot.kind === 'COVER') {
        const bannerUrl =
          generateEventCoverDataUrl({
            titulo: title,
            tipoEvento,
            categoria,
            cargaHoraria: 8,
            modalidade: 'Presencial',
            variant: 0,
          }) ||
          getEventBannerSrc({
            id_evento: 0,
            titulo: title,
            tipo_evento: tipoEvento,
            categoria,
            modalidade: 'Presencial',
            banner_url: null,
          });
        copilotCover = {
          title,
          tipoEvento,
          categoria,
          variant: 0,
          bannerUrl,
        };
      } else if (data.copilot.kind === 'DESCRIPTION' || data.copilot.kind === 'SCHEDULE') {
        const fallbackText =
          data.copilot.kind === 'SCHEDULE'
            ? buildEventScheduleText({ titulo: title, tipoEvento, cargaHoraria: 8 })
            : buildPersuasiveDescription({
                titulo: title,
                tipoEvento,
                categoria,
                cargaHoraria: 8,
                modalidade: 'Presencial',
              });
        copilotCopy = {
          kind: data.copilot.kind,
          title,
          tipoEvento,
          categoria,
          text:
            typeof data.copilot.content === 'string' && data.copilot.content.trim()
              ? data.copilot.content.trim()
              : fallbackText,
        };
      }
    }

    return { copilotCopy, copilotCover };
  };

  const sendMessage = async (textOverride?: string) => {
    const clean = (textOverride ?? inputText).trim();
    if (!clean || isSending || isPublishingDraft) return;

    setHasUserInteracted(true);

    const userMsg: LdsMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: clean,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };

    const historySnapshot = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInputText('');

    if (clean.toLowerCase() === 'ver meus eventos' && canCreateEvents) {
      onNavigateTab('meus_eventos');
      setIsExpanded(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `jrv-nav-${Date.now()}`,
          role: 'assistant',
          content: 'Abrindo "Meus Eventos" para você gerenciar seu evento recém-criado.',
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          actionAppliedLabel: 'Aba Meus Eventos aberta',
        },
      ]);
      return;
    }

    if (wizardState.active && canCreateEvents) {
      const stepResult = advanceEventCreationWizard(wizardState, clean);
      setWizardState(stepResult.nextState);

      if (stepResult.shouldExecuteAction) {
        const lastDraftMsg = [...messages]
          .reverse()
          .find((m) => m.eventDraftPreview && !m.eventDraftPreview.submittedStatus);
        if (lastDraftMsg?.eventDraftPreview) {
          await publishEventDraft(
            lastDraftMsg.id,
            lastDraftMsg.eventDraftPreview,
            stepResult.shouldExecuteAction
          );
          return;
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `jrv-wiz-${Date.now()}`,
          role: 'assistant',
          content: stepResult.reply,
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          quickOptions: stepResult.quickOptions,
          eventDraftPreview: stepResult.eventDraftPreview,
        },
      ]);
      return;
    }

    if (isCreateEventWizardIntent(clean)) {
      if (!canCreateEvents) {
        setMessages((prev) => [
          ...prev,
          {
            id: `jrv-rbac-${Date.now()}`,
            role: 'assistant',
            content:
              'Por segurança institucional, apenas **Professores aprovados** ou **Administradores** podem criar novos eventos no IFCE Iventus.',
            timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        return;
      }

      const started = startEventCreationWizard(clean);
      setWizardState(started.state);
      setMessages((prev) => [
        ...prev,
        {
          id: `jrv-wiz-start-${Date.now()}`,
          role: 'assistant',
          content: started.reply,
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          quickOptions: started.quickOptions,
        },
      ]);
      return;
    }

    setIsSending(true);
    try {
      const response = await apiFetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          currentTab,
          history: historySnapshot,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data?.success) {
        const action: LdsAction = data.action || { type: 'NONE' };
        const execResult = await executeUiAction(action, clean);
        const rich = buildRemoteRichFields(data);
        const assistantMsg: LdsMessage = {
          id: `jrv-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          suggestedEvents: execResult.suggestedEvents,
          actionAppliedLabel: execResult.label,
          copilotCopy: rich.copilotCopy,
          copilotCover: rich.copilotCover,
        };
        setMessages((prev) => [...prev, assistantMsg]);
        return;
      }

      if (response.status === 400 && data?.errorCode === 'EMPTY_MESSAGE') {
        setMessages((prev) => [
          ...prev,
          {
            id: `jrv-empty-${Date.now()}`,
            role: 'assistant',
            content: 'Digite uma pergunta ou escolha uma das sugestões abaixo para o Edu ajudar você.',
            timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        return;
      }

      const fallbackMeta = buildFriendlyAssistantFallbackNotice(response.status, data);
      const local = resolveLocalLdsAssistant(clean, {
        currentUser,
        currentTab,
        eventos,
        inscricoes,
        certificados,
        allUsers,
        feedbacks,
      });
      const execResult = await executeUiAction(local.action, clean);
      const assistantMsg: LdsMessage = {
        id: `jrv-${Date.now()}`,
        role: 'assistant',
        content: local.reply,
        notice: fallbackMeta.notice,
        noticeTone: fallbackMeta.tone,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        suggestedEvents: local.suggestedEvents || execResult.suggestedEvents,
        quickOptions: local.quickOptions,
        copilotCopy: local.copilotCopy,
        copilotCover: local.copilotCover,
        actionAppliedLabel: execResult.label,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      const fallbackMeta = buildFriendlyAssistantFallbackNotice(503, null);
      const local = resolveLocalLdsAssistant(clean, {
        currentUser,
        currentTab,
        eventos,
        inscricoes,
        certificados,
        allUsers,
        feedbacks,
      });
      const execResult = await executeUiAction(local.action, clean);
      setMessages((prev) => [
        ...prev,
        {
          id: `jrv-${Date.now()}`,
          role: 'assistant',
          content: local.reply,
          notice: fallbackMeta.notice,
          noticeTone: fallbackMeta.tone,
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          suggestedEvents: local.suggestedEvents || execResult.suggestedEvents,
          quickOptions: local.quickOptions,
          copilotCopy: local.copilotCopy,
          copilotCover: local.copilotCover,
          actionAppliedLabel: execResult.label,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const handleToggleFloatingButton = () => {
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    if (!hasOpenedOnce || !hasUserInteracted) {
      setIsExpanded(true);
      setHasOpenedOnce(true);
    }
    setIsOpen(true);
  };

  const renderCompactHeaderAvatar = (showPortrait: boolean) => {
    if (!showPortrait || avatarImgFailed) {
      return (
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-700 border border-emerald-500/50 dark:border-emerald-400/40 flex items-center justify-center shrink-0 shadow-sm transition-all duration-300">
          {faceIconFailed ? (
            <JarvisLogoMark className="w-5 h-5 sm:w-6 sm:h-6" />
          ) : (
            <img
              src={JARVIS_FACE_ICON}
              alt="Edu"
              referrerPolicy="no-referrer"
              onError={() => setFaceIconFailed(true)}
              className="w-5 h-5 sm:w-6 sm:h-6 object-contain"
            />
          )}
        </div>
      );
    }

    return (
      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-b from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-900 border border-emerald-500/45 dark:border-emerald-400/35 overflow-hidden shrink-0 shadow-sm transition-all duration-300">
        <img
          src={JARVIS_FULLBODY_AVATAR}
          alt="Avatar Edu"
          referrerPolicy="no-referrer"
          onError={() => setAvatarImgFailed(true)}
          className="w-full h-full object-cover object-top scale-[1.35] translate-y-0.5"
        />
      </div>
    );
  };

  const renderMessageRichContent = (msg: LdsMessage) => {
    return (
      <>
        {/* Copilot Persuasive Copy / Schedule Card */}
        {msg.copilotCopy && (
          <div className="w-full max-w-full rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-950/75 backdrop-blur-xl p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-3 text-slate-900 dark:text-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {msg.copilotCopy.kind === 'SCHEDULE'
                    ? 'Cronograma Sugerido'
                    : 'Descrição Persuasiva'}
                </span>
              </span>
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate">
                {msg.copilotCopy.tipoEvento}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900/80 text-xs leading-relaxed whitespace-pre-line max-h-56 overflow-y-auto iv-chat-scroll text-slate-800 dark:text-slate-200 break-words">
              {msg.copilotCopy.text}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyText(msg.id, msg.copilotCopy!.text)}
                className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedId === msg.id ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar texto</span>
                  </>
                )}
              </button>

              {canCreateEvents && (
                <button
                  type="button"
                  onClick={() =>
                    handleApplyToCreateModal({
                      titulo: msg.copilotCopy!.title,
                      tipo_evento: msg.copilotCopy!.tipoEvento,
                      categoria: msg.copilotCopy!.categoria,
                      descricao: msg.copilotCopy!.text,
                    })
                  }
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Usar em novo evento</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Copilot Cover / Banner Generator Card */}
        {msg.copilotCover && (
          <div className="w-full max-w-full rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-950/75 overflow-hidden shadow-sm dark:shadow-lg text-slate-900 dark:text-slate-100">
            <div className="relative h-32 sm:h-40 w-full bg-slate-200 dark:bg-slate-950 overflow-hidden">
              <img
                src={msg.copilotCover.bannerUrl}
                alt={`Capa gerada para ${msg.copilotCover.title}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-3 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {msg.copilotCover.title}
                </p>
                <span className="text-[11px] font-mono text-sky-700 dark:text-sky-300 font-semibold shrink-0 tabular-nums">
                  Estilo #{msg.copilotCover.variant + 1}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCycleCopilotCover(msg.id)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Trocar estilo</span>
                </button>
                <a
                  href={msg.copilotCover.bannerUrl}
                  download={`capa-${msg.copilotCover.title
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')}.png`}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar PNG</span>
                </a>
                {canCreateEvents && (
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyToCreateModal({
                        titulo: msg.copilotCover!.title,
                        tipo_evento: msg.copilotCover!.tipoEvento,
                        categoria: msg.copilotCover!.categoria,
                        banner_url: msg.copilotCover!.bannerUrl,
                      })
                    }
                    className="flex-1 min-w-[140px] px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Usar em novo evento</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Interactive Draft Preview Card for Event Creation Wizard Step 6 */}
        {msg.eventDraftPreview && (
          <div className="w-full max-w-full rounded-2xl border border-emerald-400/60 dark:border-emerald-400/30 bg-white dark:bg-slate-950/75 shadow-sm dark:shadow-lg overflow-hidden text-slate-900 dark:text-slate-100">
            <div className="relative h-28 sm:h-32 w-full bg-slate-900 overflow-hidden">
              <img
                src={msg.eventDraftPreview.banner_url}
                alt={msg.eventDraftPreview.titulo}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-95"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-100">
                <span className="text-emerald-300 font-semibold truncate">
                  {msg.eventDraftPreview.tipo_evento}
                </span>
                <span className="font-mono text-slate-200 tabular-nums shrink-0">
                  {msg.eventDraftPreview.carga_horaria}h · {msg.eventDraftPreview.modalidade}
                </span>
              </div>
            </div>

            <div className="p-3.5 sm:p-4 space-y-2.5">
              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white break-words">
                {msg.eventDraftPreview.titulo}
              </h4>
              <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                <p className="flex items-center gap-2 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span className="tabular-nums truncate">
                    {msg.eventDraftPreview.data_formatada} · {msg.eventDraftPreview.horario_formatado}
                  </span>
                </p>
                <p className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">{msg.eventDraftPreview.local}</span>
                </p>
                <p className="flex items-start gap-2 min-w-0">
                  <Tag className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span className="line-clamp-2 text-slate-600 dark:text-slate-400">
                    {msg.eventDraftPreview.descricao}
                  </span>
                </p>
              </div>

              {msg.eventDraftPreview.submittedStatus ? (
                <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {msg.eventDraftPreview.submittedStatus === 'CANCELLED'
                    ? 'Criação cancelada.'
                    : msg.eventDraftPreview.submittedStatus === 'PUBLICADO'
                    ? 'Publicado oficialmente no catálogo'
                    : 'Salvo como rascunho'}
                </div>
              ) : (
                <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    disabled={isPublishingDraft}
                    onClick={() =>
                      publishEventDraft(msg.id, msg.eventDraftPreview!, 'PUBLICADO')
                    }
                    className="flex-1 min-w-[130px] py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {isPublishingDraft && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Publicar evento</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPublishingDraft}
                    onClick={() => handleCycleDraftCover(msg.id)}
                    className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    title="Alternar estilo da capa"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Capa</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPublishingDraft}
                    onClick={() =>
                      publishEventDraft(msg.id, msg.eventDraftPreview!, 'RASCUNHO')
                    }
                    className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    Rascunho
                  </button>
                  <button
                    type="button"
                    disabled={isPublishingDraft}
                    onClick={() =>
                      handleApplyToCreateModal({
                        titulo: msg.eventDraftPreview!.titulo,
                        tipo_evento: msg.eventDraftPreview!.tipo_evento,
                        categoria: msg.eventDraftPreview!.categoria,
                        data_formatada: msg.eventDraftPreview!.data_formatada,
                        horario_formatado: msg.eventDraftPreview!.horario_formatado,
                        carga_horaria: msg.eventDraftPreview!.carga_horaria,
                        limite_vagas: msg.eventDraftPreview!.limite_vagas,
                        local: msg.eventDraftPreview!.local,
                        modalidade: msg.eventDraftPreview!.modalidade,
                        descricao: msg.eventDraftPreview!.descricao,
                        banner_url: msg.eventDraftPreview!.banner_url,
                      })
                    }
                    className="py-2 px-3 rounded-xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 border border-sky-300 dark:border-sky-400/25 text-sky-800 dark:text-sky-200 text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={isPublishingDraft}
                    onClick={() => cancelDraftCreation(msg.id)}
                    className="py-2 px-2.5 rounded-xl text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Quick Interactive Choice Buttons */}
        {msg.quickOptions && msg.quickOptions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 max-w-full">
            {msg.quickOptions.map((opt) => (
              <button
                key={`${msg.id}-${opt}`}
                type="button"
                disabled={isSending || isPublishingDraft}
                onClick={() => sendMessage(opt)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 text-left break-words max-w-full ${
                  opt.toLowerCase().includes('cancelar')
                    ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-500/25'
                    : 'bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-400/30'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        )}

        {/* Suggested Event Cards */}
        {msg.suggestedEvents && msg.suggestedEvents.length > 0 && (
          <div className="w-full max-w-full space-y-2 pt-0.5">
            {msg.suggestedEvents.map((ev) => {
              const alreadyEnrolled = subscribedEventIds.has(ev.id_evento);
              const evTheme = getEventTheme(ev);
              const EvIcon = evTheme.icon;
              return (
                <div
                  key={`jrv-ev-${msg.id}-${ev.id_evento}`}
                  className="p-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-950/75 hover:border-emerald-500 dark:hover:border-emerald-400/40 text-slate-900 dark:text-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 transition-all duration-200"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-slate-800/90 border border-emerald-300 dark:border-white/10 flex items-center justify-center shrink-0 text-emerald-700 dark:text-emerald-400">
                      <EvIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {ev.titulo}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate tabular-nums">
                        {evTheme.shortLabel} · {ev.carga_horaria || 20}h ·{' '}
                        {ev.data_formatada || ev.data_inicio}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(ev)}
                      className="p-2 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-200 transition-all cursor-pointer"
                      title="Ver detalhes"
                      aria-label={`Ver detalhes de ${ev.titulo}`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    {alreadyEnrolled ? (
                      <span className="px-2.5 py-1.5 rounded-lg text-emerald-700 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap">
                        Inscrito
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onInscrever(ev.id_evento)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Inscrever-se</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </>
    );
  };

  return (
    <>
      {/* =====================================================================
          EXPANDED FULLSCREEN JARVIS WORKSPACE
         ===================================================================== */}
      {isOpen && isExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edu — Conectando você à Educação"
          className="fixed inset-0 z-50 bg-slate-900/45 dark:bg-slate-950/90 backdrop-blur-xl p-0 sm:p-4 md:p-6 flex items-center justify-center overflow-hidden iv-fade-up"
        >
          {/* Subtle atmospheric studio backdrop */}
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
            <div className="absolute -top-24 left-1/4 w-[480px] h-[480px] rounded-full bg-emerald-500/12 blur-3xl" />
            <div className="absolute bottom-0 right-1/4 w-[440px] h-[440px] rounded-full bg-sky-500/12 blur-3xl" />
          </div>

          <section className="relative z-10 w-full max-w-5xl h-[100dvh] sm:h-full rounded-none sm:rounded-3xl bg-white dark:bg-slate-900/95 backdrop-blur-2xl border-0 sm:border border-slate-300 dark:border-white/15 shadow-2xl shadow-slate-950/30 dark:shadow-black/70 text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden">
            {/* Polished Workspace Header */}
            <header className="px-3 sm:px-6 lg:px-7 py-2.5 sm:py-3.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/95 dark:bg-slate-900/85 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                {renderCompactHeaderAvatar(hasUserInteracted)}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-sm sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                      Edu
                    </h2>
                    <span className="hidden sm:inline-block text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                      Conectando você à Educação
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                    Assistente Acadêmico IFCE · {firstName}
                    {wizardState.active ? ' · Criando evento' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResetConversation}
                  className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 min-h-[38px]"
                  title="Reiniciar conversa"
                  aria-label="Limpar conversa"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Limpar</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 min-h-[38px]"
                  title="Minimizar para janela flutuante"
                  aria-label="Minimizar Edu"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Minimizar</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsExpanded(false);
                    setIsOpen(false);
                  }}
                  className="p-2 rounded-xl bg-white dark:bg-white/5 hover:bg-rose-50 dark:hover:bg-rose-500/20 border border-slate-300 dark:border-white/10 hover:border-rose-300 dark:hover:border-rose-400/30 text-slate-700 dark:text-slate-200 hover:text-rose-700 dark:hover:text-white transition-all cursor-pointer shrink-0 min-h-[38px] min-w-[38px] flex items-center justify-center"
                  title="Fechar Edu"
                  aria-label="Fechar Edu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Main Scrollable Viewport with Smooth Avatar Collapse */}
            <div
              ref={scrollContainerRef}
              className="flex-1 overflow-y-auto overflow-x-hidden iv-chat-scroll px-3 sm:px-6 lg:px-8 py-4 sm:py-6 bg-slate-50/50 dark:bg-slate-950/35"
            >
              {/* Initial Full-Body 3D Showcase (fades out & collapses smoothly after 1st message) */}
              <div
                aria-hidden={hasUserInteracted}
                className={`grid transition-all duration-500 ease-out ${
                  hasUserInteracted
                    ? 'grid-rows-[0fr] opacity-0 scale-95 -translate-y-4 pointer-events-none'
                    : 'grid-rows-[1fr] opacity-100 scale-100 translate-y-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="max-w-4xl mx-auto flex flex-col items-center text-center pt-0 sm:pt-2 pb-3 space-y-3 sm:space-y-5">
                    {/* Full-Body 3D Mascot */}
                    <div className="relative flex flex-col items-center justify-center">
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-4 bottom-2 h-16 sm:h-24 rounded-full bg-emerald-500/20 blur-3xl"
                      />
                      {avatarImgFailed ? (
                        <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-3xl bg-slate-100 dark:bg-slate-800/80 border border-emerald-400/40 flex items-center justify-center">
                          <JarvisLogoMark className="w-14 h-14 sm:w-18 sm:h-18" />
                        </div>
                      ) : (
                        <img
                          src={JARVIS_FULLBODY_AVATAR}
                          alt="Edu — Assistente Acadêmico 3D do IFCE"
                          referrerPolicy="no-referrer"
                          onError={() => setAvatarImgFailed(true)}
                          className="relative h-32 sm:h-52 md:h-64 w-auto object-contain iv-float-3d drop-shadow-[0_20px_32px_rgba(16,185,129,0.25)] select-none"
                        />
                      )}
                      <div
                        aria-hidden="true"
                        className="w-28 sm:w-36 h-2.5 sm:h-3 rounded-full bg-emerald-400/25 blur-md -mt-1"
                      />
                    </div>

                    {/* Welcoming Headline & Subtitle */}
                    <div className="space-y-1.5 sm:space-y-2 max-w-2xl px-1 sm:px-2">
                      <h1 className="font-display text-base sm:text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                        Olá! Sou o Edu — conectando você à Educação. Como posso ajudar hoje?
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {canCreateEvents
                          ? 'Crie eventos pelo chat, gere capas em PNG, descrições e cronogramas completos para suas atividades.'
                          : 'Acompanhe suas horas complementares, seus selos de conquista e descubra eventos abertos para se inscrever.'}
                      </p>
                    </div>

                    {/* Starter Action Grid */}
                    <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 text-left pt-1">
                      {starterShowcaseCards.map((card) => {
                        const CardIcon = card.icon;
                        return (
                          <button
                            key={card.title}
                            type="button"
                            tabIndex={hasUserInteracted ? -1 : 0}
                            onClick={() => sendMessage(card.prompt)}
                            className={`group p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-950/65 hover:bg-emerald-50/40 dark:hover:bg-slate-950/90 border border-slate-300 dark:border-white/10 ${card.accentBorder} transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between gap-2.5 shadow-2xs`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div
                                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center shrink-0 ${card.iconTint}`}
                              >
                                <CardIcon className="w-4 h-4" />
                              </div>
                              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors whitespace-nowrap">
                                Iniciar →
                              </span>
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                {card.title}
                              </h3>
                              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                                {card.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Conversation Stream (appears smoothly once user interacts) */}
              {hasUserInteracted && (
                <div className="max-w-3xl mx-auto w-full space-y-4 sm:space-y-5 animate-fade-in">
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-2 iv-fade-up min-w-0`}
                      >
                        <div
                          className={`flex items-start gap-2 sm:gap-3 min-w-0 ${
                            isUser
                              ? 'max-w-[90%] sm:max-w-[78%] justify-end'
                              : 'w-full sm:max-w-[88%]'
                          }`}
                        >
                          {!isUser && renderCompactHeaderAvatar(true)}
                          <div
                            className={`rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm leading-relaxed break-words [overflow-wrap:anywhere] min-w-0 ${
                              isUser
                                ? 'bg-emerald-700 text-white rounded-br-md border border-emerald-800/40 shadow-sm'
                                : msg.isError
                                ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200 border border-rose-300 dark:border-rose-500/40 rounded-bl-md'
                                : 'bg-white dark:bg-slate-800/85 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/10 rounded-bl-md shadow-2xs'
                            }`}
                          >
                            {msg.notice && (
                              <div
                                className={`mb-2.5 rounded-xl px-3 py-2 text-[11px] sm:text-xs leading-snug flex items-start gap-2 border ${
                                  msg.noticeTone === 'warning'
                                    ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-400/30 text-amber-900 dark:text-amber-200'
                                    : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-400/25 text-emerald-900 dark:text-emerald-200'
                                }`}
                              >
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>{msg.notice}</span>
                              </div>
                            )}

                            <div>{renderFormattedText(msg.content, isUser)}</div>

                            {msg.actionAppliedLabel && (
                              <div
                                className={`mt-2.5 pt-2 border-t flex items-center gap-1.5 text-xs font-semibold ${
                                  isUser
                                    ? 'border-white/20 text-emerald-100'
                                    : 'border-slate-200 dark:border-white/10 text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{msg.actionAppliedLabel}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {!isUser && (
                          <div className="pl-0 sm:pl-11 w-full min-w-0 flex flex-col items-start space-y-2.5">
                            {renderMessageRichContent(msg)}
                          </div>
                        )}

                        <span
                          className={`text-[10px] font-mono text-slate-600 dark:text-slate-400 tabular-nums ${
                            isUser ? 'px-1' : 'pl-1 sm:pl-11'
                          }`}
                        >
                          {msg.timestamp}
                        </span>
                      </div>
                    );
                  })}

                  {(isSending || isPublishingDraft) && (
                    <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 pl-1 sm:pl-11">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-700 dark:text-emerald-400" />
                      <span>
                        {isPublishingDraft
                          ? 'Edu está publicando seu evento...'
                          : 'Edu está processando...'}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Composer Bar */}
            <footer className="border-t border-slate-200 dark:border-white/10 bg-slate-50/95 dark:bg-slate-900/95 px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shrink-0">
              <div className="max-w-3xl mx-auto space-y-2.5">
                {hasUserInteracted && (
                  <div className="flex items-center gap-1.5 overflow-x-auto iv-chat-scroll pb-0.5">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={`fs-${prompt}`}
                        type="button"
                        disabled={isSending || isPublishingDraft}
                        onClick={() => sendMessage(prompt)}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-white/5 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 text-slate-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-200 border border-slate-300 dark:border-white/10 hover:border-emerald-400 dark:hover:border-emerald-400/35 text-xs font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleSubmit}
                  className="flex items-center gap-2 rounded-2xl bg-white dark:bg-slate-950/85 border border-slate-300 dark:border-white/15 focus-within:border-emerald-600 dark:focus-within:border-emerald-400/60 p-1.5 transition-colors shadow-2xs"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      wizardState.active
                        ? 'Responda ao passo atual ou digite "cancelar"...'
                        : 'Digite sua dúvida ou comando para o Edu...'
                    }
                    disabled={isSending || isPublishingDraft}
                    maxLength={1200}
                    className="flex-1 min-w-0 px-3 py-2 bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none min-h-[40px]"
                  />
                  <button
                    type="submit"
                    disabled={isSending || isPublishingDraft || !inputText.trim()}
                    aria-label="Enviar mensagem para Edu"
                    className="px-3.5 sm:px-4 h-10 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-xs flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Enviar</span>
                  </button>
                </form>
              </div>
            </footer>
          </section>
        </div>
      )}

      {/* =====================================================================
          COMPACT FLOATING DRAWER + INSTITUTIONAL AI BUTTON
         ===================================================================== */}
      <div className="fixed bottom-[4.75rem] left-2.5 right-2.5 sm:left-auto sm:right-6 lg:bottom-6 z-50 flex flex-col items-stretch sm:items-end gap-2.5 sm:gap-3 pointer-events-none">
        {isOpen && !isExpanded && (
          <section
            aria-label="Janela do Assistente Acadêmico Edu"
            className="pointer-events-auto w-full sm:w-[420px] md:w-[440px] h-[min(540px,calc(100dvh-9.5rem))] lg:h-[min(560px,calc(100dvh-7.5rem))] bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/15 shadow-2xl shadow-slate-950/25 dark:shadow-black/65 text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden iv-modal-in"
          >
            {/* Compact Header */}
            <header className="px-3.5 sm:px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/95 dark:bg-slate-900/85 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                {renderCompactHeaderAvatar(true)}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <h2 className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white leading-none shrink-0">
                      Edu
                    </h2>
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                      Conectando você à Educação
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-1">
                    {canCreateEvents ? 'Copiloto IFCE' : 'Assistente Acadêmico'} ·{' '}
                    {currentUser.perfil.toLowerCase()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsExpanded(true)}
                  className="p-2 rounded-xl hover:bg-slate-200/75 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-all cursor-pointer"
                  title="Expandir para tela cheia"
                  aria-label="Expandir Edu para tela cheia"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetConversation}
                  className="p-2 rounded-xl hover:bg-slate-200/75 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-all cursor-pointer"
                  title="Limpar conversa"
                  aria-label="Limpar conversa"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-200/75 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-all cursor-pointer"
                  title="Fechar Edu"
                  aria-label="Fechar Edu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Compact Messages History */}
            <div
              ref={scrollContainerRef}
              className="flex-1 overflow-y-auto overflow-x-hidden iv-chat-scroll p-3 sm:p-4 space-y-3.5 bg-slate-50/70 dark:bg-slate-950/35"
            >
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1.5 iv-fade-up min-w-0`}
                  >
                    <div
                      className={`flex items-start gap-2 min-w-0 ${
                        isUser ? 'max-w-[90%] justify-end' : 'max-w-full'
                      }`}
                    >
                      {!isUser && renderCompactHeaderAvatar(true)}
                      <div
                        className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed break-words [overflow-wrap:anywhere] min-w-0 ${
                          isUser
                            ? 'bg-emerald-700 text-white rounded-br-md border border-emerald-800/40 shadow-xs'
                            : msg.isError
                            ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200 border border-rose-300 dark:border-rose-500/40 rounded-bl-md'
                            : 'bg-white dark:bg-slate-800/85 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/10 rounded-bl-md shadow-2xs'
                        }`}
                      >
                        {msg.notice && (
                          <div
                            className={`mb-2 rounded-xl px-2.5 py-2 text-[11px] leading-snug flex items-start gap-1.5 border ${
                              msg.noticeTone === 'warning'
                                ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-400/30 text-amber-900 dark:text-amber-200'
                                : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-400/25 text-emerald-900 dark:text-emerald-200'
                            }`}
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{msg.notice}</span>
                          </div>
                        )}

                        <div>{renderFormattedText(msg.content, isUser)}</div>

                        {msg.actionAppliedLabel && (
                          <div
                            className={`mt-2 pt-2 border-t flex items-center gap-1.5 text-[11px] font-semibold ${
                              isUser
                                ? 'border-white/20 text-emerald-100'
                                : 'border-slate-200 dark:border-white/10 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{msg.actionAppliedLabel}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {!isUser && (
                      <div className="w-full min-w-0 flex flex-col items-start space-y-2 pl-0 sm:pl-10">
                        {renderMessageRichContent(msg)}
                      </div>
                    )}

                    <span
                      className={`text-[10px] font-mono text-slate-600 dark:text-slate-400 tabular-nums ${
                        isUser ? 'px-1' : 'pl-1 sm:pl-10'
                      }`}
                    >
                      {msg.timestamp}
                    </span>
                  </div>
                );
              })}

              {(isSending || isPublishingDraft) && (
                <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 px-1 py-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700 dark:text-emerald-400" />
                  <span>
                    {isPublishingDraft
                      ? 'Edu está publicando seu evento...'
                      : 'Edu está pensando...'}
                  </span>
                </div>
              )}
            </div>

            {/* Quick Suggestion Strip */}
            <div className="px-3 py-2 border-t border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-slate-900/85 iv-chat-scroll flex items-center gap-1.5 overflow-x-auto shrink-0">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isSending || isPublishingDraft}
                  onClick={() => sendMessage(prompt)}
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 text-slate-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-200 border border-slate-300 dark:border-white/10 hover:border-emerald-400 dark:hover:border-emerald-400/35 text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Compact Input Bar */}
            <form
              onSubmit={handleSubmit}
              className="p-2.5 sm:p-3 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/95 flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  wizardState.active
                    ? 'Responda ao passo atual ou digite "cancelar"...'
                    : 'Pergunte algo ao Edu...'
                }
                disabled={isSending || isPublishingDraft}
                maxLength={1200}
                className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 focus:border-emerald-600 dark:focus:border-emerald-400/60 text-xs text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all min-h-[40px]"
              />
              <button
                type="submit"
                disabled={isSending || isPublishingDraft || !inputText.trim()}
                aria-label="Enviar mensagem para Edu"
                className="w-10 h-10 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white flex items-center justify-center transition-all disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </section>
        )}

        {/* Traditional Green Floating Edu Button with Stylized Face Icon */}
        {!isExpanded && (
          <button
            type="button"
            onClick={handleToggleFloatingButton}
            title={isOpen ? 'Fechar Edu' : 'Edu — Conectando você à Educação'}
            aria-label={isOpen ? 'Fechar assistente Edu' : 'Abrir assistente inteligente Edu'}
            aria-expanded={isOpen}
            className="pointer-events-auto self-end group relative flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-700 text-white shadow-2xl shadow-emerald-950/35 dark:shadow-black/65 border border-emerald-400/40 ring-1 ring-white/15 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:scale-105 active:scale-95 cursor-pointer"
          >
            {!isOpen && (
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-emerald-600 opacity-35 iv-pulse-ring pointer-events-none"
              />
            )}
            <span className="relative flex items-center justify-center">
              {isOpen ? (
                <X className="w-5 h-5 text-white transition-transform duration-300 group-hover:rotate-90" />
              ) : faceIconFailed ? (
                <JarvisLogoMark className="w-7 h-7 transition-transform duration-300 group-hover:scale-105" />
              ) : (
                <img
                  src={JARVIS_FACE_ICON}
                  alt="Edu"
                  referrerPolicy="no-referrer"
                  onError={() => setFaceIconFailed(true)}
                  className="w-8 h-8 sm:w-9 sm:h-9 object-contain drop-shadow-xs transition-transform duration-300 group-hover:scale-105"
                />
              )}
            </span>
          </button>
        )}
      </div>
    </>
  );
};
