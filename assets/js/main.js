/* Primavera Residencial Geriátrico · site
   Lê o conteúdo de config.js (editado pelo painel /admin.html) e monta as partes dinâmicas.
   Movimento: texto que entra palavra a palavra, flor que abre, galeria com filtro e foto ampliada, toasts.
   Tudo respeita "reduzir movimento". */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var C = window.PRIMAVERA || {};
  var reduz = !root.classList.contains('js-anima');

  /* rascunho do painel (só com ?rascunho=1, e só neste navegador) */
  try {
    if (/[?&]rascunho=1/.test(location.search)) {
      var r = localStorage.getItem('primavera_rascunho');
      if (r) { C = JSON.parse(r); mostrarFaixaRascunho(); }
    }
  } catch (e) {}

  if (C.recursos && C.recursos.animacoes === false) { root.classList.remove('js-anima'); root.classList.add('sem-movimento'); reduz = true; }

  /* ---------- utilidades ---------- */
  function $(s, el) { return (el || d).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pega(caminho) { return caminho.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, C); }
  function urlSegura(u) { u = String(u || '').trim(); return /^(https?:\/\/|assets\/|data:image\/)/i.test(u) ? u : ''; }
  function wa(tipo, extra) {
    var c = C.contato || {}, m = C.mensagens || {};
    var num = String(c.whatsapp || '5548996081779').replace(/\D/g, '');
    var fixas = { duvida: 'Olá! Vim pelo site do Primavera e tenho uma dúvida: ', indeciso: 'Olá! Vim pelo site do Primavera. Ainda não sei qual serviço é melhor para o meu familiar. Podem me ajudar?' };
    var txt = (fixas[tipo] || m[tipo] || m.padrao || '') + (extra || '');
    return 'https://wa.me/' + num + (txt ? '?text=' + encodeURIComponent(txt) : '');
  }
  function numero() { return String((C.contato || {}).whatsapp || '5548996081779').replace(/\D/g, ''); }
  var G = window.PRIMAVERA_GERADO || { artigos: [], menores: [] };
  var rascunho = /[?&]rascunho=1/.test(location.search);
  /* <img> com versão menor para o celular, quando existe (assets/img/fotos/<nome>-640.webp) */
  function conjunto(src, w) { var m = /^assets\/img\/fotos\/([\w-]+)\.webp$/.exec(src); return m && G.menores.indexOf(m[1]) > -1 ? 'assets/img/fotos/' + m[1] + '-640.webp 640w, ' + src + ' ' + w + 'w' : ''; }
  function foto(src, alt, w, h, sizes, extra) {
    src = urlSegura(src); var c = conjunto(src, w);
    return '<img src="' + esc(src) + '"' + (c ? ' srcset="' + c + '" sizes="' + (sizes || '(max-width: 860px) 92vw, 33vw') + '"' : '') + ' alt="' + esc(alt) + '"' + (extra || ' loading="lazy"') + ' width="' + w + '" height="' + h + '">';
  }
  function mascaraFone(campo) {
    campo.addEventListener('input', function () {
      var v = campo.value.replace(/\D/g, '').slice(0, 11);
      campo.value = v.length > 6 ? '(' + v.slice(0, 2) + ') ' + v.slice(2, v.length - 4) + '-' + v.slice(-4) : v.length > 2 ? '(' + v.slice(0, 2) + ') ' + v.slice(2) : v;
    });
  }
  /* validação dos formulários: marca o campo, devolve se está tudo certo e leva o foco ao primeiro erro */
  function validador(f) {
    f.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid') === 'true') e.target.removeAttribute('aria-invalid'); });
    return function () {
      var v = { ok: true, primeiro: null };
      v.marca = function (campo, ruim) { campo.removeAttribute('aria-invalid'); if (ruim) { void campo.offsetWidth; campo.setAttribute('aria-invalid', 'true'); v.ok = false; v.primeiro = v.primeiro || campo; } };
      v.fim = function () { if (!v.ok) v.primeiro.focus(); return v.ok; };
      return v;
    };
  }
  function copiar(texto, titulo, aviso) {
    (navigator.clipboard ? navigator.clipboard.writeText(texto) : Promise.reject()).then(function () { toast(titulo, aviso); }, function () { toast('Não deu para copiar', 'Selecione o texto e copie manualmente.'); });
  }
  /* no celular abre a lista de aplicativos; no computador, o WhatsApp com o texto pronto para escolher o contato */
  function compartilhar(titulo, texto, url) {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: titulo, text: texto, url: url }).catch(function () {});
    window.open('https://wa.me/?text=' + encodeURIComponent(texto + '\n' + url), '_blank', 'noopener');
  }
  /* liga cada mensagem de erro ao seu campo, para leitores de tela */
  function descreverCampos() {
    $$('.campo').forEach(function (c, i) {
      var m = $('.erro-campo', c), f = $('input,select,textarea', c); if (!m || !f) return;
      m.id = m.id || 'erro-' + i; f.setAttribute('aria-describedby', ((f.getAttribute('aria-describedby') || '') + ' ' + m.id).trim());
    });
  }
  function mapaUrl() {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(((C.contato || {}).mapa) || 'Rua Elaine Cristine Milanese, Criciúma - SC');
  }

  /* ---------- textos simples do config ---------- */
  function aplicarTextos() {
    $$('[data-cfg]').forEach(function (el) { var v = pega(el.dataset.cfg); if (typeof v === 'string' && v) el.textContent = v; });
    $$('[data-cfg-src]').forEach(function (el) { var v = urlSegura(pega(el.dataset.cfgSrc)); if (!v) return; var c = conjunto(v, +el.getAttribute('width') || 1000); if (c) { el.sizes = '(max-width: 860px) 92vw, 50vw'; el.srcset = c; } else el.removeAttribute('srcset'); if (el.getAttribute('src') !== v) el.src = v; });
    $$('[data-cfg-href]').forEach(function (el) { var v = urlSegura(pega(el.dataset.cfgHref)); if (v) el.href = v; else el.hidden = true; });
    $$('[data-cfg-mail]').forEach(function (el) { var v = pega(el.dataset.cfgMail); if (v) el.href = 'mailto:' + v; });
    $$('[data-se]').forEach(function (el) { el.hidden = !pega(el.dataset.se); });
    $$('[data-wa]').forEach(function (el) { el.href = wa(el.dataset.wa); });
    $$('[data-mapa-link]').forEach(function (el) { el.href = mapaUrl(); });
    $$('[data-tel]').forEach(function (el) { el.href = 'tel:+' + numero(); });
    $$('[data-ano]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
    var rec = C.recursos || {};
    if (rec.whatsappFlutuante === false) $$('[data-wa-flutuante]').forEach(function (el) { el.hidden = true; });
    var av = rec.aviso || {};
    if (av.ativo && av.texto) {
      var box = $('[data-aviso]');
      if (box) {
        box.hidden = false; $('[data-aviso-texto]', box).textContent = av.texto;
        var l = $('[data-aviso-link]', box), u = urlSegura(av.link) || (/^[\w-]+\.html/.test(av.link || '') ? av.link : '');
        if (u) { l.href = u; l.hidden = false; }
      }
    }
  }

  /* ---------- blocos montados ---------- */
  var R = {};
  R.diferenciais = function (el) {
    el.innerHTML = (C.diferenciais || []).map(function (x, i) {
      return '<li class="revelar" data-atraso="' + (i * 90) + '"><h3>' + esc(x.titulo) + '</h3><p>' + esc(x.texto) + '</p></li>';
    }).join('');
  };
  function listaItens(itens) {
    return itens && itens.length ? '<ul class="lista-check">' + itens.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '';
  }
  /* a família escolhe a frase que descreve o momento dela e vê o serviço indicado.
     No computador: frases à esquerda, serviço à direita. No celular: abre embaixo da frase tocada. */
  function situacoes() {
    var l = (C.servicos || []).filter(function (x) { return x.titulo; }).map(function (x) { return { id: x.id || '', frase: x.situacao || x.resumo || x.titulo, titulo: x.titulo, resumo: x.resumo, texto: x.texto, foto: x.foto, servico: true }; });
    var a = C.ajuda || {};
    if (a.situacao) l.push({ frase: a.situacao, titulo: a.titulo, texto: a.texto, foto: a.foto });
    return l;
  }
  R.situacoes = function (el) {
    var s = situacoes(), cel = matchMedia('(max-width: 860px)'), aberto = cel.matches ? -1 : 0;
    if (!s.length) { el.closest('section').hidden = true; return; }
    el.innerHTML = s.map(function (x, i) {
      var acoes = x.servico
        ? '<a class="btn btn-primario" href="#visita" data-interesse="' + esc(x.titulo) + '">Agendar uma visita</a><a class="btn btn-claro" target="_blank" rel="noopener" href="' + esc(wa('servico', x.titulo)) + '">Perguntar no WhatsApp</a>' +
          '<a class="link-seta" href="acomodacoes.html#' + esc(x.id) + '">Ver detalhes <span class="so-leitor">de ' + esc(x.titulo) + '</span> <span aria-hidden="true">→</span></a>'
        : '<a class="btn btn-primario" target="_blank" rel="noopener" href="' + esc(wa('indeciso')) + '">Conversar no WhatsApp</a><a class="btn btn-claro" href="tel:+' + numero() + '">Ligar agora</a>' +
          '<a class="link-seta" href="duvidas.html#lista">O que observar na visita <span aria-hidden="true">→</span></a>';
      return '<button class="sit" type="button" id="sit-' + i + '" aria-expanded="' + (i === aberto) + '" aria-controls="sit-p-' + i + '"><span class="sit-frase">' + esc(x.frase) + '</span><span class="sit-nome">' + esc(x.servico ? x.titulo : 'A equipe ajuda você a escolher') + '</span></button>' +
        '<div class="sit-painel' + (i === aberto ? ' aberto' : '') + '" id="sit-p-' + i + '" role="region" aria-labelledby="sit-' + i + '"><div class="sit-foto">' + foto(x.foto, '', 1000, 563, '(max-width: 860px) 92vw, 60vw') + '</div>' +
        '<h3>' + esc(x.titulo) + '</h3>' + (x.resumo ? '<p class="resumo">' + esc(x.resumo) + '</p>' : '') + '<p>' + esc(x.texto) + '</p><div class="acoes">' + acoes + '</div></div>';
    }).join('');
    var bts = $$('.sit', el), paineis = $$('.sit-painel', el);
    function mostra(i, mexe) {
      aberto = i; el.classList.add('tocou');
      bts.forEach(function (b, j) { b.setAttribute('aria-expanded', String(i === j)); });
      paineis.forEach(function (p, j) { p.classList.toggle('aberto', i === j); p.classList.toggle('entrando', i === j && !!mexe && !reduz); });
    }
    bts.forEach(function (b, i) {
      b.addEventListener('click', function () {
        if (aberto === i && !cel.matches) return;
        var y = b.getBoundingClientRect().top;
        mostra(aberto === i ? -1 : i, true);
        var dif = b.getBoundingClientRect().top - y; // a frase tocada não sai do lugar quando a de cima fecha
        if (Math.abs(dif) > 1) scrollBy({ top: dif, behavior: 'instant' });
      });
    });
    cel.addEventListener('change', function () { mostra(cel.matches ? -1 : Math.max(0, aberto)); });
  };
  R['servicos-cartoes'] = function (el) {
    el.innerHTML = (C.servicos || []).map(function (x, i) {
      return '<article class="cartao-servico revelar" data-atraso="' + (i * 90) + '">' + foto(x.foto, '', 1000, 625) + '<div><h3>' + esc(x.titulo) + '</h3><p>' + esc(x.texto) + '</p><a class="link-seta" href="acomodacoes.html#' + esc(x.id || '') + '">Conhecer <span class="so-leitor">' + esc(x.titulo) + '</span> <span aria-hidden="true">→</span></a></div></article>';
    }).join('');
  };
  R['servicos-linhas'] = function (el) {
    el.innerHTML = (C.servicos || []).map(function (x) {
      return '<article class="linha-servico" id="' + esc(x.id || '') + '"><div class="linha-foto revelar">' + foto(x.foto, x.titulo, 1000, 750, '(max-width: 860px) 92vw, 50vw') + '</div>' +
        '<div class="revelar" data-atraso="100"><h3 class="h2">' + esc(x.titulo) + '</h3><p class="resumo">' + esc(x.resumo) + '</p><p>' + esc(x.texto) + '</p>' + listaItens(x.itens) +
        '<div class="acoes"><a class="btn btn-claro" target="_blank" rel="noopener" href="' + esc(wa('servico', x.titulo)) + '">Falar sobre ' + esc(x.titulo) + '</a></div></div></article>';
    }).join('');
  };
  R.faq = function (el) {
    var l = (C.faq || []).filter(function (x) { return x.p && x.r; });
    el.innerHTML = l.slice(0, +el.dataset.limite || l.length).map(function (x) {
      return '<details class="faq-item" name="faq"><summary><span>' + esc(x.p) + '</span></summary><div class="faq-r"><p>' + esc(x.r) + '</p>' +
        '<a class="link-seta" target="_blank" rel="noopener" href="' + esc(wa('duvida', x.p)) + '">Perguntar sobre isso no WhatsApp <span aria-hidden="true">→</span></a></div></details>';
    }).join('');
    if (!el.children.length) el.closest('section').hidden = true;
  };

  /* lista para a visita: marcações guardadas só neste aparelho */
  R['lista-visita'] = function (el) {
    var grupos = (C.listaVisita || []).filter(function (g) { return g.itens && g.itens.length; }), secao = el.closest('section');
    if (!grupos.length) { secao.hidden = true; return; }
    el.innerHTML = grupos.map(function (g) {
      return '<section class="lista-grupo"><h3>' + esc(g.titulo) + '</h3><ul>' + g.itens.map(function (i) {
        var p = String(i).split('|'), tit = p[0].trim(), det = (p[1] || '').trim();
        return '<li><label><input type="checkbox" value="' + esc(tit) + '"><span><b>' + esc(tit) + '</b>' + (det ? '<small>' + esc(det) + '</small>' : '') + '</span></label></li>';
      }).join('') + '</ul></section>';
    }).join('');
    var caixas = $$('input', el), conta = $('[data-lista-conta]'), limpar = $('[data-lista-limpar]'), marcados = [];
    try { marcados = JSON.parse(localStorage.getItem('primavera_lista') || '[]'); } catch (e) {}
    caixas.forEach(function (c) { c.checked = marcados.indexOf(c.value) > -1; });
    function atualiza() {
      var n = caixas.filter(function (c) { return c.checked; });
      conta.textContent = n.length ? n.length + ' de ' + caixas.length + ' conferidos' : caixas.length + ' pontos para conferir';
      conta.parentElement.style.setProperty('--feito', (n.length / caixas.length).toFixed(3)); limpar.hidden = !n.length;
      try { localStorage.setItem('primavera_lista', JSON.stringify(n.map(function (c) { return c.value; }))); } catch (e) {}
    }
    el.addEventListener('change', atualiza); atualiza();
    limpar.addEventListener('click', function () { caixas.forEach(function (c) { c.checked = false; }); atualiza(); caixas[0].focus({ preventScroll: true }); });
    $('[data-lista-enviar]').addEventListener('click', function () {
      compartilhar('Lista para a visita', 'O que observar na visita ao residencial:\n' + grupos.map(function (g) {
        return '\n*' + g.titulo + '*\n' + g.itens.map(function (i) { var x = String(i).split('|')[0].trim(); return (caixas.some(function (c) { return c.checked && c.value === x; }) ? '✅ ' : '▫️ ') + x; }).join('\n');
      }).join('\n') + '\n', location.href.split(/[?#]/)[0] + '#lista');
    });
    $('[data-lista-imprimir]').addEventListener('click', function () {
      root.classList.add('so-lista'); addEventListener('afterprint', function f() { removeEventListener('afterprint', f); root.classList.remove('so-lista'); }); window.print();
    });
  };
  R['historia-paragrafos'] = function (el) {
    var ps = ((C.historia || {}).paragrafos || []);
    var lim = +el.dataset.limite || ps.length;
    el.innerHTML = ps.slice(0, lim).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
  };

  /* galeria */
  function botaoFoto(x, i, atraso) {
    return '<button class="foto' + (atraso ? ' revelar" data-atraso="' + Math.min(i, 8) * 50 : '') + '" type="button" data-i="' + i + '" aria-label="Ampliar foto: ' + esc(x.legenda || 'ambiente') + '">' + foto(x.foto, '', 1000, 700) + '<span class="foto-leg" aria-hidden="true">' + esc(x.legenda || '') + '</span></button>';
  }
  function ligarFotos(el, lista) { $$('.foto', el).forEach(function (b) { b.addEventListener('click', function () { abrirLuz(lista, +b.dataset.i, b); }); }); }
  R.galeria = function (el) {
    var cat = el.dataset.categoria || '';
    var lista = (C.galeria || []).filter(function (x) { return urlSegura(x.foto) && (!cat || x.categoria === cat); });
    // com um número de fotos múltiplo de 3, a primeira ocupa 4 espaços e a grade fecha certinho
    el.classList.toggle('com-destaque', lista.length >= 6 && lista.length % 3 === 0);
    el.innerHTML = lista.map(function (x, i) { return botaoFoto(x, i, true); }).join('') || '<p class="vazio">Nenhuma foto nesta categoria.</p>';
    ligarFotos(el, lista);
    observarRevelar(el);
  };
  R['galeria-faixa'] = function (el) {
    var g = (C.galeria || []).filter(function (x) { return urlSegura(x.foto); }).slice(0, +el.dataset.limite || 99);
    el.innerHTML = g.map(function (x, i) { return botaoFoto(x, i); }).join('');
    ligarFotos(el, g);
  };
  /* filtros (fotos e artigos): botões que ficam pressionados, com a quantidade ao lado */
  function filtros(el, todos, opcoes, total, escolher, inicial) {
    if (opcoes.length < 2) { el.hidden = true; return; }
    el.innerHTML = [{ nome: todos, valor: '', n: total }].concat(opcoes).map(function (o) {
      return '<button class="filtro" type="button" aria-pressed="' + (o.valor === (inicial || '')) + '" data-valor="' + esc(o.valor) + '">' + esc(o.nome) + ' <small>' + o.n + '</small></button>';
    }).join('');
    $$('.filtro', el).forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('aria-pressed') === 'true') return;
        $$('.filtro', el).forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        escolher(b.dataset.valor);
      });
    });
  }
  function contar(lista, chave) {
    var out = [];
    lista.forEach(function (x) { var v = x[chave]; if (!v) return; var o = out.filter(function (y) { return y.valor === v; })[0]; if (o) o.n++; else out.push({ nome: v, valor: v, n: 1 }); });
    return out;
  }
  R['galeria-filtros'] = function (el) {
    var g = (C.galeria || []).filter(function (x) { return urlSegura(x.foto); }), grade = $('[data-render="galeria"]');
    filtros(el, 'Todas', contar(g, 'categoria'), g.length, function (v) {
      var muda = function () { grade.dataset.categoria = v; R.galeria(grade); };
      if (reduz) return muda();
      $$('.foto', grade).forEach(function (f) { f.classList.add('saindo'); }); setTimeout(muda, 180);
    });
  };

  /* blog */
  function posts() { return (C.posts || []).filter(function (p) { return p && p.slug && p.titulo; }); }
  function slugAtual() { var m = location.search.match(/[?&]p=([\w-]+)/); return root.dataset.artigo || (m ? m[1] : ''); }
  function linkPost(p) { return !rascunho && G.artigos.indexOf(p.slug) > -1 ? encodeURIComponent(p.slug) + '/' : 'post.html?p=' + encodeURIComponent(p.slug) + (rascunho ? '&rascunho=1' : ''); }
  function minutos(p) { return Math.max(1, Math.round(String(p.conteudo || '').trim().split(/\s+/).length / 180)); }
  function capa(p, sizes, extra) {
    if (urlSegura(p.foto)) return '<figure>' + foto(p.foto, '', 1024, 683, sizes, extra) + '</figure>';
    var c = p.capa || {}, soma = 0; for (var i = 0; i < p.slug.length; i++) soma += p.slug.charCodeAt(i);
    return '<figure class="capa-marca capa-' + ['verde', 'noite', 'ouro'][soma % 3] + '" aria-hidden="true"><span class="capa-flor"></span><span class="capa-g">' + esc(c.grande || p.tema || 'Blog') + '</span><span class="capa-p">' + esc(c.pequeno || '') + '</span></figure>';
  }
  R.posts = function (el) {
    var lista = posts(), h = 'h' + (el.dataset.nivel || 3), s = slugAtual(), eu = lista.filter(function (p) { return p.slug === s; })[0] || {};
    if ('excluirAtual' in el.dataset) { // artigos do mesmo tema primeiro
      lista = lista.filter(function (p) { return p.slug !== s; });
      lista = lista.filter(function (p) { return p.tema === eu.tema; }).concat(lista.filter(function (p) { return p.tema !== eu.tema; }));
    }
    if (el.dataset.tema) lista = lista.filter(function (p) { return p.tema === el.dataset.tema; });
    lista = lista.slice(0, +el.dataset.limite || lista.length);
    if ('destaque' in el.dataset) el.classList.toggle('cards-blog-destaque', lista.length % 3 === 1);
    el.innerHTML = lista.map(function (p, i) {
      return '<a class="card-post revelar" data-atraso="' + (i % 3 * 80) + '" href="' + linkPost(p) + '">' + capa(p) + '<div>' + (p.tema ? '<span class="tema">' + esc(p.tema) + '</span>' : '') +
        '<' + h + '>' + esc(p.titulo) + '</' + h + '><p>' + esc(p.resumo || '') + '</p><span class="ler">Ler artigo · ' + minutos(p) + ' min</span></div></a>';
    }).join('') || '<p class="vazio">Nenhum artigo por aqui ainda.</p>';
    observarRevelar(el);
  };
  R['blog-filtros'] = function (el) {
    var alvo = $('[data-render="posts"]'), conta = $('[data-blog-conta]'), temas = contar(posts(), 'tema');
    var pedido = new URLSearchParams(location.search).get('tema') || '';
    if (!temas.some(function (t) { return t.valor === pedido; })) pedido = '';
    alvo.dataset.tema = pedido;
    filtros(el, 'Todos', temas, posts().length, function (v) {
      alvo.dataset.tema = v; R.posts(alvo);
      if (conta) conta.textContent = $$('.card-post', alvo).length + ' artigos';
      try { history.replaceState(null, '', v ? '?tema=' + encodeURIComponent(v) : location.pathname); } catch (e) {}
    }, pedido);
  };
  function mdSimples(txt) {
    // ## título · - item · parágrafos separados por linha em branco
    return String(txt || '').split(/\n{2,}/).map(function (bloco) {
      bloco = bloco.trim(); if (!bloco) return '';
      if (/^##\s/.test(bloco)) return '<h2>' + esc(bloco.replace(/^##\s*/, '')) + '</h2>';
      var linhas = bloco.split('\n');
      if (linhas.every(function (l) { return /^\s*[-•·]\s/.test(l); })) return '<ul>' + linhas.map(function (l) { return '<li>' + esc(l.replace(/^\s*[-•·]\s*/, '')) + '</li>'; }).join('') + '</ul>';
      return '<p>' + linhas.map(esc).join('<br>') + '</p>';
    }).join('');
  }
  R.post = function (el) {
    var p = posts().filter(function (x) { return x.slug === slugAtual(); })[0];
    if (!p) {
      if (root.dataset.artigo) return; // página pronta de um artigo que saiu do config: mantém o que está escrito
      el.innerHTML = '<header class="post-topo"><h1>Artigo não encontrado</h1><p class="lead">Esse artigo pode ter mudado de endereço.</p><div class="acoes"><a class="btn btn-primario" href="blog.html">Ver todos os artigos</a></div></header>';
      return;
    }
    if (!root.dataset.artigo && !rascunho && G.artigos.indexOf(p.slug) > -1) { location.replace(linkPost(p)); return; }
    d.title = p.titulo + ' · Primavera';
    var meta = $('meta[name="description"]'); if (meta) meta.content = p.resumo || '';
    var tema = $('[data-post="tema"]', el); tema.textContent = p.tema || 'Blog'; tema.href = 'blog.html' + (p.tema ? '?tema=' + encodeURIComponent(p.tema) : '');
    $('[data-post="tempo"]', el).textContent = minutos(p) + ' min de leitura';
    $('[data-post="titulo"]', el).textContent = p.titulo;
    $('[data-post="resumo"]', el).textContent = p.resumo || '';
    $('[data-post="capa"]', el).innerHTML = capa(p, '(max-width: 860px) 92vw, 830px', ' fetchpriority="high"');
    $('[data-post="conteudo"]', el).innerHTML = mdSimples(p.conteudo) + (p.fontes && p.fontes.length ? '<section class="fontes" aria-label="Fontes"><h2>Fontes</h2><ul>' + p.fontes.map(function (f) {
      var u = urlSegura(f.url);
      return '<li>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(f.nome) + '</a>' : esc(f.nome)) + '</li>';
    }).join('') + '</ul><p>Conteúdo informativo. Não substitui a orientação do médico ou da equipe de saúde.</p></section>' : '');
    var link = location.href.split('#')[0];
    var w = $('[data-compartilhar="whatsapp"]', el); if (w) w.href = 'https://wa.me/?text=' + encodeURIComponent(p.titulo + ' ' + link);
    var cp = $('[data-compartilhar="copiar"]', el);
    if (cp) cp.addEventListener('click', function () { copiar(link, 'Link copiado', 'Agora é só colar onde quiser.'); });
  };

  function montarBlocos() { $$('[data-render]').forEach(function (el) { var f = R[el.dataset.render]; if (f) try { f(el); } catch (e) { console.error(e); } }); }

  /* ---------- pílula que desliza ---------- */
  function moverPilula(pil, alvo, semAnimar) {
    if (!pil || !alvo) return;
    var pai = pil.parentElement.getBoundingClientRect(), r = alvo.getBoundingClientRect();
    if (semAnimar) pil.style.transition = 'none';
    pil.style.width = r.width + 'px';
    pil.style.transform = 'translateX(' + (r.left - pai.left + pil.parentElement.scrollLeft) + 'px)';
    if (semAnimar) { void pil.offsetWidth; pil.style.transition = ''; }
  }
  function pilulaMenu() {
    var ul = $('[data-pill]'); if (!ul) return;
    var pil = d.createElement('span'); pil.className = 'pilula'; pil.setAttribute('aria-hidden', 'true'); ul.appendChild(pil);
    var atual = $('a[aria-current="page"]', ul);
    function volta() { if (atual) { moverPilula(pil, atual); pil.style.opacity = 1; } else pil.style.opacity = 0; }
    if (atual) moverPilula(pil, atual, true); else pil.style.opacity = 0;
    if (matchMedia('(hover: hover)').matches) {
      $$('a', ul).forEach(function (a) { a.addEventListener('mouseenter', function () { pil.style.opacity = 1; moverPilula(pil, a); }); });
      ul.addEventListener('mouseleave', volta);
    }
    addEventListener('resize', function () { if (atual) moverPilula(pil, atual, true); });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { if (atual) moverPilula(pil, atual, true); });
  }

  /* ---------- topo, gaveta, tamanho do texto ---------- */
  function topo() {
    var t = $('[data-topo]'); if (!t) return;
    var waF = $('[data-wa-flutuante]'), barraCta = $('[data-barra-cta]'), digitando = false, naTela = [];
    function rolar() {
      var y = scrollY;
      t.classList.toggle('rolou', y > 8);
      if (waF) waF.classList.toggle('escondido', y < 300);
      if (barraCta) barraCta.classList.toggle('mostra', y > 420 && !digitando && !naTela.length);
    }
    // a barra do celular sai da frente quando a pessoa está preenchendo um formulário, já vê o pedido de visita ou está vendo as vagas
    d.addEventListener('focusin', function (e) { digitando = !!(e.target.matches && e.target.matches('input:not([type=radio]):not([type=checkbox]),textarea,select')); rolar(); });
    d.addEventListener('focusout', function () { digitando = false; rolar(); });
    if ('IntersectionObserver' in window) {
      var oBarra = new IntersectionObserver(function (es) {
        es.forEach(function (e) { naTela = naTela.filter(function (x) { return x !== e.target; }); if (e.isIntersecting) naTela.push(e.target); }); rolar();
      }, { threshold: .12 });
      $$('.agendar, .form-contato, .form-trabalhe').forEach(function (f) { oBarra.observe(f); });
    }
    addEventListener('scroll', rolar, { passive: true }); rolar();
    root.style.setProperty('--altura-topo', t.offsetHeight + 'px');

    var bt = $('[data-abrir-menu]'), g = $('[data-gaveta]');
    if (bt && g) {
      var atras = $$('main, footer, .atendimento, .marca');
      var fechar = function () {
        if (!g.classList.contains('aberta')) return;
        bt.setAttribute('aria-expanded', 'false'); bt.setAttribute('aria-label', 'Abrir menu'); g.classList.remove('aberta'); d.body.style.overflow = '';
        atras.forEach(function (x) { x.inert = false; });
        setTimeout(function () { if (!g.classList.contains('aberta')) g.hidden = true; }, 450);
      };
      bt.addEventListener('click', function () {
        if (g.classList.contains('aberta')) return fechar();
        root.style.setProperty('--altura-topo', t.getBoundingClientRect().bottom + 'px');
        g.hidden = false; void g.offsetWidth;
        $$('li', g).forEach(function (li, i) { li.style.transitionDelay = (60 + i * 40) + 'ms'; });
        g.classList.add('aberta'); bt.setAttribute('aria-expanded', 'true'); bt.setAttribute('aria-label', 'Fechar menu'); d.body.style.overflow = 'hidden';
        atras.forEach(function (x) { x.inert = true; }); // o que está atrás do menu não recebe foco nem leitura
      });
      d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && g.classList.contains('aberta')) { fechar(); bt.focus(); } });
      $$('a', g).forEach(function (a) { a.addEventListener('click', fechar); });
      addEventListener('resize', function () { if (!bt.offsetWidth) fechar(); }); // a tela cresceu e o menu completo voltou
    }

    var tx = $('[data-texto-maior]'), opcoes = $$('[data-texto-nivel]');
    if (tx) {
      var nivel = +(root.getAttribute('data-texto') || 0);
      var rotulos = ['Aumentar o tamanho do texto', 'Aumentar mais o texto', 'Voltar o texto ao normal'];
      var aplica = function (n, avisa) {
        nivel = n;
        if (n) root.setAttribute('data-texto', n); else root.removeAttribute('data-texto');
        tx.dataset.nivel = n; tx.setAttribute('aria-label', rotulos[n]);
        opcoes.forEach(function (o) { o.setAttribute('aria-pressed', String(+o.dataset.textoNivel === n)); });
        try { localStorage.setItem('primavera_texto', String(n)); } catch (e) {}
        if (avisa) { toast(['Texto no tamanho normal', 'Texto maior', 'Texto bem maior'][n]); dispatchEvent(new Event('resize')); }
      };
      aplica(nivel);
      tx.addEventListener('click', function () { aplica((nivel + 1) % 3, true); });
      opcoes.forEach(function (o) { o.addEventListener('click', function () { aplica(+o.dataset.textoNivel, true); root.style.setProperty('--altura-topo', t.getBoundingClientRect().bottom + 'px'); }); });
    }
  }

  /* ---------- entrada ao rolar ---------- */
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { (e.target._revela || e.target).classList.add('visto'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -3% 0px' }) : null;
  var revelando = false; // só começa depois da abertura
  var SEL_REVELAR = '.revelar, .surge, .cortina, .palco, [data-linhas]';
  function observarRevelar(escopo) {
    if (!revelando) return;
    $$(SEL_REVELAR, escopo).forEach(function (el) {
      if (el.classList.contains('visto')) return;
      if (el.dataset.atraso && innerWidth > 860) el.style.setProperty('--atraso', el.dataset.atraso + 'ms');
      if (!io || reduz) return el.classList.add('visto');
      // o Chrome conta o clip-path do próprio elemento: a foto "fechada" nunca cruzaria a tela; observa o pai
      if (el.classList.contains('cortina') && el.parentElement) { el.parentElement._revela = el; io.observe(el.parentElement); }
      else io.observe(el);
    });
  }

  /* títulos: cada palavra sobe de dentro de uma máscara */
  function linhas() {
    $$('[data-linhas]').forEach(function (h) {
      if (h.dataset.pronto) return; h.dataset.pronto = '1';
      var n = 0, texto = h.textContent.replace(/\s+/g, ' ').trim();
      (function anda(no) {
        Array.prototype.slice.call(no.childNodes).forEach(function (c) {
          if (c.nodeType === 3) {
            var frag = d.createDocumentFragment();
            c.textContent.split(/(\s+)/).forEach(function (p) {
              if (!p) return;
              if (/^\s+$/.test(p)) { frag.appendChild(d.createTextNode(' ')); return; }
              var m = d.createElement('span'); m.className = 'm'; m.setAttribute('aria-hidden', 'true');
              var mi = d.createElement('span'); mi.className = 'mi'; mi.textContent = p; mi.style.setProperty('--p', n++);
              m.appendChild(mi); frag.appendChild(m);
            });
            c.parentNode.replaceChild(frag, c);
          } else if (c.nodeType === 1) anda(c);
        });
      })(h);
      h.setAttribute('aria-label', texto); // leitores de tela leem o título inteiro
    });
  }

  /* manifesto: cada palavra acende conforme a rolagem */
  var acendes = [];
  function prepararAcende() {
    $$('[data-acende]').forEach(function (el) {
      var texto = el.textContent.trim();
      el.innerHTML = texto.split(/\s+/).map(function (p) { return '<span class="acende-p">' + esc(p) + '</span>'; }).join(' ');
      acendes.push({ el: el, ps: $$('.acende-p', el), ultimo: -1 });
    });
  }

  /* flor que abre (menos a da abertura e a do logo) */
  function flores() {
    $$('.flor:not(.flor-fundo)').forEach(function (f) {
      $$('path', f).forEach(function (p, i) { p.style.setProperty('--i', i); });
      if (reduz || f.closest('[data-intro], [data-marca-flor]')) return;
      f.classList.add('flor-abre');
      var abre = function () { f.classList.add('aberta'); };
      if (io) { var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { abre(); o.disconnect(); } }); o.observe(f); } else abre();
    });
  }

  /* ---------- abertura: tela verde com a flor girando, que voa até o logo ---------- */
  function abertura() {
    return new Promise(function (pronto) {
      var box = $('[data-intro]');
      function fim() {
        root.classList.remove('com-intro');
        try { sessionStorage.setItem('primavera_intro', '1'); } catch (e) {}
        if (box) box.remove();
        pronto();
      }
      if (!root.classList.contains('com-intro') || !box) { if (box) box.remove(); return pronto(); }
      var flor = $('[data-intro-flor]', box), gira = $('[data-intro-gira]', box), fundo = $('[data-intro-fundo]', box), alvo = $('[data-marca-flor]');
      if (reduz || !alvo || !flor || !flor.animate) return fim();
      var pousou = false, inicio = root.dataset.pagina === 'inicio';
      function pousar(rapido) {
        if (pousou) return; pousou = true;
        var a = flor.getBoundingClientRect(), b = alvo.getBoundingClientRect();
        // ângulo atual: a rotação em CSS para e o JS continua do mesmo ponto
        var mt = getComputedStyle(gira).transform, ang = 0;
        var v = mt && mt.match(/matrix\(([^)]+)\)/);
        if (v) { var n = v[1].split(',').map(parseFloat); ang = Math.atan2(n[1], n[0]) * 180 / Math.PI; }
        if (ang < 0) ang += 360;
        var destino = 360 + (ang > 250 ? 360 : 0), dur = rapido ? 650 : inicio ? 1100 : 850;
        // começa na velocidade do giro (360° a cada 3,2 s) e vai freando até parar em pé
        var k = Math.min(3, (360 / 3200) * dur / (destino - ang)), x1 = .25;
        gira.style.animation = 'none'; gira.style.transform = 'rotate(' + ang + 'deg)';
        box.classList.add('pousando');
        var cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        var dx = cx - (a.left + a.width / 2), dy = cy - (a.top + a.height / 2), s = b.width / a.width;
        var curva = 'cubic-bezier(.77, 0, .175, 1)';
        flor.animate([{ transform: 'translate(0px, 0px) scale(1)' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')' }], { duration: dur, easing: curva, fill: 'forwards' });
        gira.animate([{ transform: 'rotate(' + ang + 'deg)' }, { transform: 'rotate(' + destino + 'deg)' }], { duration: dur, easing: 'cubic-bezier(' + x1 + ',' + (x1 * k).toFixed(3) + ',.3,1)', fill: 'forwards' });
        fundo.animate([{ clipPath: 'circle(150vmax at 50% 50%)' }, { clipPath: 'circle(' + (b.width / 2) + 'px at ' + cx + 'px ' + cy + 'px)' }], { duration: dur * .92, delay: dur * .08, easing: curva, fill: 'forwards' });
        setTimeout(pronto, dur * .45); // o título já entra enquanto a flor pousa: ninguém espera para ler
        setTimeout(fim, dur + 40);
      }
      // tempo da flor girando, desde que a página começou a abrir: na inicial ela é a estrela;
      // em quem chega direto num artigo ou no contato, só passa rápido
      var espera = inicio ? Math.max(350, 1200 - performance.now()) : Math.max(120, 450 - performance.now());
      var tempo = setTimeout(function () { pousar(false); }, espera);
      function pular() { clearTimeout(tempo); pousar(true); }
      box.addEventListener('click', pular);
      d.addEventListener('keydown', function k1() { d.removeEventListener('keydown', k1); pular(); });
    });
  }

  /* ---------- tudo que acompanha a rolagem (um único laço por quadro) ---------- */
  function rolagem() {
    var topoEl = $('[data-topo]'), paral = $$('[data-parallax]'), giros = $$('[data-gira]'), tempoEl = $('.tempo');
    var faixa = $('[data-faixa]'), trilho = $('[data-faixa-trilho]');
    var gaveta = $('[data-gaveta]');
    var vh = innerHeight, distFaixa = 0, PASSO = .6, // cada 60 px de rolagem andam 100 px de fotos
       pedido = false, ultimoY = scrollY;
    function medirFaixa() {
      if (!faixa || !trilho) return;
      var fixa = !reduz && innerWidth > 860 && innerHeight >= 560; // tela baixa demais: vira faixa de arrastar
      faixa.classList.toggle('fixando', fixa);
      trilho.style.transform = '';
      if (!fixa) { faixa.style.removeProperty('--altura-faixa'); return; }
      var gut = parseFloat(getComputedStyle(trilho).paddingRight) || 0;
      distFaixa = Math.max(0, trilho.scrollWidth - trilho.clientWidth + gut);
      faixa.style.setProperty('--altura-faixa', (vh + distFaixa * PASSO) + 'px');
    }
    function quadro() {
      pedido = false;
      var y = scrollY, alt = d.documentElement.scrollHeight - vh;
      if (topoEl) {
        topoEl.style.setProperty('--prog', alt > 0 ? Math.min(1, y / alt).toFixed(4) : 0);
        if (!(gaveta && gaveta.classList.contains('aberta'))) {
          if (y <= 500 || y < ultimoY - 2 || topoEl.contains(d.activeElement)) topoEl.classList.remove('some');
          else if (y > ultimoY + 2) topoEl.classList.add('some');
        }
      }
      ultimoY = y;
      if (reduz) return;
      paral.forEach(function (el) {
        var r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        el.style.setProperty('--py', ((r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.parallax)).toFixed(1) + 'px');
      });
      giros.forEach(function (el) {
        var r = el.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        el.style.setProperty('--giro', ((vh - r.top) * parseFloat(el.dataset.gira)).toFixed(2) + 'deg');
      });
      acendes.forEach(function (a) {
        var r = a.el.getBoundingClientRect();
        var p = (vh * .9 - r.top) / (r.height + vh * .2);
        var acesas = Math.max(0, Math.min(1, p)) * a.ps.length * 1.05;
        var chave = Math.round(acesas * 4);
        if (chave === a.ultimo) return; a.ultimo = chave;
        a.ps.forEach(function (s, i) { s.style.setProperty('--luz', Math.max(.55, Math.min(1, acesas - i)).toFixed(2)); });
      });
      if (tempoEl) {
        var rt = tempoEl.getBoundingClientRect();
        tempoEl.style.setProperty('--prog-tempo', Math.max(0, Math.min(1, (vh * .8 - rt.top) / (vh * .5))).toFixed(3));
      }
      if (faixa && trilho) {
        if (faixa.classList.contains('fixando')) {
          var rf = faixa.getBoundingClientRect();
          var pf = Math.max(0, Math.min(1, -rf.top / Math.max(1, distFaixa * PASSO)));
          trilho.style.transform = 'translate3d(' + (-pf * distFaixa).toFixed(1) + 'px,0,0)';
          faixa.style.setProperty('--prog-faixa', pf.toFixed(4));
        } else {
          var max = trilho.scrollWidth - trilho.clientWidth;
          faixa.style.setProperty('--prog-faixa', max > 0 ? (trilho.scrollLeft / max).toFixed(4) : 0);
        }
      }
    }
    function pede() { if (!pedido) { pedido = true; requestAnimationFrame(quadro); } }
    addEventListener('scroll', pede, { passive: true });
    if (trilho) trilho.addEventListener('scroll', pede, { passive: true });
    addEventListener('resize', function () { vh = innerHeight; medirFaixa(); pede(); });
    addEventListener('load', function () { medirFaixa(); pede(); });
    // teclado: ao chegar numa foto fora da tela, rola a página até ela ficar no centro
    if (trilho) trilho.addEventListener('focusin', function (e) {
      if (!faixa.classList.contains('fixando') || !e.target.matches(':focus-visible')) return;
      var f = e.target.closest('.foto'); if (!f) return;
      var alvo = Math.max(0, Math.min(distFaixa, f.offsetLeft + f.offsetWidth / 2 - innerWidth / 2));
      scrollTo({ top: faixa.getBoundingClientRect().top + scrollY + alvo * PASSO, behavior: 'instant' });
    });
    if (topoEl) topoEl.addEventListener('focusin', function () { topoEl.classList.remove('some'); });
    medirFaixa(); quadro();
  }

  /* ---------- lightbox ---------- */
  function abrirLuz(lista, i, origem) {
    var luz = d.createElement('div');
    luz.className = 'luz'; luz.setAttribute('role', 'dialog'); luz.setAttribute('aria-modal', 'true'); luz.setAttribute('aria-label', 'Fotos do Primavera');
    luz.innerHTML = '<div class="luz-topo"><span class="luz-cont"></span><button type="button" class="luz-fechar" aria-label="Fechar">✕</button></div>' +
      '<div class="luz-palco"><img alt=""><button type="button" class="luz-ant" aria-label="Foto anterior">‹</button><button type="button" class="luz-prox" aria-label="Próxima foto">›</button></div><p class="luz-leg"></p>';
    d.body.appendChild(luz); d.body.style.overflow = 'hidden';
    var img = $('img', luz), leg = $('.luz-leg', luz), cont = $('.luz-cont', luz);
    function mostra(n, dir) {
      i = (n + lista.length) % lista.length;
      var x = lista[i];
      var poe = function () { img.src = urlSegura(x.foto); img.alt = x.legenda || ''; leg.textContent = x.legenda || ''; cont.textContent = (i + 1) + ' de ' + lista.length; img.classList.remove('trocando'); };
      if (!dir || reduz) return poe();
      img.style.setProperty('--dir', (dir > 0 ? -24 : 24) + 'px'); img.classList.add('trocando');
      setTimeout(function () { img.style.setProperty('--dir', (dir > 0 ? 24 : -24) + 'px'); poe(); }, 150);
    }
    mostra(i);
    // a foto "cresce" a partir da miniatura clicada
    if (origem && !reduz) {
      var a = origem.getBoundingClientRect();
      img.style.transition = 'none';
      requestAnimationFrame(function () {
        var b = img.getBoundingClientRect();
        if (b.width) img.style.transform = 'translate(' + (a.left + a.width / 2 - b.left - b.width / 2) + 'px,' + (a.top + a.height / 2 - b.top - b.height / 2) + 'px) scale(' + Math.max(.2, a.width / b.width) + ')';
        requestAnimationFrame(function () { img.style.transition = ''; img.style.transform = ''; });
      });
    }
    requestAnimationFrame(function () { luz.classList.add('aberta'); });
    var fechar = function () { luz.classList.remove('aberta'); d.body.style.overflow = ''; d.removeEventListener('keydown', tecla); setTimeout(function () { luz.remove(); }, 250); if (origem) origem.focus(); };
    var tecla = function (e) {
      if (e.key === 'Escape') fechar();
      else if (e.key === 'ArrowRight') mostra(i + 1, 1);
      else if (e.key === 'ArrowLeft') mostra(i - 1, -1);
      else if (e.key === 'Tab') { var f = $$('button', luz); var pri = f[0], ult = f[f.length - 1]; if (e.shiftKey && d.activeElement === pri) { e.preventDefault(); ult.focus(); } else if (!e.shiftKey && d.activeElement === ult) { e.preventDefault(); pri.focus(); } }
    };
    d.addEventListener('keydown', tecla);
    $('.luz-fechar', luz).addEventListener('click', fechar);
    $('.luz-ant', luz).addEventListener('click', function () { mostra(i - 1, -1); });
    $('.luz-prox', luz).addEventListener('click', function () { mostra(i + 1, 1); });
    luz.addEventListener('click', function (e) { if (e.target === luz || e.target.classList.contains('luz-palco')) fechar(); });
    var x0 = null;
    luz.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    luz.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) mostra(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); x0 = null; });
    $('.luz-fechar', luz).focus();
  }

  /* ---------- toasts ---------- */
  function toast(titulo, texto) {
    var box = $('[data-toasts]'); if (!box) return;
    var t = d.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    t.innerHTML = '<span class="ok" aria-hidden="true">✓</span><div><b></b>' + (texto ? '<span></span>' : '') + '</div>';
    $('b', t).textContent = titulo; if (texto) t.lastElementChild.lastElementChild.textContent = texto;
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    requestAnimationFrame(function () { requestAnimationFrame(function () { t.classList.add('visivel'); }); });
    setTimeout(function () { t.classList.add('saindo'); setTimeout(function () { t.remove(); }, 250); }, 3800);
  }

  /* ---------- mapa sob demanda ---------- */
  function mapas() {
    var caixas = $$('[data-mapa]'); if (!caixas.length) return;
    var c = C.contato || {};
    var lat = parseFloat(c.lat) || -28.67022, lng = parseFloat(c.lng) || -49.35979;
    $$('[data-rota]').forEach(function (a) { a.href = 'https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lng; });
    var LEAF = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
    var carregando = null;
    function leaflet() {
      if (window.L) return Promise.resolve();
      if (carregando) return carregando;
      carregando = new Promise(function (ok, falha) {
        var css = d.createElement('link'); css.rel = 'stylesheet'; css.href = LEAF + 'leaflet.min.css'; css.integrity = 'sha512-h9FcoyWjHcOcmEVkxOfTLnmZFWIH0iZhZT1H2TbOq55xssQGEJHEaIm+PgoUaZbRvQTNTluNOEfb1ZRy6D3BOw=='; css.crossOrigin = 'anonymous'; d.head.appendChild(css);
        var js = d.createElement('script'); js.src = LEAF + 'leaflet.min.js'; js.integrity = 'sha512-puJW3E/qXDqYp9IfhAI54BJEaWIfloJ7JWs7OeD5i6ruC9JZL1gERT1wjtwXFlh7CjE7ZJ+/vcRZRkIYIb6p4g=='; js.crossOrigin = 'anonymous'; js.onload = ok; js.onerror = falha; d.head.appendChild(js);
      });
      return carregando;
    }
    function desenhar(box) {
      leaflet().then(function () {
        var L = window.L;
        var mapa = L.map(box, { center: [lat, lng], zoom: 15, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false, zoomControl: false, attributionControl: true });
        L.control.zoom({ position: 'bottomright' }).addTo(mapa);
        mapa.attributionControl.setPrefix(false);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(mapa);
        var pino = L.divIcon({ className: 'pino-marca', iconSize: [64, 78], iconAnchor: [32, 74], popupAnchor: [0, -70],
          html: '<span class="pino-onda"></span><span class="pino-corpo"><span class="pino-flor"></span></span>' });
        var end = esc(c.endereco || '') + '<br>' + esc(c.cidade || '');
        var marca = L.marker([lat, lng], { icon: pino, title: 'Primavera Residencial Geriátrico', alt: 'Primavera Residencial Geriátrico', keyboard: true }).addTo(mapa)
          .bindPopup('<div class="pop"><b>Primavera</b><span>Residencial Geriátrico</span><p>' + end + '</p><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lng + '">Como chegar →</a></div>', { closeButton: false, maxWidth: 260, autoPan: false });
        if (box.offsetWidth > 560) { marca.openPopup(); mapa.panBy([0, -Math.min(110, box.offsetHeight / 4)], { animate: false }); } // no celular o balão cobriria o mapa: abre ao tocar no pino
        box.classList.add('pronto');
      }).catch(function () {
        box.innerHTML = '<a class="mapa-falha" target="_blank" rel="noopener" href="' + mapaUrl() + '">Abrir a localização no Google Maps →</a>';
      });
    }
    caixas.forEach(function (box) {
      if (!('IntersectionObserver' in window)) return desenhar(box);
      var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { o.disconnect(); desenhar(box); } }, { rootMargin: '600px 0px' });
      o.observe(box);
    });
  }

  /* ---------- trabalhe conosco: currículo ---------- */
  function trabalhe() {
    var f = $('[data-form-trabalhe]'); if (!f) return;
    var T = C.trabalhe || {};
    var cargos = (T.cargos && T.cargos.length) ? T.cargos : ['Técnico(a) de enfermagem', 'Enfermeiro(a)', 'Cuidador(a) de idosos', 'Fisioterapeuta', 'Nutricionista', 'Cozinha', 'Serviços gerais', 'Lavanderia', 'Recepção e administrativo'];
    var sel = $('[data-cargos]', f), outro = $('[data-cargo-outro]', f);
    cargos.concat(['Outro']).forEach(function (c) { var o = d.createElement('option'); o.textContent = c; o.value = c; sel.appendChild(o); });
    sel.addEventListener('change', function () { outro.hidden = sel.value !== 'Outro'; if (!outro.hidden) $('input', outro).focus(); });

    var fone = f.elements.fone, novaValidacao = validador(f); mascaraFone(fone);

    /* campo de arquivo com arrastar e soltar */
    var zona = $('[data-arquivo]', f), inp = f.elements.curriculo, nome = $('[data-arquivo-nome]', f), erroArq = $('[data-erro-arquivo]', f);
    var arquivo = null, MAX = 5 * 1024 * 1024;
    function aceita(a) {
      erroArq.classList.remove('mostra'); zona.classList.remove('invalido');
      if (!a) return;
      var ok = /\.(pdf|docx?)$/i.test(a.name) && a.size <= MAX && a.size > 0;
      if (!ok) { arquivo = null; inp.value = ''; nome.textContent = 'Arraste o currículo aqui ou toque para escolher'; zona.classList.remove('tem'); erroArq.classList.add('mostra'); zona.classList.add('invalido'); return; }
      arquivo = a; zona.classList.add('tem');
      nome.textContent = a.name + ' · ' + (a.size / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB';
    }
    inp.addEventListener('change', function () { aceita(inp.files[0]); });
    ['dragenter', 'dragover'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add('arrastando'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.remove('arrastando'); }); });
    zona.addEventListener('drop', function (e) {
      var fs = e.dataTransfer && e.dataTransfer.files; if (!fs || !fs[0]) return;
      try { inp.files = fs; } catch (x) {} // o envio por e-mail usa o próprio campo: sem isto, o arquivo arrastado não iria junto
      aceita(fs[0]);
    });

    /* como o currículo chega: servidor do site (server.py) ou, no site estático, pelo WhatsApp */
    var emailRh = String(T.email || '').trim();
    var modo = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailRh) ? 'email' : 'whatsapp', aviso = $('[data-cv-modo]', f);
    if (/[?&]cv=enviado/.test(location.search)) setTimeout(function () { toast('Currículo enviado', 'Obrigado! A equipe do Primavera vai analisar e entrar em contato.'); }, 600);
    function textoModo() {
      aviso.textContent = modo !== 'whatsapp'
        ? 'Seus dados e o currículo vão para a equipe de recursos humanos do Primavera.'
        : 'Ao enviar, abrimos o WhatsApp com seus dados prontos. Anexe o currículo na conversa.';
    }
    textoModo();
    fetch('api/estado', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.curriculos) { modo = 'servidor'; textoModo(); } }).catch(function () {});

    f.elements.aceite.addEventListener('change', function () { if (this.checked) $('[data-erro-aceite]', f).classList.remove('mostra'); });
    addEventListener('pageshow', function () { var b = $('[data-enviar-cv]', f); b.disabled = false; b.classList.remove('enviando'); f.elements.site.disabled = false; }); // voltou pelo navegador depois de enviar
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (f.elements.site.value) return;
      var v = novaValidacao(), em = f.elements.email.value.trim();
      v.marca(f.elements.nome, f.elements.nome.value.trim().split(/\s+/).length < 2);
      v.marca(fone, fone.value.replace(/\D/g, '').length < 10);
      v.marca(f.elements.email, !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em));
      v.marca(sel, !sel.value);
      if (sel.value === 'Outro') v.marca(f.elements.outro, f.elements.outro.value.trim().length < 2);
      if (modo !== 'whatsapp' && !arquivo) { erroArq.classList.add('mostra'); zona.classList.add('invalido'); v.ok = false; v.primeiro = v.primeiro || inp; }
      var aceite = f.elements.aceite;
      $('[data-erro-aceite]', f).classList.toggle('mostra', !aceite.checked); if (!aceite.checked) { v.ok = false; v.primeiro = v.primeiro || aceite; }
      if (!v.fim()) return;

      var cargo = sel.value === 'Outro' ? f.elements.outro.value.trim() : sel.value;
      var dados = { nome: f.elements.nome.value.trim(), fone: fone.value, email: em, cidade: f.elements.cidade.value.trim(), cargo: cargo, mensagem: f.elements.mensagem.value.trim() };
      var bt = $('[data-enviar-cv]', f);

      if (modo === 'servidor') {
        bt.disabled = true; bt.classList.add('enviando');
        var leitor = new FileReader();
        leitor.onload = function () {
          dados.arquivo = { nome: arquivo.name, dados: leitor.result };
          fetch('api/curriculo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.erro || 'Falha no envio'); }); })
            .then(function () { concluido(); toast('Currículo enviado', 'Obrigado, ' + dados.nome.split(' ')[0] + '! Entraremos em contato.'); })
            .catch(function (err) { toast('Não deu para enviar agora', (err.message || '') + ' Tente de novo ou fale pelo WhatsApp.'); })
            .then(function () { bt.disabled = false; bt.classList.remove('enviando'); });
        };
        leitor.readAsDataURL(arquivo);
        return;
      }
      if (modo === 'email') {
        // envio comum (multipart) para o FormSubmit, que repassa ao e-mail do RH com o currículo anexado
        var extra = { _subject: 'Currículo pelo site: ' + cargo + ' · ' + dados.nome, _template: 'table', _captcha: 'false',
          _next: location.origin + location.pathname + '?cv=enviado#trabalhe', _honey: '', cargo_final: cargo };
        $$('input[data-fs]', f).forEach(function (x) { x.remove(); });
        Object.keys(extra).forEach(function (k) { var h = d.createElement('input'); h.type = 'hidden'; h.name = k; h.value = extra[k]; h.setAttribute('data-fs', ''); f.appendChild(h); });
        f.elements.site.disabled = true;
        f.action = 'https://formsubmit.co/' + emailRh; f.method = 'post'; f.enctype = 'multipart/form-data';
        bt.disabled = true; bt.classList.add('enviando');
        HTMLFormElement.prototype.submit.call(f);
        return;
      }
      var txt = 'Olá! Quero me candidatar para trabalhar no Primavera.\n\n*Cargo desejado:* ' + cargo + '\n*Nome:* ' + dados.nome + '\n*Telefone:* ' + dados.fone + '\n*E-mail:* ' + dados.email +
        (dados.cidade ? '\n*Cidade:* ' + dados.cidade : '') + (dados.mensagem ? '\n\n' + dados.mensagem : '') + '\n\nVou enviar meu currículo aqui na conversa.';
      var num = String(T.whatsapp || (C.contato || {}).whatsapp || '5548996081779').replace(/\D/g, '');
      window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(txt), '_blank', 'noopener');
      concluido();
      toast('Quase lá', 'No WhatsApp, toque no clipe e anexe o seu currículo antes de enviar.');
    });
    function concluido() {
      f.reset(); arquivo = null; zona.classList.remove('tem'); outro.hidden = true;
      nome.textContent = 'Arraste o currículo aqui ou toque para escolher';
      f.classList.add('enviado'); setTimeout(function () { f.classList.remove('enviado'); }, 1200);
    }
  }

  /* ---------- formulários que abrem o WhatsApp ---------- */
  /* depois de abrir o WhatsApp, o formulário confirma e dá saída para quem não tem o aplicativo ali */
  function abrirWa(f, txt, titulo) {
    var u = 'https://wa.me/' + numero() + '?text=' + encodeURIComponent(txt), box = $('[data-pos-envio]', f);
    window.open(u, '_blank', 'noopener');
    box.innerHTML = '<p class="pos-tit">' + esc(titulo) + '</p><p>Agora é só tocar em enviar por lá. O WhatsApp não abriu?</p><div class="pos-acoes"><a target="_blank" rel="noopener" href="' + esc(u) + '">Abrir de novo</a><a href="tel:+' + numero() + '">Ligar</a><button type="button">Copiar a mensagem</button></div>';
    $('button', box).addEventListener('click', function () { copiar(txt.replace(/\*/g, ''), 'Mensagem copiada', 'Cole no aplicativo que você preferir.'); });
    box.scrollIntoView({ block: 'nearest', behavior: reduz ? 'instant' : 'smooth' });
  }
  function formulario() {
    var f = $('[data-form-contato]'); if (!f) return;
    var novaValidacao = validador(f), fone = f.elements.fone; mascaraFone(fone);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (f.elements.site.value) return; // robô
      var v = novaValidacao(), em = f.elements.email.value.trim();
      v.marca(f.elements.nome, f.elements.nome.value.trim().length < 2);
      v.marca(f.elements.email, em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em));
      v.marca(f.elements.mensagem, f.elements.mensagem.value.trim().length < 3);
      if (!v.fim()) return;
      abrirWa(f, 'Olá! Vim pelo site do Primavera.\n\n*Assunto:* ' + f.elements.assunto.value + '\n*Nome:* ' + f.elements.nome.value.trim() +
        (fone.value ? '\n*Telefone:* ' + fone.value : '') + (em ? '\n*E-mail:* ' + em : '') + '\n\n' + f.elements.mensagem.value.trim(),
        'Sua mensagem está pronta no WhatsApp.');
    });
  }
  /* serviço que a pessoa escolheu antes de pedir a visita: vai junto no pedido (só durante esta visita ao site) */
  function interesse(v) {
    try { if (v === undefined) return sessionStorage.getItem('primavera_interesse') || ''; if (v) sessionStorage.setItem('primavera_interesse', v); else sessionStorage.removeItem('primavera_interesse'); } catch (e) {}
    return v || '';
  }
  /* todo "Agendar visita" leva ao mesmo formulário, já com ele inteiro na tela */
  function visita() {
    var f = $('.agendar') || $('#visita[data-form-contato]');
    function ir(modo) {
      if (f.elements.assunto) f.elements.assunto.selectedIndex = 0;
      var alvo = innerWidth > 1000 && f.closest('.convite') || f;
      alvo.scrollIntoView({ behavior: reduz ? 'instant' : modo, block: alvo.offsetHeight < innerHeight - 80 ? 'center' : 'start' });
      var h = $('h2, h3', f); h.tabIndex = -1; h.focus({ preventScroll: true });
    }
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href$="#visita"]'); if (!a) return;
      if (a.dataset.interesse) { interesse(a.dataset.interesse); if (f) f.dispatchEvent(new Event('interesse')); }
      if (!f || a.href.split('#')[0] !== location.href.split('#')[0]) return;
      e.preventDefault(); ir('smooth');
    });
    // veio de outra página com #visita: posiciona depois que as alturas estão prontas
    if (f && location.hash === '#visita') { var vai = function () { setTimeout(function () { ir('instant'); }, 80); }; if (d.readyState === 'complete') vai(); else addEventListener('load', vai); }
    $$('[data-compartilhar-pagina]').forEach(function (b) {
      b.addEventListener('click', function () { compartilhar(d.title, b.dataset.texto, location.href.split(/[?#]/)[0] + b.dataset.compartilharPagina); });
    });
  }
  /* pedido de visita: dia, período e nome */
  function agendar() {
    $$('[data-agendar]').forEach(function (f) {
      var novaValidacao = validador(f), caixa = $('[data-agendar-data]', f), data = f.elements.data;
      var hoje = new Date(), iso = new Date(hoje.getTime() - hoje.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
      data.min = iso;
      var assunto = $('[data-ag-interesse]', f);
      var mostraAssunto = function () { var i = interesse(); assunto.hidden = !i; $('b', assunto).textContent = i; };
      $('button', assunto).addEventListener('click', function () { interesse(''); mostraAssunto(); f.elements.nome.focus(); });
      f.addEventListener('interesse', mostraAssunto); mostraAssunto();
      f.addEventListener('change', function (e) { if (e.target.name === 'quando') { caixa.hidden = f.elements.quando.value !== 'data'; if (!caixa.hidden) data.focus(); } });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = novaValidacao(), q = f.elements.quando.value;
        if (q === 'data') { v.marca(data, !data.value || data.value < iso); q = data.value.split('-').reverse().join('/'); }
        v.marca(f.elements.nome, f.elements.nome.value.trim().length < 2);
        if (!v.fim()) return;
        abrirWa(f, ((C.mensagens || {}).visita || 'Olá! Gostaria de agendar uma visita ao Primavera.') + (interesse() ? '\n\n*Assunto:* ' + interesse() : '\n') + '\n*Nome:* ' + f.elements.nome.value.trim() + '\n*Dia:* ' + q + '\n*Período:* ' + f.elements.periodo.value,
          'Seu pedido está pronto no WhatsApp.');
      });
    });
  }
  /* 404: se o endereço é parecido com uma página que existe, leva direto */
  function acharPagina() {
    if (!$('[data-erro="404"]')) return;
    var fim = decodeURIComponent(location.pathname).toLowerCase().replace(/\/+$/, '').replace(/\.(html?|php)$/, '').split('/').pop();
    var mapa = { inicio: 'index.html', home: 'index.html', index: 'index.html', residencial: 'residencial.html', 'o-residencial': 'residencial.html', sobre: 'residencial.html', acomodacoes: 'acomodacoes.html', servicos: 'acomodacoes.html', estrutura: 'acomodacoes.html', galeria: 'acomodacoes.html#galeria', blog: 'blog.html', duvidas: 'duvidas.html', faq: 'duvidas.html', perguntas: 'duvidas.html', contato: 'contato.html', 'trabalhe-conosco': 'contato.html#trabalhe', privacidade: 'privacidade.html', 'politica-de-privacidade': 'privacidade.html', admin: 'admin.html' };
    var destino = mapa[fim] || (G.artigos.indexOf(fim) > -1 ? fim + '/' : '');
    if (destino) location.replace(new URL(destino, d.baseURI).href);
  }

  /* ---------- páginas de erro: pétalas caindo ---------- */
  function petalas() {
    var box = $('[data-petalas]'); if (!box || reduz) return;
    for (var i = 0; i < 14; i++) {
      var p = d.createElement('span'); p.className = 'petala' + (i % 3 === 0 ? ' verde' : '');
      p.style.left = (Math.random() * 100) + '%';
      p.style.animationDuration = (7 + Math.random() * 7) + 's';
      p.style.animationDelay = (-Math.random() * 12) + 's';
      p.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
      p.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      p.style.scale = .6 + Math.random() * .7;
      box.appendChild(p);
    }
  }

  function mostrarFaixaRascunho() {
    d.addEventListener('DOMContentLoaded', function () {
      var b = d.createElement('div'); b.className = 'aviso'; b.innerHTML = '<p>Pré-visualização do rascunho do painel (só neste navegador). <a href="admin.html">Voltar ao painel</a></p>';
      d.body.insertBefore(b, d.body.firstChild);
      // mantém o rascunho ao navegar pelos links internos
      d.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href*=".html"]');
        if (a && a.origin === location.origin && !/rascunho=1|admin\.html/.test(a.href)) { var u = new URL(a.href); u.searchParams.set('rascunho', '1'); a.href = u.href; }
      }, true);
    });
  }

  /* ---------- início ---------- */
  function iniciar() {
    aplicarTextos();
    montarBlocos();
    topo();
    pilulaMenu();
    linhas();
    prepararAcende();
    flores();
    mapas();
    descreverCampos();
    formulario();
    agendar();
    trabalhe();
    petalas();
    acharPagina();
    // "Pular para o conteúdo" funciona também nas páginas com <base> (artigos e erros)
    var pular = $('.pular'); if (pular) pular.addEventListener('click', function (e) { e.preventDefault(); var m = $('main'); m.focus(); m.scrollIntoView(); });
    root.classList.add('js-pronto');
    rolagem();
    abertura().then(function () {
      revelando = true;
      observarRevelar(d);
    });
    visita();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
