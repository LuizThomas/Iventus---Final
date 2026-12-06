import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, Award, Eye, X, AlertCircle } from 'lucide-react';
import { Certificado } from '../../types';
import { gerarCertificadoPDF, gerarCertificadoPreviewUrl } from '../../utils/pdfGenerator';
import confetti from 'canvas-confetti';

interface MyCertificatesViewProps {
  certificados: Certificado[];
}

export const MyCertificatesView: React.FC<MyCertificatesViewProps> = ({ certificados }) => {
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewCert, setPreviewCert] = useState<Certificado | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && previewCert) {
        handleClosePreview();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewCert]);

  const handleClosePreview = () => {
    setPreviewCert(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const handlePreview = (cert: Certificado) => {
    setErrorMsg(null);
    try {
      const url = gerarCertificadoPreviewUrl(cert);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setPreviewCert(cert);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível gerar a visualização do PDF.');
    }
  };

  const handleDownload = (cert: Certificado) => {
    setDownloadingId(cert.id_certificado);
    setErrorMsg(null);
    try {
      gerarCertificadoPDF(cert);
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao gerar o arquivo PDF do certificado.');
    } finally {
      setTimeout(() => setDownloadingId(null), 600);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 iv-fade-up">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
          Meus certificados
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Acesse, visualize, baixe em PDF e comprove sua participação oficial com certificados
          emitidos pelo IFCE.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {certificados.length === 0 ? (
        <div className="bg-white/80 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-dashed border-slate-300/90 dark:border-white/15 shadow-lg p-8 sm:p-12 text-center">
          <Award className="w-10 h-10 sm:w-12 sm:h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="font-display text-sm sm:text-base font-semibold text-slate-700 dark:text-slate-200">
            Nenhum certificado emitido
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            Ao concluir um evento e ter sua presença homologada pelo professor organizador, seu
            certificado oficial ficará disponível aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Mobile & Tablet Card Grid (< md) */}
          <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {certificados.map((cert, index) => {
              const isDownloading = downloadingId === cert.id_certificado;
              return (
                <div
                  key={`m-cert-${cert.id_certificado}-${index}`}
                  className="bg-white/80 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-200/80 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/25 p-4 flex flex-col justify-between gap-3 transition-all duration-300 ease-out hover:-translate-y-0.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-slate-900 dark:text-slate-50 text-sm leading-snug line-clamp-2 min-w-0">
                        {cert.evento_titulo}
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-bold font-mono tabular-nums bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
                        {cert.carga_horaria || 20}h
                      </span>
                    </div>

                    <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-mono break-all inline-flex flex-wrap items-center gap-1 px-2 py-1 rounded-md bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 max-w-full">
                      <span className="font-semibold">Código:</span>
                      <span>{cert.codigo_validacao}</span>
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-2 border-t border-slate-100 dark:border-white/10">
                      {cert.data_evento || new Date(cert.data_emissao).toLocaleDateString('pt-BR')}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handlePreview(cert)}
                        className="py-2 px-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/60 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-300 ease-out hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer min-h-[40px]"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>Visualizar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(cert)}
                        disabled={isDownloading}
                        className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer min-h-[40px]"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>{isDownloading ? 'Gerando...' : 'Baixar PDF'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop View (>= md) */}
          <div className="hidden md:block bg-white/80 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-200/80 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="px-6 py-4">
                      Evento
                    </th>
                    <th scope="col" className="px-6 py-4">
                      Data
                    </th>
                    <th scope="col" className="px-6 py-4">
                      Carga Horária
                    </th>
                    <th scope="col" className="px-6 py-4 text-right">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {certificados.map((cert, index) => {
                    const isDownloading = downloadingId === cert.id_certificado;
                    return (
                      <tr
                        key={`cert-${cert.id_certificado}-${cert.codigo_validacao}-${index}`}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-50 text-sm">
                            {cert.evento_titulo}
                          </div>
                          <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-800 dark:text-emerald-300 mt-1 font-mono px-2 py-0.5 rounded-md bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60">
                            <span className="font-semibold">Validação pública:</span>
                            <span>{cert.codigo_validacao}</span>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {cert.data_evento || new Date(cert.data_emissao).toLocaleDateString('pt-BR')}
                        </td>

                        <td className="px-6 py-4 text-xs font-semibold font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {cert.carga_horaria || 20}h
                        </td>

                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handlePreview(cert)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100/90 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/60 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all duration-300 ease-out hover:-translate-y-0.5 active:scale-[0.98]"
                              title="Visualizar Certificado"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Visualizar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownload(cert)}
                              disabled={isDownloading}
                              className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white border border-emerald-200/80 dark:border-emerald-700/50 hover:border-emerald-600 text-xs font-bold inline-flex items-center gap-1.5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] cursor-pointer"
                              title="Baixar Certificado Oficial em PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{isDownloading ? 'Gerando...' : 'Baixar PDF'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Certificate PDF Preview Modal (portaled to document.body for full viewport coverage) */}
      {previewCert &&
        previewUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-6"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleClosePreview();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="cert-preview-modal-title"
              className="w-full max-w-5xl max-h-[92dvh] flex flex-col bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-white/10 iv-zenith-card shadow-2xl shadow-slate-950/30 dark:shadow-black/75 overflow-hidden iv-modal-in"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200/80 dark:border-white/10 shrink-0">
                <div className="min-w-0">
                  <h2
                    id="cert-preview-modal-title"
                    className="font-display text-sm sm:text-lg font-bold text-slate-900 dark:text-slate-50 line-clamp-2 break-words"
                  >
                    {previewCert.evento_titulo}
                  </h2>
                  <p className="text-[11px] sm:text-xs font-mono text-slate-500 dark:text-slate-400 break-all mt-0.5">
                    Chave: {previewCert.codigo_validacao} · {previewCert.carga_horaria || 20}h
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDownload(previewCert)}
                    className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer min-h-[38px]"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Baixar PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClosePreview}
                    className="w-9 h-9 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all duration-300 ease-out cursor-pointer shrink-0"
                    aria-label="Fechar visualização"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 sm:p-5 bg-slate-100 dark:bg-slate-950">
                {/* Mobile & Narrow Viewport Crisp Institutional Certificate Preview */}
                <div className="md:hidden bg-[#fefffe] text-slate-900 rounded-xl border-[3px] border-[#15803d] p-2 shadow-md">
                  <div className="relative border border-[#16a34a] p-4 sm:p-5 text-center space-y-3">
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 left-2.5 w-2.5 h-2.5 rounded-full bg-red-600"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-red-600"
                    />

                    <div className="space-y-0.5 pt-1">
                      <p className="text-[9px] font-bold tracking-wide text-slate-700">
                        REPÚBLICA FEDERATIVA DO BRASIL · MINISTÉRIO DA EDUCAÇÃO
                      </p>
                      <p className="text-[11px] font-extrabold text-[#15803d] leading-tight">
                        INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ
                      </p>
                      <p className="text-[9px] text-slate-500">
                        SISTEMA IFCE IVENTUS — CERTIFICAÇÃO DIGITAL
                      </p>
                    </div>

                    <div className="pt-1">
                      <h3 className="font-display text-sm font-black tracking-tight text-slate-900">
                        CERTIFICADO DE PARTICIPAÇÃO
                      </h3>
                      <div className="w-20 h-0.5 bg-[#16a34a] mx-auto mt-1" />
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                      <p>Certificamos para os devidos fins de direito que</p>
                      <p className="text-sm font-extrabold text-[#15803d] uppercase break-words">
                        {previewCert.participante_nome || 'Participante'}
                      </p>
                      {previewCert.participante_matricula && (
                        <p className="text-[11px] font-mono text-slate-500">
                          Matrícula: {previewCert.participante_matricula}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-700 leading-relaxed">
                        participou com êxito do evento{' '}
                        <strong className="text-slate-900">
                          “{previewCert.evento_titulo || 'Evento Científico do IFCE'}”
                        </strong>
                        {previewCert.atividade_titulo
                          ? ` (${previewCert.atividade_titulo})`
                          : ''}
                        , com carga horária total comprovada de{' '}
                        <strong>{previewCert.carga_horaria || 20} horas</strong>.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 text-[10px]">
                      <div>
                        <p className="font-bold text-slate-800 line-clamp-1">
                          {previewCert.organizador_nome || 'Coordenação Geral IFCE'}
                        </p>
                        <p className="text-slate-500">Coordenação do Evento</p>
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 line-clamp-1">
                          Diretoria de Pesquisa e Extensão
                        </p>
                        <p className="text-slate-500">Instituto Federal do Ceará</p>
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-100 border border-slate-200 p-2 text-left space-y-0.5">
                      <p className="text-[9px] font-bold text-slate-600 uppercase">
                        Chave de Autenticidade Digital
                      </p>
                      <p className="text-[10px] font-mono font-bold text-[#15803d] break-all">
                        {previewCert.codigo_validacao}
                      </p>
                      <p className="text-[9px] text-slate-500">
                        Data:{' '}
                        {previewCert.data_evento ||
                          new Date(previewCert.data_emissao).toLocaleDateString('pt-BR')}{' '}
                        · Válido em todo o território nacional
                      </p>
                    </div>
                  </div>
                </div>

                {/* Desktop Native PDF Preview (>= md) */}
                <iframe
                  src={`${previewUrl}#view=Fit&toolbar=0`}
                  title={`Certificado ${previewCert.codigo_validacao}`}
                  className="hidden md:block w-full h-[66vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

