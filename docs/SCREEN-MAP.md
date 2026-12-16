# Mapa de telas e navegação — Symgo
Status: especificação da experiência aprovada, expandida em rotas propostas para implementação; não representa telas construídas. Rotas finais podem seguir convenções TanStack. Todas as telas: responsivas, loading/skeleton, vazio útil, erro recuperável, acesso negado, ação primária clara e teclado acessível.

## Aplicativo empresarial (app.symgo.com, domínio proposto)
Menu flutuante: Início | Agenda | Operação | Mais; + Registrar separado. Atalhos Home: Venda, Agenda, Clientes, Operação; Próximas atividades e Ativar hoje. Mais: clientes, inteligência, campanhas, financeiro autorizado, estoque, Connect, metas, configurações e conta.

| ID / rota proposta | Tela / conteúdo e ações | Dependência e aceite específico |
|---|---|---|
| A01 /login | Logo, email, senha, entrar, cadastro, recuperação | Auth real; mensagens genéricas; sem enumeração |
| A02 /cadastro | Criar conta, termos, verificação | Auth; convite/empresa sem atribuir papel indevido |
| A03 /recuperar | Solicitar e redefinir senha | Token válido, expiração, confirmação |
| A04 /onboarding | Nome, slug, horários, capacidade, serviços, configurar Connect | Criação atômica de tenant + owner; retomar passos |
| A05 /empresas | Escolher/trocar empresa | Apenas memberships válidas; limpar cache anterior |
| A06 /inicio | Saudação, card escuro receita mês/dia e veículos, atalhos, tarefas, ticket, visitas, meta | Dados autorizados, estados vazios, período explícito |
| A07 /notificacoes | Tarefas e eventos operacionais | Listar somente tenant/usuário; ler/dispensar |
| A08 /agenda | Calendário, dia/semana, contagem, reservas e fila | Filtrar período; dados atualizados; dia local |
| A09 /agenda/novo | Cliente/veículo, serviço, dia e horário, preço, notas | Disponibilidade real, validação no servidor |
| A10 /agenda/:id | Detalhes, editar, cancelar, iniciar, link tracking | Permissão e transições auditadas |
| A11 /operacao | Fila por status, horários e previsão | Atualizar apenas com permissão; indicar atraso |
| A12 /operacao/:id | Receber, iniciar, acabamento, pronto, entregar | Transição válida; pagamento independente |
| A13 modal Registrar | Selecionar cliente/veículo, serviço, valor, pagamento, vínculo opcional | Venda idempotente; não duplicar atendimento |
| A14 /vendas/:id | Detalhe, pagamento, recibo, estorno permitido | Snapshot de preço, auditoria e efeitos compensatórios |
| A15 /clientes | Busca, lista, segmentação e novo cliente | Paginação e isolamento |
| A16 /clientes/novo ou editar | Nome, telefone, aniversário opcional, consentimento | Validação, consentimento específico, deduplicação tenant |
| A17 /clientes/:id | Perfil, consumo, frequência, veículos, retorno, histórico, fidelidade | Dados reais e ações autorizadas |
| A18 /clientes/:id/veiculos | Cadastrar/editar múltiplos veículos | Placa protegida, vínculo tenant/cliente |
| A19 /clientes/:id/historico | Serviços, valores, pagamentos, filtros | Paginação e valores históricos |
| A20 /clientes/:id/fidelidade | Cartão, saldo, progresso, recompensas e extrato | Ledger consistente, autorização |
| A21 /fidelidade/config | Regras, visitas elegíveis, recompensa, resgate | Versionar regras; evitar resgate duplicado |
| A22 /ativar | Fila diária: aniversário, retorno, inativos, ocupação | Regras determinísticas, sem spam |
| A23 /ativar/:id | Motivo, cliente, mensagem editável, abrir WhatsApp, registrar ação | Consentimento e deduplicação; não confundir clique com envio |
| A24 /radar | Descobertas de negócio e ações recomendadas | Cálculos explicáveis, amostras e períodos |
| A25 /campanhas | Lista, rascunho, status | Sem envio automático |
| A26 /campanhas/novo | Segmento, mensagem, validade, oferta opcional | Prévia, consentimento, salvar rascunho |
| A27 /campanhas/:id | Fila manual, contatos, resultados associados | Atribuição verificável e sem causalidade presumida |
| A28 /evolucao | Período 7/30/90 dias, receita, gráfico circular, ticket, retorno | Consultas agregadas, filtros e base comparável |
| A29 /evolucao/movimento | Heatmap de dias/horas, picos, ranking serviços e modelos | Timezone local; mostrar ausência de amostra |
| A30 /metas | Meta mensal, progresso, saldo, meta diária, recordes | Calendário operacional, definir período |
| A31 /impacto | Receita associada a ações, reservas, reativação, razão receita/mensalidade | Não afirmar lucro/incrementalidade |
| A32 /financeiro | Entradas, saídas, resultado, período e movimentações | Recebimento efetivo, sem caixa/recuperação de vendas; owner inicialmente |
| A33 modal Nova entrada / Nova saída | Descrição, categoria, valor, data | Centavos BRL, idempotência, auditoria |
| A34 movimentações em Financeiro | Lançamentos e recebimentos no período, correções | Paginação, sem central de recuperação de vendas |
| A35 /connect | Link, copiar/compartilhar, prévia, visitas e reservas | Slug único; não publicar sem ação autorizada |
| A36 /connect/editor | Logo/capa, cor, bio, blocos ativar/reordenar, preview | Tema por tenant, publicar revisão validada; sem HTML arbitrário |
| A37 /connect/analytics | Dia/semana/mês, tendência, origens, cliques por bloco, reservas, conversão | Sem PII em eventos; bots/duplicação tratados |
| A38 /connect/portfolio | Fotos autorizadas antes/depois, legenda, visibilidade | Limites de upload, consentimento, remoção |
| A39 /connect/ofertas | Criar/editar oferta, validade, disponibilidade, vínculo ao serviço | Preço/validade validados no servidor |
| A40 /orcamentos | Solicitações, resposta, aceite e conversão | Cliente só vê próprio orçamento; snapshot |
| A41 /mais | Navegação de módulos e resumo empresa | Respeita permissões |
| A42 /configuracoes | Dados empresa, contatos, slug, timezone, horários, capacidade | Validações e auditoria |
| A43 /configuracoes/servicos | Lista, novo/editar nome, preço, duração, ciclo de retorno, ativo | Não apagar histórico; preço versionado |
| A44 /configuracoes/equipe | Lista, convite, papel, revogação | Owner/gerente autorizado; convite seguro |
| A45 /conta | Perfil, segurança, sessões, sair | Auth e revogação |
| A46 /assinatura | Plano, situação, cobrança, cancelamento, histórico | Gateway futuro; webhook verificado |

## Symgo Connect (slug.symgo.com ou fallback /c/slug)
Linktree inteligente, não site convencional; experiência sem instalação. Marca do estabelecimento, assinatura discreta powered by symgo. Blocos configuráveis com CTA de agenda dominante, cards de ações e portfólio. Sem menu administrativo. Não exibir dados privados sem autenticação/token.

| ID / rota | Tela e aceite |
|---|---|
| C01 / | Perfil, logo/capa, bio, horários, agendar, horários livres, serviços, meu veículo, clube, portfólio, ofertas, orçamento, WhatsApp/localização; somente conteúdo publicado |
| C02 /servicos | Catálogo e detalhes, preço/duração, CTA | 
| C03 /agendar | Selecionar serviço, data, horário real; validar capacidade |
| C04 /agendar/confirmar | Nome/contato/veículo mínimo, consentimento separado, resumo; confirmação transacional |
| C05 /reserva/confirmada | Resumo e próximo passo; referência/token seguro; não expor dados de terceiros |
| C06 /meu-veiculo | Identificar-se ou abrir link individual; etapas e ETA autorizados; sem ID previsível |
| C07 /clube | Acesso seguro, cartão, benefícios, extrato e CTA |
| C08 /portfolio | Galeria autorizada antes/depois |
| C09 /ofertas/:slug | Oferta vigente, regras e CTA com preço correto |
| C10 /orcamento | Solicitação, dados mínimos, status e aceite seguro |
| C11 /entrar | Identificação de consumidor por método a definir (OTP/email ou link seguro); sem expor existência de cadastro |
| C12 /minha-conta | Próprios veículos, reservas, serviços, fidelidade e preferências de contato |
| C13 /contato | WhatsApp configurado, endereço, horários e localização |
| C14 /indisponivel | Página não publicada, slug inválido ou empresa suspensa; sem vazamento |

## Admin (admin.symgo.com, separado)
| ID | Tela e aceite |
|---|---|
| P01 | Login privilegiado + MFA; não reutilizar papel merchant |
| P02 | Dashboard MRR, ativos, inadimplência, cancelamentos, uso agregado |
| P03 | Lista de estabelecimentos; pesquisa e filtros autorizados |
| P04 | Detalhe e status de estabelecimento, sem acesso indiscriminado a clientes |
| P05 | Assinaturas, cobrança, plano, eventos webhook |
| P06 | Suporte com acesso mínimo, motivo e auditoria; sem impersonation silenciosa |
| P07 | Auditoria, alertas de segurança, incidentes |
| P08 | Configuração de plano e flags, ações privilegiadas confirmadas |

## Fluxos críticos
Cadastro > configuração > Connect > reserva > agenda > atendimento > venda/pagamento > histórico/fidelidade > métricas > retorno. Cliente avulso > venda sem reserva. Cancelamento/estorno > reverter efeitos elegíveis. Troca de empresa > autorização e cache segregado. Reserva concorrente > apenas capacidade disponível. Erro de rede > não criar vendas/reservas duplicadas. Mapa é inventário funcional, não obrigação de criar página separada para cada modal/estado.

## D008 — A01–A03 visual aprovado
Login dark contínuo, formas orgânicas no topo, marca central, título único, email/senha, mostrar senha, recuperação, CTA gradiente, Google quando habilitado, link Criar minha conta. Cadastro e reset no mesmo layout, sem texto comercial. Apple previsto em fase futura. AuthScreen presentacional recebe ações de controlador; só conectar rotas definitivas após SDK/sessão/autorização e testes, sem simular sucesso de login. Painel interno claro preservado.

## D017 — revisão de navegação aprovada
Cabeçalho merchant com saudação na Home ou título nas demais páginas; sem nome do app. Cápsula inferior preta Início/Agenda/Evolução/Mais; + circular à direita, ação Registrar, sem rótulo visível. Home com banner faturamento orgânico, glass, eye toggle, quatro atalhos e Ativar hoje. Preview implementado; menu de registro encaminha ações disponíveis, venda ainda indisponível e clientes ainda em revisão. Não declarar funções comerciais prontas.

## D019 — substitui D017 na Home
Início/Agenda/Operação/Mais; + separado. Home operacional comum, atalhos Venda/Agenda/Clientes/Operação, Próximas atividades e Ativar hoje. Mais > Financeiro. Operação abre fila ativa, Agenda abre dia. Demonstração financeira é isolada; fluxo autenticado exibe somente placeholder para owner, gerente com permissão futura. Não declarar venda, clientes ou financeiro completos.

## D020 — extensão híbrida aprovada
Mapa vigente complementar em HYBRID-PRODUCT.md. Novos fluxos: seleção modo de operação, Receber veículo sem horário, multi-serviço, vínculo de veículo ao cliente existente, detalhes e histórico de atendimento, compartilhar/QR/WhatsApp, tracking público restrito ao atendimento, vendas e financeiro simples (D027), estoque/consumo/fornecedores, loja/carrinho/checkout, pagamentos e permissões. Agenda mantém compromissos; Operação fila única. Preservar Home e menu aprovados. Não contar essas telas como implementadas.

D027: [FINANCE.md](FINANCE.md) prevalece sobre propostas antigas de caixa. Não criar central de recuperação de vendas nem consulta manual UUID; preservar vínculo interno e idempotência.
