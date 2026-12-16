# Roadmap de engenharia
Pesos de escopo, não tempo. Fases só concluídas após definição de pronto de AGENTS.md. Progresso comercial inicial 0%; documentação de fundação em andamento/concluída conforme DECISIONS, código e testes ainda não realizados. Não aumentar percentual com base em protótipos ou documentação sozinha.

| Fase | Peso | Entrega / gate | Estado |
|---|---:|---|---|
| 1 Fundação | 7% | Repo, docs, tokens, shell, components, PWA base, CI, ambiente seguro | documentação e ajustes estáticos iniciais; build pendente |
| 2 Auth e segurança | 10% | Auth, onboarding, memberships/RLS, seleção empresa, testes negativos | pendente |
| 3 Cadastros | 8% | Cliente/veículo, serviços, equipe, horários/capacidade, dados reais | pendente |
| 4 Agenda/operação | 13% | Reservas, fila, status, venda/pagamento, concorrência/idempotência | pendente |
| 5 Connect | 13% | Perfil e blocos, agenda pública, tracking, ofertas, portfolio, orçamento, analytics | pendente |
| 6 Inteligência | 13% | Motor retorno, aniversário, inativos, radar, fila manual, campanhas/atribuição | pendente |
| 7 Relacionamento/fidelidade | 7% | Histórico, ledger, créditos/recompensas/resgate, painel consumidor | pendente |
| 8 Financeiro | 7% | Receitas/despesas/caixa, histórico e estorno | pendente |
| 9 Home/performance | 9% | KPIs, metas/recordes, heatmap, ranking, impacto | pendente |
| 10 Admin/assinaturas | 6% | Admin separado, MFA, assinaturas, MRR, cobrança e auditoria | pendente |
| 11 Homologação | 7% | E2E, RLS, carga, backup/restore, piloto e release autorizado | pendente |

Executar fatias verticais; dependências podem exigir parte de fase anterior/seguinte (ex: venda antes de métricas; Connect booking antes de todo editor). Não marcar fase completa por uma fatia parcial. Primeiro fluxo E2E alvo: owner > setup > Connect > reserva > atendimento > pagamento > fidelidade/indicadores/retorno. Cada incremento: interface, domínio, schema, segurança, integração, testes, docs, commit. Próxima entrega: inspecionar template/config, consolidar tokens e primitives, app shell e PWA sem assets inventados, preparar integração Supabase externa e estratégia de ambiente. Nada de Lovable.

Atualização 15/12/2026: auditoria estática e 5 arquivos de código/configuração ajustados; ver BASELINE-AUDIT.md. Gates PWA/cache/push em PWA.md; onboarding em ONBOARDING.md, dividido entre fundação, Auth, Cadastros e Connect. Próximo gate: ambiente de execução independente e baseline lint/typecheck/test/build/SSR; depois fundação visual e integração. Progresso de fases concluídas permanece 0%.
