# PDF Toolbox

Site estático de ferramentas para PDFs. O processamento das ferramentas disponíveis acontece no navegador; os arquivos não são enviados a um servidor. O projeto pode ser publicado no GitHub Pages sem manter o Flask ativo.

## Publicar no GitHub Pages

1. Envie o conteúdo deste repositório ao GitHub.
2. No repositório, abra **Settings → Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**.
4. Selecione a branch `main` e a pasta `/ (root)`, depois salve.
5. Aguarde o GitHub publicar o endereço indicado na página de configuração.

O arquivo `index.html` fica na raiz, então não é necessário um processo de build.

## Aplicativo instalável (PWA)

O site é um PWA e pode ser instalado no dispositivo pelo navegador, sem loja de aplicativos. O botão **Instalar app** aparece no topo e no bloco "Leve o PDF Toolbox com você".

- `manifest.webmanifest` define nome, ícones, cores, atalhos e o manipulador de arquivos PDF (`file_handlers`).
- `sw.js` guarda o app shell em cache para abrir offline e atualiza as bibliotecas de CDN em segundo plano.
- `js/pwa.js` registra o service worker, controla a instalação e avisa sobre novas versões e estado offline.
- `js/file-handler.js` recebe PDFs enviados pelo Android/PWA, valida MIME, tamanho e assinatura `%PDF-`, e encaminha para o leitor existente.
- `assets/icons/` contém os ícones PNG (192, 512, maskable e Apple Touch) e a versão SVG.

No Android/Chrome e no computador, o botão usa o convite nativo de instalação. No iPhone/iPad, abre instruções para usar **Compartilhar → Adicionar à Tela de Início**. A instalação e o modo offline exigem HTTPS; em desenvolvimento, `http://localhost` e `http://127.0.0.1` são aceitos.

Os ícones podem ser regenerados com:

```bash
python scripts/generate_icons.py
```

## Aplicativo Android (TWA) e abertura de PDFs

A pasta `android/` contém um projeto Bubblewrap 1.28.1 que empacota o site em
uma Trusted Web Activity. O aplicativo se registra como manipulador de
`application/pdf` (`ACTION_VIEW` com URI `content://`) e encaminha o documento
para o mesmo leitor da versão web, sem uma segunda implementação.

- Configuração e comandos de compilação: `android/README.md`.
- Geração do projeto: `cd android && npx @bubblewrap/cli update --skipVersionUpgrade`.
- Verificação de domínio: `.well-known/assetlinks.json` (gerado por
  `node scripts/generate_assetlinks.mjs` a partir do fingerprint real).
- Limitação: o GitHub Pages em subpasta não publica `/.well-known/` na raiz do
  domínio; a verificação Digital Asset Links exige domínio personalizado ou um
  repositório de usuário na raiz. Detalhes em `android/README.md`.

## Páginas institucionais, SEO e consentimento

Além do aplicativo de página única, o site publica páginas estáticas para SEO e transparência:

- `ferramentas/index.html`: catálogo completo com links internos para todas as ferramentas.
- `ferramentas/<slug>.html`: 18 páginas com conteúdo próprio para as ferramentas principais (unir, dividir, comprimir, converter, proteger, assinar etc.), com título, descrição, FAQ e dados estruturados.
- `privacidade.html`, `termos.html`, `cookies.html` e `contato.html`: páginas legais e de contato.
- `404.html`: página de erro do GitHub Pages, com atalhos para as ferramentas.
- `robots.txt` e `sitemap.xml`: indexação e descoberta de URLs.

As páginas de ferramentas e o sitemap são gerados por:

```bash
node scripts/generate-tool-pages.mjs
```

Reexecute o comando depois de alterar `js/catalog.js` ou o conteúdo em `scripts/generate-tool-pages.mjs`. O aplicativo continua aceitando `?tool=<id>` para abrir uma ferramenta diretamente.

`js/consent.js` registra a escolha de cookies em `localStorage` (chave `pdf-toolbox-consent`) e não carrega scripts de terceiros. Quando o Google AdSense for ativado, o script de anúncios deve ser inserido somente após `window.pdfToolboxConsent.get()?.choice === 'accepted'`, usando o ID real do publisher — nenhum identificador é inventado nesta versão.

## Ferramentas disponíveis

O catálogo mostra 108 cartões: 100 com ação no navegador e oito claramente indisponíveis nesta versão. Inclui leitura e navegação; união, divisão, comparação, organização e extração de páginas; edição visual; conversões de PDF, imagens e arquivos Office; formulários; OCR; metadados e relatórios; SHA-256; QR Code; criação de documentos; e ferramentas textuais heurísticas para palavras-chave, resumos, flashcards e quizzes.

Os PDFs são processados no dispositivo do usuário com JavaScript e bibliotecas carregadas sob demanda do jsDelivr. A primeira utilização de cada biblioteca exige internet. OCR baixa os modelos de idioma no primeiro uso. Conversões de Office preservam texto, mas não tentam recriar layout complexo. PDF para CSV exporta linhas de texto extraível, não detecta tabelas com garantia. PDF para SVG e TIFF rasteriza as páginas. O resumo, o idioma, os flashcards e o quiz usam heurísticas locais, sem IA; confirme os resultados no documento original.

Editar texto já existente, exportar PDF para PowerPoint, otimizar para web linearizado, PDF/A, validar assinaturas digitais, extrair imagens incorporadas, endireitar digitalizações e a versão para leitura móvel estão desativados nesta versão. A redação disponível reconstrói as páginas como imagens, elimina a camada de texto e reduz resolução; revise visualmente o resultado e use OCR antes se o conteúdo estiver apenas em uma imagem. Metadados removidos são os campos comuns, não uma certificação de sanitização completa. Marcações, carimbos, comentários e assinaturas são conteúdo visual; comentários e notas não são anotações interativas. PDFs protegidos exigem a senha atual; não há tentativa de descobrir senhas desconhecidas. A assinatura visual não é uma assinatura digital certificada.

## Arquivos legados do backend

`server.py`, `requirements.txt` e `Dockerfile` pertencem à versão com backend Flask e não são usados pelo site estático nem pelo GitHub Pages. As ferramentas que dependiam desse backend foram removidas do catálogo exibido.
