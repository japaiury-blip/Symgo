# START HERE — Symgo
Atualizado em 16/12/2026. Leia AGENTS.md na raiz antes de qualquer ação.

## Prioridade vigente D027 (financeiro) e D020 (demais módulos)
Leia [HYBRID-PRODUCT.md](HYBRID-PRODUCT.md) antes de continuar. O proprietário aprovou a operação híbrida e o escopo ampliado (CRM, tracking, estoque, loja, pagamentos, inteligência). Preservar Home D019, menu D018/D019 e restrições AGENTS. Próxima fatia: migrar modelo de reserva para atendimento independente com reserva opcional, entrada espontânea e fila única. Não implementar módulos dependentes sobre o modelo legado; não apagar dados, não habilitar flags nem publicar sem gates. CI estrito D019 49771812534 confirmado aprovado. D020 é documentação e planejamento, não migração aplicada.

## Estado verificado
Repositório japaiury-blip/Symgo; branch oficial de trabalho main; lab/foundation é histórico da fundação, incorporado por fast-forward. Base original cee9a291dc9237276b226be6d3325eec31f42b7d. O GitHub foi criado/vinculado pelo Lovable; o Supabase externo será integrado por nós, não pelo Lovable. Projeto Supabase Symgo previamente consultado: ativo, região São Paulo, PostgreSQL 17.12 e schema public sem tabelas naquele momento. Confirme o projeto na conta autorizada por nome e referência antes de qualquer alteração; não grave credenciais no repositório.
O template original contém React 19/TypeScript/TanStack Start, Tailwind 4, Radix/shadcn, Zod, React Query, Vitest e Bun lockfile; rota inicial placeholder. O README original refere-se a uma calculadora, não ao produto real. Nenhuma feature comercial implementada/verificada nesta etapa.
A inspeção anterior apontou repo público e app Lovable publicado; não autoriza mudança de visibilidade; publicação direta gratuita autorizada em D006 após gates. Lovable apenas sync e publicação direta sem créditos, condicionada aos gates; nunca agente. Nenhuma imagem gerada.

## Ordem de leitura
1. AGENTS.md: restrições e definição de pronto.
2. PRODUCT.md: escopo e regras.
3. SCREEN-MAP.md: inventário de telas, fluxos e aceite.
4. DESIGN-SYSTEM.md: visual aprovado e componentes.
5. ARCHITECTURE.md: fronteiras, PWA, dados, performance.
6. SECURITY.md: ameaça, autorização, privacidade e testes.
7. PWA.md e ONBOARDING.md: cache seguro, capacidades do dispositivo e ativação comercial.
8. BASELINE-AUDIT.md: revisão do template, correções e gates de execução.
9. ROADMAP.md e DECISIONS.md: status e próximo passo.

## Continuação
Antes de editar, inspecione a branch, commits e arquivos vigentes; consulte documentação oficial para versões e integrações. Não assumir que o protótipo do chat é código de produção. A primeira entrega após documentação será fundação visual, componentes e configuração do backend externo em ambiente isolado. Não avançar para produção sem gates. Reportar o que foi feito e o que realmente foi testado.

## Atualização da auditoria inicial
Tela placeholder externa e telemetria de erro do root retiradas; .env protegido por gitignore; wrapper SSR sem capturador global; CSRF preservado. Build e testes pendentes por limitação de rede/Bun. Ler BASELINE-AUDIT antes de iniciar implementação; manter wrapper de build até validação comparativa.

## Atualização D005
Fundação visual em src/components/shared e src/styles.css; rota / apenas prévia interna. Política de cache src/lib/query-policy.ts; PWA mínima public/manifest.webmanifest, offline.html, sw.js e src/lib/pwa.ts. CI .github/workflows/foundation-ci.yml criado, sem deploy. Reproduzir testes isolados com Node 22+: node --experimental-strip-types scripts/verify-foundation.mjs. Os 15 asserts passaram em cópias conferidas pelos hashes Git dos arquivos centrais; CI completo não confirmado. Ler D005 antes de avançar; não criar Auth/rotas privadas sem isolamento e testes.

## D006
Proprietário autorizou main como branch de desenvolvimento. Fast-forward verificado sem force-push, preservando 56 commits. Controlar custos de CI e consultar DECISIONS antes de publicar.

## D007
CI main anterior aprovado (49688259687). Banco externo Symgo: duas migrations já aplicadas, três tabelas comerciais privadas; não executar novamente. Ler docs/DATABASE.md, SECURITY e D007; testes SQL em supabase/tests/tenant_boundary.sql (DEV vazio somente, rollback), tipos gerados em src/lib/database.types.ts. Sem SDK ou sessão integrada ainda. Não fornecer service_role ao frontend. Conferir novo CI antes de ampliar módulos.

## D008–D009
Login dark minimalista aprovado. SDK oficial fixado em package.json/bun.lock, cliente por requisição e AuthGate implementados. Ler AUTH.md e final de DECISIONS.md. Variáveis somente ambiente servidor; não ativar antes dos gates, não criar dados de produção. CI integrado deve ser confirmado; onboarding/tenant bootstrap pendentes.

## D010
Primeiro bootstrap merchant implementado e migration aplicada, tipos atualizados. 12 novas assertions SQL passaram, zero dados de teste remanescentes. Ler ONBOARDING, AUTH, DATABASE e D010 antes de avançar. Corrigidos erros de tipagem D009; confirmar CI atual. Não habilitar flags de produção nem solicitar credenciais no chat. Próximo: validação de execução e etapas de configuração operacional.

## D011
Banco de operação inicial aplicado, tipos e testes versionados; 15 novas verificações SQL aprovadas. AuthGate retoma horários/serviços pelo progresso RLS. Ler ONBOARDING.md, DATABASE.md e D011; confirmar CI e remover etapa temporária de formatação antes de prosseguir. Não habilitar Auth/Onboarding sem gates. Connect e primeira ação ainda pendentes.

## D012
Connect inicial em src/features/connect, rascunho e publicação separados no banco, 18 verificações SQL novas. AuthGate retoma etapa 4. Nenhum endpoint público ou publicação efetiva. Ler ONBOARDING, DATABASE e D012; confirmar CI e restaurar workflow estrito se necessário. Próximo: agenda e primeira operação, publicação Connect explicitamente autorizada após gates.

## D013
Ler AGENDA.md e final de DECISIONS. Migrations clientes/veículos/agenda já aplicadas, tipos gerados e 25 assertions SQL aprovadas. AgendaPanel integrado, flag SYMGO_OPERATIONS_ENABLED=false. Conferir CI e restaurar workflow estrito, não ativar sem homologação. Próximos: cancelamento/reagendamento, cadastro existente/múltiplos veículos, fila e status, sessão/host, Connect.

## D014
CI estrito D013 aprovado. Ciclo operacional e fila ativa implementados, migration e teste SQL versionados. Ler AGENDA.md e D014. Confirmar CI e restaurar workflow estrito; manter flags desligadas. Próximo: reagendamento, clientes completos, pagamentos separados e homologação real.

## D015
Modo demonstração explícito via /?demo=1, isolado do AuthGate e banco. DemoExperience em src/features/demo, componentes aprovados reutilizados. Não usar dados reais; não publicar demo como versão comercial. Ver decisão D015, validar CI e preview; retomar módulos reais após feedback visual.

## D021
Primeira migration híbrida aplicada/versionada (20261216133910), testes SQL de regressão e novos aprovados; tipos regenerados. Ler DATABASE/AGENDA e D021. Integração do recebimento e demo em código, verificar CI e restaurar workflow estrito se necessário. Próximo: corrigir capacidade planejada na presença de espontâneos já ativos, testar backfill/concorrência, completar modos por serviço/onboarding, múltiplos veículos e serviços em reserva. Flags desativadas e sem deploy.

## D022
CI estrito D021 49810892905 confirmado success. Migration D022 20261216135614_hybrid_capacity_and_customer_relationship aplicada/versionada, regressões e testes CRM/capacidade aprovados; ler DATABASE/AGENDA/ONBOARDING. Modo global no onboarding, restrições por serviço, múltiplos veículos por cliente, histórico e busca integrados no código. CI D022 08866fdb11cbed69c1eb332eda5ef951edd067aa a verificar/restaurar estrito. Próximo: reserva multi-serviço, concorrência e tracking. Não ativar flags ou publicar.

## D023
Migration 20261216140659_multi_service_reservations aplicada/versionada. SQL D014/D021/D022/D023 PASS, tipos regenerados, UI multi-serviço integrada. CI D022 falhou apenas em formatação; corrigida no D023, conferir CI 7cafc59d3876cca832d1e993423d1ec3e9147a71 e restaurar workflow estrito. Próximo tracking seguro conforme HYBRID-PRODUCT.md. Manter flags desativadas, sem deploy.

## D024
Leia TRACKING.md. Migration 20261216141631_individual_tracking_links aplicada e versionada, teste SQL aprovado. D023 CI estrito aprovado. Código tracking, QR local e WhatsApp manual; CI 0b93c008e65f91f63fcbaf4814626163dc0238c2 a verificar/restaurar frozen/strict. Tracking flag desligada; rate limit, logs/HTTP, scanner e dispositivo ainda pendentes. Próxima fatia: fechar gates e venda/comanda/caixa.

## D025
Leia SALES.md e TRACKING.md. D024 CI 49818961360 aprovado (41 testes); QR reintroduzido, lock ainda pendente. D025 migration 20261216143446 aplicada/versionada, SQL PASS e tipos gerados; UI/API checkout e demo. CI 0580d9987ba037b741ca834ccee923c832612c00 a verificar e restaurar frozen/strict, não deixar manifest/lock divergentes. Não ativar flags nem publicar. Próximo: completar validação, lista de vendas, estornos/permissões UI e caixa.

## D026
CI estrito D025 49822849641 confirmado success. Estorno manual e cancelamento na UI/API implementados em main, owner-only e motivo obrigatório; sem migration, sem ativar flags ou publicar. Ler SALES.md e D026. Confirmar CI do commit 7a966b079035301d83373371eeaaae2f56c4e2cb antes de considerar validado. Próximo: lista/recuperação de vendas, permissão de equipe e caixa por turno.

## D027 — prioridade atual
Leia FINANCE.md antes de continuar. Proprietário solicitou entradas e saídas simples, sem caixa e sem recuperação de vendas. Substitui os próximos passos financeiros de D020–D026: confirmar CI D026, implementar financeiro simples, depois estoque e Connect. Preservar ledger de recebimentos, correções, idempotência, Home/menu e demais módulos aprovados. Sem flags ou deploy. D027 é decisão de escopo, não implementação.

## D028 — prioridade atual
D028 (16/12/2026): migration 20261216160114_simple_finance_entries aplicada no DEV Symgo confirmado vazio, versionada em ebaa1e651cd0deb4ca153766beda65c7919bf449; SQL D028 e regressão D025 PASS, rollback sem dados reais. Tipos regenerados 318a37d07662d12eb4a9fed4d1260bc22dba49d5. Financeiro owner-only: entradas automáticas derivadas do ledger de recebimentos, outras entradas/saídas manuais, resultado líquido, mês no timezone do tenant, paginação 30, estornos compensatórios append-only, idempotência e bloqueio de acesso direto/cross-tenant. API e FinancePanel conectados em Mais > Financeiro; lookup UUID retirado da venda. D026 CI 49835067171 typecheck PASS, lint falhou por formatação de teste; patch exato aplicado em 1417b801bff6d80f9163838844c8ab7c32814468. CI D028 49840825023 em andamento na última consulta; confirmar e corrigir antes de homologar. Advisors segurança 6 INFO intencionais de deny default, zero WARN/ERROR; performance INFO FK reversão de pagamento sem índice composto e índices ainda não usados em DEV vazio. Não habilitar flags, não publicar. Pendências: CI/format, regressão UI/HTTP e dispositivo, concorrência e retry após reload, integração futura de produto/online, demo financeiro a alinhar, índice FK e testes de escala. Sem caixa/recuperação. Próximo: fechar gates D028 e estoque.

## D029 — prioridade atual
Leia STOCK.md. D029 (16/12/2026): estoque simples, migration 20261216160616_simple_stock_foundation aplicada ao DEV Symgo previamente confirmado vazio, versionada em 8e3e808a9f3474c8456f0a6db67a2ffa16c83beb. Catálogo revenda (unidades/preço) e insumos (unidades/ml/g), saldo por ledger append-only, entrada/saída com motivo, limite mínimo, bloqueio negativo e idempotência sob lock tenant. RPCs service-only/owner, RLS deny default. Suite D029 e regressão D028 PASS, rollback confirmou zero usuários/tenants/itens/movimentações. Advisors segurança 8 INFO intencionais sem policy, nenhum WARN/ERROR reportado. Índice FK de reversão financeira acrescentado. Tipos regenerados dbdf996e7673e0129db848d8535075ead4bd7cc9; API, StockPanel e navegação Mais > Estoque integrados até 715b38146d79b28f491957a339d1c180dacee716. D028 CI 49840825023 typecheck PASS, lint falhou 29 formatações; patch exato do runner aplicado em 916992936fd0c4075dfcd2be75ddcaf4a3c1dfa9 e ff4a7f8a5d7e7b41eefc6a421d4ebabf781282f5, revalidação pendente. CI D029 última consulta [{"id":49841868596,"status":"in_progress","conclusion":null}]. Sem ativar flags, publicar ou usar Lovable. Limites: saldo inicial zero e primeira entrada manual; saída manual não cria receita/despesa; estoque ainda não baixa automaticamente na venda/serviço; sem edição de catálogo, custo, fornecedor, reserva online, consumo por serviço ou demo. Próximo: fechar CI, ligar venda de produto ao mesmo saldo de estoque em transação, custos/consumo e depois Connect. Testes HTTP/iPhone, concorrência real e retry após reload pendentes; não homologado.


## D030 — direção Upgrade aprovada (16/12/2026)
Leia [UPGRADE-PRODUCT.md](UPGRADE-PRODUCT.md), contrato vigente de posicionamento e prioridade. Proprietário aprovou Cresça/Impressione/Organize/Evolua, Ative hoje, página pública, indicadores e onboarding simples. Prevalece sobre a ordem D020–D029: fechar CI/regressões, Ative hoje, Connect/onboarding, indicadores e homologação. Estoque existente opcional básico; aprofundamento, loja, Mercado Pago, fidelidade complexa, assinaturas e frotas adiados. Preservar dados, segurança e navegação aprovada. Decisão documental, sem mudança de código/schema, flags, deploy ou créditos Lovable; nenhum novo teste funcional executado.
