import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Mail,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
  KeyRound,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { ThemeToggle } from '../common/ThemeToggle';
import { Usuario } from '../../types';

interface VerifyEmailViewProps {
  token: string;
  onGoToLogin: () => void;
  onAuthSuccess?: (user: Usuario, token: string) => void;
}

export const VerifyEmailView: React.FC<VerifyEmailViewProps> = ({
  token,
  onGoToLogin,
  onAuthSuccess,
}) => {
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'manual'>(() =>
    token ? 'loading' : 'manual'
  );
  const [message, setMessage] = useState<string>(() =>
    token
      ? 'Validando seu link de ativação...'
      : 'Informe seu e-mail e o código de 6 dígitos enviado para ativar sua conta.'
  );
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [verifiedSession, setVerifiedSession] = useState<{
    user: Usuario;
    token: string;
  } | null>(null);
  const [redirectCountdown, setRedirectCountdown] = useState<number | null>(null);

  const requestedTokenRef = useRef<string | null>(null);

  const [resendEmail, setResendEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<{
    type: 'success' | 'error';
    text: string;
    previewUrl?: string;
  } | null>(null);

  const [otpCode, setOtpCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (status !== 'success' || !verifiedSession || !onAuthSuccess) return;
    setRedirectCountdown(3);
  }, [status, verifiedSession, onAuthSuccess]);

  useEffect(() => {
    if (redirectCountdown === null) return;
    if (redirectCountdown <= 0) {
      if (verifiedSession && onAuthSuccess) {
        onAuthSuccess(verifiedSession.user, verifiedSession.token);
      }
      return;
    }
    const timer = setTimeout(() => {
      setRedirectCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [redirectCountdown, verifiedSession, onAuthSuccess]);

  useEffect(() => {
    if (!token || requestedTokenRef.current === token) return;
    requestedTokenRef.current = token;

    let cancelled = false;

    async function runVerification() {
      setStatus('loading');
      try {
        const response = await fetch(
          `/api/auth/verify-email?token=${encodeURIComponent(token)}`,
          {
            method: 'GET',
            credentials: 'include',
            headers: {
              'X-Requested-With': 'XMLHttpRequest',
            },
          }
        );

        const data = await response.json().catch(() => ({}));
        if (cancelled) return;

        if (response.ok && data.success) {
          setStatus('success');
          setMessage(data.message || 'E-mail confirmado com sucesso!');
          setVerifiedEmail(data.user?.email || null);
          if (data.token && data.user) {
            setVerifiedSession({ user: data.user, token: data.token });
          }
        } else {
          setStatus('error');
          setErrorCode(data.errorCode || null);
          setMessage(data.message || 'Não foi possível validar este link de confirmação.');
        }
      } catch {
        if (cancelled) return;
        setStatus('error');
        setMessage('Erro de conexão ao tentar verificar seu e-mail. Tente novamente.');
      }
    }

    runVerification();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim() || resendCooldown > 0 || resending) return;
    setResending(true);
    setResendMessage(null);
    setCodeError(null);

    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email: resendEmail.trim().toLowerCase() }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        setResendCooldown(60);
        setResendMessage({
          type: 'success',
          text: data.message,
          previewUrl: data.emailPreviewUrl,
        });
      } else {
        if (data.retryAfterSeconds) {
          setResendCooldown(Number(data.retryAfterSeconds));
        }
        setResendMessage({
          type: 'error',
          text: data.message || 'Não foi possível reenviar o e-mail de confirmação.',
        });
      }
    } catch {
      setResendMessage({
        type: 'error',
        text: 'Erro de comunicação ao solicitar novo link de confirmação.',
      });
    } finally {
      setResending(false);
    }
  };

  const handleVerifyWithCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = resendEmail.trim().toLowerCase();
    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6);
    if (!cleanEmail || cleanCode.length !== 6) {
      setCodeError('Informe seu e-mail e o código de 6 dígitos recebido.');
      return;
    }

    setVerifyingCode(true);
    setCodeError(null);

    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email: cleanEmail, code: cleanCode }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        setStatus('success');
        setMessage(data.message || 'E-mail confirmado com sucesso!');
        setVerifiedEmail(data.user?.email || cleanEmail);
        if (data.token && data.user) {
          setVerifiedSession({ user: data.user, token: data.token });
        }
      } else {
        setCodeError(data.message || 'Código inválido ou expirado.');
      }
    } catch {
      setCodeError('Falha de conexão ao validar o código.');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleEnterAccount = () => {
    setRedirectCountdown(null);
    if (verifiedSession && onAuthSuccess) {
      onAuthSuccess(verifiedSession.user, verifiedSession.token);
    } else {
      onGoToLogin();
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 relative transition-colors">
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle compact />
      </div>

      <div className="w-full max-w-md bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl border border-slate-300 dark:border-slate-800/80 shadow-xl p-5 sm:p-10 text-center iv-fade-up">
        <div className="flex justify-center mb-6">
          <Logo size="md" showText={false} />
        </div>

        {status === 'loading' && (
          <div className="space-y-4 py-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto text-emerald-700 dark:text-emerald-400">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              Confirmando sua conta
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400 animate-bounce">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
                Conta Ativada com Sucesso!
              </h1>
              {verifiedEmail && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
                  {verifiedEmail}
                </p>
              )}
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {message}
              </p>
              {redirectCountdown !== null && verifiedSession && (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-2">
                  Entrando na plataforma em {redirectCountdown}s...
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleEnterAccount}
              className="w-full py-3 bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold rounded-xl shadow-sm transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 min-h-[44px]"
            >
              <span>Acessar plataforma agora</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {(status === 'error' || status === 'manual') && (
          <div className="space-y-5">
            <div
              className={`w-16 h-16 rounded-2xl border flex items-center justify-center mx-auto ${
                status === 'manual'
                  ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-600 dark:text-sky-400'
                  : errorCode === 'TOKEN_ALREADY_USED'
                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400'
                  : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400'
              }`}
            >
              {status === 'manual' ? (
                <Mail className="w-8 h-8" />
              ) : errorCode === 'TOKEN_ALREADY_USED' ? (
                <AlertTriangle className="w-8 h-8" />
              ) : (
                <XCircle className="w-8 h-8" />
              )}
            </div>

            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-50">
                {status === 'manual'
                  ? 'Confirmar Cadastro'
                  : errorCode === 'TOKEN_ALREADY_USED'
                  ? 'Link já utilizado'
                  : errorCode === 'TOKEN_EXPIRED'
                  ? 'Link expirado'
                  : 'Não foi possível verificar'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {message}
              </p>
            </div>

            {errorCode !== 'TOKEN_ALREADY_USED' && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-left space-y-4">
                <form onSubmit={handleResend} className="space-y-2.5">
                  <label
                    htmlFor="verify-resend-email"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-300"
                  >
                    Seu e-mail cadastrado (para confirmar código ou reenviar):
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="verify-resend-email"
                      type="email"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="seu-email@aluno.ifce.edu.br"
                      required
                      className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none min-h-[42px]"
                    />
                    <button
                      type="submit"
                      disabled={resending || resendCooldown > 0}
                      className="px-4 py-2.5 bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed min-h-[42px] whitespace-nowrap"
                    >
                      {resending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {resendCooldown > 0 ? `Aguardar ${resendCooldown}s` : 'Reenviar e-mail'}
                      </span>
                    </button>
                  </div>

                  {resendMessage && (
                    <div
                      className={`p-3 rounded-xl text-xs font-medium border ${
                        resendMessage.type === 'success'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
                          : 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-300 dark:border-red-800'
                      }`}
                    >
                      <p>{resendMessage.text}</p>
                      {resendMessage.previewUrl && (
                        <a
                          href={resendMessage.previewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 mt-1.5 font-bold underline text-emerald-900 dark:text-emerald-300"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Abrir e-mail de verificação (Teste)</span>
                        </a>
                      )}
                    </div>
                  )}
                </form>

                {resendEmail.trim() && (
                  <form
                    onSubmit={handleVerifyWithCode}
                    className="p-3 bg-slate-100/80 dark:bg-slate-800/70 rounded-xl border border-slate-300 dark:border-slate-700 space-y-2"
                  >
                    <label
                      htmlFor="verify-otp-code"
                      className="block text-[11px] font-bold text-slate-800 dark:text-slate-300 flex items-center gap-1"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span>Digite o código de 6 dígitos recebido no seu e-mail:</span>
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="verify-otp-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => {
                          setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                          setCodeError(null);
                        }}
                        placeholder="000000"
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono text-sm font-bold tracking-[0.25em] text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none min-h-[38px]"
                      />
                      <button
                        type="submit"
                        disabled={verifyingCode || otpCode.length < 6}
                        className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg disabled:opacity-50 cursor-pointer min-h-[38px] whitespace-nowrap"
                      >
                        {verifyingCode ? 'Validando...' : 'Confirmar'}
                      </button>
                    </div>
                    {codeError && (
                      <p className="text-[11px] font-semibold text-red-700 dark:text-red-300">
                        {codeError}
                      </p>
                    )}
                  </form>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onGoToLogin}
              className="w-full py-3 bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold rounded-xl shadow-sm transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer min-h-[44px]"
            >
              Ir para o Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
