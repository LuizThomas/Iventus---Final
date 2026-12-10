import React, { useState, useEffect } from 'react';
import {
  Eye,
  EyeOff,
  User,
  GraduationCap,
  ShieldCheck,
  Clock,
  AlertCircle,
  Mail,
  RefreshCw,
  Loader2,
  XCircle,
  ExternalLink,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { ThemeToggle } from '../common/ThemeToggle';
import { Usuario } from '../../types';

interface LoginViewProps {
  onAuthSuccess: (user: Usuario, token: string) => Promise<void> | void;
  onGoToRegister: () => void;
  onGoToForgotPassword: () => void;
  demoMode?: boolean;
  needsAdminSetup?: boolean;
  envWarning?: string | null;
  onAdminSetupComplete?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onAuthSuccess,
  onGoToRegister,
  onGoToForgotPassword,
  demoMode = false,
  needsAdminSetup = false,
  envWarning = null,
  onAdminSetupComplete,
}) => {
  const [email, setEmail] = useState(demoMode ? 'luiz.thomas@gmail.com' : '');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorInfo, setErrorInfo] = useState<{
    message: string;
    code?: string;
    unverifiedEmail?: string;
  } | null>(null);

  // Initial administrator setup state
  const [adminNome, setAdminNome] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminSenha, setAdminSenha] = useState('');
  const [adminMatricula, setAdminMatricula] = useState('');
  const [adminSetupError, setAdminSetupError] = useState<string | null>(null);
  const [isCreatingAdmin, setIsCreatingAdmin] = useState(false);

  // Inline 6-digit OTP verification state
  const [otpCode, setOtpCode] = useState('');
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  // Resend & inline OTP verification state
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [resendResult, setResendResult] = useState<{
    type: 'success' | 'error';
    message: string;
    previewUrl?: string;
    provider?: 'smtp' | 'brevo' | 'ethereal_test' | 'console_dev';
  } | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const executeLogin = async (
    targetEmail: string,
    targetSenha: string,
    isDemoQuickLogin = false
  ) => {
    setErrorInfo(null);
    setResendResult(null);
    setOtpCode('');
    setOtpError(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          email: targetEmail.trim().toLowerCase(),
          senha: targetSenha,
          isDemoQuickLogin,
        }),
      });

      const rawText = await response.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (!response.ok || !data.success) {
        const rawServerMsg = String(data.message || '');
        const isRawQuota =
          data.errorCode === 'DATABASE_QUOTA_EXCEEDED' ||
          /exceeded the quota|upgrade your plan/i.test(rawServerMsg);

        let fallbackMsg = 'Credenciais inválidas.';
        if (isRawQuota) {
          fallbackMsg =
            'O limite de cota do banco de dados PostgreSQL (Neon/Vercel) foi atingido no plano atual. Verifique seu consumo no painel do provedor de banco de dados.';
        } else if (response.status === 404) {
          fallbackMsg =
            'Serviço de autenticação (/api/auth/login) não encontrado. Verifique a publicação das APIs no Vercel.';
        } else if (response.status === 503) {
          fallbackMsg =
            'Banco de dados PostgreSQL indisponível ou não configurado no ambiente (verifique DATABASE_URL).';
        } else if (response.status >= 500) {
          fallbackMsg = `Erro interno no servidor de autenticação (HTTP ${response.status}).`;
        }

        setErrorInfo({
          message: isRawQuota ? fallbackMsg : rawServerMsg || fallbackMsg,
          code: isRawQuota ? 'DATABASE_QUOTA_EXCEEDED' : data.errorCode,
          unverifiedEmail:
            data.errorCode === 'EMAIL_NOT_VERIFIED'
              ? data.email || targetEmail.trim().toLowerCase()
              : undefined,
        });
        setIsLoading(false);
        return;
      }

      await onAuthSuccess(data.user, data.token);
    } catch {
      setErrorInfo({
        message: 'Não foi possível conectar ao servidor de autenticação. Tente novamente.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeLogin(email, senha, false);
  };

  const handleQuickLogin = (demoEmail: string) => {
    if (!demoMode) return;
    setEmail(demoEmail);
    executeLogin(demoEmail, '', true);
  };

  const handleCreateInitialAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminSetupError(null);
    setIsCreatingAdmin(true);

    try {
      const response = await fetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          nome: adminNome.trim(),
          email: adminEmail.trim().toLowerCase(),
          senha: adminSenha,
          matricula: adminMatricula.trim() || null,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        setAdminSetupError(
          data.message || 'Não foi possível criar o administrador inicial. Verifique os campos.'
        );
        setIsCreatingAdmin(false);
        return;
      }

      onAdminSetupComplete?.();
      onAuthSuccess(data.user, data.token);
    } catch {
      setAdminSetupError('Erro de conexão ao configurar administrador inicial.');
    } finally {
      setIsCreatingAdmin(false);
    }
  };

  const handleConfirmOtp = async () => {
    const target = errorInfo?.unverifiedEmail;
    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6);
    if (!target || isVerifyingOtp) return;

    if (cleanCode.length !== 6) {
      setOtpError('Informe os 6 dígitos do código enviado no e-mail.');
      return;
    }

    setIsVerifyingOtp(true);
    setOtpError(null);

    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email: target, code: cleanCode }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success && data.token && data.user) {
        await onAuthSuccess(data.user, data.token);
        return;
      }

      setOtpError(data.message || 'Código inválido ou expirado.');
    } catch {
      setOtpError('Erro de conexão ao confirmar o código.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleResendEmail = async () => {
    const target = errorInfo?.unverifiedEmail;
    if (!target || resendCooldown > 0 || isResending) return;

    setIsResending(true);
    setResendResult(null);
    setOtpError(null);

    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email: target }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        setResendCooldown(60);
        setResendResult({
          type: 'success',
          message: data.message,
          previewUrl: data.emailPreviewUrl,
          provider: data.emailProvider,
        });
      } else {
        if (data.retryAfterSeconds) setResendCooldown(Number(data.retryAfterSeconds));
        setResendResult({
          type: 'error',
          message: data.message || 'Não foi possível reenviar o e-mail de confirmação.',
        });
      }
    } catch {
      setResendResult({
        type: 'error',
        message: 'Erro de conexão ao reenviar o e-mail de confirmação.',
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 lg:p-12 relative transition-colors">
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle compact />
      </div>

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center iv-fade-up">
        {/* Left Side: Brand Banner */}
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left space-y-5 lg:pl-6">
          <div className="p-3 bg-white/95 dark:bg-slate-900/80 backdrop-blur-md rounded-3xl border border-slate-300 dark:border-slate-800/80 shadow-md inline-flex items-center justify-center transition-transform duration-300 hover:scale-105">
            <Logo size="xl" showText={false} />
          </div>

          <div className="space-y-2 max-w-md">
            <h1 className="text-3xl lg:text-4xl font-extrabold text-[#15803d] dark:text-emerald-400 tracking-tight">
              IFCE Iventus
            </h1>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
              Plataforma institucional de eventos científicos e acadêmicos do IFCE
            </p>
          </div>

          <div className="hidden sm:block pt-4 border-t border-slate-300 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 max-w-sm">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              Instituto Federal de Educação, Ciência e Tecnologia do Ceará
            </p>
            <p className="mt-1 leading-relaxed">
              Inscrições em eventos, confirmação acadêmica, moderação docente e emissão de
              certificados digitais autenticados.
            </p>
          </div>
        </div>

        {/* Right Side: Initial Admin Setup OR Login Card */}
        <div className="w-full max-w-md mx-auto">
          <div className="bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl border border-slate-300 dark:border-slate-800/80 iv-zenith-card shadow-xl p-5 sm:p-9">
            {needsAdminSetup ? (
              <div>
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 leading-tight">
                      Configuração Inicial
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Cadastre o primeiro Administrador no banco de dados.
                    </p>
                  </div>
                </div>

                {adminSetupError && (
                  <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-xs font-semibold border border-red-200 dark:border-red-800">
                    {adminSetupError}
                  </div>
                )}

                <form onSubmit={handleCreateInitialAdmin} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="admin-setup-nome"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Nome completo do Administrador
                    </label>
                    <input
                      id="admin-setup-nome"
                      type="text"
                      value={adminNome}
                      onChange={(e) => setAdminNome(e.target.value)}
                      placeholder="Ex: Coordenação de TI IFCE"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none min-h-[42px]"
                      required
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-setup-email"
                      className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1"
                    >
                      E-mail institucional
                    </label>
                    <input
                      id="admin-setup-email"
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@ifce.edu.br"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none min-h-[42px]"
                      required
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-setup-siape"
                      className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1"
                    >
                      Registro / SIAPE (opcional)
                    </label>
                    <input
                      id="admin-setup-siape"
                      type="text"
                      value={adminMatricula}
                      onChange={(e) => setAdminMatricula(e.target.value)}
                      placeholder="Ex: SIAPE-001 (deixe em branco se não possuir)"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none font-mono min-h-[42px]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-setup-senha"
                      className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1"
                    >
                      Senha forte (mínimo 8 caracteres)
                    </label>
                    <input
                      id="admin-setup-senha"
                      type="password"
                      value={adminSenha}
                      onChange={(e) => setAdminSenha(e.target.value)}
                      placeholder="••••••••"
                      minLength={8}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none min-h-[42px]"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isCreatingAdmin}
                    className="w-full py-3 bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold rounded-xl shadow-sm transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 min-h-[44px] disabled:opacity-70 disabled:hover:scale-100"
                  >
                    {isCreatingAdmin ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Configurando...</span>
                      </>
                    ) : (
                      <span>Criar Administrador e Entrar</span>
                    )}
                  </button>
                </form>
              </div>
            ) : (
              <>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 mb-6">
                  Entrar na sua conta
                </h2>

                {envWarning && (
                  <div className="mb-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-xs font-semibold border border-amber-200 dark:border-amber-800 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                    <div className="flex-1 leading-relaxed">{envWarning}</div>
                  </div>
                )}

                {errorInfo && (
                  <div
                    className={`mb-5 p-3.5 rounded-xl text-xs font-medium border space-y-2.5 ${
                      errorInfo.code === 'EMAIL_NOT_VERIFIED'
                        ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-950 dark:text-sky-100 border-sky-200 dark:border-sky-800'
                        : errorInfo.code === 'PROFESSOR_PENDING'
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-100 border-amber-200 dark:border-amber-800'
                        : 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {errorInfo.code === 'EMAIL_NOT_VERIFIED' ? (
                        <Mail className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
                      ) : errorInfo.code === 'PROFESSOR_PENDING' ? (
                        <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      ) : errorInfo.code === 'ACCOUNT_REJECTED' ? (
                        <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                      )}

                      <div className="leading-relaxed">
                        <p className="font-bold mb-0.5">
                          {errorInfo.code === 'EMAIL_NOT_VERIFIED'
                            ? 'E-mail ainda não confirmado'
                            : errorInfo.code === 'PROFESSOR_PENDING'
                            ? 'Solicitação em Análise (Aguardando Aprovação)'
                            : errorInfo.code === 'ACCOUNT_REJECTED'
                            ? 'Solicitação Rejeitada'
                            : errorInfo.code === 'DATABASE_QUOTA_EXCEEDED'
                            ? 'Limite do Banco de Dados Atingido'
                            : errorInfo.code === 'DATABASE_CONNECTION_ERROR' ||
                              errorInfo.code === 'DATABASE_NOT_CONFIGURED' ||
                              errorInfo.code === 'DATABASE_AUTH_ERROR'
                            ? 'Serviço Temporariamente Indisponível'
                            : 'Acesso não autorizado'}
                        </p>
                        <p>{errorInfo.message}</p>
                      </div>
                    </div>

                    {errorInfo.unverifiedEmail && (
                      <div className="pt-2.5 border-t border-sky-200/80 dark:border-sky-800/80 space-y-2.5">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="login-otp-code"
                            className="block text-[11px] font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                            <span>Confirmar com código de 6 dígitos enviado por e-mail:</span>
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              id="login-otp-code"
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={otpCode}
                              onChange={(e) => {
                                setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                                setOtpError(null);
                              }}
                              placeholder="000000"
                              disabled={isVerifyingOtp}
                              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-800 text-center font-mono text-sm font-extrabold tracking-[0.25em] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none focus:border-emerald-600 min-h-[38px]"
                            />
                            <button
                              type="button"
                              onClick={handleConfirmOtp}
                              disabled={isVerifyingOtp || otpCode.length < 6}
                              className="px-3.5 py-2 bg-[#16a34a] hover:bg-[#15803d] text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50 min-h-[38px] whitespace-nowrap"
                            >
                              {isVerifyingOtp ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>Confirmar</span>
                            </button>
                          </div>
                          {otpError && (
                            <p className="text-[11px] font-semibold text-red-700 dark:text-red-300">
                              {otpError}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={handleResendEmail}
                          disabled={resendCooldown > 0 || isResending}
                          className="w-full py-2 px-3 bg-sky-700 hover:bg-sky-800 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed min-h-[38px]"
                        >
                          {isResending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {resendCooldown > 0
                              ? `Reenviar e-mail em ${resendCooldown}s`
                              : 'Reenviar e-mail de confirmação'}
                          </span>
                        </button>

                        {resendResult && (
                          <div
                            className={`p-3 rounded-lg text-[11px] font-semibold space-y-2 ${
                              resendResult.type === 'success'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800'
                                : 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 border border-red-300 dark:border-red-800'
                            }`}
                          >
                            <p>{resendResult.message}</p>
                            {resendResult.previewUrl && (
                              <a
                                href={resendResult.previewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold underline"
                              >
                                <span>Abrir caixa de testes (Ethereal)</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1.5"
                    >
                      E-mail
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrorInfo(null);
                      }}
                      placeholder="exemplo@ifce.edu.br"
                      disabled={isLoading}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all shadow-2xs font-medium min-h-[42px]"
                      required
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-bold text-slate-800 dark:text-slate-300 mb-1.5"
                    >
                      Senha
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        value={senha}
                        onChange={(e) => {
                          setSenha(e.target.value);
                          setErrorInfo(null);
                        }}
                        placeholder="••••••••"
                        disabled={isLoading}
                        className="w-full pl-4 pr-11 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all shadow-2xs font-medium min-h-[42px]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        aria-label="Mostrar ou ocultar senha"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={onGoToForgotPassword}
                      className="text-xs text-emerald-800 dark:text-emerald-400 hover:underline font-semibold transition-colors cursor-pointer"
                    >
                      Esqueceu a senha?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold rounded-xl shadow-sm transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 min-h-[44px] disabled:opacity-75 disabled:hover:scale-100"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Autenticando...</span>
                      </>
                    ) : (
                      <span>Entrar</span>
                    )}
                  </button>
                </form>

                <div className="mt-6 text-center text-xs">
                  <p className="text-slate-700 dark:text-slate-400 font-medium">
                    Não tem uma conta?{' '}
                    <button
                      type="button"
                      onClick={onGoToRegister}
                      className="font-bold text-emerald-800 dark:text-emerald-400 hover:underline transition-colors cursor-pointer"
                    >
                      Cadastre-se grátis
                    </button>
                  </p>
                </div>

                {demoMode && (
                  <div className="mt-6 pt-5 border-t border-slate-300 dark:border-slate-800 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 text-center">
                      Acesso Rápido (Modo Demonstração)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleQuickLogin('luiz.thomas@gmail.com')}
                        className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-300 dark:border-slate-700 hover:border-emerald-400 text-center text-[11px] font-semibold text-slate-800 dark:text-slate-200 hover:text-emerald-900 dark:hover:text-emerald-300 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer min-h-[56px]"
                      >
                        <User className="w-4 h-4 mx-auto mb-1 text-emerald-700 dark:text-emerald-400" />
                        <span>Aluno Verificado</span>
                      </button>

                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleQuickLogin('saulo_bezerra@gmail.com')}
                        className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-300 dark:border-slate-700 hover:border-emerald-400 text-center text-[11px] font-semibold text-slate-800 dark:text-slate-200 hover:text-emerald-900 dark:hover:text-emerald-300 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer min-h-[56px]"
                      >
                        <GraduationCap className="w-4 h-4 mx-auto mb-1 text-emerald-700 dark:text-emerald-400" />
                        <span>Prof. Aprovado</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleQuickLogin('lucas.nogueira@ifce.edu.br')}
                        className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-300 dark:border-slate-700 hover:border-emerald-400 text-center text-[11px] font-semibold text-slate-800 dark:text-slate-200 hover:text-emerald-900 dark:hover:text-emerald-300 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer min-h-[56px]"
                      >
                        <ShieldCheck className="w-4 h-4 mx-auto mb-1 text-emerald-700 dark:text-emerald-400" />
                        <span>Administrador</span>
                      </button>

                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleQuickLogin('rodrigo.maia@ifce.edu.br')}
                        className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/45 hover:bg-amber-100 dark:hover:bg-amber-900/55 border border-amber-300 dark:border-amber-800 text-center text-[11px] font-semibold text-amber-900 dark:text-amber-200 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer min-h-[56px]"
                      >
                        <Clock className="w-4 h-4 mx-auto mb-1 text-amber-700 dark:text-amber-400" />
                        <span>Prof. Pendente</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
