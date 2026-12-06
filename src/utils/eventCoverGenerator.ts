import { CategoriaEvento, TipoEvento } from '../types/index.js';
import { EVENT_THEMES } from './eventThemes.js';

export interface CoverGenerationOptions {
  titulo: string;
  tipoEvento: TipoEvento;
  categoria?: CategoriaEvento;
  cargaHoraria?: number;
  modalidade?: 'Presencial' | 'Online';
  variant?: number;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['Evento Acadêmico IFCE'];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines) {
    const usedWords = lines.join(' ').split(/\s+/).length;
    if (usedWords < words.length) {
      let last = lines[maxLines - 1];
      while (last.length > 4 && ctx.measureText(`${last}...`).width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = `${last}...`;
    }
  }

  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates a crisp 16:9 PNG data URI cover banner tailored to the event type & title.
 * Safe for Postgres storage and passes strict server image sanitization (image/png).
 */
export function generateEventCoverDataUrl(options: CoverGenerationOptions): string {
  if (typeof document === 'undefined') return '';

  const width = 960;
  const height = 540;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const theme = EVENT_THEMES[options.tipoEvento] || EVENT_THEMES.Palestra;
  const palette = theme.canvasColors;
  const variant = Math.abs(options.variant ?? 0) % 3;

  // 1. Base gradient background
  const grad =
    variant === 0
      ? ctx.createLinearGradient(0, 0, width, height)
      : variant === 1
      ? ctx.createLinearGradient(width, 0, 0, height)
      : ctx.createLinearGradient(0, height, width, 0);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(0.55, palette.bgMid);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Atmospheric radial glows
  const glow1 = ctx.createRadialGradient(
    variant === 1 ? width * 0.25 : width * 0.78,
    height * 0.22,
    10,
    variant === 1 ? width * 0.25 : width * 0.78,
    height * 0.22,
    360
  );
  glow1.addColorStop(0, palette.glow);
  glow1.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(
    variant === 1 ? width * 0.8 : width * 0.18,
    height * 0.86,
    10,
    variant === 1 ? width * 0.8 : width * 0.18,
    height * 0.86,
    280
  );
  glow2.addColorStop(0, palette.accentSoft);
  glow2.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // 3. Subtle architectural grid / orbital motif
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  const step = 48;
  for (let x = 0; x <= width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  // Geometric abstract rings on the right
  ctx.save();
  const cx = variant === 2 ? width * 0.82 : width * 0.8;
  const cy = height * 0.44;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, 80 + i * 44, 0, Math.PI * 2);
    ctx.strokeStyle = i % 2 === 0 ? palette.accentSoft : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = i === 0 ? 3 : 1.5;
    ctx.stroke();
  }
  ctx.restore();

  // Top illuminated accent bar
  const topBar = ctx.createLinearGradient(0, 0, width, 0);
  topBar.addColorStop(0, palette.accent);
  topBar.addColorStop(1, '#10b981');
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, width, 8);

  // 4. Glassmorphic content frame
  ctx.save();
  drawRoundedRect(ctx, 52, 52, width - 104, height - 104, 28);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();
  ctx.restore();

  // 5. Top brand & event type pills
  ctx.save();
  ctx.font = '700 18px Inter, system-ui, sans-serif';
  const brandLabel = 'IFCE IVENTUS';
  drawRoundedRect(ctx, 88, 88, 166, 38, 12);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText(brandLabel, 108, 113);

  const typeLabel = options.tipoEvento.toUpperCase();
  ctx.font = '700 16px Inter, system-ui, sans-serif';
  const typeWidth = Math.min(340, ctx.measureText(typeLabel).width + 38);
  drawRoundedRect(ctx, 268, 88, typeWidth, 38, 12);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(typeLabel, 287, 113);
  ctx.restore();

  // 6. Main Event Title
  ctx.save();
  ctx.font = '800 44px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  const titleLines = wrapTextLines(ctx, options.titulo || 'Novo Evento Científico IFCE', width - 210, 3);
  let y = 215;
  for (const line of titleLines) {
    ctx.fillText(line, 88, y);
    y += 56;
  }
  ctx.restore();

  // 7. Bottom metadata strip
  ctx.save();
  const footerY = height - 118;
  const metaItems = [
    options.categoria ? `Eixo ${options.categoria}` : 'Evento Acadêmico',
    options.cargaHoraria ? `${options.cargaHoraria}h Certificadas` : 'Certificação Oficial',
    options.modalidade || 'Presencial',
  ];

  let chipX = 88;
  ctx.font = '600 17px Inter, system-ui, sans-serif';
  for (const item of metaItems) {
    const w = ctx.measureText(item).width + 32;
    drawRoundedRect(ctx, chipX, footerY, w, 38, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(item, chipX + 16, footerY + 25);
    chipX += w + 12;
  }
  ctx.restore();

  return canvas.toDataURL('image/png');
}

export function buildPersuasiveDescription(params: {
  titulo: string;
  tipoEvento: TipoEvento;
  categoria?: CategoriaEvento;
  cargaHoraria?: number;
  modalidade?: 'Presencial' | 'Online';
  local?: string;
}): string {
  const titulo = params.titulo.trim() || 'Evento Acadêmico IFCE';
  const ch = params.cargaHoraria || 8;
  const modLabel =
    params.modalidade === 'Online'
      ? 'transmissão interativa online com suporte em tempo real'
      : `encontro presencial em ${params.local || 'Campus Cedro - IFCE'}`;

  const hookByType: Record<TipoEvento, string> = {
    Palestra: `Uma imersão estratégica com especialistas discutindo tendências atuais, casos reais e caminhos de carreira vinculados ao tema "${titulo}".`,
    'Oficina / Workshop': `Capacitação mão na massa focada na construção prática de soluções, protótipos e ferramentas aplicáveis desde o primeiro minuto em "${titulo}".`,
    'Gincana / Competição': `Desafio colaborativo de alto impacto para testar raciocínio lógico, trabalho em equipe e criatividade na resolução de problemas reais em "${titulo}".`,
    Minicurso: `Formação técnica estruturada do fundamento à aplicação prática em "${titulo}", ideal para consolidar competências acadêmicas e profissionais.`,
    'Simpósio / Mesa Redonda': `Espaço plural de diálogo científico, debate interdisciplinar e troca de experiências entre docentes, pesquisadores e estudantes em "${titulo}".`,
    'Feira / Exposição': `Vitrine de inovação, projetos de iniciação científica, protótipos e soluções tecnológicas desenvolvidas pela comunidade acadêmica em "${titulo}".`,
  };

  return `${hookByType[params.tipoEvento]}

O que você vai conquistar:
• Vivência prática e atualização em ${params.categoria || 'Tecnologia e Ciência'} (${modLabel}).
• Networking qualificado com docentes, organizadores e participantes do IFCE.
• Certificado digital autenticado de ${ch} horas complementares e pontuação de XP no Passaporte Acadêmico.

Garanta sua vaga agora mesmo e acelere sua trajetória no IFCE Iventus!`;
}

export function buildEventScheduleText(params: {
  titulo: string;
  tipoEvento: TipoEvento;
  cargaHoraria?: number;
  horario?: string;
}): string {
  const titulo = params.titulo.trim() || 'Evento IFCE';
  const ch = params.cargaHoraria || 4;

  if (params.tipoEvento === 'Gincana / Competição') {
    return `Cronograma Sugerido — ${titulo} (${ch}h):
• 08:00 - 08:30 | Credenciamento das equipes e entrega de kits
• 08:30 - 09:00 | Briefing oficial das regras, critérios de avaliação e desafios
• 09:00 - 12:00 | Rodada 1: Ideação e desenvolvimento das soluções com mentorias
• 13:30 - 16:00 | Rodada 2: Testes finais e validação com a banca técnica
• 16:00 - 17:15 | Apresentações rápidas (Pitches) e avaliação dos projetos
• 17:15 - 18:00 | Premiação, registro de presença e liberação de certificados`;
  }

  if (params.tipoEvento === 'Oficina / Workshop' || params.tipoEvento === 'Minicurso') {
    return `Cronograma Sugerido — ${titulo} (${ch}h):
• 13:30 - 14:00 | Acolhimento, check-in e configuração do ambiente prático
• 14:00 - 15:00 | Módulo 1: Fundamentos essenciais e demonstração guiada
• 15:00 - 16:15 | Módulo 2: Prática mão na massa — construção do projeto base
• 16:15 - 16:30 | Intervalo para networking e tira-dúvidas
• 16:30 - 17:40 | Módulo 3: Desafios avançados, boas práticas e revisão
• 17:40 - 18:00 | Fechamento, avaliação pós-evento (+25 XP) e certificação`;
  }

  return `Cronograma Sugerido — ${titulo} (${ch}h):
• 08:30 - 09:00 | Credenciamento dos participantes e acolhimento inicial
• 09:00 - 09:20 | Abertura institucional e apresentação dos objetivos
• 09:20 - 10:40 | Bloco Principal: Exposição temática e estudos de caso
• 10:40 - 11:20 | Debate aberto e sessão interativa de perguntas e respostas
• 11:20 - 11:45 | Síntese, encaminhamentos práticos e registro de frequência
• 11:45 - 12:00 | Encerramento e orientações para emissão do certificado digital`;
}
