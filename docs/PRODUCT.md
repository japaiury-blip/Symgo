# Produto Symgo — especificação v0.1

## Posicionamento
Gestão que gera crescimento. SaaS mobile-first para lava-jatos e estéticas automotivas inicialmente, arquitetura expansível a outros nichos. Prioriza operação simples, uma única entrada de dados e inteligência comercial baseada em regras, sem IA paga ou disparo automatizado de WhatsApp na versão inicial. Plano comercial proposto R$ 99,90/mês; meta 100 estabelecimentos e R$ 9.990 MRR. Preço e metas não são validação de mercado.
Três experiências: painel da empresa, Symgo Connect (consumidor), administração interna da plataforma.

## Escopo funcional
- Home: saudação, operação diária, ações rápidas, próximas atividades e Ativar hoje; totais financeiros separados em Mais > Financeiro (D019/D020).
- Agenda/operação: modo ordem de chegada, agendamento exclusivo ou híbrido; atendimento independente, reserva opcional, serviços múltiplos, calendário e fila única, capacidade e previsão, etapas e tracking (D020).
- Clientes/veículos: cadastro, histórico, consumo total, visitas, permissões de contato, aniversários, múltiplos veículos; identificação segura do consumidor e acesso ao próprio painel.
- Connect: link de bio inteligente personalizável; logo, capa, cor, bio, horários, blocos ativáveis/reordenáveis. Agendamento, disponibilidade instantânea, catálogo, acompanhamento, clube, portfólio antes/depois, ofertas com validade, solicitação de orçamento, WhatsApp e localização. Dados operacionais sincronizados, não recadastrados. Link ideal slug.symgo.com; alternativa por path. Domínio não confirmado.
- Inteligência: radar, previsão de retorno por serviço/histórico, clientes inativos, aniversário, ocupação baixa, upsell quando apropriado; fila de contato manual e campanhas com mensagens sugeridas e consentimento. Registrar ação, resposta e venda associada, sem atribuir causalidade não demonstrada.
- Fidelidade: regra por estabelecimento, créditos automáticos em venda elegível concluída, extrato e resgates auditáveis. Estorno/cancelamento reverte elegibilidade de modo consistente.
- Performance: receita, volume, ticket médio, recorrência, períodos comparáveis, mapa de horários, serviços, modelos de veículos, picos, metas/recordes, impacto associado à Symgo; visitas Connect, cliques por bloco, origem e conversão.
- Financeiro (D027): entradas automáticas de recebimentos de vendas, entradas e saídas manuais, resultado e movimentações por período. Sem caixa, turnos ou recuperação de vendas. Ver FINANCE.md.
- Configuração: cadastro inicial, empresa, horários, capacidade, serviços/preços/duração/retorno, equipe/roles, página pública, plano e assinatura.
- Admin plataforma separado: estabelecimentos, assinaturas, inadimplência, MRR, cancelamentos, uso, suporte, auditoria e configuração de plano. Não usar permissões de lojista como plataforma admin.

## Regras e fluxos
Reserva consulta disponibilidade real; servidor revalida em transação, sem exceder capacidade. Atendimento: agendado/recebido > em serviço > acabamento (configurável) > pronto > entregue; cancelado é estado explícito. Não confundir conclusão operacional com pagamento; confirmar valor e forma, suportar pendente e estorno. Venda concluída registra snapshot de preço, moeda, cliente, serviço e pagamento; eventos idempotentes atualizam histórico, métricas, fidelidade e retorno. Registrar venda avulsa sem duplicar atendimento. Controle de fidelidade por ledger e regras versionadas, sem módulo de contagem circular que apague recompensas. Indicadores calculados de fatos consistentes; exibir base e intervalo, zero e indisponível distintos. Visitas, sessões e reservas não são sinônimos; conversão define numerador/denominador, filtra bots e evita rastreamento pessoal desnecessário.
Consumidor pode reservar sem instalar app; ver dados particulares somente após comprovação de identidade ou token específico, revogável e com validade. Não expor telefone, placa completa, histórico ou status via ID adivinhável. Consentimento de marketing separado da operação.
Fora do MVP: IA paga, mensagens automáticas, rede social, ERP fiscal, editor de sites avançado, outros nichos comercializados e apps nativos lançados; preparar portabilidade sem prometer aprovação de lojas.

## D019 — operação primeiro
Home única para proprietário, gerente e operador, sem resumo monetário. Próximas atividades seguidas do radar Ativar hoje. Evolução financeira acessível por Mais > Financeiro; dono tem acesso, gerente somente com permissão explícita futura, operador sem acesso a totais. Ocultar interface não é autorização: implementar e testar permissões no servidor e banco antes de liberar dados financeiros. Valores individuais necessários à operação são distintos de totais gerenciais.

## D020 — escopo aprovado
Contrato de produto vigente: [HYBRID-PRODUCT.md](HYBRID-PRODUCT.md). Inclui venda de produtos, estoque comercial e operacional, CRM com múltiplos veículos, link individual/QR e WhatsApp manual, loja no Connect e Mercado Pago (sandbox antes de ativar), fidelidade, pacotes, frotas, notificações opcionais. Atendimento é entidade central, não depende de agendamento. Não significa funcionalidades já entregues; fases e gates no contrato. Preço e custos comerciais continuam sujeitos a validação.
