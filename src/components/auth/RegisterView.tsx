import React, { useState, useEffect } from 'react';
import { Usuario } from '../../types';
import { Logo } from '../common/Logo';
import { ThemeToggle } from '../common/ThemeToggle';
import { openLegalDocumentModal } from '../../utils/accessibility';
import {
  Clock,
  ArrowRight,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Mail,
  RefreshCw,
  CheckCircle2,
  GraduationCap,
  User,
  ExternalLink,
  KeyRound,
} from 'lucide-react';

interface RegisterViewProps {
  onRegisterSuccess?: (createdUser: any) => void;
  onAuthSuccess?: (user: Usuario, token: string) => void;
  onGoToLogin: () => void;
  envWarning?: string | null;
}

export const RegisterView: React.FC<RegisterViewProps> = ({
  onRegisterSuccess,
  onAuthSuccess,
  onGoToLogin,
  envWarning = null,
}) => {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [perfil, setPerfil] = useState<'PARTICIPANTE' | 'PROFESSOR'>('PARTICIPANTE');
  const [matricula, setMatricula] = useState('');
  const [telefone, setTelefone] = useState('');
  const [materias, setMaterias] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [termosAceitos, setTermosAceitos] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [submittedState, setSubmittedState] = useState<{
    mode: 'student_verify_email' | 'professor_pending_admin';
    nome: string;
    email: string;
    matricula?: string | null;
    emailPreviewUrl?: string;
    emailProvider?: 'smtp' | 'brevo' | 'ethereal_test' | 'console_dev';
  } | null>(null);

  const [verificationCode, setVerificationCode] = useState('');
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [codeFeedback, setCodeFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [verifiedSession, setVerifiedSession] = useState<{
    user: Usuario;
    token: string;
  } | null>(null);

  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    previewUrl?: string;
    provider?: 'smtp' | 'brevo' | 'ethereal_test' | 'console_dev';
  } | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!termosAceitos) {
      setError('Você deve concordar com os Termos de Uso e Política de Privacidade.');
      return;
    }

    if (nome.trim().length < 3) {
      setError('Informe seu nome completo (mínimo 3 caracteres).');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Informe um endereço de e-mail válido.');
      return;
    }

    if (perfil === 'PROFESSOR' && materias.trim().length < 3) {
      setError('Informe as disciplinas ou área de atuação para análise administrativa.');
      return;
    }

    if (senha.length < 6) {
      setError('A senha deve ter no mínimo 6 caracteres.');
      return;
    }

    if (senha !== confirmarSenha) {
      setError('A confirmação de senha não corresponde.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          nome: nome.trim(),
          email: cleanEmail,
          senha,
          perfil,
          matricula: matricula.trim() || undefined,
          telefone: telefone.trim() || undefined,
          materias: perfil === 'PROFESSOR' ? materias.trim() : undefined,
          website: websiteHoneypot,
        }),
      });

      const rawText = await response.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!response.ok || !data?.success) {
        let fallbackMessage = `Não foi possível concluir o cadastro (HTTP ${response.status}).`;
        if (response.status === 409) {
          fallbackMessage = 'Já existe um usuário cadastrado com este e-mail ou matrícula.';
        } else if (response.status === 404) {
          fallbackMessage =
            'Endpoint de cadastro (/api/auth/register) não encontrado no servidor. Verifique as rotas serverless no Vercel.';
        } else if (response.status === 503) {
          fallbackMessage =
            'Serviço ou banco de dados PostgreSQL temporariamente indisponível. Verifique DATABASE_URL e a conexão no Vercel.';
        } else if (response.status >= 500) {
          fallbackMessage = `Erro interno no servidor (HTTP ${response.status}). Verifique os logs da função /api e as variáveis de ambiente no Vercel.`;
        } else if (response.status === 400 || response.status === 422) {
          fallbackMessage = 'Dados inválidos. Verifique os campos obrigatórios informados.';
        }

        setError(data?.message || fallbackMessage);
        setIsSubmitting(false);
        return;
      }

      if (onRegisterSuccess && data.user) {
        onRegisterSuccess(data.user);
      }

      setSubmittedState({
        mode: data.requiresEmailVerification ? 'student_verify_email' : 'professor_pending_admin',
        nome: data.user?.nome || nome.trim(),
        email: data.user?.email || email.trim().toLowerCase(),
        matricula: data.user?.matricula,
        emailPreviewUrl: data.emailPreviewUrl,
        emailProvider: data.emailProvider,
      });

      if (data.requiresEmailVerification) {
        setResendCooldown(60);
      }
    } catch (err: any) {
      setError(
        err?.message ||
          'Erro de comunicação com o servidor. Verifique sua conexão e tente novamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittedState || isVerifyingCode) return;

    const cleanCode = verificationCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setCodeFeedback({
        type: 'error',
        message: 'Digite os 6 dígitos do código enviado para seu e-mail.',
      });
      return;
    }

    setIsVerifyingCode(true);
    setCodeFeedback(null);

    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          email: submittedState.email,
          code: cleanCode,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        setCodeFeedback({
          type: 'success',
          message: data.message || 'E-mail confirmado com sucesso!',
        });
        if (data.token && data.user) {
          setVerifiedSession({ user: data.user, token: data.token });
        }
      } else {
        setCodeFeedback({
          type: 'error',
          message: data.message || 'Código inválido ou expirado.',
        });
      }
    } catch {
      setCodeFeedback({
        type: 'error',
        message: 'Falha de comunicação ao validar o código. Tente novamente.',
      });
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleResendVerification = async () => {
    if (!submittedState || resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setResendFeedback(null);
    setCodeFeedback(null);

    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email: submittedState.email }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        setResendCooldown(60);
        setResendFeedback({
          type: 'success',
          message: data.message,
          previewUrl: data.emailPreviewUrl,
          provider: data.emailProvider,
        });
      } else {
        if (data.retryAfterSeconds) {
          setResendCooldown(Number(data.retryAfterSeconds));
        }
        setResendFeedback({
          type: 'error',
          message: data.message || 'Erro ao reenviar e-mail de confirmação.',
        });
      }
    } catch {
      setResendFeedback({
        type: 'error',
        message: 'Falha de conexão ao tentar reenviar o e-mail.',
      });
    } finally {
      setIsResending(false);
    }
  };

  if (submittedState) {
    const isStudentFlow = submittedState.mode === 'student_verify_email';
    const activePreviewUrl = resendFeedback?.previewUrl || submittedState.emailPreviewUrl;
    const activeProvider = resendFeedback?.provider || submittedState.emailProvider;

    return (
      <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 relative transition-colors">
        <div className="fixed top-4 right-4 z-20">
          <ThemeToggle compact />
        </div>

        <div className="w-full max-w-lg bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl border border-slate-300 dark:border-slate-800/80 shadow-xl p-5 sm:p-10 text-center iv-fade-up">
          <div
            className={`mx-auto w-16 h-16 rounded-2xl border flex items-center justify-center mb-5 ${
              verifiedSession
                ? 'bg-emerald-100 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                : isStudentFlow
                ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-400'
                : 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400'
            }`}
          >
            {verifiedSession ? (
              <CheckCircle2 className="w-8 h-8" />
            ) : isStudentFlow ? (
              <Mail className="w-8 h-8" />
            ) : (
              <Clock className="w-8 h-8" />
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-50 mb-2">
            {verifiedSession
              ? 'Conta ativada com sucesso!'
              : isStudentFlow
              ? 'Confirme seu e-mail'
              : 'Solicitação enviada para análise'}
          </h2>

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-md mx-auto mb-6">
            {verifiedSession ? (
              <>
                O endereço{' '}
                <strong className="text-slate-900 dark:text-white">{submittedState.email}</strong> foi
                confirmado com sucesso. Seu acesso de participante está liberado!
              </>
            ) : isStudentFlow ? (
              <>
                Enviamos um e-mail de confirmação para{' '}
                <strong className="text-slate-900 dark:text-white">{submittedState.email}</strong>.
                Clique no link recebido na sua caixa de entrada ou digite o código de 6 dígitos abaixo para ativar sua conta.
              </>
            ) : (
              <>
                Sua solicitação de cadastro como <strong>Professor</strong> foi enviada e encontra-se{' '}
                <strong>aguardando aprovação</strong> de um administrador do IFCE Iventus.
              </>
            )}
          </p>

          <div className="bg-slate-100/80 dark:bg-slate-800/70 rounded-2xl border border-slate-300 dark:border-slate-700 p-4 sm:p-5 text-left text-xs space-y-2.5 mb-6">
            <div className="flex justify-between items-center gap-3 py-1 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-600 dark:text-slate-400 font-medium">Nome:</span>
              <span className="font-bold text-slate-900 dark:text-slate-100 text-right truncate">
                {submittedState.nome}
              </span>
            </div>
            <div className="flex justify-between items-center gap-3 py-1 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-600 dark:text-slate-400 font-medium">E-mail:</span>
              <span className="font-bold text-slate-900 dark:text-slate-100 text-right truncate">
                {submittedState.email}
              </span>
            </div>
            {submittedState.matricula && (
              <div className="flex justify-between items-center gap-3 py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Registro:</span>
                <span className="font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                  {submittedState.matricula}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center gap-3 py-1">
              <span className="text-slate-600 dark:text-slate-400 font-medium">Situação:</span>
              <span
                className={`font-bold ${
                  verifiedSession
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : isStudentFlow
                    ? 'text-sky-700 dark:text-sky-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {verifiedSession
                  ? 'E-mail confirmado (Acesso liberado)'
                  : isStudentFlow
                  ? 'Aguardando confirmação de e-mail'
                  : 'Solicitação enviada — Aguardando aprovação'}
              </span>
            </div>
          </div>

          {isStudentFlow && !verifiedSession && activeProvider === 'console_dev' && (
            <div className="mb-5 p-3.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 rounded-xl text-left text-xs text-amber-900 dark:text-amber-200">
              <p className="font-bold mb-0.5">Ambiente local de desenvolvimento</p>
              <p className="text-[11px] leading-relaxed">
                Nenhum provedor Brevo/SMTP está configurado localmente. O link de ativação e o código de 6 dígitos foram registrados no console do servidor para testes.
              </p>
            </div>
          )}

          {isStudentFlow && !verifiedSession && activePreviewUrl && (
            <div className="mb-5 p-3 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 rounded-xl text-left text-xs">
              <a
                href={activePreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300 underline"
              >
                <span>Abrir e-mail na caixa de testes (Ethereal)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {isStudentFlow && !verifiedSession && (
            <form
              onSubmit={handleVerifyCode}
              className="mb-5 p-4 bg-slate-100/80 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 rounded-2xl text-left space-y-3"
            >
              <label
                htmlFor="otp-register-code"
                className="block text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Digite o código de 6 dígitos recebido no seu e-mail:</span>
              </label>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="otp-register-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={verificationCode}
                  onChange={(e) => {
                    setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setCodeFeedback(null);
                  }}
                  placeholder="000000"
                  disabled={isVerifyingCode}
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-center font-mono text-base font-extrabold tracking-[0.35em] text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 bg-white dark:bg-slate-900 outline-none min-h-[44px]"
                />
                <button
                  type="submit"
                  disabled={isVerifyingCode || verificationCode.length < 6}
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] whitespace-nowrap"
                >
                  {isVerifyingCode ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Confirmar código</span>
                </button>
              </div>

              {codeFeedback && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-semibold border ${
                    codeFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                      : 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                  }`}
                >
                  {codeFeedback.message}
                </div>
              )}
            </form>
          )}

          {resendFeedback && !verifiedSession && (
            <div
              className={`mb-5 p-3 rounded-xl text-xs font-medium border text-left ${
                resendFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                  : 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
              }`}
            >
              {resendFeedback.message}
            </div>
          )}

          <div className="space-y-3">
            {verifiedSession && onAuthSuccess ? (
              <button
                type="button"
                onClick={() => onAuthSuccess(verifiedSession.user, verifiedSession.token)}
                className="w-full py-3 bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[44px]"
              >
                <span>Acessar Plataforma Agora</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                {isStudentFlow && (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendCooldown > 0 || isResending}
                    className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed min-h-[42px]"
                  >
                    {isResending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    <span>
                      {resendCooldown > 0
                        ? `Reenviar e-mail em ${resendCooldown}s`
                        : 'Reenviar e-mail de confirmação'}
                    </span>
                  </button>
                )}

                {!isStudentFlow && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 text-left">
                    <p className="font-semibold text-slate-800 dark:text-slate-100 mb-0.5 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      Próxima etapa
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      Sua solicitação aparece exclusivamente para os administradores na aba Aprovação
                      e Gestão de Usuários. Somente após a aprovação seu acesso docente será liberado.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="w-full py-3 bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[44px]"
                >
                  <span>Ir para a Tela de Login</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 relative transition-colors">
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle compact />
      </div>

      <div className="w-full max-w-lg bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl border border-slate-300 dark:border-slate-800/80 shadow-xl p-5 sm:p-10 iv-fade-up">
        <div className="flex items-center gap-3 mb-6">
          <Logo size="md" showText={false} />
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-50 leading-tight">
              Criar sua conta
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Cadastro oficial no Sistema IFCE Iventus
            </p>
          </div>
        </div>

        {/* Profile Selector Segmented Control */}
        <div className="mb-5">
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-2">
            Tipo de Cadastro
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl border border-slate-300 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setPerfil('PARTICIPANTE');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[42px] ${
                perfil === 'PARTICIPANTE'
                  ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 border border-slate-300 dark:border-white/10 shadow-xs'
                  : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              <span>Aluno / Participante</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPerfil('PROFESSOR');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[42px] ${
                perfil === 'PROFESSOR'
                  ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 border border-slate-300 dark:border-white/10 shadow-xs'
                  : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>Professor</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
            {perfil === 'PARTICIPANTE'
              ? 'Participantes recebem um e-mail de confirmação logo após o cadastro para ativar a conta.'
              : 'Solicitações de professores passam obrigatoriamente por análise e aprovação de um administrador.'}
          </p>
        </div>

        {envWarning && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-xs font-semibold border border-amber-300 dark:border-amber-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400 mt-0.5" />
            <div className="flex-1 leading-relaxed">{envWarning}</div>
          </div>
        )}

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300 text-xs font-semibold border border-red-300 dark:border-red-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-700 dark:text-red-400 mt-0.5" />
            <div className="flex-1 leading-relaxed">{error}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website_hp">Website</label>
            <input
              id="website_hp"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={websiteHoneypot}
              onChange={(e) => setWebsiteHoneypot(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1.5">
              Nome completo
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Maria Clara Oliveira"
              disabled={isSubmitting}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all font-medium disabled:opacity-60 min-h-[42px]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1.5">
              {perfil === 'PROFESSOR' ? 'E-mail institucional' : 'E-mail acadêmico ou pessoal'}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                perfil === 'PROFESSOR' ? 'docente@ifce.edu.br' : 'aluno@aluno.ifce.edu.br'
              }
              disabled={isSubmitting}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all font-medium disabled:opacity-60 min-h-[42px]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1.5">
                {perfil === 'PROFESSOR' ? 'SIAPE / Matrícula (opcional)' : 'Matrícula (opcional)'}
              </label>
              <input
                type="text"
                value={matricula}
                onChange={(e) => setMatricula(e.target.value)}
                placeholder={perfil === 'PROFESSOR' ? 'Ex: DOC-4510 (se possuir)' : 'Ex: 2026101234 (se possuir)'}
                disabled={isSubmitting}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all font-medium disabled:opacity-60 min-h-[42px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1.5">
                Telefone / WhatsApp
              </label>
              <input
                type="tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(88) 99999-9999"
                disabled={isSubmitting}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all font-medium disabled:opacity-60 min-h-[42px]"
              />
            </div>
          </div>

          {perfil === 'PROFESSOR' && (
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1.5">
                Área de Atuação / Disciplinas Ministradas
              </label>
              <input
                type="text"
                value={materias}
                onChange={(e) => setMaterias(e.target.value)}
                placeholder="Ex: Engenharia de Software, Sistemas Distribuídos"
                disabled={isSubmitting}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all font-medium disabled:opacity-60 min-h-[42px]"
                required
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1.5">
                Senha (mín. 6 caracteres)
              </label>
              <input
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••••"
                disabled={isSubmitting}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all font-medium disabled:opacity-60 min-h-[42px]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1.5">
                Confirmar senha
              </label>
              <input
                type="password"
                value={confirmarSenha}
                onChange={(e) => setConfirmarSenha(e.target.value)}
                placeholder="••••••••"
                disabled={isSubmitting}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all font-medium disabled:opacity-60 min-h-[42px]"
                required
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700/80 space-y-1.5">
            <div className="flex items-start gap-2.5">
              <input
                type="checkbox"
                id="termos"
                checked={termosAceitos}
                onChange={(e) => setTermosAceitos(e.target.checked)}
                disabled={isSubmitting}
                aria-describedby="termos-lgpd-hint"
                className="mt-0.5 w-4 h-4 rounded text-emerald-600 border-slate-400 dark:border-slate-700 focus:ring-emerald-500 cursor-pointer shrink-0"
              />
              <label
                htmlFor="termos"
                className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed cursor-pointer"
              >
                Li e concordo com os{' '}
                <button
                  type="button"
                  onClick={() => openLegalDocumentModal('termos')}
                  className="text-emerald-800 dark:text-emerald-400 font-bold underline underline-offset-2 hover:text-emerald-900 dark:hover:text-emerald-300 cursor-pointer"
                >
                  Termos de Uso
                </button>{' '}
                e com a{' '}
                <button
                  type="button"
                  onClick={() => openLegalDocumentModal('privacidade')}
                  className="text-emerald-800 dark:text-emerald-400 font-bold underline underline-offset-2 hover:text-emerald-900 dark:hover:text-emerald-300 cursor-pointer"
                >
                  Política de Privacidade (LGPD)
                </button>{' '}
                do IFCE Iventus.
              </label>
            </div>
            <p
              id="termos-lgpd-hint"
              className="pl-6 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed"
            >
              Seus dados acadêmicos (nome, e-mail e matrícula) são tratados exclusivamente para gestão de eventos, controle de presença e emissão/validação de certificados.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold rounded-xl shadow-sm transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-75 disabled:cursor-not-allowed disabled:hover:scale-100 min-h-[44px]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {perfil === 'PARTICIPANTE'
                    ? 'Registrando conta...'
                    : 'Enviando solicitação...'}
                </span>
              </>
            ) : (
              <span>
                {perfil === 'PARTICIPANTE'
                  ? 'Cadastrar e Enviar Confirmação por E-mail'
                  : 'Enviar Solicitação de Professor'}
              </span>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-700 dark:text-slate-400">
          Já possui uma conta?{' '}
          <button
            type="button"
            onClick={onGoToLogin}
            disabled={isSubmitting}
            className="font-bold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
          >
            Entrar
          </button>
        </p>
      </div>
    </div>
  );
};
