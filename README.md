# Symgo
Gestão que gera crescimento. SaaS mobile-first para estabelecimentos, inicialmente lava-jatos e estética automotiva.

## Comece aqui
Leia [AGENTS.md](AGENTS.md) e [docs/START-HERE.md](docs/START-HERE.md). Consulte [produto](docs/PRODUCT.md), [mapa de telas](docs/SCREEN-MAP.md), [design system](docs/DESIGN-SYSTEM.md), [arquitetura](docs/ARCHITECTURE.md), [segurança](docs/SECURITY.md), [roadmap](docs/ROADMAP.md) e [decisões](docs/DECISIONS.md).

Documentos adicionais: [PWA e cache](docs/PWA.md), [onboarding](docs/ONBOARDING.md), [auditoria inicial](docs/BASELINE-AUDIT.md).

## Desenvolvimento
Branch main. Template inicial React/TypeScript/TanStack Start, Tailwind, Vitest e bun.lock. Instalação reproduzível proposta: bun install --frozen-lockfile; bun run dev; bun run lint; bun run test; bun run build. Confirmar runtime compatível antes de executar. Executar também bunx tsc --noEmit após instalação das dependências. Build/lint/typecheck/teste ainda não validados; ver auditoria inicial. Integração Supabase externa pendente. Não incluir credenciais ou dados reais no repo.

## Restrições
Zero créditos Lovable, sem agentes ou geração de imagens no chat. Desenvolvimento direto na main autorizado; publicação direta gratuita somente após validação, sem agente. GitHub e Supabase externo são fontes de trabalho. A interface comercial ainda não está implementada; consultar roadmap para status real.
