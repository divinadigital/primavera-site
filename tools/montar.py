"""Monta as páginas do site a partir de src/ e do conteúdo de config.js.

Uso:  python tools/montar.py

O que gera na raiz do projeto:
- as páginas de src/paginas/ (cada arquivo começa com linhas "chave: valor" e uma linha "---");
- uma pasta por artigo do blog (<endereço-do-artigo>/index.html), no mesmo endereço do site antigo;
- pastas de redirecionamento dos endereços antigos (/residencial/, /acomodacoes/, /blog/, /contato/);
- as páginas de erro (400, 401, 403, 404, 500, 503);
- sitemap.xml, robots.txt, manifest.webmanifest e assets/js/gerado.js.

As páginas já saem com o conteúdo de config.js escrito no HTML (bom para o Google e para quem está sem JavaScript).
O main.js monta tudo de novo ao abrir, então mudar só o config.js pelo painel já atualiza o site; rode este arquivo
depois para o HTML acompanhar (o server.py roda sozinho quando o painel salva neste computador).
"""
import hashlib, html, json, pathlib, re, shutil
from urllib.parse import quote

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SRC = RAIZ / 'src'
SITE = 'https://residencialprimavera.net/'
# Endereço da demonstração. Enquanto estiver preenchido, o Google não indexa nenhuma página e a imagem de
# compartilhamento vem da demo. No lançamento no domínio próprio, deixe vazio ('') e rode este arquivo.
DEMO = 'https://divinadigital.github.io/primavera-site/'
# Páginas de erro podem abrir em qualquer endereço (/a/b/c): usam <base> com a pasta do site no GitHub Pages.
# O server.py local também atende por /primavera-site/. No domínio próprio, troque para '/'.
BASE_ERROS = '/primavera-site/'
MARCA_ARTIGO = '<!-- gerado por tools/montar.py -->'

MENU = [
    ('index.html', 'inicio', 'Início'),
    ('residencial.html', 'residencial', 'O Residencial'),
    ('acomodacoes.html', 'acomodacoes', 'Acomodações'),
    ('duvidas.html', 'duvidas', 'Dúvidas'),
    ('blog.html', 'blog', 'Blog'),
    ('contato.html', 'contato', 'Contato'),
]
ANTIGOS = ['residencial', 'acomodacoes', 'blog', 'contato']  # /residencial/ -> residencial.html

ERROS = {
    '400': ('Pedido inválido', 'O endereço chegou com alguma informação estranha e não conseguimos entender o pedido.', 'Confira o link ou volte para o início.'),
    '401': ('Acesso restrito', 'Esta área precisa de identificação para ser aberta.', 'Se você é familiar de um morador, use a Área do familiar.'),
    '403': ('Esta porta está fechada', 'Você não tem permissão para ver esta página.', 'Se acha que deveria ter acesso, fale com a gente.'),
    '404': ('Esta flor ainda não brotou', 'A página que você procura não existe ou mudou de lugar.', 'Que tal recomeçar pelo início?'),
    '500': ('Algo saiu do lugar', 'Tivemos um problema do nosso lado ao abrir esta página.', 'Tente de novo em alguns instantes. Se continuar, fale com a gente pelo WhatsApp.'),
    '503': ('Estamos cuidando do jardim', 'O site está em manutenção rápida e volta em instantes.', 'Enquanto isso, o atendimento pelo WhatsApp continua normalmente.'),
}

C = {}          # conteúdo de config.js
MENORES = set() # fotos que têm versão -640
e = lambda s: html.escape(str(s if s is not None else ''), quote=True)


def ler(p):
    return (SRC / p).read_text(encoding='utf-8')


def gravar(caminho, texto):
    """Só grava se mudou (a pasta fica no Google Drive: menos sincronização à toa)."""
    caminho.parent.mkdir(parents=True, exist_ok=True)
    if not caminho.exists() or caminho.read_text(encoding='utf-8') != texto:
        caminho.write_text(texto, encoding='utf-8', newline='\n')


def pega(caminho):
    v = C
    for k in caminho.split('.'):
        v = v.get(k) if isinstance(v, dict) else None
    return v


def versao():
    h = hashlib.md5()
    for p in ('assets/css/style.css', 'assets/js/main.js', 'assets/js/boot.js', 'config.js'):
        h.update((RAIZ / p).read_bytes())
    return h.hexdigest()[:8]


# ---------- imagens ----------
def fotos_menores():
    """Cria <foto>-640.webp para o celular baixar menos. Sem Pillow instalado, usa as que já existem."""
    pasta = RAIZ / 'assets/img/fotos'
    try:
        from PIL import Image
    except ImportError:
        Image = None
    for f in sorted(pasta.glob('*.webp')):
        if f.stem.endswith('-640'):
            continue
        menor = f.with_name(f.stem + '-640.webp')
        if Image and (not menor.exists() or menor.stat().st_mtime < f.stat().st_mtime):
            im = Image.open(f)
            if im.width > 700:
                im.resize((640, round(im.height * 640 / im.width)), Image.LANCZOS).save(menor, 'WEBP', quality=76, method=6)
        if menor.exists():
            MENORES.add(f.stem)


def numero():
    return re.sub(r'\D', '', (C.get('contato') or {}).get('whatsapp') or '5548996081779')


def wa(tipo, extra=''):
    """Link do WhatsApp com a mensagem pronta (as mesmas do main.js)."""
    m = C.get('mensagens') or {}
    fixas = {'duvida': 'Olá! Vim pelo site do Primavera e tenho uma dúvida: ', 'indeciso': 'Olá! Vim pelo site do Primavera. Ainda não sei qual serviço é melhor para o meu familiar. Podem me ajudar?'}
    return f'https://wa.me/{numero()}?text=' + quote((fixas.get(tipo) or m.get(tipo) or m.get('padrao') or '') + extra, safe="!'()*-._~")


def img(src, alt='', w=1000, h=700, sizes='(max-width: 860px) 92vw, 33vw', extra=' loading="lazy"'):
    m = re.match(r'^assets/img/fotos/([\w-]+)\.webp$', src or '')
    conj = f' srcset="assets/img/fotos/{m.group(1)}-640.webp 640w, {src} {w}w" sizes="{sizes}"' if m and m.group(1) in MENORES else ''
    return f'<img src="{e(src)}"{conj} alt="{e(alt)}"{extra} width="{w}" height="{h}">'


def flor(classe='flor'):
    svg = (RAIZ / 'assets/img/flor.svg').read_text(encoding='utf-8')
    # sem style="" (a CSP bloqueia estilo embutido): o atraso de cada pétala é posto pelo main.js
    partes = [f'<path class="p{"y" if c == "1" else "g"}" d="{d}"/>' for c, d in re.findall(r'<path class="cls-(\d)" d="([^"]+)"', svg)]
    return f'<svg class="{classe}" viewBox="0 0 1080 1080" aria-hidden="true" focusable="false">' + ''.join(partes) + '</svg>'


# ---------- blocos (o main.js monta os mesmos ao abrir) ----------
def b_lista(itens):
    return '<ul class="lista-check">' + ''.join(f'<li>{e(t)}</li>' for t in itens) + '</ul>' if itens else ''


def b_diferenciais(_):
    return ''.join(f'<li class="revelar"><h3>{e(x["titulo"])}</h3><p>{e(x["texto"])}</p></li>' for x in C.get('diferenciais', []))


def situacoes():
    """Frases que a família escolhe na página inicial: uma por serviço e, no fim, "ainda não sei"."""
    l = [{**x, 'frase': x.get('situacao') or x.get('resumo') or x['titulo'], 'servico': True} for x in C.get('servicos', []) if x.get('titulo')]
    aj = C.get('ajuda') or {}
    if aj.get('situacao'):
        l.append({**aj, 'id': 'ajuda', 'frase': aj['situacao'], 'servico': False})
    return l


def b_situacoes(_):
    out = ''
    for i, x in enumerate(situacoes()):
        if x['servico']:
            acoes = (f'<a class="btn btn-primario" href="#visita" data-interesse="{e(x["titulo"])}">Agendar uma visita</a><a class="btn btn-claro" target="_blank" rel="noopener" href="{e(wa("servico", x["titulo"]))}">Perguntar no WhatsApp</a>'
                     f'<a class="link-seta" href="acomodacoes.html#{e(x.get("id"))}">Ver detalhes <span class="so-leitor">de {e(x["titulo"])}</span> <span aria-hidden="true">→</span></a>')
        else:
            acoes = (f'<a class="btn btn-primario" target="_blank" rel="noopener" href="{e(wa("indeciso"))}">Conversar no WhatsApp</a><a class="btn btn-claro" href="tel:+{numero()}">Ligar agora</a>'
                     '<a class="link-seta" href="duvidas.html#lista">O que observar na visita <span aria-hidden="true">→</span></a>')
        out += (f'<button class="sit" type="button" id="sit-{i}" aria-expanded="{"true" if i == 0 else "false"}" aria-controls="sit-p-{i}"><span class="sit-frase">{e(x["frase"])}</span><span class="sit-nome">{e(x["titulo"] if x["servico"] else "A equipe ajuda você a escolher")}</span></button>'
                f'<div class="sit-painel{" aberto" if i == 0 else ""}" id="sit-p-{i}" role="region" aria-labelledby="sit-{i}"><div class="sit-foto">{img(x.get("foto"), "", 1000, 563, "(max-width: 860px) 92vw, 60vw")}</div>'
                f'<h3>{e(x["titulo"])}</h3>' + (f'<p class="resumo">{e(x["resumo"])}</p>' if x.get('resumo') else '') + f'<p>{e(x.get("texto"))}</p><div class="acoes">{acoes}</div></div>')
    return out


def b_servicos_cartoes(_):
    return ''.join(f'<article class="cartao-servico revelar">{img(x["foto"], "", 1000, 625)}<div><h3>{e(x["titulo"])}</h3><p>{e(x["texto"])}</p>'
                   f'<a class="link-seta" href="acomodacoes.html#{e(x.get("id", ""))}">Conhecer <span class="so-leitor">{e(x["titulo"])}</span> <span aria-hidden="true">→</span></a></div></article>' for x in C.get('servicos', []))


def b_servicos_linhas(_):
    return ''.join(f'<article class="linha-servico" id="{e(x.get("id", ""))}"><div class="linha-foto revelar">{img(x["foto"], x["titulo"], 1000, 750, "(max-width: 860px) 92vw, 50vw")}</div>'
                   f'<div class="revelar"><h3 class="h2">{e(x["titulo"])}</h3><p class="resumo">{e(x["resumo"])}</p><p>{e(x["texto"])}</p>{b_lista(x.get("itens"))}</div></article>' for x in C.get('servicos', []))


def b_historia(at):
    ps = (C.get('historia') or {}).get('paragrafos', [])
    return ''.join(f'<p>{e(p)}</p>' for p in ps[:int(at.get('limite') or len(ps))])


def b_galeria(at):
    g = [x for x in C.get('galeria', []) if x.get('foto')]
    g = g[:int(at.get('limite') or len(g))]
    return ''.join(f'<button class="foto" type="button" aria-label="Ampliar foto: {e(x.get("legenda"))}">{img(x["foto"], "", 1000, 700)}<span class="foto-leg" aria-hidden="true">{e(x.get("legenda"))}</span></button>' for x in g)


def b_faq(at):
    lista = [x for x in C.get('faq', []) if x.get('p') and x.get('r')]
    lista = lista[:int(at.get('limite') or len(lista))]
    return ''.join(f'<details class="faq-item" name="faq"><summary><span>{e(x["p"])}</span></summary><div class="faq-r"><p>{e(x["r"])}</p>'
                   f'<a class="link-seta" target="_blank" rel="noopener" href="{e(wa("duvida", x["p"]))}">Perguntar sobre isso no WhatsApp <span aria-hidden="true">→</span></a></div></details>' for x in lista)


def b_lista_visita(_):
    out = ''
    for g in C.get('listaVisita', []):
        itens = [[t.strip() for t in (i + '|').split('|')[:2]] for i in g.get('itens', []) if i.strip()]
        out += (f'<section class="lista-grupo"><h3>{e(g.get("titulo"))}</h3><ul>' + ''.join(
            f'<li><label><input type="checkbox" value="{e(t)}"><span><b>{e(t)}</b>' + (f'<small>{e(x)}</small>' if x else '') + '</span></label></li>' for t, x in itens) + '</ul></section>')
    return out


def tom(p):
    return ['verde', 'noite', 'ouro'][sum(map(ord, p['slug'])) % 3]


def b_capa(p, sizes='(max-width: 860px) 92vw, 33vw', extra=' loading="lazy"'):
    if p.get('foto'):
        return f'<figure>{img(p["foto"], "", 1024, 683, sizes, extra)}</figure>'
    c = p.get('capa') or {}
    return (f'<figure class="capa-marca capa-{tom(p)}" aria-hidden="true"><span class="capa-flor"></span>'
            f'<span class="capa-g">{e(c.get("grande") or p.get("tema") or "Blog")}</span><span class="capa-p">{e(c.get("pequeno", ""))}</span></figure>')


def minutos(p):
    return max(1, round(len(p.get('conteudo', '').split()) / 180))


def b_posts(at):
    lista = [p for p in C.get('posts', []) if p.get('slug') and p.get('titulo')]
    atual = at.get('_atual')
    if atual:
        eu = next((p for p in lista if p['slug'] == atual), {})
        lista = [p for p in lista if p['slug'] != atual]
        lista.sort(key=lambda p: p.get('tema') != eu.get('tema'))
    lista = lista[:int(at.get('limite') or len(lista))]
    h = 'h' + (at.get('nivel') or '3')
    return ''.join(f'<a class="card-post revelar" href="{e(p["slug"])}/">{b_capa(p)}<div><span class="tema">{e(p.get("tema"))}</span><{h}>{e(p["titulo"])}</{h}><p>{e(p.get("resumo"))}</p>'
                   f'<span class="ler">Ler artigo · {minutos(p)} min</span></div></a>' for p in lista)


BLOCOS = {'diferenciais': b_diferenciais, 'situacoes': b_situacoes, 'servicos-cartoes': b_servicos_cartoes, 'servicos-linhas': b_servicos_linhas,
          'historia-paragrafos': b_historia, 'galeria': b_galeria, 'galeria-faixa': b_galeria, 'faq': b_faq, 'lista-visita': b_lista_visita, 'posts': b_posts}


def preencher(pagina, slug=''):
    """Escreve no HTML o que vem do config: textos simples (data-cfg) e blocos vazios (data-render)."""
    def texto(m):
        v = pega(m.group(2))
        return m.group(1) + (e(v) if isinstance(v, str) and v else m.group(3)) + '<'
    pagina = re.sub(r'(<[^<>]*\bdata-cfg="([\w.]+)"[^<>]*>)([^<]*)<', texto, pagina)

    def bloco(m):
        at = dict(re.findall(r'data-([\w-]+)="([^"]*)"', m.group(1)))
        if 'data-excluir-atual' in m.group(1):
            at['_atual'] = slug
        f = BLOCOS.get(at.get('render'))
        return m.group(1) + (f(at) if f else '') + m.group(2)
    return re.sub(r'(<(?:div|ul)[^<>]*\bdata-render="[\w-]+"[^<>]*>)(</(?:div|ul)>)', bloco, pagina)


# ---------- dados estruturados ----------
def dados_empresa():
    c = C.get('contato', {})
    rua = c.get('endereco', '').split(',')[0]
    cidade, _, uf = c.get('cidade', '').partition('/')
    return {'@type': 'LocalBusiness', '@id': SITE + '#primavera', 'name': 'Primavera Residencial Geriátrico', 'url': SITE,
            'description': 'Residencial geriátrico em Criciúma/SC: moradia, day care e cuidados especiais para a pessoa idosa.',
            'image': SITE + 'assets/img/og.jpg', 'logo': SITE + 'assets/img/apple-touch-icon.png', 'telephone': '+' + re.sub(r'\D', '', c.get('whatsapp', '')),
            'foundingDate': '2021', 'address': {'@type': 'PostalAddress', 'streetAddress': rua, 'addressLocality': cidade, 'addressRegion': uf, 'postalCode': c.get('cep', ''), 'addressCountry': 'BR'},
            'sameAs': [x for x in (c.get('instagram'), c.get('facebook')) if x]}


def trilha(*itens):
    return {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate(itens)]}


def ld(grafo):
    txt = json.dumps({'@context': 'https://schema.org', '@graph': grafo}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return f'<script type="application/ld+json">{txt}</script>'


# ---------- montagem ----------
def frente(txt):
    meta, corpo = txt.split('\n---\n', 1)
    d = {}
    for linha in meta.strip().splitlines():
        k, v = linha.split(':', 1)
        d[k.strip()] = v.strip()
    return d, corpo


def montar(meta, corpo, canon, base='', dados='', slug=''):
    atual = meta.get('pagina', '')
    nav = '\n'.join(f'<li><a href="{href}"{" aria-current=" + chr(34) + "page" + chr(34) if chave == atual else ""}>{rotulo}</a></li>' for href, chave, rotulo in MENU)
    cab = ler('partes/cabecalho.html').replace('{{menu}}', nav)
    rod = ler('partes/rodape.html').replace('{{menu}}', nav)
    out = ler('partes/head.html') + cab + '<main id="conteudo" tabindex="-1">\n' + corpo + '\n</main>\n' + rod
    out = out.replace('{{agendar}}', ler('partes/agendar.html').strip())
    trocas = {
        '{{flor}}': flor(), '{{flor-fundo}}': '<span class="flor-agua" aria-hidden="true"></span>',
        '{{titulo}}': e(meta.get('titulo', 'Primavera Residencial Geriátrico')), '{{descricao}}': e(meta.get('descricao', '')),
        '{{canonical}}': SITE + canon, '{{site}}': DEMO or SITE, '{{base}}': f'<base href="{base}">' if base else '',
        '{{robots}}': 'noindex, nofollow' if DEMO else meta.get('robots') or ('noindex' if meta.get('tipo') == 'erro' else 'index, follow'),
        '{{og-tipo}}': 'article' if slug else 'website', '{{ancora}}': (slug + '/') if slug else '',
        # "Agendar visita" leva ao formulário da própria página; onde não há formulário, ao da inicial
        '{{visita}}': (f'{slug}/' if slug else '') + '#visita' if 'id="visita"' in out else 'index.html#visita',
        '{{v}}': versao(), '{{pagina}}': atual or meta.get('tipo', ''), '{{dados}}': dados,
    }
    for k, v in trocas.items():
        out = out.replace(k, v)
    return preencher(out, slug)


def md(txt):
    """Mesmas regras do main.js: '## ' subtítulo, '- ' lista, linha em branco separa parágrafos."""
    out = []
    for b in re.split(r'\n{2,}', txt or ''):
        b = b.strip()
        linhas = b.split('\n')
        if not b:
            continue
        if b.startswith('## '):
            out.append(f'<h2>{e(b[3:])}</h2>')
        elif all(re.match(r'^\s*[-•·]\s', l) for l in linhas):
            out.append('<ul>' + ''.join('<li>' + e(re.sub(r'^\s*[-•·]\s*', '', l)) + '</li>' for l in linhas) + '</ul>')
        else:
            out.append('<p>' + '<br>'.join(map(e, linhas)) + '</p>')
    return ''.join(out)


def artigo(p):
    corpo = ler('partes/artigo.html')
    fontes = ''
    if p.get('fontes'):
        fontes = ('<section class="fontes" aria-label="Fontes"><h2>Fontes</h2><ul>' + ''.join(f'<li><a href="{e(f["url"])}" target="_blank" rel="noopener">{e(f["nome"])}</a></li>' for f in p['fontes'])
                  + '</ul><p>Conteúdo informativo. Não substitui a orientação do médico ou da equipe de saúde.</p></section>')
    por = {'tema': e(p.get('tema') or 'Blog'), 'tempo': f'{minutos(p)} min de leitura', 'titulo': e(p['titulo']), 'resumo': e(p.get('resumo')),
           'capa': b_capa(p, '(max-width: 860px) 92vw, 830px', ' fetchpriority="high"'), 'conteudo': md(p.get('conteudo')) + fontes}
    for k, v in por.items():
        corpo = re.sub(r'(<(\w+)[^<>]*data-post="' + k + r'"[^<>]*>)[^<]*(</\2>)', lambda m: m.group(1) + v + m.group(3), corpo, count=1)
    url = p['slug'] + '/'
    dados = ld([{'@type': 'Article', 'headline': p['titulo'], 'description': p.get('resumo', ''), 'inLanguage': 'pt-BR', 'mainEntityOfPage': SITE + url,
                 'image': SITE + (p.get('foto') or 'assets/img/og.jpg'), 'author': {'@id': SITE + '#primavera'}, 'publisher': {'@id': SITE + '#primavera'}},
                trilha(('Início', ''), ('Blog', 'blog.html'), (p['titulo'], url)), dados_empresa()])
    meta = {'titulo': p['titulo'] + ' · Primavera', 'descricao': p.get('resumo', ''), 'pagina': 'blog'}
    out = montar(meta, corpo, url, '../', dados, p['slug'])
    return out.replace('<html lang="pt-BR"', f'{MARCA_ARTIGO}\n<html lang="pt-BR" data-artigo="{p["slug"]}"', 1)


def main():
    global C
    C = json.loads((RAIZ / 'config.js').read_text(encoding='utf-8').split('=', 1)[1].strip().rstrip(';'))
    MENORES.clear()
    fotos_menores()
    posts = [p for p in C.get('posts', []) if re.match(r'^[a-z0-9-]+$', p.get('slug', '')) and p.get('titulo')]
    reservados = {'assets', 'src', 'tools', 'curriculos', *ANTIGOS}
    posts = [p for p in posts if p['slug'] not in reservados]
    gravar(RAIZ / 'assets/js/gerado.js', '/* gerado por tools/montar.py */\nwindow.PRIMAVERA_GERADO = '
           + json.dumps({'artigos': [p['slug'] for p in posts], 'menores': sorted(MENORES)}, ensure_ascii=False) + ';\n')

    urls = []
    nomes = {'residencial.html': 'O Residencial', 'acomodacoes.html': 'Acomodações', 'duvidas.html': 'Dúvidas', 'blog.html': 'Blog', 'contato.html': 'Contato', 'privacidade.html': 'Privacidade'}
    for arq in sorted((SRC / 'paginas').glob('*.html')):
        meta, corpo = frente(arq.read_text(encoding='utf-8'))
        corpo = corpo.replace('{{artigo}}', ler('partes/artigo.html'))
        canon = '' if arq.name == 'index.html' else arq.name
        grafo = [dados_empresa()]
        if arq.name == 'duvidas.html' and C.get('faq'):
            grafo.append({'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': x['p'], 'acceptedAnswer': {'@type': 'Answer', 'text': x['r']}} for x in C['faq']]})
        if arq.name in nomes:
            grafo.append(trilha(('Início', ''), (nomes[arq.name], arq.name)))
        gravar(RAIZ / arq.name, montar(meta, corpo, canon, dados=ld(grafo)))
        if arq.name != 'post.html':
            urls.append(canon)

    # artigos: um endereço próprio para cada um; apaga só pastas geradas aqui que não existem mais
    ativos = {p['slug'] for p in posts}
    for velho in RAIZ.glob('*/index.html'):
        if velho.parent.name not in ativos and velho.parent.name not in reservados and MARCA_ARTIGO in velho.read_text(encoding='utf-8')[:300]:
            shutil.rmtree(velho.parent)
    for p in posts:
        gravar(RAIZ / p['slug'] / 'index.html', artigo(p))
        urls.append(p['slug'] + '/')
    for a in ANTIGOS:
        gravar(RAIZ / a / 'index.html', f'<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<title>Primavera Residencial Geriátrico</title>\n<meta name="robots" content="noindex, follow">\n'
               f'<link rel="canonical" href="{SITE}{a}.html">\n<meta http-equiv="refresh" content="0; url=../{a}.html">\n</head>\n<body><p><a href="../{a}.html">Continuar para o site do Primavera</a></p></body>\n</html>\n')

    modelo = ler('partes/erro.html')
    for cod, (titulo, texto, dica) in ERROS.items():
        corpo = modelo.replace('{{cod}}', cod).replace('{{titulo-erro}}', titulo).replace('{{texto}}', texto).replace('{{dica}}', dica)
        meta = {'titulo': f'{titulo} ({cod}) · Primavera', 'descricao': texto, 'tipo': 'erro'}
        pag = montar(meta, corpo, f'{cod}.html', BASE_ERROS).replace('<a class="pular" href="#conteudo">', '<a class="pular" href="#conteudo" data-pular>')
        gravar(RAIZ / f'{cod}.html', pag)

    gravar(RAIZ / 'sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           + ''.join(f'  <url><loc>{SITE}{u}</loc></url>\n' for u in urls) + '</urlset>\n')
    gravar(RAIZ / 'robots.txt', f'User-agent: *\nDisallow: /admin.html\n\nSitemap: {SITE}sitemap.xml\n')
    gravar(RAIZ / 'manifest.webmanifest', json.dumps({
        'name': 'Primavera Residencial Geriátrico', 'short_name': 'Primavera', 'lang': 'pt-BR', 'start_url': './', 'display': 'browser',
        'background_color': '#FAF6EC', 'theme_color': '#2F5D28', 'icons': [{'src': 'assets/img/icone-512.png', 'sizes': '512x512', 'type': 'image/png'}]}, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(urls)} páginas no mapa do site, {len(posts)} artigos, {len(ERROS)} páginas de erro.')


if __name__ == '__main__':
    main()
