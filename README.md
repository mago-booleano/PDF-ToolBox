# PDF Toolbox

Site estático com 25 ferramentas funcionais para PDFs. O processamento acontece no navegador; os arquivos não são enviados a um servidor. O projeto pode ser publicado no GitHub Pages sem manter o Flask ativo.

## Publicar no GitHub Pages

1. Envie o conteúdo deste repositório ao GitHub.
2. No repositório, abra **Settings → Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**.
4. Selecione a branch `main` e a pasta `/ (root)`, depois salve.
5. Aguarde o GitHub publicar o endereço indicado na página de configuração.

O arquivo `index.html` fica na raiz, então não é necessário um processo de build.

## Ferramentas disponíveis

Leitor e navegação de PDF, união, divisão, organização e rotação de páginas, marca-d'água, imagens para PDF, PDF para JPG/PNG/TXT, compressão estrutural, proteção com senha, remoção de senha conhecida e assinatura visual.

Os PDFs são processados no dispositivo do usuário com JavaScript e bibliotecas carregadas do jsDelivr. A primeira utilização precisa de internet. PDFs protegidos exigem a senha atual; não há tentativa de descobrir senhas desconhecidas. A assinatura inserida é visual, não uma assinatura digital certificada.

## Arquivos legados do backend

`server.py`, `requirements.txt` e `Dockerfile` pertencem à versão com backend Flask e não são usados pelo site estático nem pelo GitHub Pages. As ferramentas que dependiam desse backend foram removidas do catálogo exibido.
