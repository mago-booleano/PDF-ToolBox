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

- `manifest.webmanifest` define nome, ícones, cores e atalhos do aplicativo.
- `sw.js` guarda o app shell em cache para abrir offline e atualiza as bibliotecas de CDN em segundo plano.
- `js/pwa.js` registra o service worker, controla a instalação e avisa sobre novas versões e estado offline.
- `assets/icons/` contém os ícones PNG (192, 512, maskable e Apple Touch) e a versão SVG.

No Android/Chrome e no computador, o botão usa o convite nativo de instalação. No iPhone/iPad, abre instruções para usar **Compartilhar → Adicionar à Tela de Início**. A instalação e o modo offline exigem HTTPS; em desenvolvimento, `http://localhost` e `http://127.0.0.1` são aceitos.

Os ícones podem ser regenerados com:

```bash
python scripts/generate_icons.py
```

## Ferramentas disponíveis

O catálogo mostra 108 cartões: 100 com ação no navegador e oito claramente indisponíveis nesta versão. Inclui leitura e navegação; união, divisão, comparação, organização e extração de páginas; edição visual; conversões de PDF, imagens e arquivos Office; formulários; OCR; metadados e relatórios; SHA-256; QR Code; criação de documentos; e ferramentas textuais heurísticas para palavras-chave, resumos, flashcards e quizzes.

Os PDFs são processados no dispositivo do usuário com JavaScript e bibliotecas carregadas sob demanda do jsDelivr. A primeira utilização de cada biblioteca exige internet. OCR baixa os modelos de idioma no primeiro uso. Conversões de Office preservam texto, mas não tentam recriar layout complexo. PDF para CSV exporta linhas de texto extraível, não detecta tabelas com garantia. PDF para SVG e TIFF rasteriza as páginas. O resumo, o idioma, os flashcards e o quiz usam heurísticas locais, sem IA; confirme os resultados no documento original.

Editar texto já existente, exportar PDF para PowerPoint, otimizar para web linearizado, PDF/A, validar assinaturas digitais, extrair imagens incorporadas, endireitar digitalizações e a versão para leitura móvel estão desativados nesta versão. A redação disponível reconstrói as páginas como imagens, elimina a camada de texto e reduz resolução; revise visualmente o resultado e use OCR antes se o conteúdo estiver apenas em uma imagem. Metadados removidos são os campos comuns, não uma certificação de sanitização completa. Marcações, carimbos, comentários e assinaturas são conteúdo visual; comentários e notas não são anotações interativas. PDFs protegidos exigem a senha atual; não há tentativa de descobrir senhas desconhecidas. A assinatura visual não é uma assinatura digital certificada.

## Arquivos legados do backend

`server.py`, `requirements.txt` e `Dockerfile` pertencem à versão com backend Flask e não são usados pelo site estático nem pelo GitHub Pages. As ferramentas que dependiam desse backend foram removidas do catálogo exibido.
