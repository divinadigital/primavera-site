"""Servidor local do site do Primavera (só biblioteca padrão do Python).

    python server.py 5540

- Serve o site e devolve as páginas de erro com o código certo (400, 403, 404, 500, 503).
- Se existir um arquivo chamado MANUTENCAO na pasta, todas as páginas respondem 503 (o admin continua abrindo).
- Também atende por /primavera-site/... (o mesmo caminho do GitHub Pages).
- O painel (admin.html) pode salvar o conteúdo neste computador: POST /api/config e /api/foto.
  Só aceita pedidos vindos do próprio computador (127.0.0.1).
"""
import http.server, json, os, re, sys, base64, pathlib, urllib.parse, time

RAIZ = pathlib.Path(__file__).resolve().parent
PREFIXO = '/primavera-site'
BLOQUEADOS = {'server.py', 'tools', 'src', '.git', '__pycache__', 'MANUTENCAO', 'LEIA-ME.md', 'curriculos'}
CURRICULOS = RAIZ / 'curriculos'
ENVIOS = {}  # ip -> lista de horários (limite simples contra abuso)
TIPOS_CV = {'pdf': b'%PDF', 'docx': b'PK\x03\x04', 'doc': b'\xd0\xcf\x11\xe0'}
UPLOADS = RAIZ / 'assets' / 'img' / 'uploads'
LIMITE = 8 * 1024 * 1024


class Site(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(RAIZ), **k)

    def log_message(self, fmt, *args):
        sys.stdout.write('%s %s\n' % (time.strftime('%H:%M:%S'), fmt % args))

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        if self.path.split('?')[0].endswith(('.html', '/', '.js', '.css', '.svg')):
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def erro(self, cod):
        arq = RAIZ / f'{cod}.html'
        corpo = arq.read_bytes() if arq.exists() else f'Erro {cod}'.encode()
        self.send_response(cod)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(corpo)))
        if cod == 503:
            self.send_header('Retry-After', '600')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(corpo)

    def caminho(self):
        p = urllib.parse.urlsplit(self.path).path
        if p == PREFIXO:
            p = '/'
        elif p.startswith(PREFIXO + '/'):
            p = p[len(PREFIXO):]
        return p

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        try:
            if len(self.path) > 2000 or '\x00' in self.path:
                return self.erro(400)
            p = urllib.parse.unquote(self.caminho())
            if '..' in p:
                return self.erro(400)
            partes = [x for x in p.split('/') if x]
            if partes and (partes[0] in BLOQUEADOS or any(x.startswith('.') for x in partes)):
                return self.erro(403)
            if p == '/api/estado':
                return self.json({'local': self.client_address[0] in ('127.0.0.1', '::1'), 'curriculos': True, 'manutencao': (RAIZ / 'MANUTENCAO').exists()})
            if p in ('/api/curriculos', '/api/curriculo-arquivo'):
                if self.client_address[0] not in ('127.0.0.1', '::1'):
                    return self.erro(403)
                return self.curriculos_get(p)
            if (RAIZ / 'MANUTENCAO').exists() and not p.startswith(('/admin', '/assets', '/config.js')) and not re.match(r'^/\d{3}\.html$', p):
                return self.erro(503)
            m = re.match(r'^/erro/(\d{3})$', p)  # para testar: /erro/500
            if m and m.group(1) in ('400', '401', '403', '404', '500', '503'):
                return self.erro(int(m.group(1)))
            alvo = RAIZ / p.lstrip('/')
            if alvo.is_dir():
                if not (alvo / 'index.html').exists():
                    return self.erro(403)
                if not self.path.split('?')[0].endswith('/'):
                    self.send_response(301)
                    self.send_header('Location', self.path.split('?')[0] + '/')
                    self.end_headers()
                    return
            elif not alvo.exists():
                # endereços sem .html (ex.: /contato)
                if (RAIZ / (p.lstrip('/') + '.html')).exists():
                    self.path = p + '.html'
                else:
                    return self.erro(404)
            else:
                self.path = p
            return super().do_GET()
        except ConnectionError:
            return  # o navegador fechou a página antes de terminar de baixar: não é erro
        except Exception as e:  # noqa
            print('ERRO 500:', e)
            return self.erro(500)

    # ---------- painel local ----------
    def json(self, obj, cod=200):
        corpo = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(cod)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def do_POST(self):
        if self.caminho() == '/api/curriculo':
            return self.receber_curriculo()
        if self.client_address[0] not in ('127.0.0.1', '::1'):
            return self.erro(403)
        origem = self.headers.get('Origin', '')
        if origem and not re.match(r'^https?://(127\.0\.0\.1|localhost)(:\d+)?$', origem):
            return self.erro(403)
        tam = int(self.headers.get('Content-Length') or 0)
        if tam <= 0 or tam > LIMITE:
            return self.json({'erro': 'Tamanho inválido'}, 400)
        try:
            dados = json.loads(self.rfile.read(tam).decode('utf-8'))
        except Exception:
            return self.json({'erro': 'JSON inválido'}, 400)
        p = self.caminho()
        if p == '/api/config':
            if not isinstance(dados, dict) or 'contato' not in dados:
                return self.json({'erro': 'Conteúdo incompleto'}, 400)
            texto = 'window.PRIMAVERA = ' + json.dumps(dados, ensure_ascii=False, indent=2) + ';\n'
            copia = RAIZ / 'tools' / 'copias'
            copia.mkdir(parents=True, exist_ok=True)
            atual = RAIZ / 'config.js'
            if atual.exists():
                (copia / time.strftime('config-%Y%m%d-%H%M%S.js')).write_text(atual.read_text(encoding='utf-8'), encoding='utf-8')
            atual.write_text(texto, encoding='utf-8')
            aviso = ''
            try:  # escreve o conteúdo novo dentro do HTML (artigos, Google e quem está sem JavaScript)
                import importlib.util
                spec = importlib.util.spec_from_file_location('montar', RAIZ / 'tools' / 'montar.py')
                montar = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(montar)
                montar.main()
            except Exception as e:
                print('Aviso: o conteúdo foi salvo, mas as páginas não foram montadas:', e)
                aviso = 'O conteúdo foi salvo, mas rode tools/montar.py para atualizar as páginas dos artigos.'
            return self.json({'ok': True, 'aviso': aviso})
        if p == '/api/foto':
            nome = re.sub(r'[^a-z0-9.-]+', '-', str(dados.get('nome', 'foto')).lower()).strip('-') or 'foto'
            m = re.match(r'^data:image/(webp|jpeg|png);base64,(.+)$', str(dados.get('dados', '')))
            if not m:
                return self.json({'erro': 'Imagem inválida'}, 400)
            ext = {'jpeg': 'jpg'}.get(m.group(1), m.group(1))
            nome = re.sub(r'\.(jpe?g|png|webp)$', '', nome)[:60] + '-' + time.strftime('%H%M%S') + '.' + ext
            UPLOADS.mkdir(parents=True, exist_ok=True)
            (UPLOADS / nome).write_bytes(base64.b64decode(m.group(2)))
            return self.json({'ok': True, 'caminho': 'assets/img/uploads/' + nome})
        return self.erro(404)


def _limpa(v, n):
    return re.sub(r'[\x00-\x1f\x7f]', ' ', str(v or '')).strip()[:n]


def _receber_curriculo(self):
    ip = self.client_address[0]
    agora = time.time()
    ENVIOS[ip] = [t for t in ENVIOS.get(ip, []) if agora - t < 600]
    if len(ENVIOS[ip]) >= 5:
        return self.json({'ok': False, 'erro': 'Muitos envios seguidos. Tente mais tarde.'}, 429)
    tam = int(self.headers.get('Content-Length') or 0)
    if tam <= 0 or tam > LIMITE:
        return self.json({'ok': False, 'erro': 'Arquivo grande demais (máx. 5 MB).'}, 413)
    try:
        d = json.loads(self.rfile.read(tam).decode('utf-8'))
        nome, email, fone = _limpa(d.get('nome'), 100), _limpa(d.get('email'), 120), _limpa(d.get('fone'), 20)
        if len(nome) < 3 or '@' not in email or len(re.sub(r'\D', '', fone)) < 10:
            raise ValueError('Confira nome, telefone e e-mail.')
        arq = d.get('arquivo') or {}
        ext = (str(arq.get('nome', '')).rsplit('.', 1) + [''])[1].lower()
        m = re.match(r'^data:[^;,]*;base64,(.+)$', str(arq.get('dados', '')), re.S)
        if ext not in TIPOS_CV or not m:
            raise ValueError('Envie o currículo em PDF ou Word.')
        bruto = base64.b64decode(m.group(1), validate=False)
        if len(bruto) > 5 * 1024 * 1024 or not bruto.startswith(TIPOS_CV[ext]):
            raise ValueError('Arquivo inválido ou maior que 5 MB.')
    except ValueError as e:
        return self.json({'ok': False, 'erro': str(e)}, 400)
    except Exception:
        return self.json({'ok': False, 'erro': 'Pedido inválido.'}, 400)
    ident = time.strftime('%Y%m%d-%H%M%S') + '-' + (re.sub(r'[^a-z0-9]+', '-', nome.lower()).strip('-')[:40] or 'candidato')
    pasta = CURRICULOS / ident
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / ('curriculo.' + ext)).write_bytes(bruto)
    ficha = {'id': ident, 'data': time.strftime('%d/%m/%Y %H:%M'), 'nome': nome, 'email': email, 'fone': fone,
             'cidade': _limpa(d.get('cidade'), 60), 'cargo': _limpa(d.get('cargo'), 60), 'mensagem': _limpa(d.get('mensagem'), 1500),
             'arquivo': 'curriculo.' + ext}
    (pasta / 'dados.json').write_text(json.dumps(ficha, ensure_ascii=False, indent=2), encoding='utf-8')
    ENVIOS[ip].append(agora)
    print('Currículo recebido:', ident)
    return self.json({'ok': True})


def _curriculos_get(self, p):
    if p == '/api/curriculos':
        itens = []
        if CURRICULOS.exists():
            for f in sorted(CURRICULOS.glob('*/dados.json'), reverse=True):
                try:
                    itens.append(json.loads(f.read_text(encoding='utf-8')))
                except Exception:
                    pass
        return self.json({'itens': itens})
    q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
    ident = (q.get('id') or [''])[0]
    if not re.match(r'^[\w-]+$', ident):
        return self.erro(400)
    pasta = CURRICULOS / ident
    arqs = [a for a in pasta.glob('curriculo.*')] if pasta.exists() else []
    if not arqs:
        return self.erro(404)
    corpo = arqs[0].read_bytes()
    tipo = {'.pdf': 'application/pdf', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}.get(arqs[0].suffix, 'application/octet-stream')
    self.send_response(200)
    self.send_header('Content-Type', tipo)
    self.send_header('Content-Length', str(len(corpo)))
    self.send_header('Content-Disposition', 'inline; filename="' + ident + arqs[0].suffix + '"')
    self.end_headers()
    self.wfile.write(corpo)


Site.receber_curriculo = _receber_curriculo
Site.curriculos_get = _curriculos_get


if __name__ == '__main__':
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 5540
    os.chdir(RAIZ)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', porta), Site)
    print(f'Primavera em http://127.0.0.1:{porta}/  (painel: /admin.html)')
    srv.serve_forever()
