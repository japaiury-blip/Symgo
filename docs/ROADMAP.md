# Roadmap de engenharia

**Vigência D020 (16/12/2026):** [HYBRID-PRODUCT.md](HYBRID-PRODUCT.md) é a sequência atual: 1 operação híbrida, 2 CRM, 3 tracking/QR/WhatsApp, 4 vendas/financeiro simples (D027), 5 estoque, 6 Connect/loja/Mercado Pago, 7 radar/campanhas, 8 fidelidade/pacotes/frotas, 9 notificações/avançados, 10 homologação. Segurança, auth, admin/billing e testes são transversais. A tabela de pesos abaixo é histórica e não representa progresso do escopo ampliado; nenhum percentual novo até replanejamento e gates. Próximo incremento: migração aditiva e entrada espontânea real com fila única. CI D019 49771812534 aprovado, device/HTTP ainda pendentes.

Pesos de escopo, não tempo. Fases só concluídas após definição de pronto de AGENTS.md. Progresso comercial inicial 0%; fundação em implementação conforme DECISIONS; testes isolados executados, pipeline completo pendente. Não aumentar percentual com base em protótipos ou documentação sozinha.

| Fase | Peso | Entrega / gate | Estado |
|---|---:|---|---|
| 1 Fundação | 7% | Repo, docs, tokens, shell, components, PWA base, CI, ambiente seguro | tokens/componentes/cache e PWA inicial; CI/build aprovados em 79ab602; teste dispositivo/SSR e wrapper pendentes |
| 2 Auth e segurança | 10% | Auth, onboarding, memberships/RLS, seleção empresa, testes negativos | schema tenant, 23 verificações SQL, SDK fixado, Auth e primeiro bootstrap em código; CI integrado, host e demais passos onboarding pendentes |
| 3 Cadastros | 8% | Cliente/veículo, serviços, equipe, horários/capacidade, dados reais | pendente |
| 4 Agenda/operação | 13% | Reservas, fila, status, venda/pagamento, concorrência/idempotência | pendente |
| 5 Connect | 13% | Perfil e blocos, agenda pública, tracking, ofertas, portfolio, orçamento, analytics | pendente |
| 6 Inteligência | 13% | Motor retorno, aniversário, inativos, radar, fila manual, campanhas/atribuição | pendente |
| 7 Relacionamento/fidelidade | 7% | Histórico, ledger, créditos/recompensas/resgate, painel consumidor | pendente |
| 8 Financeiro | 7% | Entradas/saídas, resultado, movimentações e correções (D027) | pendente |
| 9 Home/performance | 9% | KPIs, metas/recordes, heatmap, ranking, impacto | pendente |
| 10 Admin/assinaturas | 6% | Admin separado, MFA, assinaturas, MRR, cobrança e auditoria | pendente |
| 11 Homologação | 7% | E2E, RLS, carga, backup/restore, piloto e release autorizado | pendente |

Executar fatias verticais; dependências podem exigir parte de fase anterior/seguinte (ex: venda antes de métricas; Connect booking antes de todo editor). Não marcar fase completa por uma fatia parcial. Primeiro fluxo E2E alvo: owner > setup > Connect > reserva > atendimento > pagamento > fidelidade/indicadores/retorno. Cada incremento: interface, domínio, schema, segurança, integração, testes, docs, commit. Próxima entrega: inspecionar template/config, consolidar tokens e primitives, app shell e PWA sem assets inventados, preparar integração Supabase externa e estratégia de ambiente. Nada de Lovable.

Atualização 15/12/2026: auditoria estática e 5 arquivos de código/configuração ajustados; ver BASELINE-AUDIT.md. Gates PWA/cache/push em PWA.md; onboarding em ONBOARDING.md, dividido entre fundação, Auth, Cadastros e Connect. Próximo gate: ambiente de execução independente e baseline lint/typecheck/test/build/SSR; depois fundação visual e integração. Progresso de fases concluídas permanece 0%.

D005: componentes compartilhados, tokens, política cache, manifesto/offline SW e workflow CI versionados. Fase 1 permanece aberta (0% de fases integralmente concluídas). Gates imediatos: CI com instalação/build/lint/typecheck/Vitest, smoke SSR/browser, revisão wrapper de build, ícones aprovados, PWA real; depois integração Supabase/Auth. Ver DECISIONS e PWA.

D006: main é branch oficial após fast-forward da fundação; CI econômico na main, publicação direta gratuita permitida somente após gates. Nenhuma fase comercial adicional concluída.

D007: CI main 49688259687 verde; duas migrations Supabase aplicadas e versionadas; 11 testes SQL de autorização aprovados e rollback verificado; advisors segurança/performance sem findings após ajuste. Próxima entrega: integração Auth SDK/SSR com lockfile, signup/login/reset, bootstrap transacional do estabelecimento e seleção de tenant. Fases completas ainda 0% pelo critério integral; não bloquear trabalho preparatório da fase 2 enquanto gates finais da fase 1 estão abertos.

D008: proprietário aprovou a tela dark minimalista de autenticação. Componente, estilos e testes de apresentação adicionados na main; integração Auth/SDK, rotas, Google OAuth, políticas de senha e fluxos reais ainda pendentes. Apple posterior. Não marcar fase 2 concluída nem publicar prévia como login operacional.

D009: CI da tela D008 aprovado após correção de formatação, dependências oficiais fixadas com lockfile, camada inicial Auth server-only ligada à tela. Ver AUTH.md. CI do código integrado ainda deve ser confirmado; flags desligadas por padrão; onboarding transacional e homologação pendentes. Fases completas permanecem 0% pelo gate integral.

D010: bootstrap transacional aplicado e testado (12 assertions SQL, total 23 incluindo D007); UI primeira etapa e integração server-only implementadas, correções de TypeScript da D009. Validar novo CI, sessão real, configuração host e continuar horários/serviços/Connect. Ainda 0% de fases completamente homologadas pelo critério integral.

D011: banco de horários/capacidade/serviços aplicado, 15 verificações SQL novas (38 acumuladas); formulários iniciais e retomada via progresso RLS em código. CI D010 TypeScript aprovado, lint com 3 erros corrigidos; CI D011 pendente de resultado. Não contar fase concluída antes de build/browser e configuração Auth real. Connect, primeira ação, edição operacional e agenda ainda pendentes.

D012: CI estrito D011 49694387995 aprovado. Etapa 4 onboarding implementada (rascunho Connect, prévia privada, temas e visibilidade); duas migrations aplicadas, 18 verificações SQL novas (56 acumuladas). Projeção de conteúdo publicado testada no banco, sem endpoint ou publicação efetiva. CI D012 em validação, first_action, edição, publicação, rota pública, agenda e configuração Auth/host permanecem pendentes. Não alterar percentual de fases integrais até homologação.

D013: tabelas customers, vehicles, appointments e RPCs de cadastro, agenda diária, disponibilidade e reserva manual aplicados; 25 novas verificações SQL (81 acumuladas). Interface manual ligada ao painel, primeira ação registrada por reserva válida, flag desativada. CI e homologação real pendentes. Fases não encerradas: cadastros completos, agenda/operacional, edição, cancelamento, pagamentos e Connect ainda precisam de implementação/testes. Ver AGENDA.md.

D014: CI estrito D013 49696294817 aprovado. Ciclo operacional, fila ativa multi-dia, ocupação efetiva, cancelamento com motivo e histórico append-only implementados; 21 novas verificações SQL (102 acumuladas conforme contagem histórica). UI ligada à agenda; CI D014 pendente de confirmação, flags desativadas. Reagendamento, clientes completos, pagamentos, Connect, HTTP/SSR e dispositivos pendentes. Fases integralmente homologadas permanecem não encerradas.

D015: prévia navegável separada via ?demo=1, dados fictícios locais, login/onboarding reutilizados, Home, agenda, operação, clientes, registro, evolução e Connect. Não contabilizar como funcionalidade comercial nem como homologação. Validar CI e acesso no iPhone; Auth/host/DB continuam desativados para o fluxo real.

D017: proprietário aprovou Home e navegação global, implementação em componentes compartilhados e demo. Sem mudanças de banco, permissões, dados financeiros ou progresso comercial. Demais telas serão refinadas uma a uma. CI e inspeção visual no iPhone pendentes nesta anotação.

D018: refinamento do menu global solicitado pelo proprietário (64px/28px), demais decisões D017 preservadas; sem avanço comercial ou alterações de backend. Revisão visual e CI da alteração pendentes nesta anotação.

D019: Home operacional comum conforme referência aprovada, menu Operação no lugar de Evolução, Financeiro em Mais. Preview com fixtures coerentes 18/6/3/2, resumo autenticado usando consultas existentes autorizadas quando habilitadas, sem totais monetários; acesso visual financeiro somente owner até permissões específicas. Sem novas migrations, sem avanço de homologação comercial. CI e revisão visual pendentes nesta anotação.

D020: escopo ampliado aprovado e contrato HYBRID-PRODUCT.md versionado; inspeção estática confirmou acoplamento appointments/serviço/intervalo/operation_status. Nenhum código/schema alterado, sem novo teste funcional; próximo é verificar DEV e implementar fatia híbrida com regressão. Nenhuma fase integral homologada por esta decisão.

D021: primeira fatia da fase 1 híbrida: schema work_orders/items/events, modo global, recebimento avulso múltiplos serviços, conversão de reserva e fila única. SQL D014 21 checks e novo suite híbrido aprovados; rollback zero dados; tipos regenerados. Frontend integrado e demo local, CI em validação. Não marcar fase 1 integralmente concluída: modo por serviço, onboarding, capacidade de nova reserva com espontâneo já iniciado, teste concorrente/backfill, múltiplos serviços na reserva, CRM e revisão visual/HTTP pendentes. Próximo: fechar esses gates antes de tracking.

D022: proteção adicional de capacidade na criação/consulta de novas reservas, modo por serviço e no onboarding, vínculo de veículos a clientes existentes, busca e perfil CRM com histórico. Migration 20261216135614 aplicada; regressões lifecycle/hybrid e suite D022 aprovadas, zero fixtures após rollback, types regenerados. Integração UI real e ficha demo em código, CI em validação. Fases 1/2 ainda abertas: reservas multi-serviço, titularidade/edição, teste concorrente/backfill, UI agenda semanal, HTTP/aparelho e cutover de projeção. Próxima fatia: fechar reservas multi-serviço e testes de capacidade, preparar tracking seguro; sem avançar percentual por função parcial.

D023: reserva multi-serviço implementada no banco e integrada em código, snapshots preservados na conversão, regressões D014/D021/D022 e novos testes D023 aprovados. CI estrito D022 falhou exclusivamente em formatação da declaração demo; corrigida junto à integração D023; CI D023 7cafc59d3876cca832d1e993423d1ec3e9147a71 em validação. Próximo: acompanhamento individual seguro (token escopado, revogação, projeção pública, WhatsApp/QR), sem habilitar flags antes de gates de concorrência, backfill e HTTP. Ainda não marcar fases 1/2 homologadas.

D024: base de tracking individual, SQL e API/UI, link/cópia/QR/WhatsApp manual e demo. SQL PASS; CI e lock em validação; ainda não homologado, flags desligadas. Gates em TRACKING.md. Próximo reforçar tracking e desenvolver venda/comanda/caixa; estoque e Connect loja depois.

D025: tracking frontend validado (41 testes), QR reintroduzido aguardando lock/CI. Base de venda/comanda e ledger manual implementada/testada no banco; API/UI e demo em validação. Não contar fase 4 completa. Próximo: finalizar QR e CI, recuperação/lista de vendas, permissões/estorno UI, caixa por turno, depois estoque. Flags e publicação desligadas.

D026: interface de estorno manual integral e cancelamento restrita a owner, reutilizando RPCs D025; validação e confirmação de motivo, testes de entrada adicionados. CI estrito D025 aprovado; CI D026 a confirmar. Próximo: recuperação de comandas/lista autorizada, gestão de permissão da equipe e caixa por turno. Sem incremento percentual ou homologação.

D027 (vigente): proprietário removeu caixa e recuperação de vendas do escopo. Próximo: confirmar CI D026 e construir Financeiro simples conforme FINANCE.md, depois estoque e Connect. As referências anteriores a caixa/lista de recuperação são históricas e não são pendências. Nenhum código/schema alterado nesta decisão.

D028 (16/12/2026): migration 20261216160114_simple_finance_entries aplicada no DEV Symgo confirmado vazio, versionada em ebaa1e651cd0deb4ca153766beda65c7919bf449; SQL D028 e regressão D025 PASS, rollback sem dados reais. Tipos regenerados 318a37d07662d12eb4a9fed4d1260bc22dba49d5. Financeiro owner-only: entradas automáticas derivadas do ledger de recebimentos, outras entradas/saídas manuais, resultado líquido, mês no timezone do tenant, paginação 30, estornos compensatórios append-only, idempotência e bloqueio de acesso direto/cross-tenant. API e FinancePanel conectados em Mais > Financeiro; lookup UUID retirado da venda. D026 CI 49835067171 typecheck PASS, lint falhou por formatação de teste; patch exato aplicado em 1417b801bff6d80f9163838844c8ab7c32814468. CI D028 49840825023 em andamento na última consulta; confirmar e corrigir antes de homologar. Advisors segurança 6 INFO intencionais de deny default, zero WARN/ERROR; performance INFO FK reversão de pagamento sem índice composto e índices ainda não usados em DEV vazio. Não habilitar flags, não publicar. Pendências: CI/format, regressão UI/HTTP e dispositivo, concorrência e retry após reload, integração futura de produto/online, demo financeiro a alinhar, índice FK e testes de escala. Sem caixa/recuperação. Próximo: fechar gates D028 e estoque.
