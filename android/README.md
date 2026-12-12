# PDF Toolbox para Android (TWA)

Aplicativo Android gerado com **Bubblewrap 1.28.1** a partir do site publicado em
<https://mago-booleano.github.io/PDF-ToolBox/>. O app abre o mesmo PWA, com a
mesma interface e o mesmo leitor. Nada do processamento de PDF foi reimplementado
no Android.

## Configuração

| Item | Valor |
| --- | --- |
| Nome | PDF Toolbox |
| Application ID | `io.github.magobooleano.pdftoolbox` |
| Host | `mago-booleano.github.io` |
| URL inicial | `https://mago-booleano.github.io/PDF-ToolBox/` |
| Escopo | `https://mago-booleano.github.io/PDF-ToolBox/` |
| MIME aceito | `application/pdf` |
| Esquema do intent | `content://` (ACTION_VIEW), gerado pelo Bubblewrap |
| Versão | 1.0.2 (versionCode 1) |
| Alias da chave | `pdftoolbox` |

O filtro Android fica em um `activity-alias` (`FileHandlingActivity0`) que aponta
para `LauncherActivity`, com o metadado
`android.support.customtabs.trusted.FILE_HANDLING_ACTION_URL`. O Chrome recebe o
`content://` do gerenciador de arquivos e entrega o PDF ao site pelo Launch Queue.
No site, `js/file-handler.js` valida o arquivo e chama `openPdf()` em
`js/app.js`, que usa o leitor existente em `js/tools/reader/reader.js`.

## Pré-requisitos

- Node.js 18 ou superior.
- JDK 17 (o Bubblewrap pode instalar).
- Android SDK / Build Tools (o Bubblewrap pode instalar na primeira compilação).

```powershell
npm install -g @bubblewrap/cli
bubblewrap --version   # 1.28.1 ou superior (suporte a fileHandlers)
```

## Chave de assinatura

A chave local já foi gerada em `android/android-keystore` (PKCS#12, alias
`pdftoolbox`). A senha está em `android/keystore-credentials.txt`. **Os dois
arquivos são ignorados pelo Git e devem ser guardados com backup.** Sem essa
chave não é possível atualizar o aplicativo já instalado.

Fingerprint SHA-256 da chave atual:

```
85:15:28:CB:7D:DC:C3:CA:42:5F:A8:EF:7E:59:B6:06:19:F3:13:6E:A8:DB:F5:95:8D:79:A9:8A:26:51:05:A8
```

Para recriar a chave com o `keytool` (isso muda o fingerprint e exige atualizar
`.well-known/assetlinks.json` e reinstalar o app):

```powershell
keytool -genkeypair -v `
  -keystore android/android-keystore `
  -alias pdftoolbox `
  -keyalg RSA -keysize 2048 -validity 9125 `
  -storetype PKCS12 `
  -dname "CN=PDF Toolbox, OU=Android, O=PDF Toolbox, C=BR"
```

Depois de recriar a chave:

```powershell
keytool -list -v -keystore android/android-keystore -alias pdftoolbox
node scripts/generate_assetlinks.mjs --fingerprint "AA:BB:CC:...:FF"
```

O script também aceita o fingerprint já registrado em `android/twa-manifest.json`.

## Compilar o APK

A partir da pasta `android`:

```powershell
cd android
bubblewrap update --skipVersionUpgrade   # opcional: regenera o projeto a partir do twa-manifest.json
$env:BUBBLEWRAP_KEYSTORE_PASSWORD = (Get-Content keystore-credentials.txt | Select-String '^Keystore password:' | ForEach-Object { $_.Line -replace '^Keystore password: ','' })
$env:BUBBLEWRAP_KEY_PASSWORD = $env:BUBBLEWRAP_KEYSTORE_PASSWORD
bubblewrap build
```

Saídas esperadas:

- `android/app-release-signed.apk`
- `android/app-release-bundle.aab`

Alternativa com Android Studio: abra a pasta `android/`, configure a assinatura
com `android-keystore` e gere um APK assinado.

## Instalar e testar no aparelho

```powershell
adb install -r android/app-release-signed.apk
```

Depois:

1. Abra um gerenciador de arquivos, toque em um PDF e escolha **PDF Toolbox**.
   Se o Android oferecer **Sempre**, selecione essa opção para torná-lo o padrão.
   O local para alterar essa preferência depois varia conforme a versão do
   Android e o fabricante; a configuração **Abrir links** controla links da web,
   não a associação de arquivos PDF.
2. Para validar o TWA sem barra de endereço, a verificação Digital Asset Links
   precisa estar publicada na **raiz** do domínio (ver abaixo).
3. Teste PDFs grandes, arquivos renomeados para `.pdf` sem conteúdo PDF e
   arquivos corrompidos. O site recusa o que não começa com `%PDF-` e o leitor
   mostra erro para PDFs inválidos.
4. Teste as ferramentas normais do site e o uso offline do app shell.

## Digital Asset Links (pendente de hospedagem)

O arquivo pronto está em `.well-known/assetlinks.json` na raiz do repositório.
Ele contém o package ID e o fingerprint reais da chave acima.

**Limitação do GitHub Pages em subpasta:** o site está em
`https://mago-booleano.github.io/PDF-ToolBox/`, mas o Android verifica
`https://mago-booleano.github.io/.well-known/assetlinks.json` (raiz do domínio).
O repositório `PDF_TOOLBOX` só controla `/PDF-ToolBox/`, portanto esse caminho
não é publicado por ele. Para concluir a verificação, uma destas opções é
necessária:

1. **Recomendado:** usar um domínio personalizado (por exemplo
   `pdf.mago-booleano.dev`) e publicar `.well-known/assetlinks.json` na raiz
   desse domínio. Depois atualize `host`, `startUrl`, `iconUrl`,
   `webManifestUrl` e `fullScopeUrl` em `twa-manifest.json`.
2. Publicar o mesmo `assetlinks.json` na raiz de um repositório de usuário
   `mago-booleano.github.io` (GitHub Pages), mantendo o projeto em
   `/PDF-ToolBox/`.
3. Publicar em outro host que permita servir a raiz do domínio.

O arquivo `_config.yml` já inclui `.well-known` para o GitHub Pages/Jekyll não
ignorar a pasta quando ela estiver na raiz do site.

Enquanto a verificação não estiver publicada, o app pode abrir em modo Custom Tab
(com barra de endereço) e a captura de arquivos pode não funcionar em todos os
aparelhos. O APK compilado, sozinho, não conclui essa etapa.
