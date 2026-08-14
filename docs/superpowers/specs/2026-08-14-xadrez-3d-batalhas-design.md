# Xadrez 3D com batalhas animadas — design

**Data:** 2026-08-14
**Status:** aprovado, pronto para virar plano de implementação

## Objetivo

Um jogo de xadrez jogável no navegador com peças 3D no formato clássico (Staunton) que se animam, e uma animação de batalha a cada captura. A batalha é o coração do projeto; o resto existe para sustentá-la.

## Decisões fechadas

| Decisão | Escolha | Motivo |
|---|---|---|
| Plataforma | Web — TypeScript + Vite + Three.js puro | ciclo de iteração curto, resultado compartilhável por link; o gargalo do projeto é conteúdo, não performance |
| UI framework | nenhum (HTML/CSS sobre o canvas) | as batalhas são imperativas e temporais; um reconciliador declarativo (R3F) atrapalha mais do que ajuda |
| Regras | `chess.js` atrás de interface própria | tempo vai para o 3D, não para caçar bug de en passant |
| Estética | peças Staunton animadas, não personagens | sólidos de revolução geráveis por código; animação por transformação, não rig humanoide |
| Modelos | gerados por código (`LatheGeometry`) | zero pipeline de asset; a silhueta vira parâmetro editável com hot reload |
| Adversário | hot-seat na v1; Stockfish WASM depois | permite testar toda a mecânica e as batalhas sem depender de IA |
| Animação | timeline própria (~150 linhas) | precisa de `skip`, velocidade ajustável e callback no frame do impacto |
| Batalhas | genéricas por atacante na v1; par-a-par depois | arquitetura de fallback torna a v2 aditiva, não uma reescrita |
| Testes | Vitest sobre `rules/` e `director/` | as duas camadas são puras e testáveis sem renderizar |

Fora de escopo na v1: multiplayer online, desfazer lance, estilhaçamento em fragmentos, IA.

## Arquitetura

Três camadas com fronteiras duras. Regra verificável: **`rules/` e `director/` não importam `three`.**

### 1. Regras (`src/rules/`)

Envolve `chess.js` numa interface própria. Recebe um lance, devolve o novo estado **e uma lista de eventos**:

```
GameEvent =
  | Moved     { piece, from, to }
  | Captured  { attacker, attackerType, defender, defenderType, square }
  | Castled   { side, kingFrom, kingTo, rookFrom, rookTo }
  | Promoted  { square, from, to }
  | Check     { color, mate: boolean }
```

O evento `Captured` carrega tipo do atacante e do defensor — é o que o registro de batalhas consulta.

### 2. Diretor (`src/director/`)

Consome eventos e produz timelines. Não manipula `Object3D`: opera sobre uma interface `PieceHandle` (posição, rotação, escala, visibilidade) que a cena implementa. Isso deixa as batalhas testáveis sem renderizar nada.

**Timeline:** trilhas de keyframes (alvo, propriedade, valor, easing), compostas por `sequence`, `parallel` e `wait`, mais callbacks temporais. Expõe `update(dt)`, `skip()` e `speed`.

### 3. Cena (`src/scene/`)

Three.js burro. Recebe transformações e desenha. Nunca decide regra, nunca sabe o que é xeque.

### Trava de consistência

O motor de regras aplica o lance **imediatamente** — ele é a fonte de verdade. A animação é representação retroativa de algo que já aconteceu. Daí:

- `skip()` faz `seek(fim)` e dispara **todos** os callbacks pendentes; pular a animação nunca deixa uma peça capturada viva na cena.
- Ao fim de cada timeline, `reconcile()` compara a cena com o estado lógico e **lança erro se divergirem**.

Divergência entre estado lógico e visual é o bug clássico desse tipo de jogo, e é silencioso. Falhar alto é deliberado.

Input fica trancado enquanto uma timeline roda. Clique durante a batalha pula para o fim.

## Peças: geometria procedural

Cada tipo é definido por um perfil 2D (array de pontos XY) revolucionado por `LatheGeometry`. Os perfis vivem num único arquivo de dados. Detalhes que não são sólidos de revolução entram como geometria extra fundida (`mergeGeometries`).

| Peça | Revolução | Detalhe fundido |
|---|---|---|
| Peão | corpo inteiro | — |
| Torre | cilindro + base | 6 ameias (caixas em círculo) |
| Bispo | corpo + mitra | fenda (caixa fina rotacionada) |
| Rainha | corpo + colar | coroa de 8 pontas (cones em círculo) |
| Rei | corpo + colar | cruz (2 caixas) |
| Cavalo | só o pedestal | cabeça por `ExtrudeGeometry` da silhueta lateral, com bevel |

Alturas relativas fixas (rei 1.0 → peão 0.55). Dois materiais compartilhados (claro/escuro). 32 meshes comuns — `InstancedMesh` seria otimização inútil e impediria deformação individual.

**Pivô na base, não no centro.** Cada peça nasce dentro de um `Object3D` pai com origem no pé. Sem isso, toda inclinação parece flutuação.

## Vocabulário de animação

Sem esqueleto, a expressividade vem de três recursos, em ordem de retorno:

1. **Transform a partir do pivô da base** — inclinar, girar, investir, recuar, tombar.
2. **Squash & stretch** (escala não-uniforme) — comprimir antes do salto, esticar no ar. Lê como "vivo" sem geometria nova.
3. **Bend shader** (opcional, fase 3) — ~20 linhas de GLSL curvando o vértice em função da altura, para efeito de vergar/chicote. Só entra se 1+2 se mostrarem pobres na prática.

## Batalhas

### Estrutura de 4 tempos

Toda batalha, genérica ou coreografada, herda a mesma estrutura:

1. **Aproximação** — o atacante avança até a **borda** da casa do defensor.
2. **Antecipação** — recuo e squash do atacante; o defensor reage.
3. **Impacto** — callback: defensor removido, tremor de câmera, partículas, som.
4. **Assentamento** — o atacante desliza para o centro da casa e volta ao repouso.

Uma coreografia par-a-par **sobrescreve tempos individuais** em vez de escrever uma cena do zero. É isso que torna a fase 5 barata.

### Registro e resolução

Resolução em cascata: `(cavalo, rainha)` → `(cavalo, *)` → padrão. Cada entrada é uma função `(ctx: BattleContext) => Timeline`, não JSON: posições dependem de geometria em runtime (direção do ataque, borda da casa, altura das duas peças).

### As 6 genéricas por atacante

Cada uma vende o caráter da peça:

- **Peão** — investida curta e baixa, estocada. Modesta de propósito.
- **Torre** — avanço reto e pesado, esmagamento. Maior tremor de câmera do jogo.
- **Bispo** — deslize diagonal, giro rápido, corte limpo.
- **Cavalo** — o único que salta em arco por cima; aterrissa pisoteando.
- **Rainha** — aproximação flutuante, giro, aniquilação. A mais dramática.
- **Rei** — um passo lento, empurrão. Deliberadamente sem graça: é o contraste que faz as outras brilharem.

**Derrota (v1):** tombar a partir do pivô da base + esmaecer. Estilhaçamento em fragmentos fica para depois — exige geometria fraturada e não vale antes do jogo estar de pé.

Duração alvo: 1,2–1,8s no modo cinematográfico.

### Intensidade (obrigatório na v1)

Seletor de três posições: **cinematográfica** (com push-in de câmera) / **rápida** (sem câmera, ~0,5s) / **desligada**. Battle Chess (1988) envelheceu mal exatamente por não ter isso: na vigésima captura, a animação que encantava vira pedágio.

## Tabuleiro, câmera, interação

- **Tabuleiro:** 64 meshes individuais (não uma textura única) — permite destacar casa a casa via material emissivo, que é o feedback de lances legais. Moldura com coordenadas a–h / 1–8.
- **Câmera:** orbital com limites (nunca abaixo do horizonte), zoom, e **giro de 180° animado a cada turno** — inegociável no hot-seat.
- **Luz:** direcional com sombra suave + hemisférica de preenchimento. A sombra é o que ancora as peças no tabuleiro.
- **Interação:** raycast do mouse; clica na peça → o motor devolve os lances legais e as casas acendem; clica no destino → executa.
- **UI (HTML sobre o canvas):** vez atual, aviso de xeque, lista de lances em SAN, peças capturadas, diálogo de promoção, seletor de intensidade.

## Estrutura de arquivos

```
src/
  rules/          camada pura — sem three
    engine.ts        interface GameEngine + impl sobre chess.js
    events.ts        tipos de GameEvent
    types.ts         Square, PieceType, Color, Move
  director/       camada pura — sem three
    timeline.ts      Track, Timeline, sequence/parallel/wait, skip, speed
    easing.ts
    director.ts      fila de eventos → timelines
    moves.ts         movimento simples, roque, promoção
    handle.ts        interface PieceHandle
    battles/
      beats.ts       os 4 tempos + helpers
      registry.ts    resolução em cascata
      generic/       pawn|rook|bishop|knight|queen|king.ts
      choreographed/ vazio na v1
      defeats.ts
  scene/          camada three.js
    pieces/
      profiles.ts    perfis 2D de revolução
      build.ts       lathe + merge + detalhes
      knight.ts      extrusão da cabeça
    board.ts
    lighting.ts
    camera.ts        orbital + giro de turno
    picking.ts       raycast
    effects.ts       tremor de câmera, partículas
    scene.ts         raiz + reconcile()
  ui/
    hud.ts  movelist.ts  promotion.ts  settings.ts
  app.ts          composition root: liga as três camadas + loop de render
tests/
```

## Testes

- **`rules/`** — legalidade; casos de canto (en passant, roque através de casa atacada, afogamento, tríplice repetição, 50 lances); e principalmente **quais eventos cada lance emite**.
- **`director/`** — com `PieceHandle` falso: toda timeline tem duração > 0, contém o callback de impacto, e `skip()` executa **todos** os callbacks pendentes. Esse teste protege a trava de consistência.
- **`scene/`** — sem teste automatizado; é visual. `reconcile()` é a rede em runtime.

## Fases

Cada fase termina jogável ou verificável.

| Fase | Entrega | Critério de pronto |
|---|---|---|
| 0 | Andaime + tabuleiro + 32 peças geradas + câmera | as 6 formas são reconhecíveis à primeira vista |
| 1 | Jogo completo hot-seat, captura instantânea | partida até xeque-mate, com roque, en passant e promoção |
| 2 | Batalhas genéricas + intensidade + efeitos | cada uma das 6 lê como a peça que é |
| 3 | Polimento: som, materiais, seleção/hover, bend shader | — |
| 4 | Stockfish WASM em Web Worker, níveis de força | — |
| 5 | Coreografias par-a-par, incrementais | começando pelos pares mais expressivos |

Fases 0–2 são o projeto. 3–5 são extensões que a arquitetura já acomoda.

## Riscos

- **O cavalo.** É a única peça que não sai de revolução e a única com salto em arco. Se a extrusão da silhueta ficar ruim, a fase 0 não passa no critério. Mitigação: atacá-lo primeiro entre as peças, não por último.
- **Volume de trabalho na fase 2.** Seis ataques distintos e convincentes é mais trabalho do que parece — é animação, não código. Mitigação: os 4 tempos com helpers compartilhados; a primeira genérica define o padrão e as outras cinco são variações.
- **Repetição.** Mesmo com o seletor de intensidade, capturas frequentes cansam. Mitigação já embutida: modo rápido, clique para pular, e variação de timing por instância.
