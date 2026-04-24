# Voice AI Para Pratica de Idiomas

Este repositório tem dois protótipos simples para demonstrar a mesma ideia de produto: ajudar estudantes iniciantes a destravar a fala em um novo idioma com apoio de IA.

O problema atacado é direto:

- o aluno entende parte do idioma, mas trava para falar
- existe medo de errar em público e ser julgado
- falta correção individualizada de pronúncia e clareza
- isso gera ansiedade, bloqueio conversacional e desistência precoce

Os dois projetos abaixo atacam esse problema em níveis diferentes de complexidade.

## Estrutura

```text
demo-local/
demo-openai/
demo-webcam-math/
README.md
```

## 1. `demo-local`

### O que é

`demo-local` é a versão mais simples possível, no estilo "hello world".

Ela roda só no navegador e não usa backend nem API externa. O aluno escolhe um cenário, ouve uma frase modelo, fala no microfone e recebe um feedback básico comparando o que foi reconhecido com a frase esperada.

### Como funciona

Fluxo:

1. o navegador exibe uma frase de treino
2. a própria página lê essa frase usando síntese de voz local
3. o aluno fala no microfone
4. o navegador usa `SpeechRecognition` para transformar a fala em texto
5. o JavaScript compara a frase falada com a frase alvo
6. a interface mostra um score simples e um feedback textual

### Tecnologias

- HTML
- CSS
- JavaScript puro
- `SpeechRecognition` / `webkitSpeechRecognition`
- `speechSynthesis`

### Limitações

- depende do suporte do navegador
- não faz análise fonética real
- a correção é heurística e superficial
- não mantém uma conversa de verdade

### Como rodar

Entre na pasta e suba um servidor simples:

```powershell
cd demo-local
python -m http.server 8000
```

Depois abra:

```text
http://localhost:8000
```

### Arquivos principais

- [demo-local/index.html](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-local/index.html>)
- [demo-local/app.js](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-local/app.js>)
- [demo-local/styles.css](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-local/styles.css>)

## 2. `demo-openai`

### O que é

`demo-openai` é uma versão mais completa com backend Node.js e integração com a API da OpenAI.

Ela simula uma conversa guiada. O aluno fala, a IA responde como personagem do cenário, corrige de forma breve, sugere a próxima fala e ainda pode responder com voz.

### Como funciona

Fluxo:

1. o usuário escolhe um cenário e inicia a conversa
2. o backend abre um turno inicial com a OpenAI
3. a IA responde como personagem do cenário
4. o front mostra:
   - a fala do personagem
   - a tradução opcional
   - a correção imediata
   - o próximo assunto
   - a sugestão da próxima frase do aluno
5. o aluno grava áudio no navegador
6. o áudio é enviado para o backend
7. o backend usa transcrição de áudio da OpenAI
8. o backend manda a transcrição para um modelo de texto da OpenAI, mantendo contexto com `previous_response_id`
9. a IA continua a conversa, corrige e sugere o próximo turno
10. o backend também gera áudio da resposta do personagem com TTS
11. o front toca a resposta e permite mostrar a tradução

### Tecnologias

- Node.js
- Express
- Multer
- OpenAI SDK
- HTML
- CSS
- JavaScript puro
- `MediaRecorder`

### Recursos principais

- conversa guiada por cenário
- manutenção de contexto entre turnos
- transcrição de fala
- resposta do personagem em inglês
- correção curta em português
- sugestão da próxima fala do aluno
- tradução opcional da resposta do personagem
- voz gerada por IA

### Modelos usados

Por padrão:

- texto: `gpt-5`
- transcrição: `gpt-4o-mini-transcribe`
- voz: `gpt-4o-mini-tts`

Esses valores podem ser trocados no `.env`.

### Configuração

Entre na pasta:

```powershell
cd demo-openai
```

Instale as dependências:

```powershell
npm install
```

Crie um arquivo `.env` com base no `.env.example`.

Exemplo:

```env
OPENAI_API_KEY=sua_chave_aqui
PORT=3001
OPENAI_TEXT_MODEL=gpt-5
OPENAI_TRANSCRIBE_MODEL=gpt-4o-mini-transcribe
OPENAI_TTS_MODEL=gpt-4o-mini-tts
OPENAI_TTS_VOICE=coral
```

Suba o servidor:

```powershell
npm start
```

Abra:

```text
http://localhost:3001
```

### Arquivos principais

- [demo-openai/server.js](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-openai/server.js>)
- [demo-openai/public/index.html](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-openai/public/index.html>)
- [demo-openai/public/app.js](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-openai/public/app.js>)
- [demo-openai/public/styles.css](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-openai/public/styles.css>)
- [demo-openai/.env.example](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-openai/.env.example>)

## Diferença entre os dois

### `demo-local`

- mais simples
- sem custo de API
- bom para apresentar a ideia inicial
- pouca inteligência real

### `demo-openai`

- mais próximo de um produto real
- usa voz, transcrição e conversa contextual
- exige chave da OpenAI
- tem custo por uso de API

## Quando usar cada um

Use `demo-local` quando:

- você quer uma prova de conceito imediata
- precisa de algo leve para demonstrar em poucos minutos
- quer evitar backend

Use `demo-openai` quando:

- você quer mostrar a evolução da ideia
- precisa de conversa contínua
- quer feedback mais convincente
- quer demonstrar uso real de IA generativa de voz

## 3. `demo-webcam-math`

### O que é

`demo-webcam-math` é um protótipo visual com webcam para ensinar multiplicação a partir de objetos reais sobre a mesa.

Em vez de pedir que a criança decore a tabuada como símbolo abstrato, o sistema tenta mostrar a multiplicação como organização visível de quantidades: linhas, colunas e grupos de objetos.

### Como funciona

Fluxo:

1. a câmera do dispositivo é ligada
2. a criança coloca objetos da mesma cor sobre a mesa
3. o usuário clica em um desses objetos para selecionar a cor alvo
4. o sistema analisa a imagem da webcam
5. ele procura regiões com cor parecida
6. cada região grande o bastante vira um objeto contado
7. os centros desses objetos são agrupados em linhas
8. o app sugere uma leitura de multiplicação no formato `linhas x colunas = total`

### Tecnologias

- HTML
- CSS
- JavaScript puro
- `getUserMedia`
- `canvas`
- segmentação simples por cor
- contagem por agrupamento de pixels

### Observação importante

Este é um MVP didático, não um detector robusto de objetos. Ele funciona melhor quando:

- os objetos têm a mesma cor
- o fundo é bem diferente da cor dos objetos
- as peças estão minimamente separadas
- existe boa iluminação

### Como rodar

Entre na pasta e suba um servidor simples:

```powershell
cd demo-webcam-math
python -m http.server 8010
```

Depois abra:

```text
http://localhost:8010
```

### Como testar bem

Uma configuração simples:

- use tampinhas verdes ou vermelhas
- coloque sobre uma mesa branca ou escura sem estampas
- organize em linhas, por exemplo 3 linhas com 4 tampinhas
- clique em uma tampinha
- clique em `Analisar cena`

O app vai tentar mostrar algo como:

```text
3 x 4 = 12
```

### Arquivos principais

- [demo-webcam-math/index.html](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-webcam-math/index.html>)
- [demo-webcam-math/app.js](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-webcam-math/app.js>)
- [demo-webcam-math/styles.css](</c:/Users/brito/OneDrive/Área de Trabalho/tec/demo-webcam-math/styles.css>)

## Próximos passos possíveis

- destacar palavras divergentes entre frase sugerida e transcrição
- criar histórico de sessões por aluno
- adicionar avaliação mais explícita de pronúncia
- integrar Realtime API para reduzir latência
- personalizar dificuldade por nível do estudante
- salvar métricas de progresso
- trocar a segmentação simples do `demo-webcam-math` por um detector real de objetos

## Observação de segurança

Não publique sua `OPENAI_API_KEY` no repositório nem em prints. Use `.env` local e rotacione imediatamente qualquer chave exposta.
