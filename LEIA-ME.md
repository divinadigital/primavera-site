# Site do Primavera Residencial Geriátrico

Site novo para https://residencialprimavera.net/, em HTML, CSS e JavaScript puros (sem instalar nada para usar).
São três serviços: **Residencial**, **Day Care** e **Cuidados especiais** (idosos acamados e com necessidades especiais).

## Rodar no computador
```
python server.py 5540
```
Abra http://127.0.0.1:5540/ · painel em http://127.0.0.1:5540/admin.html
(no Claude: configuração `primavera` em `G:\Meu Drive\Sites\.claude\launch.json`).

## Páginas
| Arquivo | Conteúdo |
|---|---|
| `index.html` | Topo com o prédio, jeito de cuidar, por que o Primavera, serviços em abas, história, fotos, pedido de visita, dúvidas, blog, mapa |
| `residencial.html` | História do Dr. Manoel, linha do tempo, como cuidamos, serviços, Área do familiar, pedido de visita |
| `acomodacoes.html` | Serviços detalhados, galeria com filtro e foto ampliada, pedido de visita |
| `blog.html` | Artigos com filtro por tema (`blog.html?tema=Movimento`) |
| `<endereço-do-artigo>/` | Uma página por artigo, no mesmo endereço do site antigo |
| `post.html?p=...` | Reserva: abre um artigo criado pelo painel que ainda não ganhou página própria |
| `contato.html` | Canais, mensagem, mapa e Trabalhe conosco (`contato.html#trabalhe`) |
| `privacidade.html` | Política de privacidade (**pedir revisão jurídica antes de publicar**) |
| `400 401 403 404 500 503.html` | Páginas de erro (503 = manutenção) |
| `admin.html` | Painel para editar todo o conteúdo |

## Como o conteúdo funciona
- **Tudo que muda** (contato, textos, serviços, dúvidas, fotos, artigos, avisos) fica em `config.js` e é editado pelo painel.
- **Estrutura das páginas** fica em `src/`. Depois de mexer em `src/`, no CSS ou no JS, rode `python tools/montar.py`.
  Nunca edite os `.html` da raiz nem as pastas de artigos à mão: eles são gerados.
- `tools/montar.py` também escreve o conteúdo dentro do HTML (o Google e quem está sem JavaScript veem tudo), cria as páginas dos artigos,
  o `sitemap.xml`, o `robots.txt`, os dados estruturados e as fotos menores para celular (`-640.webp`, precisa do Pillow).
- Salvando pelo painel **neste computador**, o servidor roda o `montar.py` sozinho. Publicando **pelo GitHub**, o site já muda na hora
  (o JavaScript lê o `config.js`), mas rode o `montar.py` depois para o HTML e os artigos novos acompanharem.

## Painel (`admin.html`)
1. **Neste computador**: aparece quando o `server.py` está ligado; grava `config.js` e guarda uma cópia em `tools/copias/`.
2. **Publicar no site (GitHub)**: com uma chave de acesso do repositório. Repositório padrão: `divinadigital/primavera-site`.
3. **Demonstração**: edita e pré-visualiza só no navegador, sem mudar o site.

Nos artigos: sem foto, a capa usa as cores da marca com um texto grande e um pequeno (ex.: "7 mil" / "passos por dia").
As fontes são uma por linha: `Nome | https://endereço`.

## Visual
- Fonte da marca: **Varela Round** (`assets/fonts/`, licença OFL). Tem um peso só: não use negrito.
- Dois motivos: o **arco** (janela) e a **flor**. Público de alto padrão: sem ícones em bolinha e sem números de seção.
- Cores e medidas no `:root` de `assets/css/style.css`. Letra pequena em verde usa `--verde-texto`; `--verde` é só para desenho e letra grande.
- Letra mínima: 13 px. Contorno de campos com contraste 3:1.
- Topo: prédio recortado (`fachada-recorte.webp`). Foto inteira: `fachada-sem-pessoa.webp`.

## Movimento
- **Abertura**: na primeira página de cada visita, a flor gira na tela verde e voa até o logo. Clique ou tecla adianta. `?sem-intro=1` pula.
- Títulos sobem palavra a palavra (`data-linhas`), fotos abrem como cortina (`.cortina`), a frase grande acende ao rolar (`data-acende`).
- Galeria da inicial: fica parada e corre para o lado no computador; no celular e em telas muito baixas vira faixa de arrastar.
- "Reduzir movimento" do aparelho desliga tudo.

## Formulários
- **Contato** e **pedido de visita**: montam a mensagem e abrem o WhatsApp. Nada é gravado.
- **Trabalhe conosco**: currículo em PDF ou Word, até 5 MB.
  - Site no ar (GitHub Pages): vai por e-mail para o RH (`trabalhe.email`, hoje `rh.danubia@clinigastro.com`) pelo FormSubmit.co.
    **No primeiro envio real, o FormSubmit manda um e-mail de ativação: é preciso confirmar uma vez**, senão nada chega.
  - Com o `server.py`: salva em `curriculos/` (pasta fechada ao público, fora do repositório); a lista aparece no painel.
  - E-mail vazio no painel: volta a ser pelo WhatsApp.

## Mapa
Leaflet 1.9.4 (cdnjs, com verificação de integridade) + OpenStreetMap nas cores da marca. O pino usa `contato.lat`/`contato.lng`:
**confira o ponto exato do prédio** e ajuste no painel, em Contato.

## Publicação e endereços
- Demonstração: https://divinadigital.github.io/primavera-site/ (GitHub Pages, direto do ramo `main`; cada envio publica sozinho em 1 a 2 minutos).
- `DEMO` em `tools/montar.py`: enquanto estiver preenchido, o Google **não indexa** o site. **No lançamento, deixe vazio** e rode o montar.
- `SITE` em `tools/montar.py` é o domínio final (endereço canônico, sitemap, imagem de compartilhamento).
- `BASE_ERROS` é a pasta do site no GitHub Pages (`/primavera-site/`). No domínio próprio, troque para `/` e rode o montar.
- Endereços antigos continuam valendo: `/residencial/`, `/acomodacoes/`, `/blog/`, `/contato/` redirecionam, os artigos mantêm o endereço
  e o 404 leva sozinho para a página certa quando reconhece o nome.
- Apache: o `.htaccess` liga as páginas de erro. Manutenção: criar um arquivo vazio `MANUTENCAO` na raiz.
- CSP sem script ou estilo embutido: script novo precisa ser arquivo próprio em `assets/js/`.
