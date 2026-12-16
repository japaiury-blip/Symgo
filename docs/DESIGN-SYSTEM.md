# Design system Symgo — referência aprovada
Estética fintech premium: ar, hierarquia, fundos claros, cartões escuros sofisticados, linhas finas e gradiente leve. Mobile first. Evitar visual de ERP, neon, sombras pesadas, excesso de elementos e texto minúsculo.

## Tokens canônicos (hex de referência; mapear aos tokens semânticos OKLCH exigidos pelo styles.css atual)
- Midnight / foreground / títulos / nav / primary: #07131F. Branco #FFFFFF, canvas neutro #F5F7F8, muted #697781, border #E1E7EB.
- Brand ice blue #A9CDEF, mint #A6E5D2; gradient linear 125deg do azul à menta. Não usar texto branco sobre gradiente claro: usar midnight. Gradiente em CTA central, ícones, progresso, formas decorativas e cards pontuais; não em tudo.
- Superfície escura secundária #142432, texto secundário escuro #B4C2CC. Glass: branco/azul 10–18% alfa, borda branca 20–30%, blur discreto com fallback opaco. Ornamentos atrás do texto nunca prejudicam leitura.
- Status propostas a validar por contraste: sucesso #28735E, alerta #946100, erro #B42318; texto/ícone junto à cor.
- Tipografia: sans geométrica leve, preferência fonte system stack inicialmente; títulos 28–32px/400–450, seção 18–20px/500, corpo 14–16px/400, legenda 12–13px/400, números 28–36px/400–450 com tabular nums. Evitar pesos pesados; nunca sacrificar legibilidade. Fonte final requer aprovação/licença; não gerar imagem.
- Espaçamento escala 4px: 4,8,12,16,20,24,32,40. Gutter mobile 16–20. Cards 16–24 radius, hero 22–24, botões cápsula, campos 12–14, menu flutuante 26–28. Sombra leve somente para elevação. Alvos touch pelo menos 44px, foco visível, contraste WCAG AA como critério.
- Ícones Lucide linha 1.5–1.75, 20–24 px, rótulos quando ambíguos. Sem misturar estilos.
- Animações 120–220ms discretas, respeitar prefers-reduced-motion, sem scroll jank ou animação obrigatória. Evitar backdrop-filter excessivo em listas.

## Marca
Nome symgo. em minúsculas, fonte fina, ponto menta. Símbolo de loops/infinito entrelaçados, movimento/continuidade, azul–menta, conceito selecionado pelo proprietário. Não usar outro S ou seta como marca final. Asset de apresentação escolhido ainda precisa ser fornecido/recuperado e finalizado em SVG/PNG com transparência, versões horizontal, símbolo, monochrome, dark, ícones PWA maskable e tamanhos de lojas. Não redesenhar nem gerar imagem sem autorização (proibição vigente). Usar texto provisório explícito até haver asset aprovado.

## Componentes reutilizáveis (planejados)
AppShell, PageHeader, FloatingBottomNav (Início, Agenda, +, Evolução, Mais), QuickActions, BrandMark, HeroMetricCard, GlassPanel, MetricTile, SectionHeader, ListRow, StatusBadge, ProgressBar, EmptyState, ErrorState, Skeleton, Sheet/Dialog, Field, Button, ConfirmAction, FilterTabs, DateStrip, TimeSlotGrid, CurrencyInput, ChartCard, Heatmap, LoyaltyCard, ConnectBlock, PublicProfileHeader, AvailabilityCard, FileUpload. Reaproveitar primitives Radix/shadcn já existentes; não duplicar.
Layout: navegação inferior midnight flutuante com 12–16px margem, safe-area iOS e padding inferior no scroll; botão central circular gradiente. Telas públicas têm estrutura de bio/blocos, não navegação merchant. Formulários longos em etapas ou sheet conforme contexto; retorno preserva estado/scroll. Desktop: largura adequada, não esticar cards mobile indefinidamente.
Home: saudação/foto, empresa, logo/notifications, receita mensal com formas orgânicas e glass dados dia, atalhos, Ativar hoje, métricas, visitas e meta. Agenda: faixa de dias, cards/resumo e lista por horário. Evolução: gráfico circular e indicadores, heatmap, rankings. Connect: capa/foto e logo empresa, nome/bio, CTA dominante de agendamento, grid/lista de ações configuráveis, horário disponível, ofertas, portfolio, contato, powered by symgo discreto. Tema do estabelecimento customiza cores públicas via tokens validados; não altera painel merchant.
Aceite visual: comparação com protótipos aprovados, 320/375/390/430px e desktop, texto ampliado, teclado, leitor de tela, estados de loading/vazio/erro, performance em celular simples. Não aprovar somente screenshot. Não gerar imagens no chat nem chamar Lovable.

## Implementação inicial D005
Tokens OKLCH em src/styles.css e CSS compartilhado para shell/nav. Muted foreground interno #56646E escolhido para contraste em fundo claro; variações dark sem alteração do conceito de marca, validar AA. Componentes BrandMark (texto provisório), AppShell, FloatingBottomNav, MetricTile e FeedbackState em src/components/shared. Button existente com alvos 44px (lg 48px), sem nova biblioteca. Rota / usa componentes em prévia de desenvolvimento sem dados reais. Ainda pendentes arte final, revisão visual em aparelho, componentes específicos de domínio e rotas definitivas.
