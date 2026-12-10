import React, { useState, useEffect, useCallback } from 'react';
import { store } from './services/store';
import {
  Usuario,
  Evento,
  Atividade,
  Inscricao,
  Certificado,
  Frequencia,
  StatusConta,
  PerfilUsuario,
  EventoFeedback,
  EventoAuditLog,
  StaffOrganizerSummary,
  StatusPresenca,
} from './types';
import { Navbar } from './components/layout/Navbar';
import { Sidebar, ActiveTab } from './components/layout/Sidebar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { DashboardView } from './components/views/DashboardView';
import { CatalogView } from './components/views/CatalogView';
import { MyRegistrationsView } from './components/views/MyRegistrationsView';
import { MyCertificatesView } from './components/views/MyCertificatesView';
import { ProfileView } from './components/views/ProfileView';
import { AttendanceView, EventAttendancePayload } from './components/views/AttendanceView';
import { AdminUsersView } from './components/views/AdminUsersView';
import { AdminCertificatesView } from './components/views/AdminCertificatesView';
import { CertificateValidatorView } from './components/views/CertificateValidatorView';
import { EventFeedbacksView } from './components/views/EventFeedbacksView';
import { ReportsDashboardView } from './components/views/ReportsDashboardView';
import {
  CreateEventModal,
  CreateEventPayload,
  CreateEventPrefill,
} from './components/modals/CreateEventModal';
import { EditEventModal, EditEventPayload } from './components/modals/EditEventModal';
import { isUserEventoCreatorOrAdmin } from './utils/eventHelpers';
import { EventDetailsModal } from './components/modals/EventDetailsModal';
import { LoginView } from './components/auth/LoginView';
import { RegisterView } from './components/auth/RegisterView';
import { ForgotPasswordView } from './components/auth/ForgotPasswordView';
import { ResetPasswordView } from './components/auth/ResetPasswordView';
import { VerifyEmailView } from './components/auth/VerifyEmailView';
import { Logo } from './components/common/Logo';
import { AccessibilityWidget } from './components/common/AccessibilityWidget';
import { ConfirmModal } from './components/common/ConfirmModal';
import { InstitutionalFooter } from './components/layout/InstitutionalFooter';
import { LegalDocumentsModal } from './components/legal/LegalDocumentsModal';
import { ConsentBanner } from './components/legal/ConsentBanner';
import { JarvisChat } from './components/assistant/JarvisChat';
import { LegalDocumentTab, openCookiePreferencesBanner } from './utils/accessibility';
import { useTheme } from './utils/theme';
import { Check, AlertCircle, Loader2 } from 'lucide-react';
import confetti from 'canvas-confetti';

const STORAGE_ACTIVE_TAB_KEY = 'ifce_iventus_active_tab';
const STORAGE_ATTENDANCE_EVENT_KEY = 'ifce_iventus_attendance_event_id';
const STORAGE_AUTH_VIEW_KEY = 'ifce_iventus_auth_view';

const VALID_TABS: readonly ActiveTab[] = [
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
];

function isValidTab(value: string | null | undefined): value is ActiveTab {
  return Boolean(value && VALID_TABS.includes(value as ActiveTab));
}

function isTabAllowedForRole(tab: ActiveTab, role: PerfilUsuario): boolean {
  if (tab === 'moderacao_usuarios' || tab === 'moderacao_certificados') {
    return role === 'ADMINISTRADOR';
  }
  if (
    tab === 'meus_eventos' ||
    tab === 'inscritos_frequencia' ||
    tab === 'feedbacks_eventos' ||
    tab === 'relatorios'
  ) {
    return role === 'PROFESSOR' || role === 'ADMINISTRADOR';
  }
  return true;
}

function readPersistedRouteState(): { tab: ActiveTab; eventId: number | null } {
  if (typeof window === 'undefined') return { tab: 'dashboard', eventId: null };

  try {
    const rawHash = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    if (rawHash) {
      const hashParams = new URLSearchParams(rawHash);
      const hashTab = hashParams.get('tab');
      const hashEventRaw = hashParams.get('evento');
      const hashEventId =
        hashEventRaw && /^\d+$/.test(hashEventRaw) ? Number(hashEventRaw) : null;
      if (isValidTab(hashTab)) {
        return { tab: hashTab, eventId: hashEventId };
      }
    }

    const savedTab = window.sessionStorage.getItem(STORAGE_ACTIVE_TAB_KEY);
    const savedEventRaw = window.sessionStorage.getItem(STORAGE_ATTENDANCE_EVENT_KEY);
    const savedEventId =
      savedEventRaw && /^\d+$/.test(savedEventRaw) ? Number(savedEventRaw) : null;
    if (isValidTab(savedTab)) {
      return { tab: savedTab, eventId: savedEventId };
    }
  } catch {
    // ignore storage/hash read issues
  }

  return { tab: 'dashboard', eventId: null };
}

function writePersistedRouteState(tab: ActiveTab, eventId: number | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_ACTIVE_TAB_KEY, tab);
    if (eventId && Number.isFinite(eventId)) {
      window.sessionStorage.setItem(STORAGE_ATTENDANCE_EVENT_KEY, String(eventId));
    } else {
      window.sessionStorage.removeItem(STORAGE_ATTENDANCE_EVENT_KEY);
    }

    const params = new URLSearchParams();
    params.set('tab', tab);
    if (tab === 'inscritos_frequencia' && eventId && Number.isFinite(eventId)) {
      params.set('evento', String(eventId));
    }
    const nextHash = `#${params.toString()}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${window.location.search}${nextHash}`
      );
    }
  } catch {
    // ignore storage/history restrictions
  }
}

function clearPersistedRouteState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(STORAGE_ACTIVE_TAB_KEY);
    window.sessionStorage.removeItem(STORAGE_ATTENDANCE_EVENT_KEY);
    if (window.location.hash) {
      window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}`);
    }
  } catch {
    // ignore
  }
}

async function apiFetch(
  url: string,
  options: RequestInit = {},
  tokenOverride?: string | null
): Promise<Response> {
  const token = tokenOverride !== undefined ? tokenOverride : store.getToken();
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(url, {
    cache: 'no-store',
    ...options,
    credentials: 'include',
    headers,
  });
}

export default function App() {
  useTheme();

  const [verifyToken, setVerifyToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const pathname = window.location.pathname.replace(/\/+$/, '');
    if (pathname === '/reset-password') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('reset_token')) return null;
    return params.get('token') || params.get('verify_token');
  });

  const [isVerifyEmailRoute, setIsVerifyEmailRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const pathname = window.location.pathname.replace(/\/+$/, '');
    if (pathname === '/reset-password') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('reset_token')) return false;
    const isPath = pathname === '/verify-email';
    return isPath || Boolean(params.get('token') || params.get('verify_token'));
  });

  const [resetToken, setResetToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const pathname = window.location.pathname.replace(/\/+$/, '');
    const params = new URLSearchParams(window.location.search);
    if (pathname === '/reset-password') {
      return params.get('token') || params.get('reset_token');
    }
    return params.get('reset_token');
  });

  const [authToken, setAuthToken] = useState<string | null>(() => store.getToken());
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [needsAdminSetup, setNeedsAdminSetup] = useState<boolean>(false);
  const [envWarning, setEnvWarning] = useState<string | null>(null);
  const [resetEmailHint, setResetEmailHint] = useState<string>('');
  const [authView, setAuthView] = useState<
    'login' | 'register' | 'forgot_password' | 'reset_password'
  >(() => {
    if (
      resetToken ||
      (typeof window !== 'undefined' &&
        window.location.pathname.replace(/\/+$/, '') === '/reset-password')
    ) {
      return 'reset_password';
    }
    if (typeof window !== 'undefined') {
      try {
        const saved = window.sessionStorage.getItem(STORAGE_AUTH_VIEW_KEY);
        if (saved === 'login' || saved === 'register' || saved === 'forgot_password') {
          return saved;
        }
      } catch {
        // ignore
      }
    }
    return 'login';
  });

  // Reactive Store States
  const [currentUser, setCurrentUser] = useState<Usuario>(store.getCurrentUser());
  const [allUsers, setAllUsers] = useState<Usuario[]>(store.getUsuarios());
  const [eventos, setEventos] = useState<Evento[]>(store.getEventos());
  const [atividades, setAtividades] = useState<Atividade[]>(store.getAtividades());
  const [inscricoes, setInscricoes] = useState<Inscricao[]>(store.getInscricoes());
  const [frequencias, setFrequencias] = useState<Frequencia[]>(store.getFrequencias());
  const [certificados, setCertificados] = useState<Certificado[]>(store.getCertificados());
  const [favoritos, setFavoritos] = useState<number[]>(store.getFavoritos());
  const [solicitacoesCertificado, setSolicitacoesCertificado] = useState(
    store.getSolicitacoesCertificado()
  );
  const [feedbacks, setFeedbacks] = useState<EventoFeedback[]>(store.getFeedbacks());
  const [logs, setLogs] = useState<EventoAuditLog[]>(store.getLogs());
  const [availableOrganizers, setAvailableOrganizers] = useState<StaffOrganizerSummary[]>([]);

  // UI State (restored safely on F5 reload)
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => readPersistedRouteState().tab);
  const [selectedAttendanceEventId, setSelectedAttendanceEventId] = useState<number | null>(
    () => readPersistedRouteState().eventId
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createEventPrefill, setCreateEventPrefill] = useState<CreateEventPrefill | null>(null);
  const [editModalEvento, setEditModalEvento] = useState<Evento | null>(null);
  const [editModalInitialTab, setEditModalInitialTab] = useState<'dados' | 'logs'>('dados');
  const [detailsModalEvento, setDetailsModalEvento] = useState<Evento | null>(null);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalDocumentTab>('privacidade');
  const [pendingCancelInscricao, setPendingCancelInscricao] = useState<{
    id_inscricao: number;
    eventoTitulo: string;
    participanteNome?: string;
  } | null>(null);
  const [isCancelingInscricao, setIsCancelingInscricao] = useState(false);

  // Global Toast
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => {
    const handleOpenLegal = (event: Event) => {
      const custom = event as CustomEvent<LegalDocumentTab>;
      setLegalModalTab(custom.detail || 'privacidade');
      setLegalModalOpen(true);
    };
    window.addEventListener('iv:open-legal', handleOpenLegal);
    return () => window.removeEventListener('iv:open-legal', handleOpenLegal);
  }, []);

  // Clean query tokens from browser address bar once captured
  useEffect(() => {
    if ((verifyToken || resetToken) && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      let changed = false;
      if (url.searchParams.has('token')) {
        url.searchParams.delete('token');
        changed = true;
      }
      if (url.searchParams.has('verify_token')) {
        url.searchParams.delete('verify_token');
        changed = true;
      }
      if (url.searchParams.has('reset_token')) {
        url.searchParams.delete('reset_token');
        changed = true;
      }
      if (changed) {
        window.history.replaceState({}, '', url.pathname + url.search);
      }
    }
  }, [verifyToken, resetToken]);

  const fetchWorkspace = useCallback(async (tokenOverride?: string | null) => {
    try {
      const res = await apiFetch('/api/workspace', {}, tokenOverride);
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data?.success) {
        store.hydrateWorkspace({
          eventos: data.eventos,
          atividades: data.atividades,
          inscricoes: data.inscricoes,
          frequencias: data.frequencias,
          certificados: data.certificados,
          favoritos: data.favoritos,
          solicitacoesCertificado: data.solicitacoesCertificado,
          feedbacks: Array.isArray(data.feedbacks) ? data.feedbacks : undefined,
          logs: Array.isArray(data.logs) ? data.logs : undefined,
        });
      }
    } catch {
      // ignore network interruptions
    }
  }, []);

  const fetchStaffOrganizers = useCallback(async (tokenOverride?: string | null) => {
    try {
      const res = await apiFetch('/api/staff/organizers', {}, tokenOverride);
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      if (data?.success && Array.isArray(data.organizers)) {
        setAvailableOrganizers(data.organizers);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchAdminUsers = useCallback(async (tokenOverride?: string | null) => {
    try {
      const [usersRes, profRes] = await Promise.all([
        apiFetch('/api/admin/users', {}, tokenOverride),
        apiFetch('/api/admin/professors', {}, tokenOverride),
      ]);

      const merged: Usuario[] = [];
      if (usersRes.ok) {
        const usersData = await usersRes.json().catch(() => ({}));
        if (Array.isArray(usersData.users)) merged.push(...usersData.users);
      }
      if (profRes.ok) {
        const profData = await profRes.json().catch(() => ({}));
        if (Array.isArray(profData.professors)) merged.push(...profData.professors);
      }

      if (merged.length > 0) {
        store.setUsuariosFromServer(merged);
        setAllUsers(store.getUsuarios());
      }
    } catch {
      // ignore
    }
  }, []);

  // Bootstrap status + Cookie/Session hydration on mount
  useEffect(() => {
    let cancelled = false;

    async function bootstrapApp() {
      let dbUnavailable = false;
      try {
        const bootRes = await apiFetch('/api/auth/bootstrap');
        const bootText = await bootRes.text();
        let bootData: any = null;
        try {
          bootData = bootText ? JSON.parse(bootText) : null;
        } catch {
          bootData = null;
        }

        if (!cancelled) {
          if (bootRes.ok && bootData?.success) {
            const isDemo = Boolean(bootData.demoMode);
            setDemoMode(isDemo);
            store.setDemoMode(isDemo);
            setNeedsAdminSetup(Boolean(bootData.needsAdminSetup));

            if (bootData.storage === 'postgresql_error' || bootData.storage === 'not_configured') {
              dbUnavailable = true;
            }

            if (bootData.dbError) {
              setEnvWarning(bootData.dbError);
            } else if (bootData.storage === 'postgresql' && bootData.authSecretConfigured === false) {
              setEnvWarning(
                'Atenção administrativa: AUTH_SECRET não configurado no servidor. Defina AUTH_SECRET no painel do Vercel para manter sessões válidas entre instâncias.'
              );
            } else {
              setEnvWarning(null);
            }
          } else {
            setEnvWarning(
              bootData?.message ||
                `Serviço de API indisponível no momento (HTTP ${bootRes.status}). Verifique a publicação das rotas /api e as variáveis de ambiente no Vercel.`
            );
          }
        }
      } catch {
        if (!cancelled) {
          setEnvWarning(
            'Não foi possível conectar à API do servidor (/api/auth/bootstrap). Verifique sua conexão e o status do servidor.'
          );
        }
      }

      if (verifyToken || resetToken || dbUnavailable) {
        if (!cancelled) setIsCheckingSession(false);
        return;
      }

      try {
        const meRes = await apiFetch('/api/auth/me');
        if (!meRes.ok) throw new Error('Sessão não ativa');
        const meData = await meRes.json();
        if (cancelled) return;

        if (meData?.success && meData?.user) {
          store.setCurrentUser(meData.user);
          setCurrentUser(meData.user);
          const persisted = readPersistedRouteState();
          const restoredTab = isTabAllowedForRole(persisted.tab, meData.user.perfil)
            ? persisted.tab
            : 'dashboard';
          setActiveTab(restoredTab);
          setSelectedAttendanceEventId(
            restoredTab === 'inscritos_frequencia' ? persisted.eventId : null
          );
          setIsAuthenticated(true);
          await fetchWorkspace();
          if (meData.user.perfil === 'PROFESSOR' || meData.user.perfil === 'ADMINISTRADOR') {
            await fetchStaffOrganizers();
          }
          if (meData.user.perfil === 'ADMINISTRADOR') {
            await fetchAdminUsers();
          }
        } else {
          setIsAuthenticated(false);
        }
      } catch {
        if (!cancelled) {
          store.clearSession();
          setAuthToken(null);
          setIsAuthenticated(false);
        }
      } finally {
        if (!cancelled) setIsCheckingSession(false);
      }
    }

    bootstrapApp();
    return () => {
      cancelled = true;
    };
  }, [fetchAdminUsers, fetchStaffOrganizers, fetchWorkspace, verifyToken, resetToken]);

  // Sync reactive store subscriptions
  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      setCurrentUser(store.getCurrentUser());
      setAllUsers(store.getUsuarios());
      setEventos(store.getEventos());
      setAtividades(store.getAtividades());
      setInscricoes(store.getInscricoes());
      setFrequencias(store.getFrequencias());
      setCertificados(store.getCertificados());
      setFavoritos(store.getFavoritos());
      setSolicitacoesCertificado(store.getSolicitacoesCertificado());
      setFeedbacks(store.getFeedbacks());
      setLogs(store.getLogs());
    });
    return unsubscribe;
  }, []);

  // Background synchronization: refresh every 2 minutes + throttled focus/visibility to preserve serverless DB compute quota
  useEffect(() => {
    if (!isAuthenticated) return;

    let lastSyncAt = Date.now();
    const MIN_SYNC_GAP_MS = 20000;

    const refreshIfStale = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastSyncAt < MIN_SYNC_GAP_MS) return;
      lastSyncAt = now;
      void fetchWorkspace();
    };

    const intervalId = window.setInterval(() => {
      refreshIfStale();
    }, 120000);

    window.addEventListener('focus', refreshIfStale);
    document.addEventListener('visibilitychange', refreshIfStale);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshIfStale);
      document.removeEventListener('visibilitychange', refreshIfStale);
    };
  }, [isAuthenticated, fetchWorkspace]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (
      activeTab === 'dashboard' ||
      activeTab === 'configuracoes' ||
      activeTab === 'certificados' ||
      activeTab === 'feedbacks_eventos' ||
      activeTab === 'relatorios' ||
      activeTab === 'inscritos_frequencia'
    ) {
      void fetchWorkspace();
    }
  }, [isAuthenticated, activeTab, fetchWorkspace]);

  const handleAuthSuccess = async (user: Usuario, token: string) => {
    store.setToken(token);
    setAuthToken(token);
    store.setCurrentUser(user);
    setCurrentUser(user);

    setSearchTerm('');
    setSelectedAttendanceEventId(null);
    setCreateModalOpen(false);
    setCreateEventPrefill(null);
    setEditModalEvento(null);
    setDetailsModalEvento(null);
    setActiveTab('dashboard');

    if (
      typeof window !== 'undefined' &&
      (window.location.pathname !== '/' || window.location.search)
    ) {
      window.history.replaceState({}, '', '/');
    }
    writePersistedRouteState('dashboard', null);

    await Promise.all([
      fetchWorkspace(token),
      user.perfil === 'PROFESSOR' || user.perfil === 'ADMINISTRADOR'
        ? fetchStaffOrganizers(token)
        : Promise.resolve(),
      user.perfil === 'ADMINISTRADOR' ? fetchAdminUsers(token) : Promise.resolve(),
    ]);

    setIsAuthenticated(true);
  };

  // Sync auth subview on unauthenticated routes across F5
  useEffect(() => {
    if (isAuthenticated || isCheckingSession || isVerifyEmailRoute || resetToken) return;
    if (authView === 'login' || authView === 'register' || authView === 'forgot_password') {
      try {
        window.sessionStorage.setItem(STORAGE_AUTH_VIEW_KEY, authView);
      } catch {
        // ignore
      }
    }
  }, [authView, isAuthenticated, isCheckingSession, isVerifyEmailRoute, resetToken]);

  // Sync active route/tab + attendance event id to URL hash and sessionStorage across F5
  useEffect(() => {
    if (!isAuthenticated || isCheckingSession || isVerifyEmailRoute || resetToken) return;
    if (!isTabAllowedForRole(activeTab, currentUser.perfil)) {
      setActiveTab('dashboard');
      writePersistedRouteState('dashboard', null);
      return;
    }
    writePersistedRouteState(activeTab, selectedAttendanceEventId);
  }, [
    isAuthenticated,
    isCheckingSession,
    isVerifyEmailRoute,
    resetToken,
    activeTab,
    selectedAttendanceEventId,
    currentUser.perfil,
  ]);

  // Respond cleanly to browser hash navigation
  useEffect(() => {
    if (!isAuthenticated) return;
    const handleHashChange = () => {
      const parsed = readPersistedRouteState();
      const safeTab = isTabAllowedForRole(parsed.tab, currentUser.perfil)
        ? parsed.tab
        : 'dashboard';
      setActiveTab(safeTab);
      if (parsed.eventId !== null) {
        setSelectedAttendanceEventId(parsed.eventId);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [isAuthenticated, currentUser.perfil]);

  // Switch Demo User ONLY in demo mode
  const handleSwitchUser = async (email: string) => {
    if (!demoMode) return;
    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, isDemoQuickLogin: true }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        showToast(data.message || 'Não foi possível alternar para este perfil.', 'error');
        return;
      }

      await handleAuthSuccess(data.user, data.token);
      showToast(`Perfil alterado para ${data.user.nome} (${data.user.perfil})`);
    } catch {
      showToast('Erro de comunicação ao alternar perfil de demonstração.', 'error');
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    store.clearSession();
    clearPersistedRouteState();
    setAuthToken(null);
    setIsAuthenticated(false);
    setAvailableOrganizers([]);
    setSelectedAttendanceEventId(null);
    setCreateModalOpen(false);
    setEditModalEvento(null);
    setDetailsModalEvento(null);
    setSearchTerm('');
    setActiveTab('dashboard');
    setAuthView('login');
  };

  const displayedEventos = searchTerm.trim()
    ? eventos.filter(
        (e) =>
          e.titulo.toLowerCase().includes(searchTerm.toLowerCase()) ||
          e.local.toLowerCase().includes(searchTerm.toLowerCase()) ||
          e.descricao.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : eventos;

  const participantInscriptions = inscricoes.filter(
    (i) => i.id_usuario === currentUser.id_usuario && i.status === 'CONFIRMADA'
  );
  const participantSubscribedEventIds = participantInscriptions
    .map((i) => i.evento_id)
    .filter((id): id is number => typeof id === 'number');

  const handleInscrever = async (id_evento: number) => {
    try {
      const response = await apiFetch(`/api/events/${id_evento}/inscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        showToast(data.message || 'Não foi possível concluir a inscrição.', 'error');
        return;
      }

      if (data.inscricao) {
        store.addInscricaoFromServer(data.inscricao);
      }
      showToast(data.message || 'Inscrição confirmada com sucesso!', 'success');
      confetti({ particleCount: 50, spread: 60 });
    } catch {
      showToast('Erro de conexão ao registrar inscrição no evento.', 'error');
    }
  };

  const executeCancelarInscricao = async (id_inscricao: number) => {
    setIsCancelingInscricao(true);
    try {
      const response = await apiFetch(`/api/inscriptions/${id_inscricao}`, {
        method: 'DELETE',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        showToast(data.message || 'Erro ao cancelar inscrição.', 'error');
        return;
      }
      store.cancelarInscricao(id_inscricao);
      showToast('Inscrição cancelada com sucesso.');
      if (detailsModalEvento) {
        setDetailsModalEvento(null);
      }
      setPendingCancelInscricao(null);
    } catch {
      showToast('Erro de conexão ao cancelar inscrição.', 'error');
    } finally {
      setIsCancelingInscricao(false);
    }
  };

  const requestCancelarInscricao = (id_inscricao: number) => {
    const insc = inscricoes.find((i) => i.id_inscricao === id_inscricao);
    const evento = insc?.evento_id ? eventos.find((e) => e.id_evento === insc.evento_id) : undefined;
    setPendingCancelInscricao({
      id_inscricao,
      eventoTitulo: insc?.evento_titulo || evento?.titulo || 'este evento',
      participanteNome:
        insc?.id_usuario && insc.id_usuario !== currentUser.id_usuario
          ? insc.usuario_nome
          : undefined,
    });
  };

  const handleToggleFavorito = async (id_evento: number) => {
    store.toggleFavorito(id_evento);
    try {
      const res = await apiFetch(`/api/favorites/${id_evento}`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.favoritos)) {
        store.setFavoritosFromServer(data.favoritos);
      }
    } catch {
      // keep optimistic UI if offline
    }
  };

  const handleCreateEvento = async (novo: CreateEventPayload): Promise<void> => {
    const response = await apiFetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(novo),
    });

    if (response.status === 413) {
      const msg =
        'A imagem enviada excede o tamanho máximo suportado pelo servidor (4 MB). Escolha uma imagem menor.';
      showToast(msg, 'error');
      throw new Error(msg);
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      const msg = data.message || 'Não foi possível criar o evento.';
      showToast(msg, 'error');
      throw new Error(msg);
    }

    if (data.evento) {
      store.upsertEventoFromServer(
        data.evento,
        data.atividades || data.atividade,
        Array.isArray(data.logs) ? data.logs : undefined
      );
    }
    showToast('Evento criado e salvo com sucesso!');
    confetti({ particleCount: 50, spread: 60 });
  };

  const handleSaveEvento = async (id_evento: number, updates: EditEventPayload): Promise<void> => {
    const response = await apiFetch(`/api/events/${id_evento}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });

    if (response.status === 413) {
      const msg =
        'A imagem enviada excede o tamanho máximo suportado pelo servidor (4 MB). Escolha uma imagem menor.';
      showToast(msg, 'error');
      throw new Error(msg);
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      const msg = data.message || 'Não foi possível salvar alterações no evento.';
      showToast(msg, 'error');
      throw new Error(msg);
    }

    if (data.evento) {
      store.upsertEventoFromServer(
        data.evento,
        Array.isArray(data.atividades) ? data.atividades : undefined,
        Array.isArray(data.logs) ? data.logs : undefined
      );
    }
    showToast('Alterações salvas no evento!');
  };

  const handleDeleteEvento = async (id_evento: number): Promise<void> => {
    const response = await apiFetch(`/api/events/${id_evento}`, {
      method: 'DELETE',
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      const msg = data.message || 'Não foi possível excluir o evento.';
      showToast(msg, 'error');
      throw new Error(msg);
    }

    store.removeEvento(id_evento);
    if (editModalEvento?.id_evento === id_evento) {
      setEditModalEvento(null);
    }
    if (detailsModalEvento?.id_evento === id_evento) {
      setDetailsModalEvento(null);
    }
    showToast('Evento excluído permanentemente com sucesso.');
  };

  const handleFetchEventInscriptions = useCallback(
    async (eventoId: number): Promise<EventAttendancePayload> => {
      const res = await apiFetch(`/api/events/${eventoId}/inscriptions`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Erro ao buscar inscritos do evento.');
      }
      return {
        evento: data.evento,
        inscriptions: Array.isArray(data.inscriptions) ? data.inscriptions : [],
        frequencias: Array.isArray(data.frequencias) ? data.frequencias : [],
        canManageAttendance: Boolean(data.canManageAttendance),
      };
    },
    []
  );

  const handleFetchEventLogs = useCallback(async (eventoId: number): Promise<EventoAuditLog[]> => {
    const res = await apiFetch(`/api/events/${eventoId}/logs`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao buscar logs do evento.');
    }
    const list = Array.isArray(data.logs) ? data.logs : [];
    store.setLogsForEvent(eventoId, list);
    return list;
  }, []);

  const handleSetPresenca = useCallback(
    async (
      id_inscricao: number,
      status_presenca: StatusPresenca,
      id_atividade?: number
    ): Promise<Frequencia> => {
      const res = await apiFetch(`/api/attendance/${id_inscricao}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status_presenca, id_atividade }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.frequencia) {
        throw new Error(data.message || 'Erro ao registrar frequência.');
      }
      store.updateFrequenciaFromServer(data.frequencia, data.log);
      await fetchWorkspace();
      return data.frequencia;
    },
    [fetchWorkspace]
  );

  const handleEmitirCertificado = async (
    alunoNome: string,
    matricula: string,
    eventoTitulo: string,
    idInscricao?: number
  ): Promise<Certificado> => {
    const res = await apiFetch('/api/certificates/issue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participante_nome: alunoNome,
        participante_matricula: matricula,
        evento_titulo: eventoTitulo,
        id_inscricao: idInscricao,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success || !data.certificado) {
      throw new Error(data.message || 'Erro ao emitir certificado.');
    }
    store.addCertificadoFromServer(data.certificado, data.log);
    await fetchWorkspace();
    return data.certificado as Certificado;
  };

  const handleSubmitFeedback = useCallback(
    async (
      eventoId: number,
      payload: { nota: number; comentario?: string; check_in_confirmado?: boolean }
    ): Promise<void> => {
      const res = await apiFetch(`/api/events/${eventoId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.feedback) {
        const msg = data.message || 'Não foi possível enviar sua avaliação.';
        showToast(msg, 'error');
        throw new Error(msg);
      }
      store.upsertFeedbackFromServer(data.feedback);
      if (Number(data.xpBonusEarned) > 0) {
        confetti({ particleCount: 55, spread: 65 });
        showToast(`Avaliação registrada! +${data.xpBonusEarned} XP creditado no seu perfil.`);
      } else {
        showToast('Avaliação atualizada com sucesso!');
      }
      await fetchWorkspace();
    },
    [fetchWorkspace, showToast]
  );

  const handleModerarCertificado = async (
    id_certificado: number,
    decisao: 'APROVAR' | 'RECUSAR'
  ) => {
    try {
      const res = await apiFetch(`/api/admin/certificates/${id_certificado}/decision`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: decisao }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast(data.message || 'Erro ao moderar certificado.', 'error');
        return;
      }
      store.moderarCertificado(id_certificado, decisao);
      await fetchWorkspace();
      showToast(
        decisao === 'APROVAR'
          ? 'Certificado homologado e liberado para validação pública.'
          : 'Certificado revogado na validação pública.'
      );
    } catch {
      showToast('Erro de conexão ao moderar certificado.', 'error');
    }
  };

  const handleUpdateProfile = async (updates: Partial<Usuario>) => {
    const res = await apiFetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao atualizar perfil.');
    }
    if (data.user) {
      store.setCurrentUser(data.user);
      setCurrentUser(data.user);
    }
    showToast('Perfil atualizado com sucesso!');
  };

  const handleChangePassword = async (senhaAtual: string, novaSenha: string) => {
    const res = await apiFetch('/api/profile/password', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senhaAtual, novaSenha }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Erro ao alterar senha.');
    }
    showToast('Senha alterada com sucesso!');
  };

  const handleValidateCertificate = async (codigo: string): Promise<Certificado | null> => {
    try {
      const res = await apiFetch(
        `/api/certificates/validate?code=${encodeURIComponent(codigo.trim())}`
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return data.certificado || null;
      }
    } catch {
      // fallback to loaded state if offline
    }
    return store.validarCertificado(codigo);
  };

  const handleProfessorDecision = async (
    id_usuario: number,
    decisao: 'APROVAR' | 'RECUSAR',
    motivo?: string
  ) => {
    const response = await apiFetch(`/api/admin/professors/${id_usuario}/decision`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: decisao, motivo }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Erro ao registrar decisão administrativa.');
    }

    if (data.professor) {
      store.setUsuariosFromServer([data.professor]);
    } else {
      store.moderarUsuario(id_usuario, decisao, motivo);
    }
    setAllUsers(store.getUsuarios());
  };

  const handleUpdateUserStatus = async (id_usuario: number, status: StatusConta) => {
    const response = await apiFetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: id_usuario, status }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Erro ao atualizar status da conta.');
    }

    if (data.user) {
      store.setUsuariosFromServer([data.user]);
      setAllUsers(store.getUsuarios());
    }
  };

  const handleUpdateUserRole = async (id_usuario: number, perfil: PerfilUsuario) => {
    const response = await apiFetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: id_usuario, perfil }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Erro ao alterar o perfil do usuário.');
    }

    if (data.user) {
      store.setUsuariosFromServer([data.user]);
      setAllUsers(store.getUsuarios());
    }
  };

  const handleOpenAttendanceForEvent = useCallback((eventoId: number) => {
    setSelectedAttendanceEventId(eventoId);
    setActiveTab('inscritos_frequencia');
  }, []);

  const skipToContentLink = (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-emerald-700 focus:text-white focus:text-xs focus:font-bold focus:shadow-xl"
    >
      Pular para o conteúdo principal
    </a>
  );

  const globalLegalAndA11yLayer = (
    <>
      <AccessibilityWidget />
      <ConsentBanner />
      <LegalDocumentsModal
        isOpen={legalModalOpen}
        initialTab={legalModalTab}
        onClose={() => setLegalModalOpen(false)}
        onOpenCookieSettings={() => {
          setLegalModalOpen(false);
          openCookiePreferencesBanner();
        }}
      />
    </>
  );

  // 1. Email Verification View (/verify-email?token=... or ?verify_token=...)
  if (isVerifyEmailRoute) {
    const clearVerifyUrl = () => {
      setIsVerifyEmailRoute(false);
      setVerifyToken(null);
      if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/verify-email') {
        window.history.replaceState({}, '', '/');
      }
    };

    return (
      <div className="min-h-screen flex flex-col">
        {skipToContentLink}
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <VerifyEmailView
            token={verifyToken || ''}
            onGoToLogin={() => {
              clearVerifyUrl();
              setIsAuthenticated(false);
              setAuthView('login');
            }}
            onAuthSuccess={(user, token) => {
              clearVerifyUrl();
              handleAuthSuccess(user, token);
              confetti({ particleCount: 50, spread: 60 });
              showToast('E-mail confirmado! Bem-vindo(a) ao IFCE Iventus.');
            }}
          />
        </main>
        <div className="w-full px-3 sm:px-6 pb-6">
          <InstitutionalFooter />
        </div>
        {globalLegalAndA11yLayer}
      </div>
    );
  }

  // 2. Session Hydration Spinner
  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 gap-4">
        <Logo size="lg" showText={false} />
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-700 dark:text-emerald-400" />
          <span>Validando sessão acadêmica...</span>
        </div>
        {globalLegalAndA11yLayer}
      </div>
    );
  }

  // 3. Unauthenticated Screens
  if (!isAuthenticated) {
    if (authView === 'register') {
      return (
        <div className="min-h-screen flex flex-col">
          {skipToContentLink}
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            <RegisterView
              envWarning={envWarning}
              onRegisterSuccess={(createdUser) => {
                if (createdUser) {
                  store.addCreatedUser(createdUser);
                  setAllUsers(store.getUsuarios());
                  confetti({ particleCount: 50, spread: 60 });
                }
              }}
              onAuthSuccess={(user, token) => {
                handleAuthSuccess(user, token);
                confetti({ particleCount: 50, spread: 60 });
                showToast('E-mail confirmado! Bem-vindo(a) ao IFCE Iventus.');
              }}
              onGoToLogin={() => setAuthView('login')}
            />
          </main>
          <div className="w-full px-3 sm:px-6 pb-6">
            <InstitutionalFooter />
          </div>
          {globalLegalAndA11yLayer}
        </div>
      );
    }
    if (authView === 'forgot_password') {
      return (
        <div className="min-h-screen flex flex-col">
          {skipToContentLink}
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            <ForgotPasswordView
              onGoToLogin={() => setAuthView('login')}
              onGoToResetPassword={(hintEmail) => {
                if (hintEmail) setResetEmailHint(hintEmail);
                setAuthView('reset_password');
              }}
            />
          </main>
          <div className="w-full px-3 sm:px-6 pb-6">
            <InstitutionalFooter />
          </div>
          {globalLegalAndA11yLayer}
        </div>
      );
    }
    if (authView === 'reset_password') {
      return (
        <div className="min-h-screen flex flex-col">
          {skipToContentLink}
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            <ResetPasswordView
              initialEmail={resetEmailHint}
              resetToken={resetToken}
              onGoToLogin={() => {
                setResetToken(null);
                if (
                  typeof window !== 'undefined' &&
                  window.location.pathname.replace(/\/+$/, '') === '/reset-password'
                ) {
                  window.history.replaceState({}, '', '/');
                }
                setAuthView('login');
              }}
            />
          </main>
          <div className="w-full px-3 sm:px-6 pb-6">
            <InstitutionalFooter />
          </div>
          {globalLegalAndA11yLayer}
        </div>
      );
    }

    return (
      <div className="min-h-screen flex flex-col">
        {skipToContentLink}
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <LoginView
            demoMode={demoMode}
            needsAdminSetup={needsAdminSetup}
            envWarning={envWarning}
            onAdminSetupComplete={() => setNeedsAdminSetup(false)}
            onAuthSuccess={handleAuthSuccess}
            onGoToRegister={() => setAuthView('register')}
            onGoToForgotPassword={() => setAuthView('forgot_password')}
          />
        </main>
        <div className="w-full px-3 sm:px-6 pb-6">
          <InstitutionalFooter />
        </div>
        {globalLegalAndA11yLayer}
      </div>
    );
  }

  // Defensive access guard matching server rules
  if (
    (currentUser.perfil === 'PROFESSOR' && currentUser.status_conta !== 'ATIVO') ||
    (currentUser.perfil === 'PARTICIPANTE' && currentUser.email_verificado === false)
  ) {
    return (
      <div className="min-h-screen flex flex-col justify-between p-6">
        {skipToContentLink}
        <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center focus:outline-none">
          <div className="max-w-md w-full bg-white dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-2xl shadow-slate-900/10 dark:shadow-black/50 p-6 sm:p-8 text-center space-y-4 iv-fade-up">
            <Logo size="md" showText={false} />
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
              {currentUser.perfil === 'PROFESSOR'
                ? currentUser.status_conta === 'RECUSADO'
                  ? 'Solicitação de Professor Rejeitada'
                  : 'Aguardando Aprovação Administrativa'
                : 'Confirmação de E-mail Pendente'}
            </h2>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {currentUser.perfil === 'PROFESSOR'
                ? currentUser.status_conta === 'RECUSADO'
                  ? 'Sua solicitação de acesso como professor foi rejeitada pela administração.'
                  : 'Sua solicitação de professor está pendente de aprovação por um administrador.'
                : 'Confirme seu endereço de e-mail através do link ou código enviado para acessar o sistema.'}
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2.5 bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer"
            >
              Voltar ao Login
            </button>
          </div>
        </main>
        <div className="w-full px-3 sm:px-6 pb-6">
          <InstitutionalFooter />
        </div>
        {globalLegalAndA11yLayer}
      </div>
    );
  }

  const pendingProfessorsCount = allUsers.filter(
    (u) => u.perfil === 'PROFESSOR' && u.status_conta === 'PENDENTE'
  ).length;
  const pendingCertificatesCount = solicitacoesCertificado.filter(
    (s) => s.status_moderacao === 'PENDENTE'
  ).length;

  return (
    <div className="min-h-screen text-slate-800 dark:text-slate-100 flex flex-col font-sans overflow-x-hidden transition-colors">
      {skipToContentLink}
      {toast && (
        <div className="fixed top-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-50 iv-fade-up">
          <div
            className={`px-4 py-3 rounded-2xl shadow-2xl shadow-black/25 backdrop-blur-xl text-xs font-bold flex items-center gap-2.5 border iv-zenith-card ${
              toast.type === 'success'
                ? 'bg-emerald-900/95 text-white border-emerald-500/40'
                : 'bg-red-800/95 text-white border-red-400/40'
            }`}
          >
            {toast.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-300 stroke-[3] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-300 stroke-[3] shrink-0" />
            )}
            <span className="leading-snug">{toast.message}</span>
          </div>
        </div>
      )}

      <Navbar
        currentUser={currentUser}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onSwitchUser={handleSwitchUser}
        onOpenProfile={() => setActiveTab('configuracoes')}
        onLogout={handleLogout}
        allUsers={allUsers}
        demoMode={demoMode}
        onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        isMobileMenuOpen={isMobileMenuOpen}
      />

      <div className="flex-1 flex min-w-0 overflow-x-clip relative">
        <Sidebar
          userRole={currentUser.perfil}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          pendingProfessorsCount={pendingProfessorsCount}
          pendingCertificatesCount={pendingCertificatesCount}
          isOpenMobile={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          isCollapsedDesktop={isSidebarCollapsed}
          onToggleCollapseDesktop={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-3 sm:p-6 lg:p-8 pb-8 overflow-y-auto overflow-x-hidden max-w-7xl mx-auto w-full min-w-0 focus:outline-none"
        >
          <div key={activeTab} className="animate-fade-in">
            {activeTab === 'dashboard' && (
              <DashboardView
                currentUser={currentUser}
                eventos={displayedEventos}
                inscricoes={inscricoes}
                certificados={certificados}
                allUsers={allUsers}
                feedbacks={feedbacks}
                onSubmitFeedback={handleSubmitFeedback}
                onUpdateCardBadges={(card_badges) => handleUpdateProfile({ card_badges })}
                solicitacoesCertificado={solicitacoesCertificado}
                onNavigateTab={setActiveTab}
                onOpenDetails={(evento) => setDetailsModalEvento(evento)}
                onOpenCreateModal={() => setCreateModalOpen(true)}
                onOpenAttendanceForEvent={handleOpenAttendanceForEvent}
              />
            )}

            {(activeTab === 'eventos' || activeTab === 'meus_eventos') && (
              <CatalogView
                eventos={displayedEventos}
                favoritos={favoritos}
                onToggleFavorito={handleToggleFavorito}
                onOpenDetails={(evento) => setDetailsModalEvento(evento)}
                onQuickInscrever={handleInscrever}
                inscricoesIds={participantSubscribedEventIds}
                userRole={currentUser.perfil}
                currentUserId={currentUser.id_usuario}
                onOpenCreateModal={() => setCreateModalOpen(true)}
                onOpenEditModal={(evento, tab = 'dados') => {
                  setEditModalInitialTab(tab);
                  setEditModalEvento(evento);
                }}
                onDeleteEvento={handleDeleteEvento}
                onOpenAttendanceForEvent={handleOpenAttendanceForEvent}
                initialMode={activeTab === 'meus_eventos' ? 'gestao' : 'catalogo'}
              />
            )}

            {activeTab === 'minhas_inscricoes' && (
              <MyRegistrationsView
                inscricoes={inscricoes}
                eventos={eventos}
                favoritos={favoritos}
                onToggleFavorito={handleToggleFavorito}
                onOpenDetails={(evento) => setDetailsModalEvento(evento)}
                onCancelarInscricao={requestCancelarInscricao}
                userRole={currentUser.perfil}
                currentUserId={currentUser.id_usuario}
                onOpenAttendanceForEvent={handleOpenAttendanceForEvent}
                feedbacks={feedbacks}
                onSubmitFeedback={handleSubmitFeedback}
              />
            )}

            {activeTab === 'certificados' && (
              <MyCertificatesView
                certificados={certificados.filter(
                  (c) =>
                    (c.id_usuario && c.id_usuario === currentUser.id_usuario) ||
                    c.participante_nome?.trim().toLowerCase() ===
                      currentUser.nome.trim().toLowerCase() ||
                    (demoMode && c.id_certificado <= 4)
                )}
              />
            )}

            {activeTab === 'inscritos_frequencia' && (
              <AttendanceView
                eventos={eventos}
                atividades={atividades}
                certificados={certificados}
                logs={logs}
                currentUserId={currentUser.id_usuario}
                userRole={currentUser.perfil}
                initialEventId={selectedAttendanceEventId}
                onFetchEventInscriptions={handleFetchEventInscriptions}
                onFetchEventLogs={handleFetchEventLogs}
                onSetPresenca={handleSetPresenca}
                onEmitirCertificado={handleEmitirCertificado}
              />
            )}

            {activeTab === 'moderacao_usuarios' && (
              <AdminUsersView
                usuarios={allUsers}
                currentUserId={currentUser.id_usuario}
                authToken={authToken}
                onProfessorDecision={handleProfessorDecision}
                onUpdateUserStatus={handleUpdateUserStatus}
                onUpdateUserRole={handleUpdateUserRole}
                onRefreshFromServer={() => fetchAdminUsers()}
              />
            )}

            {activeTab === 'moderacao_certificados' && (
              <AdminCertificatesView
                solicitacoes={solicitacoesCertificado}
                onModerar={handleModerarCertificado}
              />
            )}

            {activeTab === 'configuracoes' && (
              <div className="space-y-6 max-w-5xl w-full">
                <ProfileView
                  currentUser={currentUser}
                  onUpdateProfile={handleUpdateProfile}
                  onChangePassword={handleChangePassword}
                />
              </div>
            )}

            {activeTab === 'feedbacks_eventos' &&
              (currentUser.perfil === 'PROFESSOR' || currentUser.perfil === 'ADMINISTRADOR') && (
                <EventFeedbacksView
                  feedbacks={feedbacks}
                  eventos={eventos}
                  currentUser={currentUser}
                />
              )}

            {activeTab === 'relatorios' &&
              (currentUser.perfil === 'PROFESSOR' || currentUser.perfil === 'ADMINISTRADOR') && (
                <ReportsDashboardView
                  currentUser={currentUser}
                  eventos={eventos}
                  atividades={atividades}
                  inscricoes={inscricoes}
                  frequencias={frequencias}
                  certificados={certificados}
                  feedbacks={feedbacks}
                  logs={logs}
                  onFetchEventInscriptions={handleFetchEventInscriptions}
                  onFetchEventLogs={handleFetchEventLogs}
                />
              )}

            {activeTab === 'validar_certificado' && (
              <CertificateValidatorView
                onValidate={handleValidateCertificate}
                certificados={demoMode ? certificados : []}
              />
            )}
          </div>
        </main>
      </div>

      <div className="w-full px-3 sm:px-6 pb-20 lg:pb-6">
        <InstitutionalFooter
          onValidateCertificateClick={() => setActiveTab('validar_certificado')}
        />
      </div>

      <CreateEventModal
        isOpen={createModalOpen}
        onClose={() => {
          setCreateModalOpen(false);
          setCreateEventPrefill(null);
        }}
        onCreate={handleCreateEvento}
        organizadorId={currentUser.id_usuario}
        availableOrganizers={availableOrganizers}
        prefillDraft={createEventPrefill}
      />

      <EditEventModal
        evento={editModalEvento}
        atividades={atividades}
        availableOrganizers={availableOrganizers}
        logs={logs}
        onFetchLogs={handleFetchEventLogs}
        canDelete={
          editModalEvento
            ? isUserEventoCreatorOrAdmin(currentUser.id_usuario, currentUser.perfil, editModalEvento)
            : false
        }
        initialTab={editModalInitialTab}
        isOpen={Boolean(editModalEvento)}
        onClose={() => setEditModalEvento(null)}
        onSave={handleSaveEvento}
        onDelete={handleDeleteEvento}
      />

      <EventDetailsModal
        evento={detailsModalEvento}
        isOpen={Boolean(detailsModalEvento)}
        onClose={() => setDetailsModalEvento(null)}
        userRole={currentUser.perfil}
        isInscrito={
          detailsModalEvento
            ? participantSubscribedEventIds.includes(detailsModalEvento.id_evento)
            : false
        }
        isFavorito={
          detailsModalEvento ? favoritos.includes(detailsModalEvento.id_evento) : false
        }
        onToggleFavorito={handleToggleFavorito}
        onInscrever={(id) => {
          handleInscrever(id);
          setDetailsModalEvento(null);
        }}
        onCancelarInscricao={() => {
          if (detailsModalEvento) {
            const insc = participantInscriptions.find(
              (i) => i.evento_id === detailsModalEvento.id_evento
            );
            if (insc) requestCancelarInscricao(insc.id_inscricao);
          }
        }}
        atividades={atividades}
      />

      <ConfirmModal
        isOpen={Boolean(pendingCancelInscricao)}
        variant="danger"
        title="Confirmar cancelamento de inscrição?"
        description={
          pendingCancelInscricao?.participanteNome
            ? `Você está prestes a cancelar a inscrição do participante "${pendingCancelInscricao.participanteNome}" neste evento. A vaga será liberada imediatamente.`
            : 'Ao confirmar, sua vaga será liberada e você deixará de participar desta atividade.'
        }
        highlightLabel={pendingCancelInscricao?.eventoTitulo || null}
        confirmLabel="Confirmar cancelamento"
        cancelLabel="Manter inscrição"
        isLoading={isCancelingInscricao}
        onCancel={() => {
          if (!isCancelingInscricao) setPendingCancelInscricao(null);
        }}
        onConfirm={async () => {
          if (pendingCancelInscricao) {
            await executeCancelarInscricao(pendingCancelInscricao.id_inscricao);
          }
        }}
      />

      <MobileBottomNav
        userRole={currentUser.perfil}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        pendingProfessorsCount={pendingProfessorsCount}
        pendingCertificatesCount={pendingCertificatesCount}
        onOpenCreateModal={() => setCreateModalOpen(true)}
      />

      <JarvisChat
        currentUser={currentUser}
        currentTab={activeTab}
        eventos={eventos}
        inscricoes={inscricoes}
        certificados={certificados}
        allUsers={allUsers}
        feedbacks={feedbacks}
        apiFetch={apiFetch}
        onNavigateTab={setActiveTab}
        onInscrever={handleInscrever}
        onOpenDetails={(evento) => setDetailsModalEvento(evento)}
        onOpenCreateModal={() => {
          setCreateEventPrefill(null);
          setCreateModalOpen(true);
        }}
        onOpenCreateWithPrefill={(prefill) => {
          setCreateEventPrefill(prefill);
          setCreateModalOpen(true);
        }}
        onCreateEvento={handleCreateEvento}
        onOpenAttendanceForEvent={handleOpenAttendanceForEvent}
      />

      {globalLegalAndA11yLayer}
    </div>
  );
}
