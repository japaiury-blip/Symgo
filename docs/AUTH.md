# Autenticação Symgo — D009
## Estado
Implementação inicial server-only do Supabase Auth na main, com SDK oficial @supabase/supabase-js 2.114.0 e @supabase/ssr 0.12.7, lockfile gerado pelo Bun em runner GitHub. Nenhuma credencial no repositório. Nenhuma alteração de configuração Auth remota, conta de usuário ou novo projeto nesta entrega. Não é login homologado em produção.
## Contrato
- src/lib/supabase.server.ts: cliente por requisição, cookie host-only HttpOnly, SameSite=Lax, Secure em HTTPS com prefixo __Host-, PKCE, no-store e no-referrer. Não usar getSession como autoridade. Supabase URL e publishable key somente via ambiente do servidor; nunca service_role no navegador.
- src/features/auth/domain/auth-input.ts: Zod, formatos e limites de entrada, nova senha >=12 caracteres (validar política equivalente no Supabase antes de ativar signup); login aceita senha legada. 
- src/features/auth/application/auth-actions.ts: server functions para consulta da identidade via getUser, leitura RLS de empresas/memberships, login, cadastro, solicitação de recuperação, troca de código PKCE, atualização de senha após recuperação, Google e logout local. Mutações exigem origem configurada e CSRF middleware preservado. Mensagens de cadastro/reset não enumeram contas. Erros genéricos, sem logs de senha/token. Marcador de recuperação temporário serve ao fluxo de interface; identidade verificada e sessão Auth continuam indispensáveis.
- AuthGate consulta sessão no servidor após hidratação, não usa armazenamento local para credenciais, mantém telas privadas indisponíveis sem identidade validada. Usuário com uma empresa entra diretamente; com várias escolhe uma das empresas retornadas pela RLS; novo usuário vê estado de configuração pendente. Preview interno não contém informações operacionais nem efetua vendas. Logout limpa QueryClient; cada futura operação deve revalidar autorização e status da empresa no servidor/banco, não confiar no gate.
- Callback usa origem fixa e PKCE; código retirado da URL antes de trocar sessão. Testar link no mesmo navegador/dispositivo onde fluxo começou. Links em outro navegador podem exigir outro fluxo verificado; não usar fallback inseguro. Google só aparece quando flag explícita habilitada; Apple não contratada.
## Variáveis do servidor (ver .env.example)
SYMGO_AUTH_ENABLED=false por padrão; SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY (chave pública moderna sb_publishable_), SYMGO_APP_ORIGIN (origem HTTPS exata, sem barra; localhost HTTP permitido para desenvolvimento). SYMGO_SIGNUP_ENABLED e SYMGO_GOOGLE_ENABLED false por padrão. Configurar no runtime real do host sem gravar credenciais no Git. Não assumir que o wrapper Cloudflare/Nitro atual expõe process.env; verificar smoke SSR com configuração real.
## Gates de ativação
1. CI completo do commit atual e teste SSR/browser; validar cookies, headers, ausência de tokens em HTML, cliente ou logs, CSRF/origem, rede e reset PKCE. Testar concorrência/refresh e isolamento entre requisições; validar cookie prefixo __Host- e sessões em múltiplos subdomínios.
2. Configurar URL do projeto, publishable key, origem e redirect allowlist exata no Supabase e no host; confirmar e-mail obrigatório, SMTP, limites de abuso e senha >=12, termos/privacidade. Não habilitar signup público antes de proteção de abuso, validação e configuração comercial. Flag de interface não substitui restrição do provedor.
3. Configurar OAuth Google no console Google e no Supabase (Client ID e secret via painel seguro, consent screen, redirect URI do projeto); sem credenciais no chat/Git. Apple posterior, sem contratação. Teste callback real.
4. Bootstrap atômico/idempotente de tenant+owner+onboarding, não conceder INSERT/UPDATE genérico; autorização e testes SQL/HTTP, criação limitada de empresas e gestão de convites. Nesta entrega a criação real de empresa permanece bloqueada.
5. Homologação com conta fictícia autorizada, email e callback, login/logout, recuperação, suspenso/revogado, duas empresas e consumidor/admin segregados. Nenhuma publicação até gates. 
## Referências
https://supabase.com/docs/guides/getting-started/quickstarts/tanstack
https://supabase.com/docs/guides/auth/server-side/advanced-guide
https://supabase.com/docs/guides/auth/sessions/pkce-flow
https://tanstack.com/start/latest/docs/framework/react/guide/server-functions

## Estado final desta entrega
CI 49691893585 aprovado para tela corrigida e resolução SDK. CI anterior da integração 49692252145 cancelado por atualização; commit integrado atual 3eb65e160d026770a07238dfe76a5dd0c0b25f14, run 49692557082 pendente na última consulta. Não afirmar que a integração atual passou. Nenhuma credencial, configuração real ou conta criada. Sem Lovable/publicação.
