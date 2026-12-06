import nodemailer from 'nodemailer';

export type EmailProviderType = 'brevo' | 'smtp' | 'ethereal_test' | 'console_dev';
export type ConfiguredEmailProviderType = 'brevo' | 'smtp' | 'ethereal_sandbox';

export interface EmailSendResult {
  sent: boolean;
  provider: EmailProviderType;
  messageId?: string;
  previewUrl?: string;
}

interface BrevoErrorResponse {
  code?: string;
  message?: string;
  [key: string]: unknown;
}

interface BrevoSuccessResponse {
  messageId?: string;
  messageIds?: string[];
}

function isLocalOrigin(url?: string): boolean {
  if (!url) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/i.test(url.trim());
}

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
}

function cleanEnvValue(value?: string): string {
  if (!value) return '';
  let trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isValidEnvValue(value?: string): value is string {
  const trimmed = cleanEnvValue(value);
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return (
    !lower.includes('xxxx') &&
    !lower.includes('my_brevo') &&
    !lower.includes('sua-chave') &&
    !lower.includes('seu-email') &&
    !lower.includes('sua-senha')
  );
}

function parseSenderAddress(rawAddress: string, explicitName?: string): {
  email: string;
  name: string;
} | null {
  const clean = cleanEnvValue(rawAddress);
  if (!clean) return null;

  const angleMatch = clean.match(/^(.*?)\s*<([^<>\s]+@[^<>\s]+)>$/);
  const email = (angleMatch ? angleMatch[2] : clean).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return null;
  }

  const parsedName = angleMatch?.[1]?.replace(/^["']|["']$/g, '').trim();
  const cleanExplicit = cleanEnvValue(explicitName);
  return {
    email,
    name: cleanExplicit || parsedName || 'Projeto-LDS',
  };
}

function getBrevoConfig(): {
  apiKey: string;
  senderEmail: string;
  senderName: string;
} | null {
  const apiKey = cleanEnvValue(process.env.BREVO_API_KEY);
  const rawSenderCandidates = [
    process.env.EMAIL_FROM_ADDRESS,
    process.env.EMAIL_FROM,
    process.env.BREVO_SENDER_EMAIL,
    process.env.SMTP_FROM,
    process.env.SMTP_USER,
  ];
  const senderNameInput =
    cleanEnvValue(process.env.EMAIL_FROM_NAME) || cleanEnvValue(process.env.BREVO_SENDER_NAME);

  if (!isValidEnvValue(apiKey)) {
    return null;
  }

  for (const candidate of rawSenderCandidates) {
    if (!isValidEnvValue(candidate)) continue;
    const parsed = parseSenderAddress(candidate, senderNameInput);
    if (parsed) {
      return {
        apiKey,
        senderEmail: parsed.email,
        senderName: parsed.name,
      };
    }
  }

  return null;
}

export function resolvePublicBaseUrl(requestBaseUrl?: string): string {
  const envAppUrl = (process.env.APP_URL || process.env.VITE_APP_URL)
    ?.trim()
    .replace(/\/+$/, '');
  if (envAppUrl && !envAppUrl.includes('MY_APP_URL') && !isLocalOrigin(envAppUrl)) {
    return envAppUrl;
  }

  const cleanReqUrl = requestBaseUrl?.trim().replace(/\/+$/, '');
  if (cleanReqUrl && !isLocalOrigin(cleanReqUrl)) {
    return cleanReqUrl;
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim().replace(/\/+$/, '')}`;
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.trim().replace(/\/+$/, '')}`;
  }

  if (envAppUrl && !envAppUrl.includes('MY_APP_URL')) return envAppUrl;
  if (cleanReqUrl) return cleanReqUrl;
  return 'http://localhost:3000';
}

export function getConfiguredEmailProvider(): ConfiguredEmailProviderType {
  if (getBrevoConfig()) {
    return 'brevo';
  }

  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (isValidEnvValue(smtpHost) && isValidEnvValue(smtpUser) && isValidEnvValue(smtpPass)) {
    return 'smtp';
  }

  return 'ethereal_sandbox';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildVerificationEmailHtml(params: {
  nome: string;
  verifyUrl: string;
  verificationCode: string;
  expiresInHours: number;
}): { subject: string; text: string; html: string } {
  const { nome, verifyUrl, verificationCode, expiresInHours } = params;
  const safeUrl = escapeHtml(verifyUrl);
  const subject = `${verificationCode} — Confirme seu cadastro no Projeto-LDS | IFCE Iventus`;

  const text = [
    `Olá, ${nome}!`,
    '',
    'Recebemos seu cadastro como aluno/participante na plataforma Projeto-LDS — IFCE Iventus.',
    'Para ativar sua conta e liberar o acesso às inscrições, eventos e certificados digitais, clique no link abaixo ou informe o código de 6 dígitos:',
    '',
    `LINK DE ATIVAÇÃO: ${verifyUrl}`,
    '',
    `CÓDIGO DE VERIFICAÇÃO: ${verificationCode}`,
    '',
    `Aviso de segurança: este link e código são exclusivos, de uso único e expiram em ${expiresInHours} horas.`,
    'Se você não solicitou este cadastro, ignore esta mensagem com segurança.',
    '',
    'Atenciosamente,',
    'Projeto-LDS · IFCE Iventus — Instituto Federal do Ceará',
  ].join('\n');

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Confirmação de Cadastro — IFCE Iventus</title>
      </head>
      <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.05);">
                <tr>
                  <td style="background-color:#15803d;padding:24px 32px;color:#ffffff;">
                    <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">IFCE Iventus · Projeto-LDS</div>
                    <div style="font-size:12px;color:#dcfce7;margin-top:4px;">Plataforma de Eventos Científicos e Acadêmicos</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:32px;">
                    <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:700;color:#0f172a;">Confirme sua conta acadêmica</h1>
                    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#475569;">
                      Olá, <strong style="color:#0f172a;">${escapeHtml(nome)}</strong>!
                    </p>
                    <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#475569;">
                      Seu cadastro como participante no <strong>Projeto-LDS / IFCE Iventus</strong> foi criado. Para ativar seu acesso e liberar inscrições e certificados, clique no botão abaixo ou utilize o código de 6 dígitos na tela de verificação:
                    </p>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 24px 0;">
                      <tr>
                        <td align="center" style="border-radius:10px;background-color:#16a34a;">
                          <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
                            Confirmar Minha Conta
                          </a>
                        </td>
                      </tr>
                    </table>

                    <div style="margin:0 0 24px 0;padding:18px;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;text-align:center;">
                      <div style="font-size:11px;font-weight:700;color:#166534;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;">
                        Código Alternativo de 6 Dígitos
                      </div>
                      <div style="font-size:30px;font-weight:800;letter-spacing:0.22em;color:#14532d;font-family:monospace;">
                        ${escapeHtml(verificationCode)}
                      </div>
                    </div>

                    <p style="margin:0 0 10px 0;font-size:12px;line-height:1.5;color:#64748b;">
                      Caso o botão acima não funcione, copie e cole este link no navegador:
                    </p>
                    <p style="margin:0 0 24px 0;padding:12px;background-color:#f1f5f9;border-radius:8px;font-size:12px;word-break:break-all;color:#334155;font-family:monospace;">
                      ${safeUrl}
                    </p>
                    <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;border-top:1px solid #e2e8f0;padding-top:16px;">
                      <strong>Aviso de segurança:</strong> este link e código são pessoais, de uso único e expiram em <strong>${expiresInHours} horas</strong>. Se você não realizou este cadastro no IFCE Iventus, ignore esta mensagem com segurança.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  return { subject, text, html };
}

function buildPasswordResetEmailHtml(params: {
  nome: string;
  resetUrl: string;
  resetCode: string;
  expiresInMinutes: number;
}): { subject: string; text: string; html: string } {
  const { nome, resetUrl, resetCode, expiresInMinutes } = params;
  const safeUrl = escapeHtml(resetUrl);
  const subject = `${resetCode} — Recuperação de senha no IFCE Iventus`;

  const text = [
    `Olá, ${nome}!`,
    '',
    'Recebemos uma solicitação para redefinir sua senha no sistema IFCE Iventus.',
    'Use o código abaixo ou acesse o link de recuperação:',
    '',
    `CÓDIGO DE RECUPERAÇÃO: ${resetCode}`,
    `LINK DE RECUPERAÇÃO: ${resetUrl}`,
    '',
    `Este código expira em ${expiresInMinutes} minutos e pode ser usado apenas uma vez.`,
    'Se você não solicitou a alteração de senha, ignore esta mensagem.',
  ].join('\n');

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
                <tr>
                  <td style="background-color:#15803d;padding:24px 32px;color:#ffffff;">
                    <div style="font-size:20px;font-weight:800;">IFCE Iventus</div>
                    <div style="font-size:12px;color:#dcfce7;margin-top:4px;">Recuperação Segura de Acesso</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:32px;">
                    <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:700;color:#0f172a;">Redefinição de senha</h1>
                    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#475569;">
                      Olá, <strong style="color:#0f172a;">${escapeHtml(nome)}</strong>.
                    </p>
                    <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#475569;">
                      Utilize o código de 6 dígitos abaixo ou clique no botão para definir uma nova senha:
                    </p>
                    <div style="margin:0 0 24px 0;padding:18px;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;text-align:center;">
                      <div style="font-size:11px;font-weight:700;color:#166534;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;">
                        Código de Recuperação
                      </div>
                      <div style="font-size:30px;font-weight:800;letter-spacing:0.22em;color:#14532d;font-family:monospace;">
                        ${escapeHtml(resetCode)}
                      </div>
                    </div>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 24px 0;">
                      <tr>
                        <td align="center" style="border-radius:10px;background-color:#16a34a;">
                          <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
                            Definir nova senha
                          </a>
                        </td>
                      </tr>
                    </table>
                    <p style="margin:0 0 10px 0;font-size:12px;line-height:1.5;color:#64748b;">
                      Caso o botão acima não funcione, copie e cole este link no navegador:
                    </p>
                    <p style="margin:0 0 24px 0;padding:12px;background-color:#f1f5f9;border-radius:8px;font-size:12px;word-break:break-all;color:#334155;font-family:monospace;">
                      ${safeUrl}
                    </p>
                    <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;border-top:1px solid #e2e8f0;padding-top:16px;">
                      Este código e link expiram em <strong>${expiresInMinutes} minutos</strong>. Caso você não tenha solicitado, desconsidere esta mensagem.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  return { subject, text, html };
}

let cachedEtherealAccount: Awaited<ReturnType<typeof nodemailer.createTestAccount>> | null = null;

async function sendViaBrevoApi(params: {
  apiKey: string;
  senderName: string;
  senderEmail: string;
  toEmail: string;
  toName: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const { apiKey, senderName, senderEmail, toEmail, toName, subject, html, text } = params;

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': apiKey || process.env.BREVO_API_KEY || '',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: {
        name: senderName,
        email: senderEmail,
      },
      to: [
        {
          email: toEmail,
          name: toName || toEmail,
        },
      ],
      subject,
      htmlContent: html,
      textContent: text,
    }),
    signal: AbortSignal.timeout(10000),
  });

  const rawBody = await response.text();
  let parsedBody: BrevoSuccessResponse | BrevoErrorResponse | null = null;

  if (rawBody) {
    try {
      parsedBody = JSON.parse(rawBody) as BrevoSuccessResponse | BrevoErrorResponse;
    } catch {
      parsedBody = null;
    }
  }

  if (!response.ok) {
    const errorPayload = parsedBody as BrevoErrorResponse | null;
    const brevoCode = errorPayload?.code ? `[${errorPayload.code}] ` : '';
    const detailedMessage = errorPayload?.message
      ? `${brevoCode}${errorPayload.message}`
      : rawBody || response.statusText || 'Erro desconhecido na API da Brevo';

    console.error('[BREVO API ERROR]:', {
      status: response.status,
      statusText: response.statusText,
      body: parsedBody ?? rawBody,
    });

    const err = new Error(
      `Falha ao enviar e-mail via Brevo API: ${response.status} ${detailedMessage}`
    );
    (err as any).statusCode = 502;
    (err as any).errorCode = 'BREVO_API_ERROR';
    (err as any).upstreamStatus = response.status;
    throw err;
  }

  const successPayload = parsedBody as BrevoSuccessResponse | null;
  return {
    sent: true,
    provider: 'brevo',
    messageId: successPayload?.messageId || successPayload?.messageIds?.[0],
  };
}

async function dispatchEmail(params: {
  toEmail: string;
  toName: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailSendResult> {
  const { toEmail, toName, subject, text, html } = params;

  const provider = getConfiguredEmailProvider();

  if (provider === 'brevo') {
    const brevoConfig = getBrevoConfig()!;
    return sendViaBrevoApi({
      apiKey: brevoConfig.apiKey,
      senderName: brevoConfig.senderName,
      senderEmail: brevoConfig.senderEmail,
      toEmail,
      toName,
      subject,
      html,
      text,
    });
  }

  if (provider === 'smtp') {
    const fromAddress =
      process.env.SMTP_FROM ||
      process.env.EMAIL_FROM_ADDRESS ||
      `Projeto-LDS <${process.env.SMTP_USER}>`;

    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });

    const info = await transporter.sendMail({
      from: fromAddress,
      to: toName ? `"${toName.replace(/"/g, '')}" <${toEmail}>` : toEmail,
      subject,
      text,
      html,
    });

    return {
      sent: true,
      provider: 'smtp',
      messageId: info.messageId,
    };
  }

  // In production, require a configured email provider unless sandbox fallback is explicitly allowed
  if (isProductionEnv() && process.env.ALLOW_ETHEREAL_FALLBACK !== 'true') {
    const hasBrevoKey = isValidEnvValue(process.env.BREVO_API_KEY);
    const err = new Error(
      hasBrevoKey
        ? 'Serviço de envio de e-mails incompleto no servidor: BREVO_API_KEY está definida, mas falta definir um remetente válido em EMAIL_FROM_ADDRESS no painel da Vercel.'
        : 'Serviço de envio de e-mails não configurado no servidor (defina BREVO_API_KEY e EMAIL_FROM_ADDRESS no painel da Vercel).'
    );
    (err as any).statusCode = 503;
    (err as any).errorCode = 'EMAIL_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  try {
    if (!cachedEtherealAccount) {
      cachedEtherealAccount = await nodemailer.createTestAccount();
    }

    const testTransporter = nodemailer.createTransport({
      host: cachedEtherealAccount.smtp.host,
      port: cachedEtherealAccount.smtp.port,
      secure: cachedEtherealAccount.smtp.secure,
      auth: {
        user: cachedEtherealAccount.user,
        pass: cachedEtherealAccount.pass,
      },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
    });

    const info = await testTransporter.sendMail({
      from: `Projeto-LDS <${cachedEtherealAccount.user}>`,
      to: toEmail,
      subject,
      text,
      html,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    if (previewUrl) {
      console.info(`[EMAIL DEV - ETHEREAL PREVIEW] Para: ${toEmail} -> ${previewUrl}`);
    }
    return {
      sent: true,
      provider: 'ethereal_test',
      messageId: info.messageId,
      previewUrl,
    };
  } catch (etherealErr: any) {
    console.warn(
      '[EMAIL DEV FALLBACK] Sandbox Ethereal indisponível neste ambiente. Verifique o link e código impressos acima no console.',
      etherealErr?.message || ''
    );
    return {
      sent: true,
      provider: 'console_dev',
      messageId: `dev-${Date.now()}`,
    };
  }
}

export async function sendVerificationEmail(params: {
  toEmail: string;
  nome: string;
  rawToken: string;
  verificationCode: string;
  baseUrl?: string;
}): Promise<EmailSendResult> {
  const { toEmail, nome, rawToken, verificationCode, baseUrl } = params;
  const origin = resolvePublicBaseUrl(baseUrl);
  const verifyUrl = `${origin}/verify-email?token=${encodeURIComponent(rawToken)}`;

  if (getConfiguredEmailProvider() === 'ethereal_sandbox' && !isProductionEnv()) {
    console.warn(
      '[EMAIL DEV] BREVO_API_KEY ou EMAIL_FROM_ADDRESS não configurados. Exibindo dados de confirmação no console local.'
    );
    console.info(
      [
        '',
        '================ [EMAIL DEV - CONFIRMAÇÃO DE CADASTRO] ================',
        `Para: ${nome} <${toEmail}>`,
        `Código (6 dígitos): ${verificationCode}`,
        `Link de ativação: ${verifyUrl}`,
        '=======================================================================',
        '',
      ].join('\n')
    );
  }

  const { subject, text, html } = buildVerificationEmailHtml({
    nome,
    verifyUrl,
    verificationCode,
    expiresInHours: 24,
  });

  return dispatchEmail({ toEmail, toName: nome, subject, text, html });
}

export async function sendPasswordResetEmail(params: {
  toEmail: string;
  nome: string;
  rawToken: string;
  resetCode: string;
  baseUrl?: string;
}): Promise<EmailSendResult> {
  const { toEmail, nome, rawToken, resetCode, baseUrl } = params;
  const origin = resolvePublicBaseUrl(baseUrl);
  const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}`;

  if (getConfiguredEmailProvider() === 'ethereal_sandbox' && !isProductionEnv()) {
    console.warn(
      '[EMAIL DEV] BREVO_API_KEY ou EMAIL_FROM_ADDRESS não configurados. Exibindo dados de recuperação no console local.'
    );
    console.info(
      [
        '',
        '================ [EMAIL DEV - RECUPERAÇÃO DE SENHA] ===================',
        `Para: ${nome} <${toEmail}>`,
        `Código (6 dígitos): ${resetCode}`,
        `Link de redefinição: ${resetUrl}`,
        '=======================================================================',
        '',
      ].join('\n')
    );
  }

  const { subject, text, html } = buildPasswordResetEmailHtml({
    nome,
    resetUrl,
    resetCode,
    expiresInMinutes: 60,
  });

  return dispatchEmail({ toEmail, toName: nome, subject, text, html });
}
