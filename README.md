# chess

Jogo de xadrez 3D no navegador, com peças no formato clássico Staunton **geradas por código** — sem nenhum modelo baixado — e uma animação de batalha a cada captura.

> **Estado atual:** jogável. Partida completa hot-seat, com todas as regras do xadrez. As batalhas animadas — o coração do projeto — são a Fase 2. Veja o [roteiro](#roteiro).

## O conceito

Cada peça se move, inclina e reage como um objeto vivo, mas nunca deixa de ser uma peça de xadrez — nada de personagens humanoides. Quando uma peça captura outra, a cena não corta: o atacante avança até a borda da casa, ameaça, golpeia, e só então ocupa o lugar. Cada tipo de peça ataca do seu jeito — a torre esmaga, o cavalo salta por cima, o rei dá um único passo deliberadamente sem graça.

A decisão de projeto que sustenta isso: **as batalhas são dados, não código espalhado**. Um registro resolve `(atacante, defensor)` em cascata — coreografia específica do par, senão a genérica do atacante, senão o padrão. Acrescentar uma cena nova é acrescentar uma entrada, não refatorar.

## Arquitetura

Três camadas com fronteiras duras:

| Camada | Diretório | Responsabilidade | Conhece `three`? |
|---|---|---|---|
| **Regras** | `src/rules/` | Estado do jogo e legalidade dos lances. Emite eventos (`Moved`, `Captured`, `Castled`, `Promoted`, `Check`). | **Não** |
| **Diretor** | `src/director/` | Traduz eventos em *timelines* de animação. Resolve qual batalha tocar. | **Não** |
| **Cena** | `src/scene/` | Three.js. Recebe transformações e desenha. Nunca decide regra. | Sim |

A fronteira não é convenção: [`tests/architecture.test.ts`](tests/architecture.test.ts) varre `src/rules/` e `src/director/` e **falha** se qualquer arquivo importar `three`. Ela existe para que as batalhas sejam testáveis sem renderizar nada — dá para afirmar "no instante 0,6 s o defensor está invisível" num teste headless.

### Consistência entre lógica e visual

O motor de regras aplica o lance **imediatamente** — ele é a fonte de verdade. A animação é uma representação *retroativa* de algo que já aconteceu. Daí:

- pular a animação (`skip()`) dispara todos os *callbacks* pendentes, então nunca sobra peça capturada viva na cena;
- ao fim de cada timeline, um `reconcile()` compara cena e estado lógico e **lança erro** se divergirem.

Divergência entre estado lógico e visual é o bug clássico deste tipo de jogo, e é silencioso. Falhar alto é deliberado.

## Peças geradas por código

Não há arquivos `.glb` neste repositório. Cinco das seis peças são **sólidos de revolução**: um perfil 2D (array de pontos `[raio, altura]`) revolucionado por `LatheGeometry`. Os perfis são dados puros em [`profiles.ts`](src/scene/pieces/profiles.ts) — ajustar a silhueta de um bispo é editar coordenadas com *hot reload*, não reabrir o Blender.

Os detalhes que não são de revolução entram como geometria fundida via `mergeGeometries`:

| Peça | Revolução | Detalhe fundido |
|---|---|---|
| Peão | corpo inteiro | — |
| Torre | cilindro + base | 6 ameias em anel |
| Bispo | corpo + mitra | sulco anelar no próprio perfil |
| Rainha | corpo + colar | coroa de 8 pontas + orbe |
| Rei | corpo + colar | cruz |
| **Cavalo** | só o pedestal | cabeça por `ExtrudeGeometry` da silhueta lateral, com bisel |

O cavalo é a exceção honesta: silhueta 2D extrudada e girada 90° para o focinho apontar ao adversário. É assim que se estiliza um cavalo de xadrez sem virar projeto de modelagem.

Cada peça nasce dentro de um `Object3D` cujo **pivô fica na base**, não no centro do volume. É isso que permite inclinar, tombar e investir a partir do "pé" — sem esse pivô, toda animação parece que a peça flutua.

### Invariantes verificados por teste

- base em `y = 0` e altura final exata declarada em `PIECE_HEIGHTS`;
- raio máximo de 0,40 (acima disso peças vizinhas se tocam);
- todo ponto de perfil com `x > 0`, exigência documentada do `LatheGeometry`;
- perfil monotônico em altura.

### Convenção de coordenadas

1 casa = 1 unidade de mundo. Coluna `a`→`h` cresce em **+X**; fileira `1`→`8` cresce em **−Z**. Logo `a1 = (−3.5, 0, +3.5)` e `h8 = (+3.5, 0, −3.5)`. O topo do tabuleiro fica em `y = 0` e as peças assentam nele. As brancas jogam do lado **+Z**.

## Stack

| | |
|---|---|
| Linguagem | TypeScript (`strict`) |
| Render | [Three.js](https://threejs.org) |
| Build / dev server | [Vite](https://vite.dev) |
| Testes | [Vitest](https://vitest.dev), em ambiente Node — sem WebGL |
| Regras de xadrez | [chess.js](https://github.com/jhlywa/chess.js), atrás de interface própria |
| Adversário | [Stockfish](https://stockfishchess.org) em WebAssembly, num Web Worker *(Fase 4)* |

**Sem framework de UI.** As batalhas são imperativas e temporais — sequência, paralelo, pausa, *skip* — e um reconciliador declarativo atrapalharia mais do que ajudaria. A interface (relógio, lista de lances, promoção) é HTML/CSS sobre o canvas.

**Sem biblioteca de *tween*.** A timeline é própria, porque o projeto precisa de coisas que uma lib genérica obriga a contornar: pular a animação, ajustar a velocidade e disparar um *callback* exatamente no frame do impacto.

Geometria e materiais do Three.js funcionam sem contexto gráfico, então a suíte roda inteira no Node: os testes medem *bounding boxes* de geometria real, não *mocks*.

## Rodando

Requer **Node ≥ 20**.

```bash
npm install
npm run dev        # servidor de desenvolvimento
```

| Script | O que faz |
|---|---|
| `npm run dev` | Vite em modo desenvolvimento, com *hot reload* |
| `npm run build` | build de produção em `dist/` |
| `npm run preview` | serve o build de produção |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | suíte completa (Vitest) |
| `npm run test:watch` | Vitest em modo *watch* |

Clique numa peça para acender os lances legais dela — verde para lance comum, vermelho para captura — e clique no destino para mover. Arrastar orbita a câmera sem selecionar nada. A câmera gira sozinha para o lado de quem joga.

## Estrutura

```
src/
  rules/          camada pura — sem three
    types.ts         Square, PieceType, Color
    squares.ts       ALL_SQUARES, isSquare
  scene/          camada Three.js
    coords.ts        casa algébrica ↔ coordenada de mundo
    board.ts         64 casas, moldura, destaque por casa
    camera.ts        órbita com limites + giro de turno
    lighting.ts      direcional com sombra + preenchimento
    pieces/
      profiles.ts    perfis 2D e alturas — dados puros
      lathe.ts       revolução de um perfil
      build.ts       montagem: revolução + detalhes fundidos
      knight.ts      silhueta extrudada do cavalo
      factory.ts     material, pivô na base, posição inicial
  app.ts          renderer, cena raiz, loop de render, resize
  main.ts         composition root
tests/
docs/superpowers/  spec de design e planos de implementação
```

## Roteiro

| Fase | Entrega | Estado |
|---|---|---|
| 0 | Tabuleiro, peças geradas por código, câmera | **concluída** |
| 1 | Jogo completo *hot-seat*: regras, seleção, movimento | **concluída** |
| 2 | Batalhas genéricas por peça atacante, com seletor de intensidade | a seguir |
| 3 | Polimento: som, materiais, seleção/*hover* | planejada |
| 4 | Adversário por IA (Stockfish WASM) | planejada |
| 5 | Coreografias de batalha par a par | planejada |

O seletor de **intensidade** da Fase 2 — *cinematográfica* / *rápida* / *desligada* — não é um extra. Battle Chess (1988) envelheceu mal exatamente por não tê-lo: na vigésima captura, a animação que encantava vira pedágio.

## Documentação de projeto

- [Spec de design](docs/superpowers/specs/2026-08-14-xadrez-3d-batalhas-design.md) — decisões, alternativas descartadas e riscos.
- [Condições de entrada da Fase 2](docs/superpowers/specs/2026-08-14-fase-2-condicoes-de-entrada.md) — o que o desenho das batalhas encontra pela frente, e a dívida técnica em aberto.
- [Plano da Fase 0](docs/superpowers/plans/2026-08-14-fase-0-tabuleiro-e-pecas.md) — tabuleiro, peças e câmera, tarefa a tarefa.
- [Plano da Fase 1](docs/superpowers/plans/2026-08-14-fase-1-regras-e-interacao.md) — regras, seleção e movimento, tarefa a tarefa.

## Licença

[MIT](LICENSE).
