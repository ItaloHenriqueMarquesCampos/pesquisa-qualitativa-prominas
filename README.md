# Formulário de entrevista · Pesquisa Qualitativa dos Cursos

Código-fonte do formulário que a equipe do Grupo Prominas usa nas entrevistas por telefone da pesquisa qualitativa com alunos e ex-alunos. Cada pergunta tem, ao lado, um exemplo do roteiro para quem entrevista usar como referência de como conversar e perguntar.

**Formulário:** App da Web do Google Apps Script. Link curto, na Vercel: **https://pesquisa-qualitativa-prominas.vercel.app**, que encaminha para o App da Web. O modo de treino, que não grava nada, fica em **https://pesquisa-qualitativa-prominas.vercel.app/treino** (ou no link do App da Web com `?demo` no fim). O link do App da Web também fica no menu **Pesquisa Qualitativa > Abrir formulário de entrevista** da planilha de coleta.

![Prévia do formulário com dados fictícios](docs/previa.png)

## Como funciona

```
Formulário + API (Google Apps Script, App da Web)          →   Google Sheets
apps-script/Formulario.html + apps-script/Codigo.gs            planilha de coleta
```

- O próprio Apps Script entrega o formulário e grava as respostas. O antigo endereço do GitHub Pages foi desativado (`index.html` mostra só um aviso).
- **Cada pessoa da equipe tem um código de acesso próprio.** Ao entrar, o nome do entrevistador aparece sozinho no formulário, sem poder ser editado, e é gravado pelo servidor na coluna **Entrevistador(a)** do Registro.
- Ao digitar o **ID Fila** (por exemplo, `F0001`, `F12345` ou só `1`), os dados do aluno vêm da aba Fila de Ligações e aparecem sozinhos no formulário e no roteiro. A busca procura o ID dentro da própria planilha e lê só a linha do aluno, então continua rápida com dezenas de milhares de linhas na Fila.
- A Fila tem os alunos que concluíram curso e os que estão cursando. A ficha mostra a **Situação** (Concluiu, Cursando ou Concluiu e cursando) e, para quem está cursando, a data de matrícula; o roteiro diz "onde você faz o curso" para quem está cursando e "onde você fez" para quem concluiu.
- O roteiro tem a abertura com o consentimento, 6 perguntas e o encerramento. A pergunta 1 é uma nota de 1 a 10, marcada em botões; nas outras, a resposta é digitada. Se o aluno não aceitar participar, as perguntas somem e a Fila fica como Recusou.
- Quando o aluno não aceita participar, aparecem duas mensagens prontas para o WhatsApp dele (**Mensagem 1 · Não consegui contato** e **Mensagem 2 · Envio do link da pesquisa**), já com o primeiro nome do aluno e o de quem entrevista. O texto pode ser editado antes de enviar, e o botão **Abrir no WhatsApp** abre a conversa do aluno com a mensagem pronta. As mensagens não vão para o Registro.
- A pergunta 1 só aceita nota inteira de 1 a 10 e a pergunta 4 (material didático) só aceita número de 0 a 5, no formulário e na API.
- A aba **Dashboard** da planilha mostra os indicadores das respostas e de cada entrevistador(a).
- **Planilha lenta:** o login não abre a planilha (o código fica nas propriedades do script e as listas, numa cópia renovada a cada 30 minutos), então entrar funciona mesmo quando a planilha demora. Na busca e na gravação, o formulário avisa quando a planilha está demorando e, se ela travar, mostra "planilha sobrecarregada" em vez de deixar pedidos se acumularem. Evite apagar ou ordenar milhares de linhas da Fila de uma vez: isso pode deixar a planilha travada por vários minutos.

## Instalação e atualização

1. Na planilha de coleta, abra **Extensões > Apps Script**.
2. Substitua o conteúdo de `Código.gs` por [`apps-script/Codigo.gs`](apps-script/Codigo.gs). Crie (ou substitua) o arquivo HTML **Formulario** com [`apps-script/Formulario.html`](apps-script/Formulario.html). Salve.
3. Só na primeira vez: escolha a função **configurar** e clique em **Executar**. Ela guarda a planilha e cria um código para cada pessoa da equipe; a lista aparece no registro de execução.
4. Publique: **Implantar > Gerenciar implantações > Editar > Versão: Nova versão > Implantar**. O link continua o mesmo. Na primeira publicação, use **Nova implantação > App da Web**, *Executar como: Eu* e *Quem pode acessar: Qualquer pessoa*.
5. Envie o link do formulário e o código de cada pessoa por um canal privado.

## Códigos de acesso

- A coordenação vê e administra os códigos pelo menu **Pesquisa Qualitativa** da planilha: **Ver códigos de acesso**, **Trocar o código de uma pessoa** e **Incluir pessoa na equipe**. Esses itens pedem o código de quem é da coordenação.
- Os códigos ficam nas propriedades do script, nunca neste repositório.
- Quando alguém sai da equipe, troque o código dessa pessoa: o antigo deixa de valer na hora.

## Segurança e dados pessoais

- Este repositório é privado e não contém dados de alunos. O aluno da prévia e do modo de treino é fictício.
- O código de acesso protege a busca de alunos, que devolve nome e telefone, e a gravação de entrevistas.
- O formulário guarda o rascunho da entrevista e o código só no navegador de quem preenche. Em computador compartilhado, use **Sair**, no rodapé.
- As funções internas do `Codigo.gs` terminam em `_` e não podem ser chamadas pelo navegador.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `apps-script/Codigo.gs` | Entrega o formulário, busca o aluno na Fila de Ligações, grava no Registro de Entrevistas e administra os códigos. |
| `apps-script/Formulario.html` | O formulário: HTML, CSS e JavaScript em um arquivo. |
| `index.html` | Aviso de que o antigo endereço do GitHub Pages foi desativado. |
| `vercel/` | Link curto na Vercel: `index.html` encaminha para o formulário (com `?demo`, para o modo de treino) e `vercel.json` encaminha `/treino` para o modo de treino. |
| `docs/previa.png` | Imagem do formulário com dados fictícios. |
