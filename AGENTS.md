# Contrato obrigatório de engenharia — Symgo

Leia primeiro docs/START-HERE.md, docs/PRODUCT.md, docs/SCREEN-MAP.md, docs/DESIGN-SYSTEM.md, docs/ARCHITECTURE.md, docs/SECURITY.md, docs/ROADMAP.md docs/PWA.md, docs/ONBOARDING.md, docs/BASELINE-AUDIT.md e o final de docs/DECISIONS.md. GitHub é a fonte oficial; não invente estado a partir de conversas antigas.

## Restrições do proprietário (15/12/2026)
- ZERO créditos Lovable, em qualquer momento. Não invocar ferramentas, comandos, prompts, agentes, APIs ou ações do Lovable. Não gerar imagens no chat. Não acionar automações que consumam créditos. O vínculo existente com GitHub é apenas contexto; não usar a plataforma como ambiente de execução de engenharia.
- Desenvolver diretamente no GitHub e no Supabase externo autorizado. A restrição antiga do template sobre migrations geridas pelo Lovable não se aplica ao banco externo da Symgo.
- Trabalhar na branch lab/foundation até decisão registrada de mudança. Não fazer merge/push para main, publicar, alterar domínio ou reescrever histórico sem autorização. Não editar arquivos gerados manualmente; regenerar com ferramenta apropriada.
- Não alterar o projeto Supabase errado; conferir referência e ambiente antes de cada operação. Sem segredos em commits, logs, documentos ou chat. Não usar dados pessoais reais em testes.
- Frontend e backend por fatias verticais completas; segurança desde o início. Mobile-first PWA com futura distribuição iOS/Android.
- Código legível, modular, tipado, reutilizável e refatorado; evitar abstrações prematuras e duplicação. Regras de domínio fora das telas. Testes de regressão antes de refatorações arriscadas. Não instalar dependências sem justificar, fixar versões/lockfile.
- Não declarar execução, testes ou progresso sem evidência. Não afirmar que uma feature demonstrativa está funcionando comercialmente.
- Ao terminar cada entrega: atualizar ROADMAP e DECISIONS (data, branch, mudanças, testes efetivamente executados, resultados, riscos, pendências e próximo passo). Commits pequenos e descritivos. Se faltar ferramenta, registrar limitação.
- Escopo novo ou mudança de visual aprovado requer decisão explícita. Preservar UI aprovada; não inventar logo final. Acessibilidade, privacidade, performance e tratamento de erros são parte do aceite.
- Proibido expor service_role, segredos, dados de consumidores, rotas administrativas privilegiadas ou caches autenticados em público. Repositório público não deve conter material sensível; recomendar privacidade ao proprietário.

## Definição de pronto
Implementação + dados reais + autorização no servidor/banco + validações + estados de loading/vazio/erro + testes pertinentes + documentação + revisão de regressões. Se testes não puderem ser executados, etapa permanece não concluída.

## Histórico do template
O projeto foi inicializado pelo Lovable. Não reescrever histórico nem editar arquivos gerados à mão. A sincronização da main pode afetar a versão publicada, portanto mantenha trabalho isolado. As regras originais do template são recuperáveis no histórico; prevalece este contrato autorizado pelo proprietário para a engenharia independente.

## PWA e ativação
Aplicar política de cache de docs/PWA.md: servidor fonte de verdade, memória para consultas privadas, persistência somente para conteúdo público e preferências não sensíveis. Não guardar dados privados no service worker nem confirmar operações críticas offline. Explorar APIs nativas com feature detection e fallback; push opt-in e sem PII. Seguir onboarding retomável em docs/ONBOARDING.md. Não marcar fundação pronta sem instalação reproduzível, build, typecheck, lint, testes e smoke em ambiente independente; ler BASELINE-AUDIT.md.
