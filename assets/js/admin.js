/* Painel do site do Primavera.
   Três modos: "local" (server.py grava config.js na pasta), "github" (grava config.js no repositório pela API,
   com a chave da pessoa) e "demo" (só neste navegador). Em todos dá para pré-visualizar o rascunho. */
(function () {
  'use strict';
  if (window.top !== window.self) { document.documentElement.hidden = true; return; }

  var d = document;
  function $(id) { return d.getElementById(id); }
  function el(tag, attrs, html) { var e = d.createElement(tag); if (attrs) for (var k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } if (html) e.innerHTML = html; return e; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pega(o, c) { return c.split('.').reduce(function (a, k) { return a == null ? undefined : a[k]; }, o); }
  function poe(o, c, v) { var ks = c.split('.'), u = ks.pop(); ks.forEach(function (k) { if (o[k] == null || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); o[u] = v; }
  function slug(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70); }

  var store = {
    get: function (k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v, fica) { try { (fica ? localStorage : sessionStorage).setItem(k, v); } catch (e) {} },
    del: function (k) { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch (e) {} }
  };

  var modo = '', token = '', repo = '', sha = '', original = null, dados = null, sujo = false, secaoAtual = 'contato';
  var FOTOS = ['fachada-recorte', 'fachada-sem-pessoa', 'primavera1', 'primavera2', 'primavera3', 'primavera4', 'primavera5', 'primavera6', 'primavera7', 'primavera8', 'primavera9', 'primavera10', 'primavera11', 'primavera12', 'dr', 'blog2', 'blog3', 'sobre4', 'day-care']
    .map(function (n) { return 'assets/img/fotos/' + n + '.webp'; });
  var ICONES = [['predio', 'Prédio'], ['mapa', 'Localização'], ['hospital', 'Hospital'], ['conversa', 'Conversa'], ['estrela', 'Estrela'], ['coracao', 'Coração'], ['maos', 'Mãos'], ['casa', 'Casa'], ['relogio', 'Relógio']];

  /* ---------- o que cada seção edita ---------- */
  var SECOES = [
    { id: 'contato', titulo: 'Contato', desc: 'Telefone, endereço e redes. Aparecem no topo, no rodapé e na página de contato.', campos: [
      { k: 'contato.whatsapp', r: 'WhatsApp (só números: 55 + DDD + número)', t: 'tel', valida: function (v) { return /^55\d{10,11}$/.test(v) ? '' : 'Use 55 + DDD + número, só dígitos (12 ou 13).'; } },
      { k: 'contato.telefone', r: 'Telefone como aparece no site' },
      { k: 'contato.email', r: 'E-mail (opcional; vazio = não aparece)', t: 'email' },
      { k: 'contato.endereco', r: 'Endereço' },
      { k: 'contato.cidade', r: 'Cidade/UF', meio: true },
      { k: 'contato.cep', r: 'CEP', meio: true },
      { k: 'contato.horario', r: 'Visitas / horário de atendimento' },
      { k: 'contato.mapa', r: 'Endereço usado no link do Google Maps' },
      { k: 'contato.lat', r: 'Latitude do pino no mapa (ex.: -28.67022)', meio: true },
      { k: 'contato.lng', r: 'Longitude do pino no mapa (ex.: -49.35979)', meio: true },
      { k: 'contato.instagram', r: 'Instagram (link)', t: 'url' },
      { k: 'contato.facebook', r: 'Facebook (link)', t: 'url' },
      { k: 'contato.areaFamiliar', r: 'Área do familiar (link do sistema)', t: 'url' }
    ] },
    { id: 'mensagens', titulo: 'Mensagens do WhatsApp', desc: 'Texto que já vem escrito quando a pessoa toca nos botões.', campos: [
      { k: 'mensagens.padrao', r: 'Botão flutuante, rodapé e demais', t: 'area' },
      { k: 'mensagens.visita', r: 'Botões "Agendar visita" e "Tenho interesse"', t: 'area' },
      { k: 'mensagens.servico', r: 'Botões dos serviços (o nome do serviço entra no fim)', t: 'area' }
    ] },
    { id: 'topo', titulo: 'Página inicial', desc: 'Primeira tela do site.', campos: [
      { k: 'topo.selo', r: 'Texto pequeno acima do título' },
      { k: 'topo.titulo', r: 'Título (primeira linha)', meio: true },
      { k: 'topo.destaque', r: 'Título em verde (segunda parte)', meio: true },
      { k: 'topo.texto', r: 'Texto de apresentação', t: 'area' },
      { k: 'topo.manifesto', r: 'Frase grande que acende ao rolar ("Nosso jeito de cuidar")', t: 'area' },
      { k: 'topo.foto', r: 'Foto do topo', t: 'foto' }
    ] },
    { id: 'diferenciais', titulo: 'Diferenciais', desc: 'Faixa verde escura da página inicial ("Por que o Primavera").', lista: 'diferenciais', nomeItem: 'diferencial', resumo: 'titulo',
      novo: { titulo: 'Novo diferencial', texto: '' }, item: [
        { k: 'titulo', r: 'Título' }, { k: 'texto', r: 'Texto', t: 'area' }] },
    { id: 'servicos', titulo: 'Serviços', desc: 'Residencial, Day Care e Cuidados especiais. Na inicial, a família escolhe pela frase da situação. Também aparecem no Residencial e em Acomodações.', lista: 'servicos', nomeItem: 'serviço', resumo: 'titulo',
      novo: { id: '', titulo: 'Novo serviço', situacao: '', resumo: '', texto: '', itens: [], foto: 'assets/img/fotos/primavera2.webp' }, item: [
        { k: 'titulo', r: 'Nome do serviço' }, { k: 'situacao', r: 'Frase da família na página inicial (ex.: Precisa ficar só por um tempo)' }, { k: 'resumo', r: 'Frase curta (em verde)' }, { k: 'texto', r: 'Descrição', t: 'area' },
        { k: 'itens', r: 'Pontos com ✓ (um por linha)', t: 'linhas' }, { k: 'foto', r: 'Foto', t: 'foto' }] },
    { id: 'ajuda', titulo: 'Ainda não sei', desc: 'Última opção de "O que o seu familiar precisa hoje?", para quem ainda não sabe qual serviço escolher.', campos: [
      { k: 'ajuda.situacao', r: 'Frase da família (vazio = a opção some)' },
      { k: 'ajuda.titulo', r: 'Título' },
      { k: 'ajuda.texto', r: 'Texto', t: 'area' },
      { k: 'ajuda.foto', r: 'Foto', t: 'foto' }
    ] },
    { id: 'faq', titulo: 'Dúvidas frequentes', desc: 'Perguntas e respostas da página Dúvidas. As 4 primeiras também aparecem na inicial. Ajudam o site a aparecer no Google.', lista: 'faq', nomeItem: 'pergunta', resumo: 'p',
      novo: { p: 'Nova pergunta', r: '' }, item: [{ k: 'p', r: 'Pergunta' }, { k: 'r', r: 'Resposta', t: 'area' }] },
    { id: 'listaVisita', titulo: 'Lista para a visita', desc: 'O que a família deve observar ao visitar um residencial (página Dúvidas).', lista: 'listaVisita', nomeItem: 'grupo', resumo: 'titulo',
      novo: { titulo: 'Novo grupo', itens: [] }, item: [
        { k: 'titulo', r: 'Título do grupo' }, { k: 'itens', r: 'Pontos (um por linha: O que olhar | explicação curta)', t: 'linhas' }] },
    { id: 'historia', titulo: 'História', desc: 'Seção "Viva mais, viva Primavera" (inicial mostra os 2 primeiros parágrafos).', campos: [
      { k: 'historia.titulo', r: 'Título' },
      { k: 'historia.paragrafos', r: 'Texto (deixe uma linha em branco entre parágrafos)', t: 'paragrafos' },
      { k: 'historia.citacao', r: 'Frase em destaque (página O Residencial)', t: 'area' },
      { k: 'historia.foto', r: 'Foto', t: 'foto' },
      { k: 'historia.legendaFoto', r: 'Legenda da foto' }
    ] },
    { id: 'galeria', titulo: 'Galeria de fotos', desc: 'Fotos da estrutura. As 9 primeiras aparecem na página inicial; a categoria vira filtro em Acomodações. A primeira foto aparece maior.', lista: 'galeria', nomeItem: 'foto', resumo: 'legenda', miniatura: 'foto',
      novo: { foto: '', legenda: '', categoria: 'Estrutura' }, item: [
        { k: 'foto', r: 'Foto', t: 'foto' }, { k: 'legenda', r: 'Legenda', meio: true }, { k: 'categoria', r: 'Categoria (ex.: Quartos)', meio: true }] },
    { id: 'posts', titulo: 'Blog', desc: 'Artigos do blog. Use "## " no começo da linha para um subtítulo e "- " para itens de lista.', lista: 'posts', nomeItem: 'artigo', resumo: 'titulo', miniatura: 'foto',
      novo: { slug: '', titulo: 'Novo artigo', resumo: '', foto: '', capa: { grande: '', pequeno: '' }, tema: '', conteudo: '', fontes: [] }, item: [
        { k: 'titulo', r: 'Título' }, { k: 'slug', r: 'Endereço (gerado do título se ficar vazio)', meio: true }, { k: 'tema', r: 'Tema (vira filtro)', meio: true },
        { k: 'resumo', r: 'Resumo (aparece no cartão)', t: 'area' }, { k: 'foto', r: 'Foto de capa (vazio = capa com as cores da marca)', t: 'foto' },
        { k: 'capa.grande', r: 'Capa sem foto: texto grande (ex.: 7 mil)', meio: true }, { k: 'capa.pequeno', r: 'Capa sem foto: texto pequeno (ex.: passos por dia)', meio: true },
        { k: 'conteudo', r: 'Texto do artigo', t: 'area', grande: true }, { k: 'fontes', r: 'Fontes (uma por linha: Nome | https://endereço)', t: 'fontes' }] },
    { id: 'trabalhe', titulo: 'Trabalhe conosco', desc: 'Áreas que aparecem na lista do formulário de currículo (página Contato). "Outro" é colocado sozinho no fim.', campos: [
      { k: 'trabalhe.cargos', r: 'Cargos (um por linha)', t: 'linhas' },
      { k: 'trabalhe.email', r: 'E-mail do RH que recebe os currículos (via FormSubmit)', t: 'email' },
      { k: 'trabalhe.whatsapp', r: 'WhatsApp do RH (usado só se o e-mail ficar vazio)', t: 'tel' }
    ], especial: 'curriculos' },
    { id: 'recursos', titulo: 'Avisos e recursos', desc: 'Faixa de aviso no topo e efeitos do site.', campos: [
      { k: 'recursos.aviso.ativo', r: 'Mostrar faixa de aviso no topo de todas as páginas', t: 'liga' },
      { k: 'recursos.aviso.texto', r: 'Texto do aviso', t: 'area' },
      { k: 'recursos.aviso.link', r: 'Link do aviso (opcional)', t: 'url' },
      { k: 'recursos.whatsappFlutuante', r: 'Botão flutuante do WhatsApp', t: 'liga' },
      { k: 'recursos.animacoes', r: 'Animações (flor abrindo, textos entrando)', t: 'liga' }
    ] },
    { id: 'erros', titulo: 'Páginas de erro', desc: 'O site tem páginas próprias para 400, 401, 403, 404, 500 e 503 (manutenção).', especial: 'erros' }
  ];

  /* ---------- modos ---------- */
  function api(caminho, opc) {
    opc = opc || {};
    return fetch('https://api.github.com/repos/' + repo + caminho, {
      method: opc.method || 'GET', cache: 'no-store',
      headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: opc.body ? JSON.stringify(opc.body) : undefined
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.message || ('HTTP ' + r.status)); e.status = r.status; throw e; } return j; }); });
  }
  function b64d(s) { var b = atob(s.replace(/\s/g, '')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new TextDecoder().decode(u); }
  function b64e(str) { var u = new TextEncoder().encode(str), b = ''; for (var i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(b); }
  function lerConfig(src) { return JSON.parse(src.replace(/^[\s\S]*?=\s*/, '').replace(/;\s*$/, '')); }
  function serializar(c) { return 'window.PRIMAVERA = ' + JSON.stringify(c, null, 2) + ';\n'; }
  function erroTxt(e) {
    if (e.status === 401) return 'Chave inválida ou expirada.';
    if (e.status === 403) return 'A chave não tem permissão de escrita neste repositório.';
    if (e.status === 404) return 'Repositório ou arquivo não encontrado.';
    if (e.status === 409) return 'O arquivo mudou enquanto você editava. Recarregue e tente de novo.';
    return 'Erro: ' + e.message;
  }
  function status(id, txt, tipo) { var s = $(id); s.textContent = txt; if (tipo) s.dataset.s = tipo; else delete s.dataset.s; }

  function entrar(m, cfg) {
    modo = m; original = clone(cfg); dados = clone(cfg);
    var rasc = store.get('primavera_rascunho');
    if (m === 'demo' && rasc) { try { dados = JSON.parse(rasc); } catch (e) {} }
    $('entrada').hidden = true; $('painel').hidden = false; $('sair').hidden = m === 'local';
    var rot = { local: 'Salvando neste computador', github: 'Publicando em ' + repo, demo: 'Demonstração: nada muda no site' };
    $('modo').textContent = rot[m]; $('modo').dataset.m = m; $('modo').hidden = false;
    $('salvar').textContent = m === 'github' ? 'Publicar' : m === 'demo' ? 'Guardar rascunho' : 'Salvar';
    montarLateral(); abrirSecao(secaoAtual); marcarSujo(m === 'demo' && !!rasc);
  }

  $('op-local').addEventListener('click', function () { entrar('local', window.PRIMAVERA || {}); });
  $('op-demo').addEventListener('click', function () { entrar('demo', window.PRIMAVERA || {}); });
  $('op-github').addEventListener('click', function () { $('form-github').hidden = false; $('token').focus(); });
  $('form-github').addEventListener('submit', function (e) {
    e.preventDefault();
    token = $('token').value.trim(); repo = $('repo').value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return status('st-entrar', 'Repositório no formato dono/nome.', 'ruim');
    if (!token || !/^[A-Za-z0-9_]+$/.test(token)) return status('st-entrar', 'Cole a chave de acesso.', 'ruim');
    store.set('primavera_token', token, $('lembrar').checked); store.set('primavera_repo', repo, true);
    $('token').value = '';
    conectarGithub();
  });
  function conectarGithub() {
    status('st-entrar', 'Verificando…', 'ocupado');
    api('').then(function (r) {
      if (!r.permissions || !r.permissions.push) { var e = new Error('sem escrita'); e.status = 403; throw e; }
      return api('/contents/config.js?ref=main');
    }).then(function (j) { sha = j.sha; entrar('github', lerConfig(b64d(j.content))); })
      .catch(function (e) { $('form-github').hidden = false; status('st-entrar', erroTxt(e), 'ruim'); store.del('primavera_token'); });
  }
  $('sair').addEventListener('click', function () { if (sujo && !confirm('Sair sem salvar as alterações?')) return; store.del('primavera_token'); location.reload(); });

  // servidor local ligado?
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    fetch('api/estado', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.local) { $('op-local').hidden = false; $('op-local').classList.add('sugerida'); }
    }).catch(function () {});
  }
  repo = store.get('primavera_repo') || $('repo').value; $('repo').value = repo;
  token = store.get('primavera_token') || '';
  if (token) { $('form-github').hidden = false; conectarGithub(); }

  /* ---------- lateral ---------- */
  function montarLateral() {
    var n = $('lateral'); n.innerHTML = '';
    SECOES.forEach(function (s) {
      var b = el('button', { type: 'button', 'data-id': s.id, text: s.titulo });
      if (s.lista) { var q = el('small', { text: String((pega(dados, s.lista) || []).length) }); b.appendChild(q); }
      b.addEventListener('click', function () { abrirSecao(s.id); });
      n.appendChild(b);
    });
  }
  function abrirSecao(id) {
    secaoAtual = id;
    Array.prototype.forEach.call($('lateral').children, function (b) { b.setAttribute('aria-current', String(b.dataset.id === id)); });
    var s = SECOES.filter(function (x) { return x.id === id; })[0];
    var c = $('conteudo'); c.innerHTML = '';
    c.appendChild(el('h1', { text: s.titulo }));
    c.appendChild(el('p', { class: 'sub', text: s.desc }));
    if (s.campos) { var g = el('div', { class: 'cartao grade2' }); s.campos.forEach(function (f) { g.appendChild(campo(f, dados, f.k)); }); c.appendChild(g); }
    if (s.lista) c.appendChild(lista(s));
    if (s.especial === 'erros') c.appendChild(paginaErros());
    if (s.especial === 'curriculos') c.appendChild(listaCurriculos());
    c.scrollTop = 0; window.scrollTo(0, 0);
  }

  /* ---------- campos ---------- */
  function campo(f, alvo, chave) {
    var w = el('div', { class: 'campo' + (f.meio ? '' : ' cheio') });
    var id = 'c-' + Math.random().toString(36).slice(2, 9);
    var v = pega(alvo, chave);
    var lab = el('label', { for: id, text: f.r });
    var inp;
    if (f.t === 'liga') {
      w.className = 'campo cheio liga';
      inp = el('input', { type: 'checkbox', id: id });
      inp.checked = v === undefined ? chave.indexOf('aviso') < 0 : !!v;
      inp.addEventListener('change', function () { poe(alvo, chave, inp.checked); marcarSujo(true); });
      var sw = el('span', { class: 'chave' }); sw.appendChild(inp); sw.appendChild(el('i'));
      w.appendChild(lab); w.appendChild(sw); return w;
    }
    if (f.t === 'area' || f.t === 'linhas' || f.t === 'paragrafos' || f.t === 'fontes') {
      inp = el('textarea', { id: id, rows: f.grande ? 18 : f.t === 'paragrafos' ? 10 : 3 });
      inp.value = f.t === 'linhas' ? (v || []).join('\n') : f.t === 'paragrafos' ? (v || []).join('\n\n') : f.t === 'fontes' ? (v || []).map(function (x) { return x.nome + ' | ' + x.url; }).join('\n') : (v || '');
      inp.addEventListener('input', function () {
        var val = inp.value;
        if (f.t === 'linhas') val = val.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        if (f.t === 'fontes') val = val.split('\n').map(function (l) { var i = l.lastIndexOf('|'); return i < 0 ? { nome: l.trim(), url: '' } : { nome: l.slice(0, i).trim(), url: l.slice(i + 1).trim() }; }).filter(function (x) { return x.nome; });
        if (f.t === 'paragrafos') val = val.split(/\n\s*\n/).map(function (s) { return s.trim().replace(/\n/g, ' '); }).filter(Boolean);
        poe(alvo, chave, val); marcarSujo(true); if (f.aoMudar) f.aoMudar();
      });
    } else if (f.t === 'icone') {
      inp = el('select', { id: id });
      ICONES.forEach(function (o) { var op = el('option', { value: o[0], text: o[1] }); if (o[0] === v) op.selected = true; inp.appendChild(op); });
      inp.addEventListener('change', function () { poe(alvo, chave, inp.value); marcarSujo(true); });
    } else {
      inp = el('input', { id: id, type: f.t === 'foto' ? 'text' : (f.t || 'text'), spellcheck: f.t ? 'false' : 'true' });
      inp.value = v == null ? '' : v;
      inp.addEventListener('input', function () {
        poe(alvo, chave, f.t === 'tel' ? inp.value.replace(/\D/g, '') : inp.value.trim());
        if (f.valida) { var m = f.valida(pega(alvo, chave)); inp.setAttribute('aria-invalid', String(!!m)); erro.textContent = m; }
        marcarSujo(true); if (f.aoMudar) f.aoMudar(); if (f.t === 'foto') atualizaMini();
      });
    }
    w.appendChild(lab); w.appendChild(inp);
    var erro = el('p', { class: 'erro' }); w.appendChild(erro);
    if (f.t === 'foto') {
      var mini = el('img', { class: 'mini', alt: '' });
      var atualizaMini = function () { var u = inp.value.trim(); mini.hidden = !u; if (u) mini.src = u; };
      atualizaMini();
      var ops = el('div', { class: 'foto-ops' });
      var sel = el('select', { 'aria-label': 'Escolher uma foto do site' });
      sel.appendChild(el('option', { value: '', text: 'Escolher foto do site…' }));
      FOTOS.forEach(function (u) { sel.appendChild(el('option', { value: u, text: u.split('/').pop() })); });
      sel.addEventListener('change', function () { if (!sel.value) return; inp.value = sel.value; inp.dispatchEvent(new Event('input')); sel.value = ''; });
      var up = el('label', { class: 'btn btn-sm' }); up.textContent = 'Enviar foto';
      var file = el('input', { type: 'file', accept: 'image/*', hidden: '' }); up.appendChild(file);
      file.addEventListener('change', function () {
        if (!file.files[0]) return;
        up.classList.add('ocupado');
        enviarFoto(file.files[0]).then(function (u) { inp.value = u; inp.dispatchEvent(new Event('input')); toast('Foto pronta', modo === 'github' ? 'Enviada ao repositório. Publique para usar no site.' : ''); })
          .catch(function (e) { toast('Não deu para enviar a foto', e.message || ''); })
          .then(function () { up.classList.remove('ocupado'); file.value = ''; });
      });
      ops.appendChild(sel); ops.appendChild(up);
      w.appendChild(mini); w.appendChild(ops);
    }
    return w;
  }

  /* reduz a foto no navegador (máx. 1600 px, WebP) antes de enviar */
  function reduzir(arq) {
    return new Promise(function (ok, falha) {
      var img = new Image(), u = URL.createObjectURL(arq);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = d.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        var dataUrl = c.toDataURL('image/webp', .8);
        if (!/^data:image\/webp/.test(dataUrl)) dataUrl = c.toDataURL('image/jpeg', .85);
        ok(dataUrl);
      };
      img.onerror = function () { falha(new Error('Arquivo de imagem inválido.')); };
      img.src = u;
    });
  }
  function enviarFoto(arq) {
    return reduzir(arq).then(function (dataUrl) {
      var ext = /webp/.test(dataUrl.slice(0, 20)) ? 'webp' : 'jpg';
      var nome = slug(arq.name.replace(/\.[^.]+$/, '')) || 'foto';
      if (modo === 'local') {
        return fetch('api/foto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: nome + '.' + ext, dados: dataUrl }) })
          .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.erro || 'Falha'); return j.caminho; });
      }
      if (modo === 'github') {
        var caminho = 'assets/img/uploads/' + nome + '-' + Date.now().toString(36) + '.' + ext;
        return api('/contents/' + caminho, { method: 'PUT', body: { message: 'Painel: envia foto ' + nome, content: dataUrl.split(',')[1], branch: 'main' } }).then(function () { return caminho; });
      }
      if (dataUrl.length > 900000) throw new Error('Na demonstração use fotos menores (a foto fica guardada no navegador).');
      return dataUrl;
    });
  }

  /* ---------- listas ---------- */
  function lista(s) {
    var box = el('div', { class: 'lista' });
    var itens = pega(dados, s.lista); if (!Array.isArray(itens)) { itens = []; poe(dados, s.lista, itens); }
    itens.forEach(function (it, i) {
      var det = el('details', { class: 'item' });
      var sum = el('summary');
      if (s.miniatura && it[s.miniatura]) sum.appendChild(el('img', { src: it[s.miniatura], alt: '', class: 'sum-mini' }));
      var tit = el('span', { class: 'sum-tit', text: it[s.resumo] || '(sem título)' }); sum.appendChild(tit);
      var acoes = el('span', { class: 'sum-acoes' });
      [['↑', 'Subir', -1], ['↓', 'Descer', 1]].forEach(function (a) {
        var b = el('button', { type: 'button', class: 'mini-btn', 'aria-label': a[1] + ' ' + s.nomeItem, title: a[1], text: a[0] });
        b.disabled = (a[2] < 0 && i === 0) || (a[2] > 0 && i === itens.length - 1);
        b.addEventListener('click', function (e) { e.preventDefault(); var j = i + a[2]; var t = itens[i]; itens[i] = itens[j]; itens[j] = t; marcarSujo(true); abrirSecao(s.id); });
        acoes.appendChild(b);
      });
      var del = el('button', { type: 'button', class: 'mini-btn perigo', 'aria-label': 'Remover ' + s.nomeItem, title: 'Remover', text: '✕' });
      del.addEventListener('click', function (e) { e.preventDefault(); if (!confirm('Remover "' + (it[s.resumo] || s.nomeItem) + '"?')) return; itens.splice(i, 1); marcarSujo(true); montarLateral(); abrirSecao(s.id); toast('Removido', 'Você ainda pode descartar as alterações.'); });
      acoes.appendChild(del); sum.appendChild(acoes);
      det.appendChild(sum);
      var g = el('div', { class: 'grade2' });
      s.item.forEach(function (f) {
        var ff = Object.assign({}, f);
        if (f.k === s.resumo) ff.aoMudar = function () { tit.textContent = it[s.resumo] || '(sem título)'; if (s.id === 'posts' && !it._slugManual) { it.slug = slug(it.titulo); var sl = g.querySelector('[data-k="slug"] input'); if (sl) sl.value = it.slug; } };
        if (f.k === 'slug') ff.aoMudar = function () { it._slugManual = true; it.slug = slug(it.slug); };
        var c = campo(ff, it, f.k); c.dataset.k = f.k; g.appendChild(c);
      });
      det.appendChild(g); box.appendChild(det);
    });
    var add = el('button', { type: 'button', class: 'btn add', text: '+ Adicionar ' + s.nomeItem });
    add.addEventListener('click', function () {
      var n = clone(s.novo); if (s.id === 'servicos') n.id = 'servico-' + (itens.length + 1); if (s.id === 'posts') n.slug = 'novo-artigo-' + (itens.length + 1);
      itens.push(n); marcarSujo(true); montarLateral(); abrirSecao(s.id);
      var ult = $('conteudo').querySelectorAll('details.item'); if (ult.length) { ult[ult.length - 1].open = true; ult[ult.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
    box.appendChild(add);
    return box;
  }

  function listaCurriculos() {
    var w = el('div', { class: 'cartao' });
    w.appendChild(el('h2', { class: 'h-cartao', text: 'Currículos recebidos' }));
    if (modo !== 'local') {
      w.appendChild(el('p', { class: 'sub', text: 'Os currículos enviados pelo site ficam guardados no servidor do site (pasta curriculos). Abra o painel no computador com o servidor ligado para ver a lista. No site estático (GitHub Pages) os candidatos enviam pelo WhatsApp.' }));
      return w;
    }
    var lista = el('div', { class: 'cvs', text: 'Carregando…' }); w.appendChild(lista);
    fetch('api/curriculos', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      lista.textContent = '';
      if (!j.itens || !j.itens.length) { lista.appendChild(el('p', { class: 'sub', text: 'Nenhum currículo recebido ainda.' })); return; }
      j.itens.forEach(function (c) {
        var li = el('div', { class: 'cv' });
        li.appendChild(el('b', { text: c.nome }));
        li.appendChild(el('span', { text: c.cargo + ' · ' + c.data }));
        li.appendChild(el('span', { text: c.fone + ' · ' + c.email + (c.cidade ? ' · ' + c.cidade : '') }));
        if (c.mensagem) li.appendChild(el('p', { text: c.mensagem }));
        if (c.arquivo) li.appendChild(el('a', { href: 'api/curriculo-arquivo?id=' + encodeURIComponent(c.id), target: '_blank', rel: 'noopener', class: 'btn btn-sm', text: 'Abrir currículo' }));
        lista.appendChild(li);
      });
    }).catch(function () { lista.textContent = 'Não foi possível carregar a lista.'; });
    return w;
  }

  function paginaErros() {
    var w = el('div', { class: 'cartao' });
    var cods = [['400', 'Pedido inválido'], ['401', 'Acesso restrito'], ['403', 'Acesso negado'], ['404', 'Página não encontrada'], ['500', 'Erro no servidor'], ['503', 'Manutenção']];
    var ul = el('ul', { class: 'erros' });
    cods.forEach(function (c) { var li = el('li'); li.appendChild(el('b', { text: c[0] })); li.appendChild(el('span', { text: c[1] })); var a = el('a', { href: c[0] + '.html', target: '_blank', rel: 'noopener', text: 'Ver página' }); li.appendChild(a); ul.appendChild(li); });
    w.appendChild(ul);
    w.appendChild(el('p', { class: 'sub' }, 'No GitHub Pages, o 404 aparece sozinho em qualquer endereço que não existe. Os outros códigos são usados quando o site roda num servidor (o <code>server.py</code> local ou o Apache, pelo arquivo <code>.htaccess</code>). Para colocar o site em manutenção no servidor local, crie um arquivo vazio chamado <code>MANUTENCAO</code> na pasta do site.'));
    return w;
  }

  /* ---------- salvar ---------- */
  function limpar(c) {
    c = clone(c);
    (c.posts || []).forEach(function (p) { delete p._slugManual; if (!p.slug) p.slug = slug(p.titulo); });
    (c.servicos || []).forEach(function (s) { if (!s.id) s.id = slug(s.titulo); });
    return c;
  }
  function validar(c) {
    if (!/^55\d{10,11}$/.test(String((c.contato || {}).whatsapp || ''))) { abrirSecao('contato'); return 'Confira o WhatsApp em Contato (55 + DDD + número).'; }
    var slugs = {}, dup = '';
    (c.posts || []).forEach(function (p) { if (slugs[p.slug]) dup = p.slug; slugs[p.slug] = 1; });
    if (dup) { abrirSecao('posts'); return 'Dois artigos com o mesmo endereço: ' + dup; }
    return '';
  }
  function marcarSujo(v) { sujo = v; $('rodape-salvar').classList.toggle('mostra', v); status('st-salvar', v ? 'Alterações não salvas' : 'Tudo salvo', v ? 'aviso' : 'ok'); }

  $('previa').addEventListener('click', function () {
    store.set('primavera_rascunho', JSON.stringify(limpar(dados)), true);
    window.open('index.html?rascunho=1', '_blank', 'noopener');
  });
  $('desfazer').addEventListener('click', function () {
    if (!confirm('Descartar todas as alterações não salvas?')) return;
    dados = clone(original); store.del('primavera_rascunho'); montarLateral(); abrirSecao(secaoAtual); marcarSujo(false);
  });
  $('salvar').addEventListener('click', function () {
    var c = limpar(dados), m = validar(c);
    if (m) { status('st-salvar', m, 'ruim'); return; }
    var bt = $('salvar'); bt.disabled = true; status('st-salvar', 'Salvando…', 'ocupado');
    var p;
    if (modo === 'demo') { store.set('primavera_rascunho', JSON.stringify(c), true); p = Promise.resolve('Rascunho guardado neste navegador. Use "Pré-visualizar" para ver.'); }
    else if (modo === 'local') {
      p = fetch('api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.erro || 'Falha ao salvar'); return 'Salvo. Recarregue o site para ver.' + (j.aviso ? ' ' + j.aviso : ''); });
    } else {
      p = api('/contents/config.js', { method: 'PUT', body: { message: 'Painel: atualiza o conteúdo do site', content: b64e(serializar(c)), sha: sha, branch: 'main' } })
        .then(function (r) { sha = r.content.sha; return 'Publicado! O site atualiza em cerca de 1 minuto.'; });
    }
    p.then(function (msg) { original = clone(c); /* 'dados' continua o mesmo objeto: os campos abertos na tela escrevem nele */ if (modo !== 'demo') store.del('primavera_rascunho'); marcarSujo(false); status('st-salvar', msg, 'ok'); $('rodape-salvar').classList.add('mostra'); toast(modo === 'github' ? 'Publicado' : 'Salvo', msg); setTimeout(function () { if (!sujo) $('rodape-salvar').classList.remove('mostra'); }, 6000); })
      .catch(function (e) { status('st-salvar', e.status ? erroTxt(e) : (e.message || 'Erro ao salvar'), 'ruim'); })
      .then(function () { bt.disabled = false; });
  });
  addEventListener('beforeunload', function (e) { if (sujo) { e.preventDefault(); e.returnValue = ''; } });
  d.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 's' && !$('painel').hidden) { e.preventDefault(); $('salvar').click(); } });

  function toast(t, txt) {
    var box = $('toasts'), n = el('div', { class: 'toast', role: 'status' });
    n.appendChild(el('b', { text: t })); if (txt) n.appendChild(el('span', { text: txt }));
    box.appendChild(n); while (box.children.length > 3) box.firstChild.remove();
    requestAnimationFrame(function () { requestAnimationFrame(function () { n.classList.add('visivel'); }); });
    setTimeout(function () { n.classList.add('saindo'); setTimeout(function () { n.remove(); }, 250); }, 3600);
  }
})();
