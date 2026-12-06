# IFCE Iventus — Gestão de Eventos Científicos e Acadêmicos

Plataforma institucional para gerenciamento de eventos científicos, inscrições, controle de frequência, aprovação exclusiva de professores, verificação simulada de e-mail para participantes e emissão/validação pública de certificados digitais com geração de PDF.

## Regras de Perfis e Autenticação

- **Professor (`PROFESSOR`)**: Cadastro permanece com status `PENDENTE` aguardando aprovação administrativa na aba *Aprovação e Gestão de Usuários*. Professores pendentes ou rejeitados são bloqueados pelo backend (`403`) e não acessam áreas restritas.
- **Participante (`PARTICIPANTE`)**: Não passa por aprovação administrativa. Após o cadastro, conclui a **verificação de e-mail simulada (demonstração)** no próprio sistema — sem dependência de servidor externo de e-mail — mantendo o status persistido no servidor após atualizar a página ou fazer logout/login.
- **Administrador (`ADMINISTRADOR`)**: Aprovação e rejeição exclusivamente para solicitações de professores (a aba de "Solicitações de Inscrição" foi removida do painel administrativo, mantendo as inscrições nos eventos funcionando normalmente).

## Stack Tecnológica

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, jsPDF
- **Backend / API:** Node.js + Express consolidado (`src/server/apiApp.ts`), compatível com execução local (`server.ts`) e função serverless única no Vercel (`api/index.ts`)
- **Banco de Dados:** PostgreSQL externo (`pg`) — compatível com Neon, Supabase, Render ou Vercel Postgres
- **Assistente Inteligente (LDS.IA):** Integração opcional com Gemini (`@google/genai`) via `/api/assistant` com fallback local determinístico
- **Gamificação:** Sistema de XP, 6 divisões, cabeçalho de perfil imersivo, pódio global de líderes e carta colecionável (`StudentCard`)
- **E-mail Transacional (verificação de cadastro e recuperação de senha):** Brevo Transactional API ou SMTP via Nodemailer (com fallback Ethereal Sandbox apenas em desenvolvimento/preview)

## Como Subir no GitHub Sem Erros (Upload Web ou Git CLI)

O projeto possui **menos de 70 arquivos-fonte**, cabendo em um único envio no GitHub Web se as pastas geradas forem excluídas:

### Opção A — Pelo navegador (GitHub "Add file → Upload files")
1. Extraia o arquivo `.zip` em uma pasta no seu computador.
2. **Antes de arrastar para o GitHub**, exclua ou **não selecione** pastas geradas automaticamente caso existam (`node_modules`, `dist`, `.aistudio`, `.git`).
3. Arraste os arquivos e pastas restantes (`api`, `database`, `src`, `index.html`, `package.json`, `bun.lock`, `server.ts`, `tsconfig*.json`, `vercel.json`, `vite.config.ts`, `README.md`, `metadata.json`, `.gitignore`, `.env.example`) de uma só vez e clique em **Commit changes**.

### Opção B — Via terminal (Recomendado — ignora `node_modules` e `dist` automaticamente)
```powershell
git init
git add .
git commit -m "feat: Projeto-LDS IFCE Iventus"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
git push -u origin main
```

## Execução Local (Windows / PowerShell)

1. **Instale as dependências:**
   ```powershell
   npm install
   ```

2. **Configure as variáveis de ambiente:**
   Copie `.env.example` para `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
   Preencha no `.env` a string de conexão PostgreSQL (`DATABASE_URL`) e um segredo aleatório forte em `AUTH_SECRET` (mínimo 32 caracteres).

3. **Inicie o servidor de desenvolvimento (Frontend + API na porta 3000):**
   ```powershell
   npm run dev
   ```
   Para simular sem PostgreSQL apenas localmente, mantenha `DATABASE_URL` vazio ou defina `ENABLE_DEMO_MODE=true`.

4. **Verificação de qualidade e build de produção:**
   ```powershell
   npm run lint
   npm run build
   ```

## Deploy no Vercel

1. Suba este repositório para sua conta no **GitHub** (veja instruções acima).
2. Importe o repositório na **Vercel** deixando o **Root Directory** como `.` (raiz).
3. Configure as variáveis de ambiente no painel da Vercel (**Settings → Environment Variables**):
   - `DATABASE_URL`: URL de conexão do seu banco PostgreSQL externo (com SSL).
   - `AUTH_SECRET`: Chave secreta aleatória com pelo menos 32 caracteres para assinatura de sessões.
   - `GEMINI_API_KEY`: Opcional para habilitar respostas generativas do assistente **LDS.IA**.
   - `BREVO_API_KEY` + `EMAIL_FROM_ADDRESS` + `EMAIL_FROM_NAME` (ou `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`): Opcional para verificação de cadastro e recuperação de senha por e-mail.
   - `APP_URL`: URL pública do seu projeto no Vercel (ex.: `https://seu-projeto.vercel.app`).
4. Faça o **Deploy** e acesse a aplicação. Caso o banco esteja vazio (sem administradores cadastrados), a tela inicial exibirá automaticamente o formulário de **Configuração Inicial** para cadastrar a primeira conta de Administrador com segurança.
