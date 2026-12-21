/**
 * Formulário e API · Pesquisa Qualitativa dos Cursos (Grupo Prominas) · versão 3
 *
 * O formulário de entrevista é servido por este próprio projeto (arquivo Formulario.html), no endereço
 * do App da Web. Cada entrevista é gravada na aba "Registro de Entrevistas" da planilha onde o script
 * está instalado, e o contato é atualizado na aba "Fila de Ligações".
 *
 * Cada pessoa da equipe tem um CÓDIGO DE ACESSO próprio. O código identifica quem faz a entrevista:
 * o nome do entrevistador entra sozinho no formulário e é gravado pelo servidor. Os códigos ficam nas
 * Propriedades do script, nunca no código-fonte nem no GitHub.
 *
 * INSTALAÇÃO (uma vez)
 *  1. Na planilha de coleta: Extensões > Apps Script.
 *  2. Cole este arquivo em Código.gs e crie o arquivo HTML "Formulario" com o conteúdo de Formulario.html.
 *  3. Rode a função "configurar": ela guarda a planilha e cria um código para cada pessoa da EQUIPE
 *     (a lista aparece no registro de execução).
 *  4. Implantar > Gerenciar implantações > Editar > Nova versão (ou Nova implantação > App da Web,
 *     Executar como: Eu; Quem pode acessar: Qualquer pessoa).
 *  5. Envie o link do App da Web e o código de cada pessoa por um canal privado.
 *
 * Coordenação: menu Pesquisa Qualitativa > Ver códigos de acesso, Trocar o código de uma pessoa
 * e Incluir pessoa na equipe (pedem o código de quem é da coordenação).
 */

const FORMULARIO_URL = 'https://script.google.com/macros/s/AKfycbz6CPM1zGG7RjielYwyel4cdGUimzgOjfv3J_DH0I5ZozaZUvMf5TfK42p8lV09zhlG/exec';
const ABA_FILA = 'Fila de Ligações';
const ABA_REGISTRO = 'Registro de Entrevistas';
const ABA_LISTAS = 'Listas';
const LINHA_CABECALHO_REGISTRO = 2;
const COLUNAS_AUTOMATICAS = ['Nome', 'Nível', 'Curso', 'Área', 'Estrato', 'Certificadora'];
const COLUNAS_ENTREVISTADOR = ['Entrevistador(a)', 'Entrevistadora'];
const COLUNAS_DATA = ['Data da entrevista'];
const P1 = '1. Quanto você recomendaria sua pós da UniÚnica a um amigo?';
const P4 = '4. Como você avalia o material didático (de 0 a 5)?';
const COLUNAS_NUMERO = ['Tempo em contagem (min)', 'Tempo em pausa (min)', 'Tempo total (min)', P1, P4];
const COLUNAS_INTEIRAS = [P1];   // nota marcada em botões: só número inteiro
// Faixa aceita nas colunas numéricas. Fora dela (ou se não for número), a entrevista não é gravada.
const FAIXAS = { 'Tempo em contagem (min)': [0, 600], 'Tempo em pausa (min)': [0, 600], 'Tempo total (min)': [0, 1200] };
FAIXAS[P1] = [1, 10];
FAIXAS[P4] = [0, 5];
const TAMANHO_MAXIMO_TEXTO = 5000;

// Equipe da pesquisa. genero: 'f' ou 'm' (artigo no roteiro: "Aqui é a Liliane", "Aqui é o Elvio").
// primeiro: nome falado no roteiro; vazio = o roteiro pede para a pessoa dizer o próprio nome.
// coordenacao: true = pode ver e trocar os códigos pelo menu da planilha.
const EQUIPE = [
  { nome: 'Liliane', primeiro: 'Liliane', genero: 'f' },
  { nome: 'Hellen', primeiro: 'Hellen', genero: 'f' },
  { nome: 'Elvio', primeiro: 'Elvio', genero: 'm' },
  { nome: 'Katlhyn Ohara', primeiro: 'Katlhyn', genero: 'f' },
  { nome: 'Italo Marques', primeiro: 'Italo', genero: 'm', coordenacao: true },
  { nome: 'Convidado', primeiro: '', genero: '' }
];

// ------------------------------------------------------------------ configuração e códigos

/** Rode uma vez pelo editor: guarda o ID da planilha e cria os códigos individuais. */
function configurar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Abra o Apps Script pela planilha de coleta (Extensões > Apps Script) e rode de novo.');
  PropertiesService.getScriptProperties().setProperty('PLANILHA_ID', ss.getId());
  Logger.log('Planilha de respostas: ' + ss.getName() + ' — ' + ss.getUrl());
  Logger.log('Formulário: ' + FORMULARIO_URL);
  return criarCodigosIndividuais();
}

/** Cria um código para cada pessoa da EQUIPE que ainda não tem. Códigos existentes continuam valendo. */
function criarCodigosIndividuais() {
  const props = PropertiesService.getScriptProperties();
  const lista = usuarios_();
  EQUIPE.forEach(function (p) {
    const u = lista.filter(function (x) { return x.nome === p.nome; })[0];
    if (u) { u.primeiro = p.primeiro; u.genero = p.genero; u.coordenacao = !!p.coordenacao; return; }
    lista.push({ nome: p.nome, primeiro: p.primeiro, genero: p.genero, coordenacao: !!p.coordenacao, codigo: codigoNovo_(lista) });
  });
  salvarUsuarios_(lista);
  props.deleteProperty('CODIGO_ACESSO');   // o código único da equipe (versão 2) deixa de valer
  return listarCodigosDeAcesso();
}

/** Mostra no registro de execução a lista de códigos (nome: código). */
function listarCodigosDeAcesso() {
  const lista = usuarios_();
  Logger.log('Códigos de acesso (' + lista.length + '):');
  lista.forEach(function (u) { Logger.log(u.nome + (u.coordenacao ? ' (coordenação)' : '') + ': ' + u.codigo); });
  return lista.map(function (u) { return u.nome + ': ' + u.codigo; }).join('\n');
}

function usuarios_() {
  const raw = PropertiesService.getScriptProperties().getProperty('USUARIOS');
  if (!raw) return [];
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}

function salvarUsuarios_(lista) {
  PropertiesService.getScriptProperties().setProperty('USUARIOS', JSON.stringify(lista));
}

function codigoNovo_(lista) {
  const usados = lista.map(function (u) { return normCodigo_(u.codigo); });
  let c;
  do { c = gerarCodigo_(); } while (usados.indexOf(normCodigo_(c)) >= 0);
  return c;
}

function gerarCodigo_() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 32 símbolos, sem I, O, 0 e 1
  const hex = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  let s = '';
  for (let i = 0; s.length < 12; i += 2) s += alfabeto[parseInt(hex.substr(i, 2), 16) % 32];
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 12);
}

/** Troca o código de uma pessoa (o antigo deixa de valer na hora). Devolve o código novo. */
function trocarCodigo_(nome) {
  const lista = usuarios_();
  const u = lista.filter(function (x) { return x.nome.toLowerCase() === String(nome).trim().toLowerCase(); })[0];
  if (!u) throw new Error('Não há ninguém chamado "' + nome + '" na lista de códigos.');
  u.codigo = codigoNovo_(lista.filter(function (x) { return x !== u; }));
  salvarUsuarios_(lista);
  return u;
}

/** Inclui uma pessoa na equipe com um código novo. genero: 'f', 'm' ou ''. */
function incluirPessoa_(nome, genero) {
  nome = String(nome || '').trim().replace(/\s+/g, ' ');
  if (!nome) throw new Error('Informe o nome.');
  const lista = usuarios_();
  if (lista.some(function (x) { return x.nome.toLowerCase() === nome.toLowerCase(); })) throw new Error('"' + nome + '" já está na lista.');
  const g = /^f/i.test(genero) ? 'f' : (/^m/i.test(genero) ? 'm' : '');
  const u = { nome: nome, primeiro: nome.split(' ')[0], genero: g, coordenacao: false, codigo: codigoNovo_(lista) };
  lista.push(u);
  salvarUsuarios_(lista);
  return u;
}

// ------------------------------------------------------------------ menu na planilha

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Pesquisa Qualitativa')
    .addItem('Abrir formulário de entrevista', 'mostrarLinkFormulario')
    .addSeparator()
    .addItem('Ver códigos de acesso (coordenação)', 'mostrarCodigosDeAcesso')
    .addItem('Trocar o código de uma pessoa (coordenação)', 'menuTrocarCodigo')
    .addItem('Incluir pessoa na equipe (coordenação)', 'menuIncluirPessoa')
    .addToUi();
}

function mostrarLinkFormulario() {
  const html = '<p style="font-family:Arial;font-size:14px">Formulário de entrevista:</p>' +
    '<p style="font-family:Arial;font-size:13px;word-break:break-all"><a href="' + FORMULARIO_URL + '" target="_blank">' + FORMULARIO_URL + '</a></p>' +
    '<p style="font-family:Arial;font-size:13px;color:#505474">Para treinar sem gravar nada, acrescente <b>?demo</b> no fim do link.</p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(620).setHeight(170), 'Formulário de entrevista');
}

/** Pede o código de quem é da coordenação. Devolve true se for válido. */
function confirmarCoordenacao_() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Coordenação', 'Digite o seu código de acesso (de coordenação):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return false;
  const u = usuarioDoCodigo_(r.getResponseText());
  if (!u || !u.coordenacao) {
    Utilities.sleep(1500);
    ui.alert('Código sem permissão de coordenação.');
    return false;
  }
  return true;
}

function mostrarCodigosDeAcesso() {
  if (!confirmarCoordenacao_()) return;
  const lista = usuarios_();
  const linhas = lista.map(function (u) {
    return '<tr><td style="padding:6px 10px;border-bottom:1px solid #DFE1F3">' + escHtml_(u.nome) + (u.coordenacao ? ' <span style="color:#505474">(coordenação)</span>' : '') +
      '</td><td style="padding:6px 10px;border-bottom:1px solid #DFE1F3;font-family:monospace;font-size:15px">' + escHtml_(u.codigo) + '</td></tr>';
  }).join('');
  const html = '<div style="font-family:Arial;font-size:14px;color:#0B0B30"><table style="border-collapse:collapse;width:100%">' +
    '<tr style="background:#DFE1F3"><th style="text-align:left;padding:6px 10px">Pessoa</th><th style="text-align:left;padding:6px 10px">Código</th></tr>' + linhas +
    '</table><p style="color:#505474;font-size:12.5px">Envie a cada pessoa só o próprio código, por um canal privado.</p></div>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(460).setHeight(120 + 38 * lista.length), 'Códigos de acesso');
}

function menuTrocarCodigo() {
  if (!confirmarCoordenacao_()) return;
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Trocar código', 'Nome da pessoa, como aparece na lista de códigos:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  try {
    const u = trocarCodigo_(r.getResponseText());
    ui.alert('Código novo de ' + u.nome, u.codigo + '\n\nO código anterior deixou de valer. Envie o novo por um canal privado.', ui.ButtonSet.OK);
  } catch (e) { ui.alert(e.message); }
}

function menuIncluirPessoa() {
  if (!confirmarCoordenacao_()) return;
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Incluir pessoa', 'Nome da pessoa (como deve aparecer no Registro):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const g = ui.prompt('Incluir pessoa', 'No roteiro, "Aqui é a ..." ou "Aqui é o ..."? Responda a ou o:', ui.ButtonSet.OK_CANCEL);
  if (g.getSelectedButton() !== ui.Button.OK) return;
  try {
    const u = incluirPessoa_(r.getResponseText(), /^\s*a\s*$/i.test(g.getResponseText()) ? 'f' : (/^\s*o\s*$/i.test(g.getResponseText()) ? 'm' : ''));
    ui.alert('Código de ' + u.nome, u.codigo + '\n\nEnvie por um canal privado. Inclua o nome também na coluna Entrevistadores da aba Listas, para aparecer no Dashboard.', ui.ButtonSet.OK);
  } catch (e) { ui.alert(e.message); }
}

function escHtml_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

// ------------------------------------------------------------------ formulário (App da Web) e API

/** Abre o formulário. Com ?demo no link, abre o modo de treino (aluno fictício, nada é gravado). */
function doGet(e) {
  const demo = !!(e && e.parameter && Object.prototype.hasOwnProperty.call(e.parameter, 'demo'));
  // A marca fica dentro de um texto no Formulario.html porque o Apps Script tira os comentários do HTML que serve.
  const html = HtmlService.createHtmlOutputFromFile('Formulario').getContent()
    .replace(/__PQ_BOOT__/g, demo ? 'gas demo' : 'gas');
  return HtmlService.createHtmlOutput(html)
    .setTitle('Entrevista · Pesquisa Qualitativa')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Chamado pelo formulário com google.script.run. req = { acao, codigo, ... } */
function api(req) {
  return processar_(req || {});
}

/** Mesma API por POST (JSON em texto), para testes e integrações. */
function doPost(e) {
  let req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, erro: 'Requisição inválida.', tipo: 'REQUISICAO' });
  }
  return json_(processar_(req));
}

function processar_(req) {
  try {
    const usuario = verificarCodigo_(req.codigo);
    if (req.acao === 'entrar') return { ok: true, dados: { listas: carregarListas_(), planilha: dadosPlanilha_(), usuario: publico_(usuario) } };
    if (req.acao === 'buscar') return { ok: true, dados: buscarAluno_(req.id) };
    if (req.acao === 'salvar') return { ok: true, dados: salvarEntrevista_(req, usuario) };
    return { ok: false, erro: 'Ação desconhecida.', tipo: 'REQUISICAO' };
  } catch (err) {
    return { ok: false, erro: (err && err.message) || String(err), tipo: (err && err.tipo) || 'ERRO' };
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function erro_(mensagem, tipo) {
  const e = new Error(mensagem);
  e.tipo = tipo;
  return e;
}

function normCodigo_(c) {
  return String(c == null ? '' : c).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function usuarioDoCodigo_(codigo) {
  const c = normCodigo_(codigo);
  if (!c) return null;
  return usuarios_().filter(function (u) { return normCodigo_(u.codigo) === c; })[0] || null;
}

function verificarCodigo_(codigo) {
  if (!usuarios_().length) throw erro_('A API ainda não foi configurada. Rode a função "configurar" no Apps Script.', 'CONFIG');
  const u = usuarioDoCodigo_(codigo);
  if (!u) {
    Utilities.sleep(1500);   // atrasa tentativas de adivinhar o código
    throw erro_('Código de acesso inválido.', 'ACESSO');
  }
  return u;
}

function publico_(u) {
  return { nome: u.nome, primeiro: u.primeiro || '', genero: u.genero || '' };
}

function planilha_() {
  const id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  throw erro_('Planilha não configurada. Rode a função "configurar" no Apps Script.', 'CONFIG');
}

function aba_(ss, nome) {
  const sh = ss.getSheetByName(nome);
  if (!sh) throw erro_('A aba "' + nome + '" não foi encontrada na planilha.', 'CONFIG');
  return sh;
}

function normalizaId_(id) {
  return String(id == null ? '' : id).trim().toUpperCase();
}

function dadosPlanilha_() {
  const ss = planilha_();
  return { nome: ss.getName(), url: ss.getUrl() };
}

/** Opções das listas suspensas (aba Listas). */
function carregarListas_() {
  const v = aba_(planilha_(), ABA_LISTAS).getDataRange().getDisplayValues();
  const out = {};
  if (!v.length) return out;
  v[0].forEach(function (titulo, c) {
    titulo = String(titulo).trim();
    if (!titulo) return;
    const vals = [];
    for (let r = 1; r < v.length; r++) {
      const x = String(v[r][c]).trim();
      if (x) vals.push(x);
    }
    out[titulo] = vals;
  });
  return out;
}

/** Busca o aluno na Fila de Ligações pelo ID (ex.: F0001 ou F12345). Lê só a coluna de IDs e depois a linha
 *  achada: com a base completa a Fila passa de 26 mil linhas, e ler a aba inteira a cada busca seria lento. */
function buscarAluno_(id) {
  id = normalizaId_(id);
  if (!/^[A-Z0-9-]{2,20}$/.test(id)) return { encontrado: false, id: id };
  const ss = planilha_();
  const sh = aba_(ss, ABA_FILA);
  const nCol = sh.getLastColumn();
  const h = sh.getRange(1, 1, 1, nCol).getDisplayValues()[0].map(function (x) { return String(x).trim(); });
  const col = function (n) { return h.indexOf(n); };
  const iId = col('ID Fila');
  if (iId < 0) throw erro_('Coluna "ID Fila" não encontrada na Fila de Ligações.', 'CONFIG');
  const ultima = sh.getLastRow();
  const ids = ultima > 1 ? sh.getRange(2, iId + 1, ultima - 1, 1).getDisplayValues() : [];
  for (let k = 0; k < ids.length; k++) {
    if (normalizaId_(ids[k][0]) !== id) continue;
    const linha = k + 2;
    const v = sh.getRange(linha, 1, 1, nCol).getDisplayValues()[0];
    const g = function (n) { const c = col(n); return c >= 0 ? v[c] : ''; };
    return {
      encontrado: true, id: id, linhaFila: linha,
      nome: g('Nome'), telefone: g('Telefone'), nivel: g('Nível'), curso: g('Curso'), area: g('Área'),
      estrato: g('Estrato'), certificadora: g('Certificadora'), dataConclusao: g('Data de conclusão'),
      qtdCursos: g('Qtd. cursos concluídos'), uf: g('UF'), fuso: g('Fuso (vs. Brasília)'), statusFinal: g('Status final'),
      entrevistaExistente: linhaNoRegistro_(ss, id)
    };
  }
  return { encontrado: false, id: id };
}

function linhaNoRegistro_(ss, id) {
  const sh = aba_(ss, ABA_REGISTRO);
  const inicio = LINHA_CABECALHO_REGISTRO + 1;
  const ultima = sh.getLastRow();
  if (ultima < inicio) return 0;
  const ids = sh.getRange(inicio, 1, ultima - inicio + 1, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) {
    if (normalizaId_(ids[i][0]) === id) return inicio + i;
  }
  return 0;
}

function primeiraLinhaLivre_(sh, cabecalho) {
  const inicio = LINHA_CABECALHO_REGISTRO + 1;
  const ultima = Math.max(sh.getLastRow(), inicio);
  const ids = sh.getRange(inicio, 1, ultima - inicio + 1, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) {
    if (!String(ids[i][0]).trim()) return inicio + i;
  }
  const nova = ultima + 1;
  if (nova > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 1);
  const ncol = cabecalho.length;
  sh.getRange(ultima, 1, 1, ncol).copyTo(sh.getRange(nova, 1, 1, ncol), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  cabecalho.forEach(function (nome, c) {
    if (COLUNAS_AUTOMATICAS.indexOf(nome) >= 0) sh.getRange(ultima, c + 1).copyTo(sh.getRange(nova, c + 1));
  });
  return nova;
}

function valorCelula_(nome, valor) {
  if (valor == null) return '';
  if (Array.isArray(valor)) valor = valor.join(', ');
  valor = String(valor).trim().slice(0, TAMANHO_MAXIMO_TEXTO);
  if (valor === '') return '';
  if (COLUNAS_DATA.indexOf(nome) >= 0) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return "'" + valor;
  }
  if (COLUNAS_NUMERO.indexOf(nome) >= 0) {
    const n = Number(valor.replace(',', '.'));
    const faixa = FAIXAS[nome];
    const inteiro = COLUNAS_INTEIRAS.indexOf(nome) >= 0;
    const formato = inteiro ? /^\d+$/ : /^\d+([.,]\d+)?$/;
    if (faixa && (!formato.test(valor) || n < faixa[0] || n > faixa[1])) {
      throw erro_('A resposta de "' + nome + '" deve ser um número ' + (inteiro ? 'inteiro ' : '') + 'de ' + faixa[0] + ' a ' + faixa[1] + '.', 'DADOS');
    }
    return isNaN(n) ? "'" + valor : n;
  }
  if (/^[=+@-]/.test(valor) || /^[\d\s.,:\/-]+$/.test(valor)) return "'" + valor;
  return valor;
}

/** Grava uma entrevista. req = { id: 'F0001', campos: { 'Nome da coluna no Registro': valor } }.
 *  O nome do entrevistador vem do código de acesso, não do formulário. */
function salvarEntrevista_(req, usuario) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = planilha_();
    const id = normalizaId_(req && req.id);
    if (!id) throw erro_('Informe o ID Fila.', 'DADOS');
    const aluno = buscarAluno_(id);
    if (!aluno.encontrado) throw erro_('ID ' + id + ' não encontrado na Fila de Ligações.', 'DADOS');
    const campos = (req && typeof req.campos === 'object' && req.campos) || {};

    const sh = aba_(ss, ABA_REGISTRO);
    const cab = sh.getRange(LINHA_CABECALHO_REGISTRO, 1, 1, sh.getLastColumn()).getDisplayValues()[0]
      .map(function (x) { return String(x).trim(); });
    if (cab[0] !== 'ID Fila') throw erro_('A coluna A do Registro de Entrevistas deveria se chamar "ID Fila".', 'CONFIG');
    const valores = cab.map(function (nome) {
      if (nome === 'ID Fila') return id;
      if (COLUNAS_AUTOMATICAS.indexOf(nome) >= 0) return null;
      if (COLUNAS_ENTREVISTADOR.indexOf(nome) >= 0) return usuario.nome;
      return Object.prototype.hasOwnProperty.call(campos, nome) ? valorCelula_(nome, campos[nome]) : '';
    });
    const linha = primeiraLinhaLivre_(sh, cab);
    let c = 0;
    while (c < valores.length) {
      if (valores[c] === null || cab[c] === '') { c++; continue; }
      let fim = c;
      while (fim + 1 < valores.length && valores[fim + 1] !== null && cab[fim + 1] !== '') fim++;
      sh.getRange(linha, c + 1, 1, fim - c + 1).setValues([valores.slice(c, fim + 1)]);
      c = fim + 1;
    }

    const status = atualizarFila_(ss, aluno, campos);
    SpreadsheetApp.flush();
    return { linha: linha, status: status, entrevistador: usuario.nome };
  } finally {
    lock.releaseLock();
  }
}

function atualizarFila_(ss, aluno, campos) {
  const sh = aba_(ss, ABA_FILA);
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (x) { return String(x).trim(); });
  const col = function (n) { return h.indexOf(n) + 1; };
  const r = aluno.linhaFila;

  const recusa = campos['Consentimento'] === 'Não';
  const status = recusa ? 'Recusou' : 'Entrevista realizada';
  const resultado = status;

  if (col('Status final')) sh.getRange(r, col('Status final')).setValue(status);

  const pares = [['Tentativa 1 (data)', 'Resultado 1'], ['Tentativa 2 (data)', 'Resultado 2'], ['Tentativa 3 (data)', 'Resultado 3']]
    .filter(function (p) { return col(p[0]) && col(p[1]); });
  const jaRegistrada = pares.some(function (p) { return sh.getRange(r, col(p[1])).getDisplayValue() === resultado; });
  if (!jaRegistrada) {
    const data = valorCelula_('Data da entrevista', campos['Data da entrevista']) || new Date();
    for (let i = 0; i < pares.length; i++) {
      if (!sh.getRange(r, col(pares[i][0])).getDisplayValue()) {
        sh.getRange(r, col(pares[i][0])).setValue(data);
        sh.getRange(r, col(pares[i][1])).setValue(resultado);
        break;
      }
    }
  }
  return status;
}
