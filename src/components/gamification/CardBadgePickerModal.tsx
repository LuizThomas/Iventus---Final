import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Lock, RotateCcw, Sparkles, X, Loader2 } from 'lucide-react';
import { BadgeFamily, ROMAN_RANKS } from '../../utils/gamification';
import { RankBadgeEmblem } from './BadgeEmblems';

interface CardBadgePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  badgeFamilies: BadgeFamily[];
  initialSelectedIds: string[];
  hasCustomCardBadges: boolean;
  onSave: (badgeIds: string[] | null) => Promise<void>;
}

export const CardBadgePickerModal: React.FC<CardBadgePickerModalProps> = ({
  isOpen,
  onClose,
  badgeFamilies,
  initialSelectedIds,
  hasCustomCardBadges,
  onSave,
}) => {
  const [slots, setSlots] = useState<Array<string | null>>([null, null, null, null, null]);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const next: Array<string | null> = [null, null, null, null, null];
    initialSelectedIds.slice(0, 5).forEach((id, idx) => {
      next[idx] = id;
    });
    setSlots(next);
    const firstEmpty = next.findIndex((s) => s === null);
    setActiveSlotIndex(firstEmpty >= 0 ? firstEmpty : 0);
    setErrorMsg(null);
  }, [isOpen, initialSelectedIds]);

  if (!isOpen) return null;

  const familyMap = new Map<string, BadgeFamily>(badgeFamilies.map((f) => [f.id, f]));

  const handleToggleFamily = (familyId: string) => {
    setErrorMsg(null);
    const existingIndex = slots.findIndex((s) => s === familyId);

    if (existingIndex >= 0) {
      // Remove from that slot and select that slot for easy replacement
      const next = [...slots];
      next[existingIndex] = null;
      setSlots(next);
      setActiveSlotIndex(existingIndex);
      return;
    }

    const next = [...slots];
    // Place in the active slot if empty, otherwise prefer first empty slot, else replace activeSlotIndex
    let targetIdx = activeSlotIndex;
    if (next[targetIdx] !== null) {
      const emptyIdx = next.findIndex((s) => s === null);
      if (emptyIdx >= 0) targetIdx = emptyIdx;
    }
    next[targetIdx] = familyId;
    setSlots(next);

    const nextEmpty = next.findIndex((s) => s === null);
    if (nextEmpty >= 0) {
      setActiveSlotIndex(nextEmpty);
    } else {
      setActiveSlotIndex((targetIdx + 1) % 5);
    }
  };

  const handleClearSlot = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = [...slots];
    next[idx] = null;
    setSlots(next);
    setActiveSlotIndex(idx);
  };

  const handleConfirmSave = async () => {
    const compacted = slots.filter((s): s is string => Boolean(s));
    if (compacted.length === 0) {
      setErrorMsg('Escolha ao menos 1 selo para exibir na sua carta ou use o modo automático.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSave(compacted);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar os selos da carta.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetAutomatic = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSave(null);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao restaurar seleção automática.');
    } finally {
      setIsSaving(false);
    }
  };

  const selectedCount = slots.filter(Boolean).length;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="badge-picker-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/15 shadow-2xl overflow-hidden iv-modal-in my-auto">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-100 dark:bg-slate-900/90 border-b border-slate-300/80 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="badge-picker-title"
              className="font-display text-sm sm:text-lg font-extrabold text-slate-900 dark:text-white"
            >
              Escolher 5 Selos da Carta
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Cada slot evolui automaticamente para o Rank mais recente do selo escolhido e só muda de selo se você trocar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seletor de selos"
            className="w-9 h-9 rounded-xl bg-white dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/15 border border-slate-300 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* 5 Slots Preview Strip */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Seus 5 Slots na Carta ({selectedCount}/5)
              </span>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                Clique em um slot para selecionar ou substituir
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
              {slots.map((famId, idx) => {
                const fam = famId ? familyMap.get(famId) || null : null;
                const isTarget = activeSlotIndex === idx;
                const unlocked = fam ? fam.unlockedRank > 0 : false;
                return (
                  <div
                    key={idx}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveSlotIndex(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveSlotIndex(idx);
                      }
                    }}
                    className={`relative p-1.5 sm:p-2 rounded-xl border transition-all flex flex-col items-center justify-center min-h-[84px] sm:min-h-[96px] cursor-pointer ${
                      isTarget
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-600 dark:border-emerald-400 shadow-[0_0_0_1px_rgba(5,150,105,0.35)]'
                        : fam
                        ? 'bg-slate-50 dark:bg-slate-900/90 border-slate-300 dark:border-sky-400/30 hover:border-slate-400 dark:hover:border-white/30'
                        : 'bg-slate-100/70 dark:bg-slate-900/50 border-dashed border-slate-300 dark:border-white/15 hover:border-slate-400 dark:hover:border-white/30'
                    }`}
                  >
                    <span className="absolute top-1 left-1.5 text-[9px] font-mono font-bold text-slate-600 dark:text-slate-400">
                      #{idx + 1}
                    </span>
                    {fam && (
                      <button
                        type="button"
                        onClick={(e) => handleClearSlot(idx, e)}
                        title="Remover deste slot"
                        aria-label={`Remover ${fam.title} do slot ${idx + 1}`}
                        className="absolute top-1 right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-slate-200 dark:bg-white/10 hover:bg-red-600 text-slate-700 dark:text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      </button>
                    )}

                    {fam ? (
                      <>
                        <RankBadgeEmblem
                          shape={fam.shape}
                          emblemType={fam.emblemType}
                          rank={unlocked ? fam.unlockedRank : 1}
                          unlocked={unlocked}
                          size="xs"
                        />
                        <p className="text-[9.5px] sm:text-[10px] font-bold text-slate-900 dark:text-white truncate max-w-full mt-1">
                          {fam.title}
                        </p>
                        <p className="text-[8.5px] sm:text-[9px] font-mono text-slate-600 dark:text-slate-400">
                          {unlocked ? `Rank ${ROMAN_RANKS[fam.unlockedRank - 1]}` : 'Bloqueado'}
                        </p>
                      </>
                    ) : (
                      <div className="text-center space-y-1">
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-dashed border-slate-400 dark:border-white/20 flex items-center justify-center mx-auto text-slate-500 dark:text-slate-500">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                        <p className="text-[9.5px] font-semibold text-slate-600 dark:text-slate-400">
                          Vazio
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-500/40 text-xs font-semibold text-red-800 dark:text-red-200">
              {errorMsg}
            </div>
          )}

          {/* Available Badge Families */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              Selos Disponíveis ({badgeFamilies.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {badgeFamilies.map((fam) => {
                const slotIdx = slots.findIndex((s) => s === fam.id);
                const isSelected = slotIdx >= 0;
                const unlocked = fam.unlockedRank > 0;
                const displayRank = unlocked ? fam.unlockedRank : 1;

                return (
                  <button
                    key={fam.id}
                    type="button"
                    onClick={() => handleToggleFamily(fam.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50 dark:bg-emerald-950/45 border-emerald-500 dark:border-emerald-400/70 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-900/70 border-slate-300 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/25 hover:bg-slate-100 dark:hover:bg-slate-900'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <RankBadgeEmblem
                        shape={fam.shape}
                        emblemType={fam.emblemType}
                        rank={displayRank}
                        unlocked={unlocked}
                        size="xs"
                      />
                      {!unlocked && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-slate-800 dark:bg-slate-950 border border-white/40 flex items-center justify-center">
                          <Lock className="w-2 h-2 text-white" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                          {fam.name}
                        </p>
                        {isSelected ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-400 dark:border-emerald-400/50 text-[10px] font-bold text-emerald-900 dark:text-emerald-300 shrink-0">
                            <Check className="w-3 h-3" />
                            Slot #{slotIdx + 1}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono font-bold text-slate-700 dark:text-slate-400 shrink-0">
                            {fam.unlockedRank}/{fam.ranks.length}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {unlocked
                          ? `Atual: Rank ${ROMAN_RANKS[fam.unlockedRank - 1]} (${fam.currentValue} ${fam.unitLabel})`
                          : `Desbloqueia com ${fam.ranks[0]?.requirementLabel}`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-100 dark:bg-slate-900/90 border-t border-slate-300/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {hasCustomCardBadges ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleResetAutomatic}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-800 dark:text-slate-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Usar automático (mais recentes)</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-600 dark:text-slate-400">
              Modo automático ativo até você salvar sua seleção personalizada.
            </span>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-300 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-300 cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleConfirmSave}
              className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Salvar na Carta ({selectedCount}/5)</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
