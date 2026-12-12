/* PDF Toolbox — recebimento de arquivos externos (Android / PWA file handlers).
 *
 * O aplicativo Android (TWA) e o PWA instalado entregam os documentos pelo
 * Launch Queue do navegador. Este módulo apenas valida o que chegou e encaminha
 * para o leitor que já existe em js/app.js, sem reimplementar a visualização.
 */
import { MAX_FILE_SIZE } from './utils.js';

const PDF_HEADER = '%PDF-';
const HEADER_SCAN_BYTES = 1024;
const MAX_RECEIVED_FILES = 20;
const ALLOWED_TYPES = new Set([
  '',
  'application/pdf',
  'application/x-pdf',
  'application/octet-stream'
]);

function fileNameFor(file) {
  const original = (file && file.name ? file.name : '').trim();
  const base = original || 'documento.pdf';
  return /\.pdf$/i.test(base) ? base : base + '.pdf';
}

async function hasPdfHeader(file) {
  const header = new Uint8Array(
    await file.slice(0, HEADER_SCAN_BYTES).arrayBuffer()
  );
  // Procura a assinatura no início do arquivo. A especificação PDF permite
  // alguns bytes de lixo antes de "%PDF-", então não exigimos o offset zero.
  return new TextDecoder('latin1').decode(header).includes(PDF_HEADER);
}

async function validateReceivedFile(handle) {
  const file = typeof handle.getFile === 'function'
    ? await handle.getFile()
    : handle;

  if (!(file instanceof Blob) || file.size === 0) {
    throw new Error('arquivo vazio ou ilegível');
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('acima do limite de 50 MB');
  }

  const type = (file.type || '').toLowerCase();
  if (!ALLOWED_TYPES.has(type)) {
    throw new Error('tipo de arquivo não reconhecido (' + type + ')');
  }
  if (!(await hasPdfHeader(file))) {
    throw new Error('o conteúdo não começa com a assinatura de um PDF');
  }

  const name = fileNameFor(file);
  if (name === file.name && type === 'application/pdf') return file;
  return new File([file], name, {
    type: 'application/pdf',
    lastModified: file.lastModified || Date.now()
  });
}

/**
 * Registra o consumidor do Launch Queue.
 *
 * @param {object} handlers
 * @param {(file: File) => void} handlers.openPdf abre um PDF no leitor atual.
 * @param {(files: File[]) => void} handlers.addFiles inclui os arquivos na lista
 *   temporária da página inicial, sem gravar nada no dispositivo.
 * @param {(message: string) => void} handlers.report mostra uma mensagem de erro.
 * @returns {boolean} true quando o navegador oferece suporte a file handlers.
 */
export function initializeFileHandler({ openPdf, addFiles, report } = {}) {
  if (
    !('launchQueue' in window) ||
    typeof window.launchQueue.setConsumer !== 'function'
  ) {
    return false;
  }

  window.launchQueue.setConsumer(async (launchParams) => {
    const handles = Array.from(launchParams?.files || []).slice(0, MAX_RECEIVED_FILES);
    if (!handles.length) return;

    const accepted = [];
    const rejected = [];

    for (const handle of handles) {
      try {
        accepted.push(await validateReceivedFile(handle));
      } catch (error) {
        const label = handle && handle.name ? handle.name : 'Documento recebido';
        rejected.push(label + ': ' + error.message + '.');
      }
    }

    if (accepted.length) {
      addFiles?.(accepted);
      openPdf?.(accepted[0]);
      if (accepted.length > 1) {
        report?.(
          accepted.length + ' PDFs recebidos. Abrindo o primeiro; os demais ' +
          'ficaram na lista temporária para as ferramentas.'
        );
      }
      if (rejected.length) report?.(rejected.join(' '));
    } else {
      report?.(rejected.join(' ') || 'Nenhum PDF válido foi recebido.');
    }
  });

  return true;
}
