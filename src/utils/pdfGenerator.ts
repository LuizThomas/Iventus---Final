import { jsPDF } from 'jspdf';
import { Certificado, Evento, EventoAuditLog } from '../types';

function drawCertificatePage(doc: jsPDF, certificado: Certificado): void {
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  // Background tint
  doc.setFillColor(254, 255, 254);
  doc.rect(0, 0, width, height, 'F');

  // Decorative border - IFCE Institutional Green (#15803d)
  doc.setDrawColor(21, 128, 61);
  doc.setLineWidth(3);
  doc.rect(8, 8, width - 16, height - 16);

  // Inner thin border
  doc.setDrawColor(22, 163, 74);
  doc.setLineWidth(0.8);
  doc.rect(12, 12, width - 24, height - 24);

  // Corner decorations
  doc.setFillColor(21, 128, 61);
  doc.rect(8, 8, 12, 12, 'F');
  doc.rect(width - 20, 8, 12, 12, 'F');
  doc.rect(8, height - 20, 12, 12, 'F');
  doc.rect(width - 20, height - 20, 12, 12, 'F');

  // Institution Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  doc.text('REPÚBLICA FEDERATIVA DO BRASIL', width / 2, 26, { align: 'center' });
  doc.text('MINISTÉRIO DA EDUCAÇÃO', width / 2, 31, { align: 'center' });

  doc.setFontSize(14);
  doc.setTextColor(21, 128, 61);
  doc.text('INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ', width / 2, 38, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('SISTEMA IFCE IVENTUS - GERENCIAMENTO DE EVENTOS CIENTÍFICOS', width / 2, 44, {
    align: 'center',
  });

  // Main Certificate Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(15, 23, 42);
  doc.text('CERTIFICADO DE PARTICIPAÇÃO', width / 2, 62, { align: 'center' });

  // Divider Line
  doc.setDrawColor(22, 163, 74);
  doc.setLineWidth(1.2);
  doc.line(width / 2 - 45, 66, width / 2 + 45, 66);

  // Body text
  const nome = certificado.participante_nome || 'Participante';
  const matricula = certificado.participante_matricula
    ? `(Matrícula: ${certificado.participante_matricula})`
    : '';
  const evento = certificado.evento_titulo || 'Evento Científico do IFCE';
  const atividade = certificado.atividade_titulo
    ? `na atividade "${certificado.atividade_titulo}"`
    : 'nas atividades científicas';
  const cargaHoraria = certificado.carga_horaria || 20;
  const parsedDate = certificado.data_emissao ? new Date(certificado.data_emissao) : new Date();
  const fallbackDate = Number.isNaN(parsedDate.getTime())
    ? new Date().toLocaleDateString('pt-BR')
    : parsedDate.toLocaleDateString('pt-BR');
  const dataFormatada = certificado.data_evento || fallbackDate;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  doc.setTextColor(51, 65, 85);
  doc.text('Certificamos para os devidos fins de direito que', width / 2, 80, { align: 'center' });

  // Participant Name highlight
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(21, 128, 61);
  doc.text(nome.toUpperCase(), width / 2, 94, { align: 'center' });

  // Text details
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(51, 65, 85);

  if (matricula) {
    doc.text(matricula, width / 2, 102, { align: 'center' });
  }

  const paragraph = `participou com êxito do evento acadêmico-científico "${evento}", atuando ${atividade}, realizado pelo Instituto Federal de Educação, Ciência e Tecnologia do Ceará (IFCE), perfazendo uma carga horária total comprovada de ${cargaHoraria} horas.`;

  const splitText = doc.splitTextToSize(paragraph, width - 60);
  doc.text(splitText, width / 2, 114, { align: 'center', lineHeightFactor: 1.4 });

  // Signatures Section
  const sigY = 155;
  const col1X = width * 0.3;
  const col2X = width * 0.7;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.5);
  doc.line(col1X - 35, sigY, col1X + 35, sigY);
  doc.line(col2X - 35, sigY, col2X + 35, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(certificado.organizador_nome || 'Coordenação Geral IFCE', col1X, sigY + 5, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Coordenação Geral do Evento', col1X, sigY + 9, { align: 'center' });
  doc.text('IFCE - Campus Cedro', col1X, sigY + 13, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text('Diretoria de Pesquisa e Extensão', col2X, sigY + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Registro Acadêmico de Certificação', col2X, sigY + 9, { align: 'center' });
  doc.text('Instituto Federal do Ceará', col2X, sigY + 13, { align: 'center' });

  // Bottom Validation & Security Box
  const boxY = height - 28;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(20, boxY, width - 40, 14, 2, 2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('CHAVE DE AUTENTICIDADE DIGITAL:', 25, boxY + 5);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(21, 128, 61);
  doc.text(certificado.codigo_validacao, 85, boxY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Data de Emissão: ${dataFormatada} | Registro em conformidade com o DIP/IFCE | Válido em todo o território nacional.`,
    25,
    boxY + 10
  );
}

function createCertificatePdfDoc(certificado: Certificado): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  drawCertificatePage(doc, certificado);
  return doc;
}

export function gerarCertificadoPDF(certificado: Certificado): void {
  const doc = createCertificatePdfDoc(certificado);
  const cleanTitle = (certificado.evento_titulo || 'Certificado').replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`IFCE_Certificado_${cleanTitle}_${certificado.codigo_validacao.slice(0, 8)}.pdf`);
}

export function gerarCertificadoPreviewUrl(certificado: Certificado): string {
  const doc = createCertificatePdfDoc(certificado);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}

export function gerarCertificadosLotePDF(certificados: Certificado[], eventoTitulo?: string): void {
  if (certificados.length === 0) return;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  certificados.forEach((cert, idx) => {
    if (idx > 0) doc.addPage('a4', 'landscape');
    drawCertificatePage(doc, cert);
  });

  const cleanTitle = (eventoTitulo || certificados[0].evento_titulo || 'Evento').replace(
    /[^a-zA-Z0-9]/g,
    '_'
  );
  doc.save(`IFCE_Certificados_Lote_${cleanTitle}.pdf`);
}

export interface RelatorioSessaoResumo {
  titulo: string;
  dia: string;
  horario: string;
  contaPercentual: boolean;
  presentes: number;
  justificadas: number;
  faltas: number;
}

export interface RelatorioEventoPDFData {
  evento: Evento;
  emitidoPor: string;
  inscritosConfirmados: number;
  taxaOcupacaoPct: number;
  taxaPresencaPct: number;
  totalPresentes: number;
  totalJustificadas: number;
  totalFaltas: number;
  certificadosEmitidos: number;
  notaMedia: number | null;
  totalFeedbacks: number;
  siteAverages: {
    mediaInscritosPorEvento: number;
    mediaOcupacaoPct: number;
    mediaPresencaPct: number;
    mediaCertificadosPorEvento: number;
    mediaNotaGeral: number | null;
  };
  sessoes: RelatorioSessaoResumo[];
  logs: EventoAuditLog[];
}

export function gerarRelatorioEventoPDF(data: RelatorioEventoPDFData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = width - margin * 2;
  let y = 16;

  const drawLetterheadHeader = () => {
    // Official IFCE green letterhead top stripe (#15803d)
    doc.setFillColor(21, 128, 61);
    doc.rect(0, 0, width, 6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('REPÚBLICA FEDERATIVA DO BRASIL · MINISTÉRIO DA EDUCAÇÃO', width / 2, 13, {
      align: 'center',
    });

    doc.setFontSize(11.5);
    doc.setTextColor(21, 128, 61);
    doc.text('INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ', width / 2, 18.5, {
      align: 'center',
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'CAMPUS CEDRO · SISTEMA IFCE IVENTUS · RELATÓRIO ANALÍTICO INSTITUCIONAL',
      width / 2,
      23.5,
      { align: 'center' }
    );

    doc.setDrawColor(21, 128, 61);
    doc.setLineWidth(0.7);
    doc.line(margin, 27, width - margin, 27);
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm <= height - 20) return;
    doc.addPage('a4', 'portrait');
    drawLetterheadHeader();
    y = 34;
  };

  drawLetterheadHeader();
  y = 35;

  // Report Title Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(data.evento.titulo, contentWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6 + 2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const metaLine = `Eixo: ${data.evento.categoria || 'Acadêmico'}  |  Status: ${
    data.evento.status
  }  |  Modalidade: ${data.evento.modalidade}  |  Carga Horária: ${
    data.evento.carga_horaria || 20
  }h`;
  doc.text(metaLine, margin, y);
  y += 5;
  doc.text(
    `Data: ${data.evento.data_formatada || data.evento.data_inicio}  |  Local: ${data.evento.local}`,
    margin,
    y
  );
  y += 5;

  const coOrgText =
    data.evento.co_organizadores_nomes && data.evento.co_organizadores_nomes.length > 0
      ? `  |  Co-organizadores: ${data.evento.co_organizadores_nomes.join(', ')}`
      : '';
  const coordLines = doc.splitTextToSize(
    `Organizador Principal: ${data.evento.organizador_nome || 'Coordenação IFCE'}${coOrgText}`,
    contentWidth
  );
  doc.text(coordLines, margin, y);
  y += coordLines.length * 4.5 + 2;

  const certRuleText =
    data.evento.emite_certificado === false
      ? 'Regra de Certificação: Este evento não emite certificado automático.'
      : `Regra de Certificação: Emite certificado com mínimo de ${
          data.evento.percentual_minimo_presenca ?? 75
        }% de frequência acumulada.`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(21, 128, 61);
  doc.text(certRuleText, margin, y);
  y += 8;

  // Comparative Metrics Section: Event vs Site Average
  ensureSpace(48);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 42, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('INDICADORES COMPARATIVOS (EVENTO VS. MÉDIA DA PLATAFORMA)', margin + 4, y + 6.5);

  const drawComparativeMetric = (
    label: string,
    eventVal: string,
    siteVal: string,
    eventPct: number,
    sitePct: number,
    colX: number,
    rowY: number,
    colWidth: number
  ) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(label, colX, rowY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(21, 128, 61);
    doc.text(eventVal, colX, rowY + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Média site: ${siteVal}`, colX + 24, rowY + 4.5);

    // Event bar
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(colX, rowY + 6.5, colWidth, 2.2, 1, 1, 'F');
    doc.setFillColor(22, 163, 74);
    doc.roundedRect(
      colX,
      rowY + 6.5,
      Math.max(2, (Math.min(100, Math.max(0, eventPct)) / 100) * colWidth),
      2.2,
      1,
      1,
      'F'
    );

    // Site avg thin comparison bar
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(colX, rowY + 9.6, colWidth, 1.5, 0.7, 0.7, 'F');
    doc.setFillColor(100, 116, 139);
    doc.roundedRect(
      colX,
      rowY + 9.6,
      Math.max(2, (Math.min(100, Math.max(0, sitePct)) / 100) * colWidth),
      1.5,
      0.7,
      0.7,
      'F'
    );
  };

  const halfW = (contentWidth - 14) / 2;
  drawComparativeMetric(
    'Ocupação de Vagas',
    `${data.taxaOcupacaoPct}%`,
    `${data.siteAverages.mediaOcupacaoPct}%`,
    data.taxaOcupacaoPct,
    data.siteAverages.mediaOcupacaoPct,
    margin + 4,
    y + 13,
    halfW
  );
  drawComparativeMetric(
    'Taxa de Presença (P + J)',
    `${data.taxaPresencaPct}%`,
    `${data.siteAverages.mediaPresencaPct}%`,
    data.taxaPresencaPct,
    data.siteAverages.mediaPresencaPct,
    margin + halfW + 10,
    y + 13,
    halfW
  );
  drawComparativeMetric(
    'Inscritos Confirmados',
    `${data.inscritosConfirmados}`,
    `${data.siteAverages.mediaInscritosPorEvento}`,
    Math.min(100, Math.round((data.inscritosConfirmados / Math.max(1, data.evento.limite_vagas || 100)) * 100)),
    data.siteAverages.mediaOcupacaoPct,
    margin + 4,
    y + 27,
    halfW
  );
  drawComparativeMetric(
    'Certificados / Avaliação',
    `${data.certificadosEmitidos} cert. (${data.notaMedia !== null ? data.notaMedia.toFixed(1) : '—'}/5)`,
    `${data.siteAverages.mediaCertificadosPorEvento} (${data.siteAverages.mediaNotaGeral !== null ? data.siteAverages.mediaNotaGeral.toFixed(1) : '—'}/5)`,
    data.inscritosConfirmados > 0
      ? Math.round((data.certificadosEmitidos / data.inscritosConfirmados) * 100)
      : 0,
    50,
    margin + halfW + 10,
    y + 27,
    halfW
  );

  y += 48;

  // Attendance P/J/F Summary
  ensureSpace(18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('RESUMO CONSOLIDADO DE FREQUÊNCIA', margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Presenças (P): ${data.totalPresentes}   |   Faltas Justificadas (J): ${data.totalJustificadas}   |   Faltas (F): ${data.totalFaltas}   |   Feedbacks recebidos: ${data.totalFeedbacks}`,
    margin,
    y
  );
  y += 8;

  // Sessions Breakdown
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`CRONOGRAMA E SESSÕES (${data.sessoes.length})`, margin, y);
  y += 4;

  // Table header
  doc.setFillColor(21, 128, 61);
  doc.rect(margin, y, contentWidth, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('Atividade / Sessão', margin + 2, y + 4.4);
  doc.text('Dia / Horário', margin + 88, y + 4.4);
  doc.text('Regra', margin + 132, y + 4.4);
  doc.text('P / J / F', margin + 154, y + 4.4);
  y += 6.5;

  if (data.sessoes.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhuma subatividade específica cadastrada.', margin + 2, y + 5);
    y += 8;
  } else {
    data.sessoes.forEach((sess, idx) => {
      ensureSpace(8);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 6.5, 'F');
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text(sess.titulo.slice(0, 46), margin + 2, y + 4.4);
      doc.text(`${sess.dia || '—'} ${sess.horario || ''}`.slice(0, 24), margin + 88, y + 4.4);
      doc.text(sess.contaPercentual ? 'Conta %' : 'Livre', margin + 132, y + 4.4);
      doc.setFont('courier', 'bold');
      doc.text(`${sess.presentes}P/${sess.justificadas}J/${sess.faltas}F`, margin + 154, y + 4.4);
      y += 6.5;
    });
  }

  y += 6;

  // Audit Logs Summary
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`LOGS RECENTES DE AUDITORIA (${data.logs.length})`, margin, y);
  y += 4;

  const logsToPrint = data.logs.slice(0, 12);
  if (logsToPrint.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Sem registros de auditoria para este evento.', margin, y + 4);
    y += 8;
  } else {
    logsToPrint.forEach((entry) => {
      const detailText = `${new Date(entry.created_at).toLocaleString('pt-BR')} · ${
        entry.autor_nome
      } — ${entry.detalhes || entry.acao}`;
      const wrapped = doc.splitTextToSize(detailText, contentWidth - 4);
      ensureSpace(wrapped.length * 4 + 3);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      doc.text(wrapped, margin + 2, y + 3.5);
      y += wrapped.length * 4 + 2;
    });
  }

  // Footers across all pages
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(margin, height - 14, width - margin, height - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `IFCE Iventus · Documento emitido por ${data.emitidoPor} em ${new Date().toLocaleString('pt-BR')}`,
      margin,
      height - 9.5
    );
    doc.text(`Página ${p} de ${pageCount}`, width - margin, height - 9.5, { align: 'right' });
  }

  const cleanTitle = (data.evento.titulo || 'Relatorio').replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`IFCE_Relatorio_${cleanTitle}.pdf`);
}


