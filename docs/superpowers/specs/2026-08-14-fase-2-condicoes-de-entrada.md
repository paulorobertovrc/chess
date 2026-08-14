# Fase 2 — condições de entrada

**Data:** 2026-08-14
**Status:** insumo para o brainstorming da Fase 2; não é desenho fechado

Este documento existe porque as constatações abaixo saíram das revisões das Fases 0 e 1 e não estão no código nem nos planos. Sem elas registradas, a Fase 2 começaria repetindo a análise.

**Leia junto:** a [spec de design](2026-08-14-xadrez-3d-batalhas-design.md) é a autoridade sobre o que a Fase 2 entrega. Aqui só estão as restrições que o desenho encontra ao chegar.

## Estado do projeto

Fases 0 e 1 concluídas e mergeadas em `main`. O jogo é uma partida completa hot-seat: regras sobre `chess.js`, seleção por clique, lances legais destacados, captura **instantânea**, roque, en passant, promoção com diálogo, HUD e reconciliação da cena contra o motor a cada lance. 138 testes, typecheck e build limpos.

A fronteira arquitetural está de pé e vigiada: `tests/architecture.test.ts` falha se `src/rules/` ou `src/director/` importarem `three`.

## As duas dívidas que condicionam o desenho

Estas não são bugs — são decisões da Fase 1 que a Fase 2 encontra pela frente. Ambas precisam de resposta **antes** de o plano ser escrito, porque mudam a arquitetura, não a implementação.

### 1. O registro mistura índice lógico com estado visual

`place()`, em `src/scene/pieces/registry.ts`, escreve `root.position` direto ao mover uma peça. Hoje isso é coerente: o lance é instantâneo, e "estar em e4" e "estar desenhada em e4" são a mesma coisa.

Na Fase 2 deixam de ser. Um diretor que interpola a posição ao longo de uma timeline vai brigar com um registro que já teleportou a peça para o destino. As saídas aparentes:

- **separar commit lógico de estado visual** — o registro mantém o índice, e a posição do objeto passa a ser responsabilidade do diretor;
- **aplicar os eventos só ao fim da timeline** — mais simples, mas atrasa a fonte de verdade da cena e conflita com o princípio de que o motor aplica o lance imediatamente;
- **manter como está e deixar o diretor sobrescrever** — o que provavelmente reintroduz a divergência que o `reconcile` existe para pegar.

A escolha aqui decide onde `applyEvents` (`src/scene/apply.ts`) morre e o que nasce no lugar dele.

### 2. Os destaques só apagam quando o lance termina

`clearSelection()` roda ao fim de `execute()`, em `src/game.ts`. Com lance instantâneo isso é invisível. Com uma batalha de 1,2 a 1,8 segundos, as casas ficam acesas durante a animação inteira — inclusive a casa de captura em vermelho embaixo da peça que está sendo destruída.

Decidir se os destaques apagam no início da timeline, num tempo específico dela, ou seguem outra regra.

## Dívida técnica menor, herdada e ainda aberta

Registrada nas revisões, deliberadamente adiada. A Fase 2 pode resolver as três primeiras de graça, porque mexe justamente nessa região:

- **`formatCaptured` mente sobre promoção** (`src/ui/format.ts`): deduz capturas comparando a posição atual com a inicial, sem histórico, então um peão promovido aparece como "peão capturado". O conserto certo é o motor acumular as capturas reais — ele já as conhece, pelos eventos `captured`.
- **O HUD lê da cena, não do motor** (`src/main.ts`): `refreshHud` usa `registry.placement()`. Funciona porque o `reconcile` garante equivalência, mas é a UI consumindo a fonte errada, contra a restrição global do projeto. Sai junto com o item acima.
- **Não há evento de fim de partida** na união `GameEvent`. A Fase 2 não tem gancho para coreografia de mate. Acrescentar é aditivo e não quebra nada — foi adiado só por não ter consumidor até agora.
- **`parseFenPlacement` não valida a soma de colunas** de cada fileira (`src/rules/fen.ts`): uma fileira só de dígitos como `"63"` passa em silêncio. Irrelevante enquanto o único produtor de FEN for o `chess.js`; vira problema se salvar/carregar partida entrar em escopo.
- **A trava de arquitetura é mais furada do que parece** (`tests/architecture.test.ts`): o regex pega `from 'three'`, mas não `import('three')` nem importação transitiva.
- **Ponto estético:** a função interna `require` em `registry.ts` sombreia o nome do `require` do CommonJS.

## O que a Fase 2 precisa decidir antes de virar plano

1. Onde mora o estado visual das peças, dado o item 1 acima.
2. Como a timeline recebe e devolve controle: quem chama `update(dt)`, e como o `skip()` garante que todos os callbacks pendentes rodem.
3. Em que momento o `reconcile` roda quando o lance dura segundos.
4. Como os destaques convivem com a animação.
5. Se o seletor de intensidade (*cinematográfica* / *rápida* / *desligada*) entra já na primeira batalha ou depois — a spec o trata como obrigatório na v1 da fase.
