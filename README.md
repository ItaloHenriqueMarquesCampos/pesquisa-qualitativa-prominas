# Formulário de entrevista · Pesquisa Qualitativa dos Cursos

Formulário online usado pela equipe do Grupo Prominas nas entrevistas por telefone da pesquisa qualitativa com alunos e ex-alunos. Cada pergunta tem, ao lado, um exemplo do roteiro para a entrevistadora usar como referência de como conversar e perguntar.

**Formulário:** https://italohenriquemarquescampos.github.io/pesquisa-qualitativa-prominas/

![Prévia do formulário com dados fictícios](docs/previa.png)

## Para onde vão as respostas

As respostas são gravadas na planilha de coleta do Google Sheets **"Pesquisa Qualitativa dos Cursos – Coleta (Grupo Prominas)"**:

- aba **Registro de Entrevistas**: uma linha por entrevista, com as colunas na ordem do roteiro;
- aba **Fila de Ligações**: o status do aluno e a tentativa de contato são atualizados a cada envio;
- abas **Metas** e **Painel**: atualizam sozinhas a partir do Registro.

O nome e o link da planilha aparecem no rodapé do formulário depois que você entra com o código de acesso, e também no registro de execução da função `configurar` do Apps Script. A planilha é privada e o link dela não fica neste repositório, que é público.

## Como funciona

```
Formulário (GitHub Pages)      →   API (Google Apps Script)      →   Google Sheets
index.html + config.js             apps-script/Codigo.gs             planilha de coleta
```

- Qualquer pessoa abre o formulário. Para buscar alunos e salvar entrevistas, é preciso o **código de acesso da equipe**.
- Ao digitar o **ID Fila** (por exemplo, `F0001` ou só `1`), os dados do aluno vêm da aba Fila de Ligações e aparecem sozinhos no formulário e no roteiro.
- O código é criado dentro do Apps Script e fica guardado nas propriedades do script, junto com o ID da planilha. Nenhum dos dois fica no GitHub.
- O formulário relê o `config.js` a cada visita, sem usar cópia antiga guardada pelo navegador. Sem o endereço da API, ele mostra um aviso e não deixa buscar nem gravar.
- Para treinar sem gravar nada, abra o link com `?demo` no final: a busca mostra um aluno fictício.
- O roteiro tem a abertura com o consentimento, 6 perguntas com resposta digitada e o encerramento. Se o aluno não aceitar participar, as perguntas somem e a Fila fica como Recusou.
- A pergunta 4 (material didático) só aceita número de 0 a 5, no formulário e na API. O roteiro troca “sua pós” por “sua graduação”, “sua segunda graduação” ou “seu curso”, conforme o nível do aluno.

## Instalação (uma vez)

1. Na planilha de coleta, abra **Extensões > Apps Script**.
2. Substitua o conteúdo de `Código.gs` pelo arquivo [`apps-script/Codigo.gs`](apps-script/Codigo.gs) e salve. Se houver um arquivo `Formulario.html` de uma versão anterior, apague-o.
3. No topo do editor, escolha a função **configurar** e clique em **Executar**. Autorize o acesso. O registro de execução mostra o **código de acesso da equipe** e o link da planilha.
4. Clique em **Implantar > Nova implantação**, escolha **App da Web** e use *Executar como: Eu* e *Quem pode acessar: Qualquer pessoa*. Copie o URL do app da Web (termina em `/exec`).
5. Neste repositório, edite [`config.js`](config.js) e cole o URL em `apiUrl`. Em um ou dois minutos o formulário publicado passa a gravar na planilha.
6. Envie o link do formulário e o código de acesso à equipe por um canal privado.

Depois da instalação, o menu **Pesquisa Qualitativa** da planilha mostra o link do formulário e o código de acesso.

## Segurança e dados pessoais

- Este repositório não contém dados de alunos. O aluno que aparece na prévia e no modo de treino é fictício.
- O código de acesso protege a busca de alunos, que devolve nome e telefone, e a gravação de entrevistas. Compartilhe só com a equipe e troque o código quando alguém sair, rodando **trocarCodigoDeAcesso** no Apps Script.
- Ao alterar o `Codigo.gs`, publique uma nova versão em **Implantar > Gerenciar implantações > Editar > Nova versão**. Assim a mudança entra no ar sem mudar o URL da API.
- O formulário guarda o rascunho da entrevista e o código só no navegador de quem preenche. Em computador compartilhado, use **Sair**, no rodapé.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | O formulário: HTML, CSS e JavaScript em um arquivo, sem dependências. |
| `config.js` | Endereço da API do Apps Script. |
| `apps-script/Codigo.gs` | API que busca o aluno na Fila de Ligações e grava no Registro de Entrevistas. |
| `docs/previa.png` | Imagem do formulário com dados fictícios. |
