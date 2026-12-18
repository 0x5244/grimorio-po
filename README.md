# Grimório PO

[**Abrir a aplicação**](https://grimorio-po.pages.dev/) · [Testar o servidor MCP](https://grimorio-po-mcp.vercel.app/) · [Grimório da UAb](https://elearning.uab.pt/mod/wiki/view.php?id=1414247)

Seis modos de estudo em português de Portugal para quem está a aprender Programação por Objetos. Este projeto independente adapta as interpelações do Grimório da Universidade Aberta. A aplicação é gratuita, dispensa conta própria e pode ser usada sem instalar plugins.

## O Grimório em 60 segundos

**Vinte para todos!** A Rita teve 20 e a turma inteira também. Consegues descobrir o erro no código?

[**Descarregar o vídeo com som**](https://raw.githubusercontent.com/0x5244/grimorio-po/main/docs/grimorio-po.mp4) (MP4, 9,5 MB)

<details>
<summary>Reproduzir aqui no navegador</summary>

Carrega em ▶ e depois no ícone do altifalante para ouvir a música.

https://github.com/user-attachments/assets/562620a3-7773-4728-9911-96944ddb8551

</details>

*Pré-visualização sem som. Toca na animação para descarregar o vídeo com música.*

[![Vinte para todos! Demonstração dos seis modos do Grimório PO a partir de uma lista de notas partilhada em Python.](docs/grimorio-po.gif)](https://raw.githubusercontent.com/0x5244/grimorio-po/main/docs/grimorio-po.mp4)

## Experimentar

Abre o [Sócrates Digital](https://grimorio-po.pages.dev/#socrates), escolhe **Usar exemplo** e lê a pergunta sobre o empréstimo de um livro. Escolhe o modelo e carrega em **Enviar**. Que situação poderia passar despercebida ao teste?

| Se queres… | Experimenta |
| --- | --- |
| Pôr à prova uma decisão do projeto | [Sócrates Digital](https://grimorio-po.pages.dev/#socrates) |
| Comparar o custo de agir ou adiar | [Analista Aristotélico-Estoico](https://grimorio-po.pages.dev/#analista) |
| Rever um programa procedimental com os critérios da atividade | [Tutor da AF2](https://grimorio-po.pages.dev/#af2) |
| Perceber um exemplo a partir do que já sabes de C | [Explicar Python](https://grimorio-po.pages.dev/#python) |
| Comparar duas implementações lado a lado | [Python e C](https://grimorio-po.pages.dev/#comparar) |
| Preparar um relato de utilização de IA para reveres | [Registar experiência](https://grimorio-po.pages.dev/#registo) |

## Onde decorre a conversa

- **Na página, com IA online.** A Cloudflare processa a mensagem e até três trocas anteriores. Gemma e Mistral partilham a quota do serviço. Evita dados pessoais e materiais confidenciais.
- **No dispositivo.** A primeira utilização do Qwen3 requer a transferência do modelo e de ficheiros auxiliares. Reserva cerca de 0,6 GB para a versão mais pequena ou 1,4 a 1,8 GB para a maior. O desempenho depende do navegador e da memória disponível.
- **Noutro assistente.** Usa **Só copiar** ou os atalhos para ChatGPT, Claude e Gemini. Revê o texto antes de o colares e enviares. Cada serviço tem condições próprias.

O rodapé inclui instruções para o [plugin do ChatGPT](web/Grimorio-PO-0.1.2.zip) e o [plugin do Claude](web/Grimorio-PO-Claude-0.1.2.zip). Cada ZIP inclui os seis guiões e pode ser importado nas contas que disponibilizem essa opção, sem configurar o MCP. As cópias importadas são independentes da aplicação.

Se já usas um cliente MCP, adiciona [o servidor remoto](https://grimorio-po-mcp.vercel.app/mcp) com o transporte **Streamable HTTP**, sem autenticação. O cliente pode chamar `listar_modos` e `obter_tutor` ou abrir um dos seis *prompts*. Só precisa de enviar o identificador do modo para obter o guião. A [página de teste](https://grimorio-po-mcp.vercel.app/) permite confirmar a ligação.

Os modelos podem errar. Confirma os resultados com o código, os testes e o enunciado em vigor. Os guiões não acompanham automaticamente a turma, não acedem ao Moodle e não incluem os documentos da AF2. A reflexão e a entrega são do estudante.

## Desenvolvimento local

Para visualizar a aplicação, basta Python 3. Para reconstruir e testar, usa Python 3.9 ou posterior, Node.js 24 e npm. Os scripts usam as bibliotecas padrão. Executa os comandos na raiz do repositório.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

Abre [a aplicação local](http://127.0.0.1:8000/). O servidor estático permite testar a interface, as cópias, os plugins e os modelos locais. Os modelos online estão limitados ao domínio de produção. Para verificar o Worker e o servidor MCP sem gastar quota, executa os testes com respostas simuladas.

```sh
npm run check
```

O comando compara os ficheiros gerados com as fontes, abre os dois ZIP e verifica os respetivos conteúdos. A seguir, executa os testes HTTP, MCP e do Worker. A versão do repositório pode incluir correções que ainda aguardam publicação. Para verificar os ficheiros de `web/` e `mcp/` contra os valores registados nesta revisão, usa `sha256sum -c SHA256SUMS` ou `shasum -a 256 -c SHA256SUMS`.

### Alterar os guiões

1. Edita o ficheiro `SKILL.md` correspondente em [plugins/skills](plugins/skills). Os dois plugins partilham estes ficheiros. Os manifestos estão em [plugin.json](plugins/plugin.json) e [claude.json](plugins/claude.json).
2. Se precisares de mudar a integração com a Cloudflare, edita [scripts/handler.mjs](scripts/handler.mjs). Para alterar a interface edita diretamente [web/index.html](web/index.html), [web/app.js](web/app.js) e [web/estilo.css](web/estilo.css).
3. Executa `npm run build` para recriar os ZIP, `web/modos.js`, `web/_worker.js` e `mcp/src/modos.mjs`. O ícone dos dois plugins, da aplicação e do MCP vem de [socrates.png](plugins/assets/socrates.png). O comando também copia o favicon e o símbolo do GitHub de `web/` para `mcp/public/`. Os ZIP têm datas e permissões fixas. A compressão pode variar com a versão de zlib.
4. Executa `npm run check` e revê as alterações. Ao preparar uma nova distribuição, atualiza `SHA256SUMS` depois de validares os ficheiros.

### Publicar

- **Cloudflare Pages.** Publica apenas o conteúdo de [web/](web/). Mantém `_worker.js` e `_routes.json` na raiz da publicação. Para disponibilizar o chat online, associa o recurso Workers AI ao nome `AI` no ambiente de produção. A rota do Worker é `/api/chat`.
- **Vercel.** Define [mcp/](mcp/) como diretório raiz do projeto. O ficheiro [vercel.json](mcp/vercel.json) seleciona `public/` e encaminha `/mcp` para a função `/api/mcp`. Abre a página inicial do serviço e escolhe **Testar ligação**.

Se publicares noutros domínios, atualiza as referências a `grimorio-po.pages.dev` e `grimorio-po-mcp.vercel.app`, incluindo as verificações de origem no cliente e no Worker, o catálogo MCP e os testes. Reconstrói e valida antes de publicar.

### Limites operacionais

O Worker conta os pedidos por endereço IP e por minuto. Se não conseguir verificar ou atualizar o contador, responde com HTTP 503 sem chamar o modelo. Na mesma instância, uma atualização simultânea da mesma chave ou o limite de oito pedidos dá origem a HTTP 429. A contagem é aproximada entre instâncias e centros de dados. A quota do serviço de IA continua a aplicar-se.

O MCP é público. Quando o pedido inclui o cabeçalho `Origin`, o servidor aceita a própria origem, a aplicação e o ChatGPT. Esta verificação de origem não autentica os clientes.

## Créditos

Agradeço à equipa de [Programação por Objetos](https://guiadoscursos.uab.pt/ucs/programacao-por-objectos/) da Universidade Aberta pelo acompanhamento no ano letivo de 2026/2027.

- **Docentes** — Leonel Morgado e Inês Domingues.
- **Tutores** — Paulo Quaresma, Ricardo Martins e André Netto.

Os guiões indicam as páginas de origem do [Grimório de interpelações](https://elearning.uab.pt/mod/wiki/view.php?id=1414247), cujo acesso pode exigir autenticação da UAb.

O símbolo do GitHub é o [Octicon mark-github](https://github.com/primer/octicons/blob/main/icons/mark-github-16.svg), com a licença MIT incluída no [SVG](web/github.svg). A fonte Inter é distribuída com a [SIL Open Font License 1.1](web/inter-OFL.txt).
