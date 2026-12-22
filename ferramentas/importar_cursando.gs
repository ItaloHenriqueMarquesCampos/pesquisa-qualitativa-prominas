/** USO ÚNICO (22/12/2026). Acrescenta na Fila de Ligações os alunos da lista Cursando Unificado e preenche a coluna
 *  Situação: "Cursando" (linhas novas), "Concluiu e cursando" (concluinte que também está na lista de cursando, com o
 *  mesmo nome e telefone) ou "Concluiu" (os demais concluintes). Mesmas regras de nível, área e estrato dos
 *  concluintes; a meta continua a da aba Metas. Em cada estrato, a Ordem mistura as duas listas na proporção de alunos
 *  de cada uma. A data da lista de cursando vai para "Data de matrícula". Não altera a lista de cursando.
 *  Pode rodar de novo: quem já entrou como Cursando (coluna Linha na base original) não entra outra vez. */
function importarCursando() {
  const ORIGEM = '__ID_DA_LISTA_DE_CURSANDO__', ABA_ORIGEM = 'CURSANDO_UNIFICADO', LIMITE_MS = 290000;
  const t0 = Date.now();
  const ss = planilha_();
  const fila = aba_(ss, ABA_FILA);
  const base = SpreadsheetApp.openById(ORIGEM).getSheetByName(ABA_ORIGEM).getDataRange().getDisplayValues();
  const ultima = fila.getLastRow(), nCol = fila.getLastColumn();
  const atual = fila.getRange(1, 1, ultima, nCol).getDisplayValues();
  const H = atual[0].map(function (x) { return String(x).trim(); });
  const c = function (n) { const i = H.indexOf(n); if (i < 0) throw new Error('Coluna "' + n + '" não está na Fila.'); return i; };
  const r = montarCursando_(base, atual);
  Logger.log(JSON.stringify(r.info));
  if (r.info.semEstrato || r.info.nivelDesconhecido) throw new Error('Há alunos sem estrato ou com nível desconhecido: ' + JSON.stringify(r.info));

  // 1) Situação das linhas que já estão na Fila
  const cSit = c('Situação');
  const sit = atual.slice(1).map(function (l, k) {
    return [String(l[cSit]).trim() === 'Cursando' ? 'Cursando' : (r.situacao[k] || 'Concluiu')];
  });
  fila.getRange(2, cSit + 1, ultima - 1, 1).setValues(sit);
  SpreadsheetApp.flush();
  Logger.log('Situação gravada em ' + sit.length + ' linhas atuais (' + (Date.now() - t0) / 1000 + ' s)');

  // 2) Linhas novas, no fim da Fila
  const n = r.novos.length;
  if (!n) { Logger.log('Nada a acrescentar.'); return; }
  const tz = ss.getSpreadsheetTimeZone(), primeira = ultima + 1;
  const falta = primeira + n - 1 - fila.getMaxRows();
  if (falta > 0) fila.insertRowsAfter(ultima, falta);   // dentro das faixas de filtro e de formatação condicional, que crescem junto
  fila.getRange(primeira, c('Telefone') + 1, n, 1).setNumberFormat('@');
  const valor = {
    'ID Fila': 'id', 'Nome': 'nome', 'Telefone': 'telefone', 'Estrato': 'estrato', 'Ordem no estrato': 'ordem', 'Lote': 'lote',
    'Nível': 'nivel', 'Curso': 'curso', 'Área': 'area', 'Área inferida pelo curso?': 'inferida', 'Certificadora': 'certificadora',
    'UF': 'uf', 'E-mail': 'email', 'Modalidade na base': 'modalidade', 'Linha na base original': 'linha'
  };
  const vals = r.novos.map(function (a) {
    return H.map(function (h) {
      if (h === 'Situação') return 'Cursando';
      if (h === 'Status final') return 'Pendente';
      if (h === 'Data de matrícula') return a.matricula ? Utilities.parseDate(a.matricula, tz, 'dd/MM/yyyy') : '';
      return valor.hasOwnProperty(h) ? a[valor[h]] : '';
    });
  });
  let gravadas = 0;
  for (let i = 0; i < n; i += 4000) {
    if (Date.now() - t0 > LIMITE_MS) { Logger.log('Tempo quase no limite: rode de novo para continuar (gravadas ' + gravadas + ' de ' + n + ').'); break; }
    const k = Math.min(4000, n - i);
    fila.getRange(primeira + i, 1, k, H.length).setValues(vals.slice(i, i + k));
    SpreadsheetApp.flush();
    gravadas += k;
    Logger.log('Gravadas ' + gravadas + ' de ' + n + ' (' + (Date.now() - t0) / 1000 + ' s)');
  }
  if (!gravadas) return;
  const cWa = c('WhatsApp');
  const wa = function (sep) {
    return r.novos.slice(0, gravadas).map(function (a) { return ['=HYPERLINK("https://wa.me/55' + a.dig + '"' + sep + '"Abrir WhatsApp")']; });
  };
  const colWa = fila.getRange(primeira, cWa + 1, gravadas, 1);
  colWa.setFormulas(wa(';'));
  SpreadsheetApp.flush();
  if (fila.getRange(primeira, cWa + 1).getDisplayValue() !== 'Abrir WhatsApp') { colWa.setFormulas(wa(',')); SpreadsheetApp.flush(); }
  Logger.log('Linhas ' + primeira + ' a ' + (primeira + gravadas - 1) + ' | IDs ' + r.novos[0].id + ' a ' + r.novos[gravadas - 1].id +
    ' | WhatsApp da primeira: ' + fila.getRange(primeira, cWa + 1).getDisplayValue() + ' | matrícula da primeira: ' +
    fila.getRange(primeira, c('Data de matrícula') + 1).getDisplayValue() + ' | ' + (Date.now() - t0) / 1000 + ' s');
}

function montarCursando_(base, atual) {
  const NIVEL = { 'Pós-Graduação': 'Pós-Graduação', 'Graduação': 'Graduação', 'Graduação Presencial': 'Graduação', 'Tecnólogo': 'Graduação',
    'Segunda Graduação': 'Segunda Graduação', 'Disciplina Isolada': 'Disciplinas Isoladas', 'Graduação Semipresencial': 'Graduação' };
  const LVL = ['Pós-Graduação', 'Graduação', 'Segunda Graduação', 'Disciplinas Isoladas'];
  const OUTROS = ['Extensão', 'Curso Técnico', 'Aperfeiçoamento', 'Ensino Médio (EJA)', 'Nivelamento',
    'Ambientação', 'Ensino Fundamental (EJA)', 'Disciplinas Eletivas'];
  const KW = [['bacharelado em educacao fisica', 'Ciências da Saúde'],
    ['licenciatura', 'Educação'], ['pedagogia', 'Educação'], ['educacao fisica', 'Educação'], ['letras', 'Educação'],
    ['historia', 'Educação'], ['geografia', 'Educação'], ['matematica', 'Educação'], ['teologia', 'Educação'],
    ['filosofia', 'Educação'], ['ensino religioso', 'Educação'], ['artes', 'Educação'], ['sociais', 'Educação'],
    ['quimica', 'Educação'], ['fisica', 'Educação'], ['educacao especial', 'Educação'], ['psicopedagogia', 'Educação'],
    ['engenharia', 'Engenharias'], ['agronomia', 'Engenharias'], ['arquitetura', 'Educação'],
    ['administracao', 'Empresarial, TI e Negócios'], ['contabeis', 'Empresarial, TI e Negócios'],
    ['recursos humanos', 'Empresarial, TI e Negócios'], ['gestao publica', 'Empresarial, TI e Negócios'],
    ['sistemas', 'Empresarial, TI e Negócios'], ['processos gerenciais', 'Empresarial, TI e Negócios'],
    ['logistica', 'Empresarial, TI e Negócios'], ['gestao financeira', 'Empresarial, TI e Negócios'],
    ['marketing', 'Empresarial, TI e Negócios'], ['seguranca no trabalho', 'Empresarial, TI e Negócios'],
    ['seguranca do trabalho', 'Empresarial, TI e Negócios'], ['computacao', 'Empresarial, TI e Negócios'],
    ['economicas', 'Empresarial, TI e Negócios'], ['jornalismo', 'Empresarial, TI e Negócios'],
    ['gestao ambiental', 'Meio Ambiente'], ['biologicas', 'Meio Ambiente'],
    ['servico social', 'Serviço Social'], ['juridicos', 'Jurídica'], ['direito', 'Jurídica'],
    ['empreendedorismo', 'Empresarial, TI e Negócios'], ['geoprocessamento', 'Meio Ambiente'], ['biblioteconomia', 'Educação'],
    ['biomedicina', 'Ciências da Saúde'], ['farmacia', 'Ciências da Saúde'], ['fonoaudiologia', 'Ciências da Saúde'],
    ['psicologia', 'Ciências da Saúde'], ['enfermagem', 'Ciências da Saúde'], ['nutricao', 'Ciências da Saúde'],
    ['fisioterapia', 'Ciências da Saúde'], ['estetica', 'Ciências da Saúde'], ['biotecnologia', 'Ciências da Saúde'],
    ['ciencia de dados', 'Empresarial, TI e Negócios'], ['inteligencia artificial', 'Empresarial, TI e Negócios']];
  const CINE = { 'Educação': 'Educação', 'Saúde e Bem Estar': 'Ciências da Saúde', 'Ciências da Saúde': 'Ciências da Saúde',
    'Saúde e Bem Estar Social': 'Ciências da Saúde', 'Engenharia, Produção e Construção': 'Engenharias', 'Engenharias': 'Engenharias',
    'Negócios, Administração e Direito': 'Empresarial, TI e Negócios', 'Ciências Sociais, Negócios e Direito': 'Empresarial, TI e Negócios',
    'Computação e Tecnologias da Informação e Comunicação (Tic)': 'Empresarial, TI e Negócios',
    'Agricultura, Silvicultura, Pesca e Veterinária': 'Meio Ambiente' };
  const GRUPO = { 'Educação': 'Educação', 'Ciências da Saúde': 'Ciências da Saúde', 'Engenharias': 'Engenharias', 'Jurídica': 'Jurídica',
    'Empresarial, TI e Negócios': 'Empresarial, TI, Negócios e MBA', 'MBA Executivo': 'Empresarial, TI, Negócios e MBA',
    'Psicologia': 'Psicologia', 'Meio Ambiente': 'Meio Ambiente', 'Serviço Social': 'Serviço Social' };
  const SEMENTE = 'PQ20261222C|';
  const norm = function (s) {
    return String(s || '').normalize('NFKD').replace(/[^\x00-\x7F]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  };
  const fnv = function (s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };
  const cmp = function (a, b) { return a < b ? -1 : a > b ? 1 : 0; };
  const dig = function (s) { return String(s || '').replace(/\D/g, ''); };
  const telChave = function (s) { const d = dig(s); return d.length >= 10 ? d.slice(-11) : d; };
  const nomeChave = function (s) { return String(s || '').trim().toUpperCase().replace(/\s+/g, ' '); };
  const has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  const FH = atual[0].map(function (x) { return String(x).trim(); });
  const fc = function (n) { const i = FH.indexOf(n); if (i < 0) throw new Error('Coluna "' + n + '" não está na Fila.'); return i; };
  const cId = fc('ID Fila'), cNome = fc('Nome'), cTel = fc('Telefone'), cEst = fc('Estrato'), cOrd = fc('Ordem no estrato'), cLote = fc('Lote'),
    cNiv = fc('Nível'), cCur = fc('Curso'), cArea = fc('Área'), cLinha = fc('Linha na base original');
  const cSit = FH.indexOf('Situação');
  const linhas = atual.slice(1);
  const ehCursando = function (l) { return cSit >= 0 && String(l[cSit]).trim() === 'Cursando'; };
  const jaCursando = {}, estratos = {}, cursosCont = {}, naFila = {}, nConc = {}, loteDaOrdem = {};
  let ultId = 0;
  linhas.forEach(function (l, k) {
    if (ehCursando(l)) { const lb = parseInt(dig(l[cLinha]), 10); if (lb) jaCursando[lb] = true; return; }
    const e = l[cEst];
    estratos[e] = true;
    if (LVL.indexOf(l[cNiv]) >= 0 && l[cArea]) {
      const kc = norm(l[cCur]);
      const x = cursosCont[kc] = cursosCont[kc] || { ordem: [], n: {} };
      if (!has(x.n, l[cArea])) { x.ordem.push(l[cArea]); x.n[l[cArea]] = 0; }
      x.n[l[cArea]]++;
    }
    const ch = nomeChave(l[cNome]) + '\u0001' + telChave(l[cTel]);
    (naFila[ch] = naFila[ch] || []).push(k);
    nConc[e] = (nConc[e] || 0) + 1;
    const o = parseInt(dig(l[cOrd]), 10) || 0;
    (loteDaOrdem[e] = loteDaOrdem[e] || {})[o] = l[cLote];
    const m = /^F(\d+)$/i.exec(String(l[cId]).trim());
    if (m) ultId = Math.max(ultId, parseInt(m[1], 10));
  });
  const cursos = {};
  Object.keys(cursosCont).forEach(function (kc) {
    const x = cursosCont[kc]; let melhor = null;
    x.ordem.forEach(function (a) { if (melhor === null || x.n[a] > x.n[melhor]) melhor = a; });
    cursos[kc] = melhor;
  });
  const areaCursando = function (curso, areaBase) {
    const kc = norm(curso);
    if (has(cursos, kc)) return [cursos[kc], true];
    for (let i = 0; i < KW.length; i++) if (kc.indexOf(KW[i][0]) >= 0) return [KW[i][1], true];
    const a = String(areaBase || '').split(' / ')[0].trim();
    if (has(CINE, a)) return [CINE[a], false];
    return ['Outras áreas', true];
  };

  const BH = base[0].map(function (x) { return String(x).trim(); }), bx = {};
  BH.forEach(function (h, i) { bx[h] = i; });
  ['Nome', 'E-mail', 'WhatsApp / Telefone', 'Modalidade', 'Certificadora', 'Área', 'Último Curso Concluído', 'Data de Conclusão', 'UF']
    .forEach(function (h) { if (!has(bx, h)) throw new Error('Coluna "' + h + '" não está na lista de cursando.'); });
  const marcar = {}; let nAmbos = 0, nSemTel = 0;
  const restantes = [];
  for (let i = 1; i < base.length; i++) {
    const v = base[i], g = function (h) { const x = v[bx[h]]; return x == null ? '' : String(x); };
    const a = { linha: i + 1, nome: g('Nome'), telefone: g('WhatsApp / Telefone'), email: g('E-mail'), modalidade: g('Modalidade'),
      certificadora: g('Certificadora'), areaBase: g('Área'), curso: g('Último Curso Concluído'), uf: g('UF') };
    const d = g('Data de Conclusão');
    a.matricula = /^\d{2}\/\d{2}\/\d{4}$/.test(d) ? d : '';
    a.dig = dig(a.telefone);
    a.chave = nomeChave(a.nome) + '\u0001' + telChave(a.telefone);
    if (a.dig.length < 10) { nSemTel++; continue; }
    if (has(naFila, a.chave)) { naFila[a.chave].forEach(function (k) { marcar[k] = true; }); nAmbos++; }
    else restantes.push(a);
  }
  const porPessoa = {}, ordemPessoas = [];
  restantes.forEach(function (a) {
    if (!has(porPessoa, a.chave)) { porPessoa[a.chave] = []; ordemPessoas.push(a.chave); }
    porPessoa[a.chave].push(a);
  });
  let nRep = 0;
  const unicos = ordemPessoas.map(function (ch) {
    const lst = porPessoa[ch];
    lst.sort(function (x, y) { return ((has(NIVEL, x.modalidade) ? 0 : 1) - (has(NIVEL, y.modalidade) ? 0 : 1)) || x.linha - y.linha; });
    nRep += lst.length - 1;
    return lst[0];
  });
  unicos.sort(function (x, y) { return x.linha - y.linha; });

  const grupos = {}; let semEstrato = 0, desconhecido = 0;
  unicos.forEach(function (a) {
    let nv, e, ar;
    if (has(NIVEL, a.modalidade)) {
      nv = NIVEL[a.modalidade]; ar = areaCursando(a.curso, a.areaBase);
      let g = has(GRUPO, ar[0]) ? GRUPO[ar[0]] : 'Outras áreas';
      if (!estratos[nv + ' | ' + g]) g = 'Outras áreas';
      e = nv + ' | ' + g;
      if (!estratos[e]) { semEstrato++; return; }
    } else if (OUTROS.indexOf(a.modalidade) >= 0) {
      nv = a.modalidade; ar = areaCursando(a.curso, a.areaBase); e = nv + ' | Todas as áreas';
    } else { desconhecido++; return; }
    a.nivel = nv; a.area = ar[0]; a.inferida = ar[1] ? 'Sim' : 'Não'; a.estrato = e;
    a.hash = fnv(SEMENTE + a.linha);
    (grupos[e] = grupos[e] || []).push(a);
  });
  const novos = [];
  Object.keys(grupos).forEach(function (e) {
    const lst = grupos[e];
    lst.sort(function (x, y) { return x.hash - y.hash || x.linha - y.linha; });
    const nc = nConc[e] || 0, nk = lst.length;
    lst.forEach(function (a, j0) {
      const j = j0 + 1;
      if (nc) {
        const o = Math.max(1, Math.ceil(j * nc / nk));
        a.ordem = o;
        a.lote = (loteDaOrdem[e] && loteDaOrdem[e][o]) || (/\| Todas as áreas$/.test(e) ? 'Outros níveis' : 'Lote 3 (demais)');
      } else { a.ordem = j; a.lote = 'Outros níveis'; }
      novos.push(a);
    });
  });
  const pos = function (a) { const i = LVL.indexOf(a.nivel); return i >= 0 ? i : LVL.length + OUTROS.indexOf(a.nivel); };
  novos.sort(function (x, y) { return pos(x) - pos(y) || cmp(x.estrato, y.estrato) || x.ordem - y.ordem || x.hash - y.hash || x.linha - y.linha; });
  novos.forEach(function (a, k) { a.id = 'F' + String(ultId + k + 1).padStart(4, '0'); });
  const aGravar = novos.filter(function (a) { return !jaCursando[a.linha]; });
  const situacao = {};
  linhas.forEach(function (l, k) { if (!ehCursando(l)) situacao[k] = marcar[k] ? 'Concluiu e cursando' : 'Concluiu'; });
  return {
    novos: aGravar, situacao: situacao,
    info: { semTelefone: nSemTel, nasDuasListas: nAmbos, linhasMarcadas: Object.keys(marcar).length, repetidos: nRep,
      semEstrato: semEstrato, nivelDesconhecido: desconhecido, novos: novos.length, aGravar: aGravar.length, ultId: ultId }
  };
}
