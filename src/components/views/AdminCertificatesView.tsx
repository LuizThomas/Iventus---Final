import React, { useMemo, useState } from 'react';
import { SolicitacaoCertificadoModeracao } from '../../types';
import {
  Check,
  X,
  Award,
  Search,
  ShieldCheck,
  ShieldOff,
  Clock,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';

interface AdminCertificatesViewProps {
  solicitacoes: SolicitacaoCertificadoModeracao[];
  onModerar: (id_certificado: number, decisao: 'APROVAR' | 'RECUSAR') => Promise<void> | void;
}

export const AdminCertificatesView: React.FC<AdminCertificatesViewProps> = ({
  solicitacoes,
  onModerar,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'APROVADO' | 'RECUSADO' | 'PENDENTE'>(
    'TODOS'
  );
  const [feedback, setFeedback] = useState<{ type: 'success' | 'danger'; message: string } | null>(
    null
  );
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [pendingDecision, setPendingDecision] = useState<{
    item: SolicitacaoCertificadoModeracao;
    decisao: 'APROVAR' | 'RECUSAR';
  } | null>(null);

  const filteredSolicitacoes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return solicitacoes.filter((item) => {
      if (statusFilter !== 'TODOS' && item.status_moderacao !== statusFilter) return false;
      if (!q) return true;
      return (
        item.evento_titulo.toLowerCase().includes(q) ||
        item.organizador_nome.toLowerCase().includes(q) ||
        (item.participante_nome || '').toLowerCase().includes(q) ||
        (item.codigo_validacao || '').toLowerCase().includes(q)
      );
    });
  }, [solicitacoes, searchTerm, statusFilter]);

  const counts = useMemo(
    () => ({
      total: solicitacoes.length,
      aprovados: solicitacoes.filter((s) => s.status_moderacao === 'APROVADO').length,
      recusados: solicitacoes.filter((s) => s.status_moderacao === 'RECUSADO').length,
      pendentes: solicitacoes.filter((s) => s.status_moderacao === 'PENDENTE').length,
    }),
    [solicitacoes]
  );

  const confirmAction = async () => {
    if (!pendingDecision) return;
    const { item, decisao } = pendingDecision;
    setProcessingId(item.id_certificado);
    try {
      await onModerar(item.id_certificado, decisao);
      setFeedback({
        type: decisao === 'APROVAR' ? 'success' : 'danger',
        message:
          decisao === 'APROVAR'
            ? `Certificado de "${item.participante_nome || item.evento_titulo}" homologado e liberado para validação pública.`
            : `Certificado de "${item.participante_nome || item.evento_titulo}" revogado e bloqueado na validação pública.`,
      });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      setProcessingId(null);
      setPendingDecision(null);
    }
  };

  const renderStatusBadge = (status: SolicitacaoCertificadoModeracao['status_moderacao']) => {
    if (status === 'APROVADO') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Homologado</span>
        </span>
      );
    }
    if (status === 'RECUSADO') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-300 dark:border-red-800 whitespace-nowrap">
          <Ban className="w-3.5 h-3.5 shrink-0" />
          <span>Revogado</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Pendente</span>
      </span>
    );
  };

  const renderActionButtons = (item: SolicitacaoCertificadoModeracao, compact = false) => {
    const busy = processingId === item.id_certificado;

    if (item.status_moderacao === 'PENDENTE') {
      return (
        <div className={compact ? 'grid grid-cols-2 gap-2' : 'flex items-center justify-center gap-2'}>
          <button
            type="button"
            disabled={busy}
            onClick={() => setPendingDecision({ item, decisao: 'APROVAR' })}
            className={`${
              compact ? 'w-full py-2 min-h-[42px]' : 'px-3.5 py-1.5'
            } bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold rounded-xl sm:rounded-lg shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60`}
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Homologar</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setPendingDecision({ item, decisao: 'RECUSAR' })}
            className={`${
              compact ? 'w-full py-2 min-h-[42px]' : 'px-3.5 py-1.5'
            } bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-800 dark:text-red-300 border border-red-300 dark:border-red-800 text-xs font-bold rounded-xl sm:rounded-lg transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60`}
          >
            <X className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Recusar</span>
          </button>
        </div>
      );
    }

    if (item.status_moderacao === 'APROVADO') {
      return (
        <button
          type="button"
          disabled={busy}
          onClick={() => setPendingDecision({ item, decisao: 'RECUSAR' })}
          className={`${
            compact ? 'w-full py-2 min-h-[40px]' : 'px-3 py-1.5'
          } bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-800 dark:text-red-300 border border-red-300 dark:border-red-800 text-xs font-bold rounded-xl sm:rounded-lg transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60`}
        >
          <ShieldOff className="w-3.5 h-3.5" />
          <span>Revogar</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => setPendingDecision({ item, decisao: 'APROVAR' })}
        className={`${
          compact ? 'w-full py-2 min-h-[40px]' : 'px-3 py-1.5'
        } bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-xs font-bold rounded-xl sm:rounded-lg transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60`}
      >
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>Reaprovar</span>
      </button>
    );
  };

  return (
    <div className="space-y-5 sm:space-y-6 iv-fade-up">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
            Homologação e Governança de Certificados
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Audite chaves públicas emitidas, homologue registros pendentes ou revogue certificados inválidos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <span className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900/75 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 font-bold">
            Total: {counts.total}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold">
            Homologados: {counts.aprovados}
          </span>
          {counts.recusados > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-300 font-bold">
              Revogados: {counts.recusados}
            </span>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      {solicitacoes.length > 0 && (
        <div className="bg-white/90 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-lg shadow-slate-900/[0.04] dark:shadow-black/25 p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5 justify-between items-stretch sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por evento, participante, organizador ou código..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 min-h-[38px]"
            />
          </div>

          <select
            aria-label="Filtrar certificados por status de homologação"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/80 font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-600 cursor-pointer min-h-[38px]"
          >
            <option value="TODOS">Todos os status ({counts.total})</option>
            <option value="APROVADO">Homologados ({counts.aprovados})</option>
            <option value="RECUSADO">Revogados ({counts.recusados})</option>
            <option value="PENDENTE">Pendentes ({counts.pendentes})</option>
          </select>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
              : 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 border-red-300 dark:border-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          ) : (
            <ShieldOff className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {filteredSolicitacoes.length === 0 ? (
        <div className="bg-white/90 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-dashed border-slate-300 dark:border-white/15 shadow-lg p-8 sm:p-12 text-center">
          <Award className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto mb-3" />
          <h3 className="font-display text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200">
            {solicitacoes.length === 0
              ? 'Nenhum certificado registrado ainda'
              : 'Nenhum certificado corresponde aos filtros aplicados'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            {solicitacoes.length === 0
              ? 'Os registros aparecerão aqui automaticamente conforme certificados forem emitidos.'
              : 'Limpe a busca ou altere o filtro de status para visualizar outros registros.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Mobile View */}
          <div className="sm:hidden space-y-3">
            {filteredSolicitacoes.map((item, index) => (
              <div
                key={`m-sol-cert-${item.id_certificado}-${index}`}
                className="bg-white/90 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/25 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 dark:text-slate-50 text-sm leading-snug">
                      {item.evento_titulo}
                    </h3>
                    {item.participante_nome && (
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 truncate">
                        {item.participante_nome}
                        {item.participante_matricula ? ` · ${item.participante_matricula}` : ''}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Resp.: {item.organizador_nome}
                    </p>
                  </div>
                  {renderStatusBadge(item.status_moderacao)}
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums">
                  <span>{item.data_solicitacao}</span>
                  {item.codigo_validacao && (
                    <span className="font-bold text-emerald-800 dark:text-emerald-300">
                      {item.codigo_validacao}
                    </span>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  {renderActionButtons(item, true)}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop View */}
          <div className="hidden sm:block bg-white/90 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-100/90 dark:bg-slate-800/60 border-b border-slate-300 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <tr>
                    <th className="px-5 py-4">Evento</th>
                    <th className="px-5 py-4">Participante & Código</th>
                    <th className="px-5 py-4">Organizador</th>
                    <th className="px-5 py-4">Emissão</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                  {filteredSolicitacoes.map((item, index) => (
                    <tr
                      key={`sol-cert-${item.id_certificado}-${index}`}
                      className="hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900 dark:text-slate-50 text-sm">
                          {item.evento_titulo}
                        </p>
                        {item.carga_horaria ? (
                          <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {item.carga_horaria}h certificadas
                          </p>
                        ) : null}
                      </td>

                      <td className="px-5 py-4 text-xs">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.participante_nome || '-'}
                        </p>
                        <p className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          {item.codigo_validacao || `Registro #${item.id_certificado}`}
                          {item.participante_matricula ? ` · ${item.participante_matricula}` : ''}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {item.organizador_nome}
                      </td>

                      <td className="px-5 py-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {item.data_solicitacao}
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        {renderStatusBadge(item.status_moderacao)}
                      </td>

                      <td className="px-5 py-4 text-center whitespace-nowrap">
                        {renderActionButtons(item)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(pendingDecision)}
        variant={pendingDecision?.decisao === 'RECUSAR' ? 'danger' : 'primary'}
        title={
          pendingDecision?.decisao === 'RECUSAR'
            ? pendingDecision.item.status_moderacao === 'APROVADO'
              ? 'Revogar validade deste certificado?'
              : 'Recusar homologação do certificado?'
            : pendingDecision?.item.status_moderacao === 'RECUSADO'
            ? 'Reaprovar este certificado?'
            : 'Homologar este certificado?'
        }
        description={
          pendingDecision?.decisao === 'RECUSAR'
            ? 'O certificado deixará de constar como válido na consulta pública e ficará bloqueado até nova aprovação administrativa.'
            : 'O código de validação voltará a constar como válido e autêntico na consulta pública institucional.'
        }
        highlightLabel={
          pendingDecision
            ? `${pendingDecision.item.participante_nome || pendingDecision.item.evento_titulo} · ${
                pendingDecision.item.codigo_validacao || pendingDecision.item.evento_titulo
              }`
            : null
        }
        confirmLabel={
          pendingDecision?.decisao === 'RECUSAR'
            ? pendingDecision.item.status_moderacao === 'APROVADO'
              ? 'Revogar certificado'
              : 'Confirmar recusa'
            : pendingDecision?.item.status_moderacao === 'RECUSADO'
            ? 'Reaprovar certificado'
            : 'Homologar certificado'
        }
        cancelLabel="Voltar"
        isLoading={pendingDecision ? processingId === pendingDecision.item.id_certificado : false}
        onCancel={() => setPendingDecision(null)}
        onConfirm={confirmAction}
      />
    </div>
  );
};
