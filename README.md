# PDF Toolbox

Aplicação em português com 100 ferramentas para PDF. 25 operações rodam no navegador; as outras 75 usam o backend Python. As ferramentas com selo “Servidor” enviam os arquivos para o servidor que hospeda o site.

## Executar no Windows

Use Python 3.11 ou mais recente. No PowerShell, abra esta pasta e rode:

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe server.py
```

Abra `http://127.0.0.1:8000`. Mantenha a janela do terminal aberta enquanto usa as ferramentas do servidor. Cada arquivo enviado pode ter até 50 MB.

As ferramentas no navegador carregam PDF.js e outras bibliotecas do jsDelivr; a primeira utilização requer internet. As ferramentas Python processam os arquivos em memória ou em pastas temporárias locais.

## Publicar em uma hospedagem com Docker

O `Dockerfile` instala as dependências Python, Tesseract com português e inglês e Ghostscript. A imagem usa Waitress, um servidor WSGI de produção. Para criar a imagem e iniciar localmente:

```powershell
docker build -t pdf-toolbox .
docker run --rm -p 8000:8000 -e PORT=8000 pdf-toolbox
```

Abra `http://localhost:8000`. Para publicar na internet, envie esta pasta a uma hospedagem que aceite imagens Docker e configure o serviço para usar a porta definida pela variável `PORT`. Configure HTTPS e proteção contra abuso de requisições na plataforma. O endereço público e o domínio dependem da hospedagem escolhida.

As ferramentas marcadas “Servidor” recebem o arquivo no backend para processá-lo. O backend não guarda o arquivo de entrada depois de gerar a resposta; OCR/PDF-A usa arquivos temporários que são removidos ao final da operação. A hospedagem controla logs, disponibilidade, limites e tráfego.

## OCR e programas do sistema

OCR requer Tesseract e os dados dos idiomas escolhidos (por exemplo, português e inglês). O Dockerfile instala esses componentes e Ghostscript para PDF/A. Na execução local do Windows, instale Tesseract separadamente.

## Ferramentas e limitações

O catálogo cobre leitura, organização de páginas, edição, conversão, otimização, segurança, criação de documentos, formulários, OCR e utilidades. As operações de servidor incluem comparar texto, intercalar ou dividir páginas, adicionar conteúdo, preencher campos de formulários, extrair imagens, gerar relatórios e criar documentos simples.

Conversões de Office, DOCX, HTML, Markdown e PDF para celular extraem ou recompõem texto e não preservam o layout original. PDF para PowerPoint gera slides como imagens. PDF para SVG gera arquivos SVG com páginas rasterizadas. Rasterizar, achatar e endireitar digitalizações remove a camada de texto selecionável. O comparador verifica texto extraível, não diferenças visuais. Censura por texto não cobre texto dentro de imagens sem OCR.

O desbloqueio segue o fluxo do PDF24: exige a senha atual do PDF. Não tenta descobrir nem contornar uma senha desconhecida. A verificação de assinatura confere a integridade criptográfica, mas não consulta autoridades para estabelecer confiança do certificado. A assinatura visual não é uma assinatura digital certificada.

## Estrutura

```text
index.html
server.py                  servidor Flask local
requirements.txt           dependências Python
css/                        estilos da interface
js/
  app.js                    navegação e conexão das ferramentas
  catalog.js                catálogo de 100 ferramentas
  tools/server-tools.js     formulários das ferramentas locais
  tools/                    leitores e utilitários do navegador
```
