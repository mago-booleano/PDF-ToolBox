const PDF_LIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.mjs';

function parsePages(value, count) {
  if (!value || value.trim().toLowerCase() === 'todas') return Array.from({ length: count }, (_, i) => i);
  const pages = new Set();
  for (const token of value.split(',').map((part) => part.trim()).filter(Boolean)) {
    const match = token.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error('Informe páginas como 1-3,5 ou “todas”.');
    const first = Number(match[1]);
    const last = Number(match[2] || match[1]);
    if (first < 1 || last < first || last > count) throw new Error(`Intervalo inválido: ${token}. O PDF tem ${count} páginas.`);
    for (let page = first; page <= last; page += 1) pages.add(page - 1);
  }
  if (!pages.size) throw new Error('Informe pelo menos uma página.');
  return [...pages].sort((a, b) => a - b);
}

function colorFromHex(hex, rgb) {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : '17251f';
  return rgb(parseInt(clean.slice(0, 2), 16) / 255, parseInt(clean.slice(2, 4), 16) / 255, parseInt(clean.slice(4, 6), 16) / 255);
}

function bytesFromDataUrl(url) {
  const binary = atob(url.split(',')[1]);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function markMatchingText(pdf, pages, options, operation, lib) {
  const pdfjs = await import(PDFJS);
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.mjs';
  const original = await options.file.arrayBuffer();
  const textPdf = await pdfjs.getDocument({ data: new Uint8Array(original) }).promise;
  const query = options.text.trim().toLocaleLowerCase('pt-BR');
  let matches = 0;
  for (const index of pages) {
    const sourcePage = await textPdf.getPage(index + 1);
    const viewport = sourcePage.getViewport({ scale: 1 });
    const content = await sourcePage.getTextContent();
    const target = pdf.getPage(index);
    const { width: pageWidth, height: pageHeight } = target.getSize();
    for (const item of content.items) {
      if (!item.str) continue;
      const lower = item.str.toLocaleLowerCase('pt-BR');
      let offset = 0;
      while ((offset = lower.indexOf(query, offset)) !== -1) {
        const fractionStart = offset / Math.max(1, item.str.length);
        const fractionEnd = (offset + query.length) / Math.max(1, item.str.length);
        const x1 = item.transform[4] + item.width * fractionStart;
        const x2 = item.transform[4] + item.width * fractionEnd;
        const top = item.transform[5] - (item.height || Math.hypot(item.transform[2], item.transform[3]));
        const bottom = item.transform[5];
        const points = [viewport.convertToPdfPoint(x1, top), viewport.convertToPdfPoint(x2, top), viewport.convertToPdfPoint(x1, bottom), viewport.convertToPdfPoint(x2, bottom)];
        const rect = {
          x: Math.max(0, Math.min(...points.map((point) => point[0]))),
          y: Math.max(0, Math.min(...points.map((point) => point[1]))),
          width: Math.min(pageWidth, Math.max(...points.map((point) => point[0]))) - Math.max(0, Math.min(...points.map((point) => point[0]))),
          height: Math.min(pageHeight, Math.max(...points.map((point) => point[1]))) - Math.max(0, Math.min(...points.map((point) => point[1])))
        };
        if (rect.width > 0 && rect.height > 0) {
          if (operation === 'highlight') target.drawRectangle({ ...rect, color: colorFromHex(options.color, lib.rgb), opacity: 0.38, borderWidth: 0 });
          else {
            const y = operation === 'underline' ? rect.y + 1 : rect.y + rect.height * 0.52;
            target.drawLine({ start: { x: rect.x, y }, end: { x: rect.x + rect.width, y }, thickness: Math.max(0.8, rect.height * 0.055), color: colorFromHex(options.color, lib.rgb) });
          }
          matches += 1;
        }
        offset += Math.max(1, query.length);
      }
    }
  }
  if (!matches) throw new Error('O trecho não foi encontrado nas páginas selecionadas. PDFs digitalizados precisam de OCR.');
  return matches;
}

export async function processLocalEdit(number, file, options) {
  const { PDFDocument, StandardFonts, rgb, degrees } = await import(PDF_LIB);
  const sourceBytes = await file.arrayBuffer();
  const source = await PDFDocument.load(sourceBytes);
  const indexes = parsePages(options.pages, source.getPageCount());
  const font = await source.embedFont(StandardFonts.Helvetica);
  const color = colorFromHex(options.color, rgb);
  const safeText = options.text.trim();
  let filename = 'pdf-toolbox-editado.pdf';

  if (number === 28) {
    const imageBytes = await options.image.arrayBuffer();
    const image = options.image.type === 'image/png' || /\.png$/i.test(options.image.name)
      ? await source.embedPng(imageBytes)
      : await source.embedJpg(imageBytes);
    for (const index of indexes) {
      const page = source.getPage(index);
      const { width: pw, height: ph } = page.getSize();
      const targetWidth = Math.min(options.width || 180, pw - options.x);
      const scale = Math.min(targetWidth / image.width, (ph - options.y) / image.height);
      if (!Number.isFinite(scale) || scale <= 0) throw new Error('A posição e o tamanho da imagem precisam caber na página.');
      page.drawImage(image, { x: options.x, y: options.y, width: image.width * scale, height: image.height * scale });
    }
    filename = 'pdf-toolbox-com-imagem.pdf';
  } else if (number === 29) {
    const canvas = options.canvas;
    if (!canvas || !canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 3 && value > 0)) throw new Error('Faça um desenho antes de processar.');
    const image = await source.embedPng(bytesFromDataUrl(canvas.toDataURL('image/png')));
    for (const index of indexes) {
      const page = source.getPage(index);
      const { width: pw, height: ph } = page.getSize();
      const width = Math.min(pw * 0.5, 260);
      const height = width * image.height / image.width;
      page.drawImage(image, { x: Math.max(0, (pw - width) / 2), y: Math.max(20, (ph - height) / 2), width, height });
    }
    filename = 'pdf-toolbox-com-desenho.pdf';
  } else if ([32, 33, 34].includes(number)) {
    const operation = number === 32 ? 'highlight' : number === 33 ? 'underline' : 'strike';
    const matches = await markMatchingText(source, indexes, { ...options, file }, operation, { rgb });
    filename = `pdf-toolbox-${operation}.pdf`;
    source.setSubject(`${matches} marcações visuais aplicadas`);
  } else if (number === 35) {
    for (const index of indexes) {
      const page = source.getPage(index);
      const common = { x: options.x, y: options.y, width: options.width, height: options.height, borderColor: color, borderWidth: 2 };
      if (options.shape === 'ellipse') page.drawEllipse({ x: options.x + options.width / 2, y: options.y + options.height / 2, xScale: options.width / 2, yScale: options.height / 2, borderColor: color, borderWidth: 2 });
      else if (options.shape === 'line' || options.shape === 'arrow') {
        const end = { x: options.x + options.width, y: options.y + (options.shape === 'line' ? 0 : options.height) };
        page.drawLine({ start: { x: options.x, y: options.y }, end, thickness: 2, color });
        if (options.shape === 'arrow') {
          page.drawLine({ start: end, end: { x: end.x - 10, y: end.y - 6 }, thickness: 2, color });
          page.drawLine({ start: end, end: { x: end.x - 10, y: end.y + 6 }, thickness: 2, color });
        }
      } else page.drawRectangle(common);
    }
    filename = 'pdf-toolbox-com-formas.pdf';
  } else if (number === 37) {
    for (const index of indexes) {
      const page = source.getPage(index);
      const { width: pw } = page.getSize();
      const text = String(index + 1);
      page.drawText(text, { x: Math.max(12, (pw - font.widthOfTextAtSize(text, options.size)) / 2), y: options.y, size: options.size, font, color });
    }
    filename = 'pdf-toolbox-numerado.pdf';
  } else if (number === 39) {
    const overlayBytes = await options.overlay.arrayBuffer();
    const embedded = await source.embedPdf(overlayBytes);
    if (!embedded.length) throw new Error('O PDF de sobreposição não tem páginas.');
    for (let i = 0; i < source.getPageCount(); i += 1) {
      const page = source.getPage(i);
      const embeddedPage = embedded[Math.min(i, embedded.length - 1)];
      const { width, height } = page.getSize();
      page.drawPage(embeddedPage, { x: 0, y: 0, width, height, opacity: 0.5 });
    }
    filename = 'pdf-toolbox-sobreposto.pdf';
  } else if (number === 40) {
    if (options.width < 36 || options.height < 36 || options.width > 4000 || options.height > 4000) throw new Error('Use dimensões entre 36 e 4000 pt.');
    const output = await PDFDocument.create();
    const embedded = await output.embedPdf(sourceBytes);
    for (const page of embedded) {
      const target = output.addPage([options.width, options.height]);
      const scale = Math.min(options.width / page.width, options.height / page.height);
      const width = page.width * scale;
      const height = page.height * scale;
      target.drawPage(page, { x: (options.width - width) / 2, y: (options.height - height) / 2, width, height });
    }
    return { blob: new Blob([await output.save()], { type: 'application/pdf' }), filename: 'pdf-toolbox-redimensionado.pdf' };
  } else {
    for (const index of indexes) {
      const page = source.getPage(index);
      if (number === 31) {
        const width = Math.min(220, page.getWidth() - options.x - 12);
        const height = Math.max(48, options.size * 2.4);
        page.drawRectangle({ x: options.x, y: options.y, width, height, color: rgb(1, 0.96, 0.7), borderColor: rgb(0.67, 0.57, 0.27), borderWidth: 1 });
        page.drawText(safeText, { x: options.x + 8, y: options.y + height - options.size - 10, size: options.size, font, color: rgb(0.12, 0.12, 0.12), maxWidth: width - 16, lineHeight: options.size * 1.2 });
      } else if (number === 38) {
        const textWidth = font.widthOfTextAtSize(safeText.toUpperCase(), options.size);
        const width = textWidth + 28;
        const height = options.size + 22;
        page.drawRectangle({ x: options.x, y: options.y, width, height, borderColor: color, borderWidth: 2, rotate: degrees(-4) });
        page.drawText(safeText.toUpperCase(), { x: options.x + 14, y: options.y + 11, size: options.size, font, color, rotate: degrees(-4) });
      } else if (number === 30) {
        page.drawText(safeText, { x: options.x, y: options.y, size: options.size, font, color, maxWidth: Math.max(40, page.getWidth() - options.x - 24), lineHeight: options.size * 1.25 });
      } else {
        page.drawText(safeText, { x: options.x, y: options.y, size: options.size, font, color, maxWidth: Math.max(40, page.getWidth() - options.x - 24), lineHeight: options.size * 1.25 });
      }
    }
    filename = number === 31 ? 'pdf-toolbox-notas.pdf' : number === 38 ? 'pdf-toolbox-carimbado.pdf' : number === 30 ? 'pdf-toolbox-com-comentario.pdf' : 'pdf-toolbox-com-texto.pdf';
  }
  return { blob: new Blob([await source.save()], { type: 'application/pdf' }), filename };
}
