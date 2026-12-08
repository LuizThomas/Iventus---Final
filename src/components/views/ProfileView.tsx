import React, { useState } from 'react';
import { User, Check, AlertCircle, Camera, Loader2, Sun, Moon } from 'lucide-react';
import { Usuario } from '../../types';
import { useTheme } from '../../utils/theme';

interface ProfileViewProps {
  currentUser: Usuario;
  onUpdateProfile: (updates: Partial<Usuario>) => Promise<void> | void;
  onChangePassword?: (senhaAtual: string, novaSenha: string) => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  onUpdateProfile,
  onChangePassword,
}) => {
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<'dados_pessoais' | 'alterar_senha' | 'aparencia'>(
    'dados_pessoais'
  );

  const [nome, setNome] = useState(currentUser.nome);
  const [email, setEmail] = useState(currentUser.email);
  const [matricula, setMatricula] = useState(currentUser.matricula || '');
  const [telefone, setTelefone] = useState(currentUser.telefone || '');
  const [materias, setMaterias] = useState(currentUser.materias || '');

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  React.useEffect(() => {
    setNome(currentUser.nome);
    setEmail(currentUser.email);
    setMatricula(currentUser.matricula || '');
    setTelefone(currentUser.telefone || '');
    setMaterias(currentUser.materias || '');
  }, [currentUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !email.trim()) {
      setFeedback({ type: 'error', message: 'Por favor, preencha todos os campos obrigatórios.' });
      return;
    }

    setIsSaving(true);
    setFeedback(null);
    try {
      await onUpdateProfile({
        nome: nome.trim(),
        email: email.trim(),
        matricula: matricula.trim() || null,
        telefone: telefone.trim() || null,
        materias: currentUser.perfil === 'PROFESSOR' ? materias.trim() || null : null,
      });
      setFeedback({
        type: 'success',
        message: 'Dados pessoais atualizados com sucesso no IFCE Iventus!',
      });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Erro ao atualizar perfil.' });
    } finally {
      setIsSaving(false);
    }
  };

  const compressProfileImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
      reader.onload = () => {
        const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!rawDataUrl) {
          reject(new Error('Arquivo de imagem inválido.'));
          return;
        }
        const img = new Image();
        img.onerror = () => reject(new Error('Formato de imagem não suportado pelo navegador.'));
        img.onload = () => {
          const MAX_SIDE = 640;
          let targetW = img.naturalWidth || MAX_SIDE;
          let targetH = img.naturalHeight || MAX_SIDE;
          if (targetW > MAX_SIDE || targetH > MAX_SIDE) {
            if (targetW >= targetH) {
              targetH = Math.max(1, Math.round((targetH * MAX_SIDE) / targetW));
              targetW = MAX_SIDE;
            } else {
              targetW = Math.max(1, Math.round((targetW * MAX_SIDE) / targetH));
              targetH = MAX_SIDE;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            if (rawDataUrl.length <= 3_400_000) {
              resolve(rawDataUrl);
            } else {
              reject(new Error('Não foi possível otimizar a imagem selecionada.'));
            }
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);

          let compressed = canvas.toDataURL('image/webp', 0.86);
          if (!compressed.startsWith('data:image/webp') || compressed.length > 2_800_000) {
            compressed = canvas.toDataURL('image/jpeg', 0.85);
          }
          if (compressed.length > 2_800_000) {
            compressed = canvas.toDataURL('image/jpeg', 0.72);
          }
          resolve(compressed);
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const handlePhotoUpload = async (file?: File) => {
    if (!file || isUploadingPhoto) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', message: 'Selecione um arquivo de imagem válido (PNG, JPG ou WEBP).' });
      return;
    }
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setFeedback({ type: 'error', message: 'A imagem deve ter no máximo 10 MB.' });
      return;
    }

    setIsUploadingPhoto(true);
    setFeedback(null);
    try {
      const optimizedDataUrl = await compressProfileImage(file);
      if (optimizedDataUrl.length > 3_400_000) {
        setFeedback({
          type: 'error',
          message: 'A imagem permaneceu muito pesada após otimização. Escolha outro arquivo.',
        });
        return;
      }
      await onUpdateProfile({ foto_perfil: optimizedDataUrl });
      setFeedback({ type: 'success', message: 'Foto de perfil atualizada!' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Erro ao atualizar foto.' });
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senhaAtual || !novaSenha || !confirmarNovaSenha) {
      setFeedback({ type: 'error', message: 'Preencha todos os campos de senha.' });
      return;
    }

    if (novaSenha !== confirmarNovaSenha) {
      setFeedback({ type: 'error', message: 'A confirmação de senha não confere.' });
      return;
    }

    if (novaSenha.length < 6) {
      setFeedback({ type: 'error', message: 'A nova senha deve ter no mínimo 6 caracteres.' });
      return;
    }

    setIsSaving(true);
    setFeedback(null);
    try {
      if (onChangePassword) {
        await onChangePassword(senhaAtual, novaSenha);
      }
      setFeedback({ type: 'success', message: 'Senha alterada com sucesso!' });
      setSenhaAtual('');
      setNovaSenha('');
      setConfirmarNovaSenha('');
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Não foi possível alterar a senha.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl w-full iv-fade-up">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
          Configurações e Perfil
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          Edite seus dados pessoais, matrícula, foto de perfil, credenciais de acesso e tema visual da interface.
        </p>
      </div>

      <div className="bg-white/90 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 overflow-hidden">
        <div className="flex border-b border-slate-300 dark:border-white/10 px-4 sm:px-6 pt-4 gap-4 sm:gap-8 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setActiveTab('dados_pessoais');
              setFeedback(null);
            }}
            className={`pb-3.5 text-xs sm:text-sm font-semibold transition-all relative shrink-0 cursor-pointer whitespace-nowrap ${
              activeTab === 'dados_pessoais'
                ? 'text-emerald-800 dark:text-emerald-400 font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
            }`}
          >
            Dados pessoais
            {activeTab === 'dados_pessoais' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('alterar_senha');
              setFeedback(null);
            }}
            className={`pb-3.5 text-xs sm:text-sm font-semibold transition-all relative shrink-0 cursor-pointer whitespace-nowrap ${
              activeTab === 'alterar_senha'
                ? 'text-emerald-800 dark:text-emerald-400 font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
            }`}
          >
            Alterar senha
            {activeTab === 'alterar_senha' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('aparencia');
              setFeedback(null);
            }}
            className={`pb-3.5 text-xs sm:text-sm font-semibold transition-all relative shrink-0 cursor-pointer whitespace-nowrap ${
              activeTab === 'aparencia'
                ? 'text-emerald-800 dark:text-emerald-400 font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
            }`}
          >
            Aparência (Tema)
            {activeTab === 'aparencia' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
            )}
          </button>
        </div>

        {feedback && (
          <div
            className={`mx-4 sm:mx-6 mt-4 sm:mt-6 p-3 rounded-xl text-xs font-semibold flex items-center gap-2.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800'
                : 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 border border-red-300 dark:border-red-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {activeTab === 'dados_pessoais' && (
          <form onSubmit={handleSaveProfile} className="p-4 sm:p-8 animate-fade-in">
            <div className="flex flex-col md:flex-row gap-6 md:gap-10">
              <div className="flex flex-col items-center shrink-0 w-full md:w-52">
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 relative overflow-hidden group">
                  {currentUser.foto_perfil ? (
                    <img
                      src={currentUser.foto_perfil}
                      alt={currentUser.nome}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-14 h-14 stroke-[1.2]" />
                  )}
                  <label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center cursor-pointer text-white text-[11px] font-semibold">
                    {isUploadingPhoto ? (
                      <Loader2 className="w-5 h-5 animate-spin mb-1" />
                    ) : (
                      <Camera className="w-5 h-5 mb-1" />
                    )}
                    <span>{isUploadingPhoto ? 'Enviando...' : 'Alterar'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      disabled={isUploadingPhoto}
                      className="hidden"
                      onChange={(e) => {
                        handlePhotoUpload(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                <label className="text-xs font-bold text-emerald-800 dark:text-emerald-400 hover:underline mt-3 cursor-pointer inline-flex items-center gap-1.5">
                  {isUploadingPhoto && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isUploadingPhoto ? 'Otimizando foto...' : 'Alterar foto (até 10 MB)'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={isUploadingPhoto}
                    className="hidden"
                    onChange={(e) => {
                      handlePhotoUpload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>

                <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-400 text-center leading-snug max-w-[210px]">
                  Para um melhor enquadramento, utilize uma imagem em formato quadrado (1:1).
                </p>
              </div>

              <div className="flex-1 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-300 mb-1.5">
                    Nome completo
                  </label>
                  <input
                    type="text"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-800/80 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-300 mb-1.5">
                    E-mail
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-800/80 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all"
                    required
                  />
                </div>

                {currentUser.perfil === 'PARTICIPANTE' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 dark:text-slate-300 mb-1.5">
                      Matrícula (Caso for estudante da instituição)
                    </label>
                    <input
                      type="text"
                      value={matricula}
                      onChange={(e) => setMatricula(e.target.value)}
                      placeholder="Ex: 2026101234"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-800/80 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 font-mono text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-300 mb-1.5">
                    Telefone
                  </label>
                  <input
                    type="text"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    placeholder="(88) 99999-9999"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-800/80 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all"
                  />
                </div>

                {currentUser.perfil === 'PROFESSOR' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 dark:text-slate-300 mb-1.5">
                      Responsável por Matérias
                    </label>
                    <input
                      type="text"
                      value={materias}
                      onChange={(e) => setMaterias(e.target.value)}
                      placeholder="Ex: Engenharia de Software"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-800/80 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all"
                    />
                  </div>
                )}

                <div className="pt-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer min-h-[42px] flex items-center justify-center gap-2 disabled:opacity-70 disabled:hover:translate-y-0"
                  >
                    {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Salvar alterações</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {activeTab === 'alterar_senha' && (
          <form onSubmit={handleSavePassword} className="p-4 sm:p-8 max-w-xl mx-auto space-y-4 animate-fade-in">
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-300 mb-1.5">
                Senha atual
              </label>
              <input
                type="password"
                value={senhaAtual}
                onChange={(e) => setSenhaAtual(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-800/80 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-300 mb-1.5">
                Nova senha
              </label>
              <input
                type="password"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-800/80 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-300 mb-1.5">
                Confirmar nova senha
              </label>
              <input
                type="password"
                value={confirmarNovaSenha}
                onChange={(e) => setConfirmarNovaSenha(e.target.value)}
                placeholder="Repita a nova senha"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-800/80 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all"
                required
              />
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer min-h-[42px] flex items-center justify-center gap-2 disabled:opacity-70 disabled:hover:translate-y-0"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Alterar senha</span>
              </button>
            </div>
          </form>
        )}

        {activeTab === 'aparencia' && (
          <div className="p-4 sm:p-8 space-y-5 animate-fade-in">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
                Tema da Interface
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Escolha entre o modo claro institucional ou modo escuro de baixo contraste para uso prolongado. Sua preferência é salva automaticamente neste navegador.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`p-4 rounded-2xl border backdrop-blur-xl text-left transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99] cursor-pointer flex items-start gap-3.5 ${
                  theme === 'light'
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 shadow-sm'
                    : 'border-slate-300 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/40 hover:border-slate-400 dark:hover:border-white/20'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Sun className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    Modo Claro
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Fundo claro de alta legibilidade para ambientes iluminados.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`p-4 rounded-2xl border backdrop-blur-xl text-left transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99] cursor-pointer flex items-start gap-3.5 ${
                  theme === 'dark'
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 shadow-sm'
                    : 'border-slate-300 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/40 hover:border-slate-400 dark:hover:border-white/20'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-slate-800 text-amber-300 flex items-center justify-center shrink-0">
                  <Moon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    Modo Escuro
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Superfícies escuras suaves para conforto visual em longas sessões.
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
