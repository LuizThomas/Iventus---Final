import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  FileText,
  Cookie,
  RotateCcw,
  Mail,
  Lock,
  CheckCircle2,
  Scale,
} from 'lucide-react';
import { LegalDocumentTab } from '../../utils/accessibility';

interface LegalDocumentsModalProps {
  isOpen: boolean;
  initialTab?: LegalDocumentTab;
  onClose: () => void;
  onOpenCookieSettings?: () => void;
}

const LEGAL_TABS: { id: LegalDocumentTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'privacidade', label: 'Privacidade (LGPD)', icon: ShieldCheck },
  { id: 'termos', label: 'Termos de Uso', icon: FileText },
  { id: 'cookies', label: 'Política de Cookies', icon: Cookie },
  { id: 'cancelamento', label: 'Cancelamento e Reembolso', icon: RotateCcw },
];

export const LegalDocumentsModal: React.FC<LegalDocumentsModalProps> = ({
  isOpen,
  initialTab = 'privacidade',
  onClose,
  onOpenCookieSettings,
}) => {
  const [activeTab, setActiveTab] = useState<LegalDocumentTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-300 dark:border-white/10 iv-zenith-card rounded-2xl sm:rounded-3xl shadow-2xl shadow-slate-950/35 dark:shadow-black/80 iv-modal-in overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between gap-3 px-5 sm:px-7 py-4 sm:py-5 border-b border-slate-300 dark:border-white/10 bg-slate-100/90 dark:bg-slate-900/90 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800/70 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="legal-modal-title"
                className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 tracking-tight truncate"
              >
                Central Jurídica, Privacidade e Conformidade (LGPD)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 truncate">
                IFCE Iventus · Transparência Institucional e Marco Civil da Internet (Lei nº 12.965/2014)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar central jurídica"
            className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Documentos legais disponíveis"
          className="px-4 sm:px-7 py-2.5 border-b border-slate-300 dark:border-white/10 bg-white/90 dark:bg-slate-900/70 flex items-center gap-1.5 overflow-x-auto shrink-0"
        >
          {LEGAL_TABS.map(({ id, label, icon: Icon }) => {
            const isSelected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0 min-h-[38px] ${
                  isSelected
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800/70 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Document Content */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {activeTab === 'privacidade' && (
            <article className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-emerald-950 dark:text-emerald-100">
                  <p className="font-bold">Compromisso com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018)</p>
                  <p className="mt-0.5 opacity-90">
                    O IFCE Iventus coleta e trata apenas os dados estritamente necessários à operação acadêmica de eventos, registro de presença e emissão de certificados digitais autênticos.
                  </p>
                </div>
              </div>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  1. Dados Coletados e Princípio da Minimização
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Dados cadastrais obrigatórios:</strong> nome completo, endereço de e-mail institucional ou pessoal, perfil acadêmico (Participante ou Professor) e matrícula/SIAPE quando aplicável.
                  </li>
                  <li>
                    <strong>Dados opcionais fornecidos pelo titular:</strong> curso, campus/instituição, telefone para contato acadêmico, disciplinas ministradas (docentes) e foto de perfil.
                  </li>
                  <li>
                    <strong>Registros de atividade acadêmica:</strong> inscrições confirmadas em eventos, listas de frequência validadas pelo organizador, certificados emitidos com código único de validação, horas complementares e pontuação/selos de gamificação.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  2. Finalidade Exclusiva e Não Comercialização
                </h3>
                <p>
                  Seus dados pessoais são utilizados <strong>exclusivamente</strong> para: (a) gerenciar inscrições e vagas em eventos científicos e extensionistas; (b) registrar frequência e emitir certificados digitais com verificação pública de autenticidade; (c) contabilizar carga horária complementar e progresso acadêmico; e (d) manter a segurança da conta. Jamais vendemos, alugamos ou compartilhamos seus dados para publicidade ou terceiros comerciais.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  3. Base Legal e Segurança da Informação
                </h3>
                <p>
                  O tratamento fundamenta-se na execução de serviços educacionais e procedimentos preliminares (Art. 7º, V da LGPD), no cumprimento de obrigações regulatórias acadêmicas (Art. 7º, II) e no consentimento explícito manifestado no cadastro e nas inscrições (Art. 7º, I). Senhas são armazenadas exclusivamente por hash criptográfico, e sessões utilizam cookies protegidos e assinatura no servidor.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  4. Direitos do Titular e Encarregado de Dados (DPO)
                </h3>
                <p>
                  Nos termos do Art. 18 da LGPD, você tem direito a confirmar a existência de tratamento, acessar seus dados, corrigir informações incompletas ou desatualizadas (direto na aba <em>Configurações de Perfil</em>), solicitar portabilidade, revogar consentimentos opcionais ou requerer a eliminação/anonimização de dados não vinculados a obrigações legais de registro de certificados.
                </p>
                <div className="p-3.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-300 dark:border-white/10 text-xs space-y-1">
                  <p className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    Canal do Encarregado pelo Tratamento de Dados (DPO)
                  </p>
                  <p>
                    E-mail DPO: <strong className="font-mono">dpo@ifce-iventus.edu.br</strong> · Jurídico: <strong className="font-mono">juridico@ifce-iventus.edu.br</strong> · Suporte: <strong className="font-mono">suporte@ifce-iventus.edu.br</strong>
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">
                    Controlador: IFCE Iventus · Gestão Acadêmica (CNPJ institucional modelo: 10.744.098/0001-45 · Alameda José Quintino, s/n, Prado, Cedro - CE).
                  </p>
                </div>
              </section>
            </article>
          )}

          {activeTab === 'termos' && (
            <article className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  1. Aceitação e Escopo da Plataforma
                </h3>
                <p>
                  Ao criar uma conta ou inscrever-se em atividades no <strong>IFCE Iventus</strong>, o usuário concorda integralmente com estes Termos de Uso e compromete-se a observar a legislação brasileira vigente, incluindo o Marco Civil da Internet (Lei nº 12.965/2014) e as normas acadêmicas institucionais.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  2. Regras de Conduta e Veracidade das Informações
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Uso Pessoal:</strong> As credenciais de acesso são individuais e intransferíveis. É vedado compartilhar senhas, tentar contornar controles de perfil (RBAC) ou automatizar requisições em desacordo com o uso regular.
                  </li>
                  <li>
                    <strong>Responsabilidade dos Participantes:</strong> Fornecer dados cadastrais autênticos (pois eles compõem o certificado oficial), respeitar os horários das atividades e manter urbanidade nos feedbacks enviados.
                  </li>
                  <li>
                    <strong>Responsabilidade dos Professores/Organizadores:</strong> Publicar cronogramas verídicos, registrar a lista de frequência apenas para participantes efetivamente presentes e moderar informações sob sua coordenação.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  3. Direitos Autorais sobre Imagens e Conteúdo de Terceiros
                </h3>
                <p>
                  Cada organizador declara possuir autorização ou licença compatível sobre os banners e imagens enviados aos eventos cadastrados, ou utilizar mídias provenientes de bancos licenciados pela instituição. Por segurança e privacidade dos usuários, a plataforma valida formatos de mídia permitidos e bloqueia incorporações (<em>embeds</em>) ou rastreadores externos não consentidos.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  4. Autenticidade de Certificados e Avaliações Validadas
                </h3>
                <div className="p-3.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-200 dark:border-white/10 text-xs space-y-1.5">
                  <p className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    Critérios de Integridade Acadêmica
                  </p>
                  <p>
                    Todo certificado emitido recebe um <strong>código alfanumérico único de validação pública</strong> verificável na seção <em>Validar Certificado</em>. Para evitar avaliações falsas, o envio de feedbacks de eventos é restrito exclusivamente a participantes com <strong>presença validada</strong> pelo organizador ou certificado oficial aprovado.
                  </p>
                </div>
              </section>
            </article>
          )}

          {activeTab === 'cookies' && (
            <article className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  1. O que são Cookies e Armazenamento Local?
                </h3>
                <p>
                  Cookies e registros de armazenamento local (<code>localStorage</code>) são pequenos dados mantidos pelo navegador para assegurar autenticação contínua, proteção contra acessos indevidos e memorização das suas preferências de acessibilidade e interface.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  2. Categorias Utilizadas no IFCE Iventus
                </h3>
                <div className="space-y-2.5">
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/70 dark:border-emerald-800/50">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 text-xs">
                        <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Cookies Estritamente Necessários (Sempre Ativos)
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-600 text-white">
                        Essencial
                      </span>
                    </div>
                    <p className="text-xs mt-1 text-slate-600 dark:text-slate-300">
                      Utilizados para manter sua sessão autenticada (cookie seguro de sessão e token de autorização) e guardar sua escolha de consentimento LGPD. Sem eles, o login e a emissão de certificados não funcionam.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10">
                    <span className="font-bold text-slate-900 dark:text-slate-100 text-xs block">
                      Preferências de Interface & Acessibilidade (Opcional)
                    </span>
                    <p className="text-xs mt-1 text-slate-600 dark:text-slate-300">
                      Armazena tema visual (claro/escuro) e configurações do Widget de Acessibilidade Universal (tamanho de fonte, alto contraste, escala de cinza, destaque de links, fonte para dislexia e redução de movimento).
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10">
                    <span className="font-bold text-slate-900 dark:text-slate-100 text-xs block">
                      Métricas Internas de Navegação Acadêmica (Opcional)
                    </span>
                    <p className="text-xs mt-1 text-slate-600 dark:text-slate-300">
                      Permite aprimorar a usabilidade dos fluxos de busca e acessibilidade interna, sem rastreamento publicitário ou venda de perfil comportamental.
                    </p>
                  </div>
                </div>
              </section>

              {onOpenCookieSettings && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCookieSettings();
                    }}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Personalizar Minhas Preferências de Cookies
                  </button>
                </div>
              )}
            </article>
          )}

          {activeTab === 'cancelamento' && (
            <article className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  1. Cancelamento de Inscrições em Eventos Gratuitos
                </h3>
                <p>
                  A grande maioria das atividades científicas, simpósios e workshops publicados no IFCE Iventus é <strong>gratuita</strong>. O participante pode cancelar sua inscrição a qualquer momento antes do encerramento do evento na aba <em>Minhas Inscrições</em> ou diretamente na janela de detalhes do evento, liberando automaticamente sua vaga para outros interessados sem qualquer custo ou penalidade.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  2. Regras para Eventos com Taxa de Inscrição (Quando Aplicável)
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Direito de Arrependimento:</strong> Conforme o Art. 49 do Código de Defesa do Consumidor, em eventuais atividades com taxa administrativa ou inscrição paga, o participante tem direito ao cancelamento e reembolso integral em até <strong>7 (sete) dias corridos</strong> a contar da confirmação, desde que antes da realização do evento.
                  </li>
                  <li>
                    <strong>Cancelamento ou Alteração pelo Organizador:</strong> Caso o evento seja cancelado (<code>CANCELADO</code>) ou tenha data/modalidade alterada de forma substancial, eventual valor pago será restituído integralmente em até 10 dias úteis após solicitação pelos canais oficiais.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  3. Canal de Suporte para Inscrições e Certificados
                </h3>
                <p>
                  Dúvidas sobre cancelamento de vaga, retificação de frequência ou estornos eventuais devem ser encaminhadas para <strong className="font-mono">suporte@ifce-iventus.edu.br</strong> informando seu nome completo, e-mail cadastrado e o título do evento.
                </p>
              </section>
            </article>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-7 py-3.5 border-t border-slate-300 dark:border-white/10 bg-slate-100/90 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Última atualização: Versão 2026.1 · Conformidade LGPD & WCAG 2.1 AA
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
          >
            Entendi e Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
