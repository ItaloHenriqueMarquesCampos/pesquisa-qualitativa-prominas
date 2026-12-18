/**
 * API do formulário · Pesquisa Qualitativa dos Cursos (Grupo Prominas)
 *
 * O formulário fica publicado no GitHub Pages e conversa com esta API.
 * Cada entrevista é gravada na aba "Registro de Entrevistas" da planilha onde este
 * script está instalado, e o contato é atualizado na aba "Fila de Ligações".
 *
 * Toda busca e toda gravação exigem o CÓDIGO DE ACESSO da equipe. O código e o ID
 * da planilha ficam nas Propriedades do script, nunca no GitHub.
 *
 * INSTALAÇÃO (uma vez)
 *  1. Na planilha de coleta: Extensões > Apps Script.
 *  2. Apague o conteúdo de Código.gs e cole este arquivo inteiro. Salve.
 *     (Se você instalou a versão anterior, apague também o arquivo Formulario.html.)
 *  3. Escolha a função "configurar" no topo do editor e clique em Executar.
 *     Autorize o acesso. O registro de execução mostra o código de acesso da equipe.
 *  4. Implantar > Nova implantação > engrenagem > App da Web.
 *       Executar como: Eu
 *       Quem pode acessar: Qualquer pessoa
 *     Clique em Implantar e copie o URL do app da Web (termina em /exec).
 *  5. No GitHub, edite o arquivo config.js e cole esse URL em apiUrl.
 *  6. Envie o link do formulário e o código de acesso para a equipe, por um canal privado.
 *
 * Para trocar o código (por exemplo, se alguém saiu da equipe): rode "trocarCodigoDeAcesso".
 */

const FORMULARIO_URL = 'https://italohenriquemarquescampos.github.io/pesquisa-qualitativa-prominas/';
const ABA_FILA = 'Fila de Ligações';
const ABA_REGISTRO = 'Registro de Entrevistas';
const ABA_LISTAS = 'Listas';
const LINHA_CABECALHO_REGISTRO = 2;
const COLUNAS_AUTOMATICAS = ['Nome', 'Nível', 'Curso', 'Área', 'Estrato', 'Certificadora'];
const COLUNAS_DATA = ['Data da entrevista'];
const COLUNAS_NUMERO = ['Duração (min)', '4. Como você avalia o material didático (de 0 a 5)?'];
// Faixa aceita nas colunas de nota. Fora dela (ou se não for número), a entrevista não é gravada.
const FAIXAS = { '4. Como você avalia o material didático (de 0 a 5)?': [0, 5] };
const TAMANHO_MAXIMO_TEXTO = 5000;

// ------------------------------------------------------------------ configuração

/** Rode uma vez pelo editor: guarda o ID da planilha e cria o código de acesso da equipe. */
function configurar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Abra o Apps Script pela planilha de coleta (Extensões > Apps Script) e rode de novo.');
  const props = PropertiesService.getScriptProperties();
  props.setProperty('PLANILHA_ID', ss.getId());
  let codigo = props.getProperty('CODIGO_ACESSO');
  if (!codigo) { codigo = gerarCodigo_(); props.setProperty('CODIGO_ACESSO', codigo); }
  Logger.log('Planilha de respostas: ' + ss.getName() + ' — ' + ss.getUrl());
  Logger.log('Código de acesso da equipe: ' + codigo);
  Logger.log('Formulário: ' + FORMULARIO_URL);
  return codigo;
}

/** Gera um código novo. O código antigo deixa de funcionar na hora. */
function trocarCodigoDeAcesso() {
  const codigo = gerarCodigo_();
  PropertiesService.getScriptProperties().setProperty('CODIGO_ACESSO', codigo);
  Logger.log('Novo código de acesso da equipe: ' + codigo);
  return codigo;
}

function gerarCodigo_() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 32 símbolos, sem I, O, 0 e 1
  const hex = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  let s = '';
  for (let i = 0; s.length < 12; i += 2) s += alfabeto[parseInt(hex.substr(i, 2), 16) % 32];
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 12);
}

// ------------------------------------------------------------------ menu na planilha

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Pesquisa Qualitativa')
    .addItem('Abrir formulário de entrevista', 'mostrarLinkFormulario')
    .addItem('Ver código de acesso da equipe', 'mostrarCodigoDeAcesso')
    .addToUi();
}

function mostrarLinkFormulario() {
  const html = '<p style="font-family:Arial;font-size:14px">Formulário de entrevista:</p>' +
    '<p style="font-family:Arial;font-size:14px"><a href="' + FORMULARIO_URL + '" target="_blank">' + FORMULARIO_URL + '</a></p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(560).setHeight(130), 'Formulário de entrevista');
}

function mostrarCodigoDeAcesso() {
  const codigo = PropertiesService.getScriptProperties().getProperty('CODIGO_ACESSO');
  SpreadsheetApp.getUi().alert('Código de acesso da equipe', codigo ? codigo + '\n\nCompartilhe só com a equipe da pesquisa, por um canal privado.' : 'Ainda não configurado. Rode a função "configurar" no Apps Script.', SpreadsheetApp.getUi().ButtonSet.OK);
}

// ------------------------------------------------------------------ API

/** Verificação simples de que a API está no ar (não devolve dados). */
function doGet() {
  return json_({ ok: true, dados: { servico: 'API da Pesquisa Qualitativa dos Cursos', formulario: FORMULARIO_URL } });
}

/** Recebe { acao, codigo, ... } em JSON (Content-Type text/plain) e devolve { ok, dados } ou { ok:false, erro, tipo }. */
function doPost(e) {
  let req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, erro: 'Requisição inválida.', tipo: 'REQUISICAO' });
  }
  try {
    verificarCodigo_(req.codigo);
    if (req.acao === 'entrar') return json_({ ok: true, dados: { listas: carregarListas_(), planilha: dadosPlanilha_() } });
    if (req.acao === 'buscar') return json_({ ok: true, dados: buscarAluno_(req.id) });
    if (req.acao === 'salvar') return json_({ ok: true, dados: salvarEntrevista_(req) });
    return json_({ ok: false, erro: 'Ação desconhecida.', tipo: 'REQUISICAO' });
  } catch (err) {
    return json_({ ok: false, erro: (err && err.message) || String(err), tipo: (err && err.tipo) || 'ERRO' });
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

function verificarCodigo_(codigo) {
  const certo = PropertiesService.getScriptProperties().getProperty('CODIGO_ACESSO');
  if (!certo) throw erro_('A API ainda não foi configurada. Rode a função "configurar" no Apps Script.', 'CONFIG');
  if (!normCodigo_(codigo) || normCodigo_(codigo) !== normCodigo_(certo)) {
    Utilities.sleep(1500);   // atrasa tentativas de adivinhar o código
    throw erro_('Código de acesso inválido.', 'ACESSO');
  }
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

/** Busca o aluno na Fila de Ligações pelo ID (ex.: F0001). */
function buscarAluno_(id) {
  id = normalizaId_(id);
  if (!/^[A-Z0-9-]{2,20}$/.test(id)) return { encontrado: false, id: id };
  const ss = planilha_();
  const v = aba_(ss, ABA_FILA).getDataRange().getDisplayValues();
  const h = v[0].map(function (x) { return String(x).trim(); });
  const col = function (n) { return h.indexOf(n); };
  const iId = col('ID Fila');
  if (iId < 0) throw erro_('Coluna "ID Fila" não encontrada na Fila de Ligações.', 'CONFIG');
  for (let r = 1; r < v.length; r++) {
    if (normalizaId_(v[r][iId]) !== id) continue;
    const g = function (n) { const c = col(n); return c >= 0 ? v[r][c] : ''; };
    return {
      encontrado: true, id: id, linhaFila: r + 1,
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
    if (faixa && (!/^\d+([.,]\d+)?$/.test(valor) || n < faixa[0] || n > faixa[1])) {
      throw erro_('A resposta de "' + nome + '" deve ser um número de ' + faixa[0] + ' a ' + faixa[1] + '.', 'DADOS');
    }
    return isNaN(n) ? "'" + valor : n;
  }
  if (/^[=+@-]/.test(valor) || /^[\d\s.,:\/-]+$/.test(valor)) return "'" + valor;
  return valor;
}

/** Grava uma entrevista. req = { id: 'F0001', campos: { 'Nome da coluna no Registro': valor } }. */
function salvarEntrevista_(req) {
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
    const linha = primeiraLinhaLivre_(sh, cab);

    const valores = cab.map(function (nome) {
      if (nome === 'ID Fila') return id;
      if (COLUNAS_AUTOMATICAS.indexOf(nome) >= 0) return null;
      return Object.prototype.hasOwnProperty.call(campos, nome) ? valorCelula_(nome, campos[nome]) : '';
    });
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
    return { linha: linha, status: status };
  } finally {
    lock.releaseLock();
  }
}

function atualizarFila_(ss, aluno, campos) {
  const sh = aba_(ss, ABA_FILA);
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (x) { return String(x).trim(); });
  const col = function (n) { return h.indexOf(n) + 1; };
  const r = aluno.linhaFila;

  let status = 'Entrevista realizada', resultado = 'Entrevista realizada';
  if (campos['Consentimento'] === 'Não') { status = 'Recusou'; resultado = 'Recusou'; }
  else if (campos['Situação confirmada'] === 'Não reconhece o curso') { status = 'Dado incorreto'; resultado = 'Número inválido'; }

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
