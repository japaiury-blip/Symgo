# Segurança e privacidade — Symgo
Status: requisitos planejados, não auditoria concluída. Nenhum sistema é invulnerável. Segurança no banco e servidor desde o início.
## Fronteiras e ameaças
Atacantes: visitante anônimo, consumidor tentando consultar outro, staff de outro tenant, funcionário com papel limitado, credencial roubada, bot abusando de reserva/analytics, usuário tentando escalar a admin. Considerar XSS, CSRF, SQL injection, IDOR/BOLA, mass assignment, SSRF em imagens/URLs, abuso de upload, dependência comprometida, token vazado, replay de webhook e perda de dados.
## Autenticação e autorização
Auth gerenciado; validação de sessão no servidor, renovação/revogação, reset com expiração e rate limit. Papéis merchant owner/manager/operator (matriz fina antes da implementação), consumidor e platform admin separados; membership ativa e tenant validado em cada acesso. Owner não pode atribuir platform admin. Não confiar em user_metadata nem apenas auth.uid/role para acesso tenant. Admin MFA obrigatório, checagem server-side em toda rota/ação, sessões curtas, log de operações sensíveis. Não depender de URL escondida ou condição frontend. Cookies Secure/HttpOnly quando aplicável, SameSite e CSRF em mutações cookie-based, CORS allowlist, CSP, HSTS após HTTPS correto; validar redirects. Chaves secret/service_role somente servidor; usar chave publishable no cliente, menor privilégio; nunca guardar chaves em Git, chat ou logs.
## Banco
RLS em tabelas expostas, grants mínimos para anon/authenticated; deny by default. Policies SELECT/INSERT/UPDATE/DELETE por membership/role e tenant; UPDATE USING+WITH CHECK; proibir troca de tenant. FK composta e constraints previnem cross-tenant. Views security_invoker quando aplicável; funções privilegiadas excepcionais, schema não exposto, search_path fixo, revoke execute público, validar caller. Não expor tabelas privadas para contornar integração. Transações e constraints para overbooking, duplicidade, ledger e dinheiro. Verificar migrations, advisors e testes SQL com JWT/roles reais de teste (não testar só service role).
## Página pública e consumidor
Somente campos explicitamente publicados: logo, capa, bio, serviços, horários e blocos; endpoint público não lista PII, vendas ou agendamentos de terceiros. Disponibilidade retorna slots, não nomes/placas. Rate limit por origem/tenant/ação; CAPTCHA adaptativo se necessário; validação de payload, limites e idempotência. Tracking por token aleatório de alta entropia armazenado hash, escopo atendimento, expira/revogável, sem enumeração; no-referrer, noindex para tela privada e sem cache. Conta consumidor com prova de identidade e vínculo tenant, não confiar em telefone digitado. Evitar PII em URL, analytics e logs.
## Storage e conteúdo
Buckets privados para documentos e imagens não publicadas; paths segregados por tenant, policies e signed URLs temporárias. Apenas assets públicos deliberadamente publicados. Verificar tamanho/MIME/assinatura, rejeitar conteúdo executável e SVG não confiável; sanear metadados; impedir XSS por textos/links customizados (permitir protocolos seguros e sem HTML arbitrário). Imagem antes/depois com autorização, tratar placas/rostos. Evitar fetch arbitrário de URL pelo servidor.
## LGPD e operação
Minimização, finalidade, base legal e consentimento marketing separados; opt-out registrado, retenção/exclusão/exportação mediante processo, política de privacidade e termos, acesso mínimo e auditável. Não usar PII real em dev. Webhook de cobrança com assinatura, timestamp/idempotência e confirmação servidor. Backup/restore testados, plano de incidente (conter, revogar, recuperar, avaliar comunicações), rotação de segredos, logs sem PII. Dependências fixadas e auditadas; acesso GitHub com MFA e proteção main. Repositório identificado como público: recomendar privacidade, sem segredos ou material pessoal.
## Matriz mínima de testes
1. Anônimo não lê tabela privada; só projeção publicada.
2. Tenant A não lê/escreve/exclui dados B por id, joins, RPC, storage ou filtros.
3. Staff sem papel não muda preço, roles, financeiro ou configurações restritas; não escala via metadata.
4. Consumer A não lê histórico B; token inválido/expirado/revogado falha.
5. Lojista não entra no admin nem chama endpoint privilegiado; MFA exigido.
6. Duas reservas concorrentes não excedem capacidade; retries não duplicam venda/recompensa/estorno.
7. Logout/troca tenant limpa cache e dados; SW não guarda privados.
8. Upload inválido, XSS, CSRF, redirect aberto, rate limit e replay são rejeitados.
9. Suspensão, revogação de membership e alteração de permissões têm efeito verificável.
10. Backup restaurável, incident logs e dependências revisadas.
Gates: testes negativos obrigatórios, RLS/advisors revisados, nenhuma vulnerabilidade crítica/alta aberta sem mitigação aprovada; teste de carga, recuperação e revisão antes de produção. Documentar riscos remanescentes.

## D007 — fronteira inicial implementada
RLS e grants mínimos nas três tabelas comerciais, sem escrita de clientes; membros ativos só leem suas memberships, tenants ativos vinculados e onboarding owner/manager; usuário anônimo ou autenticado anon não obtém acesso. Teste SQL com role e claims simulados validou 11 asserts, não equivale a sessão real ou teste HTTP Data API. Suspensão não deve ser inferida de membership isolada. Dois avisos de EXECUTE no event_trigger RLS preexistente corrigidos por revoke, trigger mantido; advisors segurança/performance retornaram vazio. Ver DATABASE.md; ainda falta autenticação, controle admin, JWT/sessão real, autorização de mutações, storage, rate-limit, LGPD operacional e auditoria de produção.

## D009 — sessão inicial
Implementação server-only com getUser, cookies HttpOnly, host-only, SameSite=Lax/Secure HTTPS, PKCE, origem exata e no-store. Nenhum service_role utilizado. A autorização de leitura usa RLS e vínculo retornado; AuthGate é UX, não substitui autorização server-side. Signup/Google desabilitados por padrão; verificar controles reais do provedor, SMTP, rate limit, redirect allowlist, CSRF, cookie injection cross-subdomain, revogação/refresh e recovery em dispositivo. Sem operação comercial de escrita. Ver AUTH.md.
