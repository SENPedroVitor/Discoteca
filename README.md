# Discoteca 💿

Jogo pessoal de foco inspirado no método Pomodoro, com todo o visual em pixel art:
uma casa antiga, luz amarela, um toca-discos visto de frente em três quartos e uma estante de
madeira esperando encher. A tela do pomodoro é só o toca-discos; a estante só
aparece depois que a sessão termina.

Quando você inicia uma sessão de foco, um disco começa a girar no toca-discos e a
música toca enquanto você trabalha. **Cada faixa que tocar até o fim durante a
sessão vira um disco na sua coleção** — com o tempo, a estante vai enchendo com
as músicas que você ouviu enquanto estudava ou trabalhava.

## Como jogar

1. **Adicione faixas à caixa** — cole o link de uma playlist ou música do
   **YouTube Music** no botão Caixa e ela importa nome, artista e capa de cada
   faixa automaticamente (toca pelo player oficial do YouTube, sem baixar nada).
   Ou adicione manualmente: nome do disco, artista, arquivo de áudio
   (MP3/OGG/WAV) e a capa original. Sem capa? Uma capa pixel art é gerada pra você.
   Já vem com 3 faixas demo lo-fi geradas no navegador pra primeira sessão.
2. **Escolha a duração** (25, 50, 90 min ou outro valor) e inicie a sessão.
3. As faixas da caixa tocam em sequência no toca-discos. **Terminou de tocar
   durante a sessão = disco conquistado** e vai pra estante com a data.
   Sessão de **25 minutos ou mais rende disco de vinil**; sessão mais curta
   rende **CD** (o aparelho vira CD player e a caixinha de acrílico vai pra
   estante do lado dos vinis).
4. Pular uma faixa devolve ela pra caixa sem coletar. Pausar pausa a música e o
   relógio juntos.
5. Fora da sessão, ouvir é livre (clique em ▶ na caixa ou num disco da estante) —
   mas só conta pra coleção o que toca até o fim focando.
6. **Diário da sessão:** ao terminar, anote o que você ouviu — cole o link da
   playlist do YouTube Music ou escreva as músicas, uma por linha
   (`Artista - Música`). Salvar sincroniza tudo com a estante automaticamente.
   O botão **Diário** no topo guarda o histórico de sessões.

A estante, os minutos de foco e as sessões ficam salvos no seu navegador
(IndexedDB). Nada sai do seu computador — os áudios que você adiciona também não.

## Como rodar

Site estático, sem build e sem dependências:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## Estrutura

```
index.html
styles/discoteca.css   visual pixel art (Press Start 2P + VT323)
scripts/discoteca.js   IndexedDB, player, sessões Pomodoro e animação
scripts/discoteca-art.js   sprites, mesa de escuta e capas geradas
```

O palco usa uma grade nativa de 320×200 pixels. A mesa em três quartos, os alto-falantes e
o aparelho são desenhados uma vez por formato. O rótulo, a agulha e os indicadores
acompanham a reprodução. Somente novas faixas sem imagem recebem uma capa gerada;
capas originais e discos já salvos no navegador são preservados.

O tampo é contínuo, com as caixas separadas da vitrola e uma parede lisa ao fundo.
A revisão da cena e da animação em ¾ foi feita por **Quarta-feira**.
