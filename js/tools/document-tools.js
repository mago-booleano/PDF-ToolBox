const PDF_LIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.mjs';

async function loadPdfJs() {
  const pdfjs = await import(PDFJS);
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.mjs';
  return pdfjs;
}

function parsePages(value, count) {
  if (!value || value.trim().toLowerCase() === 'todas') return Array.from({ length: count }, (_, i) => i);
  const found = new Set();
  for (const part of value.split(',').map((item) => item.trim()).filter(Boolean)) {
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error('Informe páginas como 1-3,5 ou “todas”.');
    const first = Number(match[1]); const last = Number(match[2] || match[1]);
    if (first < 1 || last < first || last > count) throw new Error(`Intervalo inválido: ${part}. O PDF tem ${count} páginas.`);
    for (let page = first; page <= last; page += 1) found.add(page - 1);
  }
  if (!found.size) throw new Error('Informe pelo menos uma página.');
  return [...found].sort((a, b) => a - b);
}

async function extractPagesText(file) {
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const page = await pdf.getPage(number);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => item.str || '').join(' ').replace(/\s+/g, ' ').trim());
  }
  return pages;
}

function downloadBlob(blob, filename) { return { blob, filename }; }

async function textPdf(text, title = 'Documento') {
  const { PDFDocument, StandardFonts, rgb } = await import(PDF_LIB);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pageSize = [595.28, 841.89];
  const margin = 48; const size = 11; const leading = 15;
  const paragraphs = String(text || '').replace(/\r/g, '').split('\n');
  let page = pdf.addPage(pageSize); let y = pageSize[1] - 56;
  page.drawText(title.slice(0, 100), { x: margin, y, size: 18, font, color: rgb(0.1, 0.22, 0.16), maxWidth: pageSize[0] - margin * 2 });
  y -= 34;
  const maxChars = 92;
  for (const paragraph of paragraphs) {
    const lines = paragraph.match(new RegExp(`.{1,${maxChars}}(?:\\s|$)|.{1,${maxChars}}`, 'g')) || [''];
    for (const line of lines) {
      if (y < 54) { page = pdf.addPage(pageSize); y = pageSize[1] - 54; }
      page.drawText(line.trimEnd(), { x: margin, y, size, font, color: rgb(0.12, 0.14, 0.12), maxWidth: pageSize[0] - margin * 2 });
      y -= leading;
    }
    y -= 5;
  }
  pdf.setTitle(title.slice(0, 100));
  return pdf.save();
}

async function rasterize(file, mode = 'color', resolution = 1.5, terms = []) {
  const pdfjs = await loadPdfJs();
  const { PDFDocument } = await import(PDF_LIB);
  const sourceBytes = await file.arrayBuffer();
  const pdfjsDoc = await pdfjs.getDocument({ data: new Uint8Array(sourceBytes.slice(0)) }).promise;
  const source = await PDFDocument.load(sourceBytes);
  const output = await PDFDocument.create();
  const termList = terms.map((term) => term.trim().toLocaleLowerCase('pt-BR')).filter(Boolean);
  let redactedRuns = 0;
  for (let pageIndex = 0; pageIndex < pdfjsDoc.numPages; pageIndex += 1) {
    const page = await pdfjsDoc.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale: resolution, rotation: 0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(viewport.width)); canvas.height = Math.max(1, Math.ceil(viewport.height));
    const context = canvas.getContext('2d', { willReadFrequently: mode !== 'color' });
    await page.render({ canvas, canvasContext: context, viewport, background: '#fff' }).promise;
    if (mode === 'gray' || mode === 'bw' || mode === 'invert') {
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      const data = image.data;
      for (let i = 0; i < data.length; i += 4) {
        let value = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        if (mode === 'bw') value = value > 178 ? 255 : 0;
        if (mode === 'invert') { data[i] = 255 - data[i]; data[i + 1] = 255 - data[i + 1]; data[i + 2] = 255 - data[i + 2]; continue; }
        data[i] = value; data[i + 1] = value; data[i + 2] = value;
      }
      context.putImageData(image, 0, 0);
    }
    if (termList.length) {
      const content = await page.getTextContent();
      for (const item of content.items) {
        const lower = (item.str || '').toLocaleLowerCase('pt-BR');
        if (!lower || !termList.some((term) => lower.includes(term))) continue;
        const transform = item.transform;
        const left = transform[4]; const top = transform[5] - (item.height || Math.hypot(transform[2], transform[3]));
        const first = viewport.convertToViewportPoint(left, top);
        const second = viewport.convertToViewportPoint(left + item.width, transform[5]);
        const x = Math.max(0, Math.min(first[0], second[0])); const y = Math.max(0, Math.min(first[1], second[1]));
        context.fillStyle = '#000'; context.fillRect(x, y, Math.max(2, Math.abs(second[0] - first[0])), Math.max(2, Math.abs(second[1] - first[1])));
        redactedRuns += 1;
      }
    }
    const png = await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Falha ao renderizar uma página.')), 'image/png'));
    const embedded = await output.embedPng(await png.arrayBuffer());
    const original = source.getPage(pageIndex);
    const target = output.addPage([original.getWidth(), original.getHeight()]);
    target.drawImage(embedded, { x: 0, y: 0, width: target.getWidth(), height: target.getHeight() });
    canvas.width = 0; canvas.height = 0;
  }
  if (termList.length && !redactedRuns) throw new Error('Nenhum trecho selecionável foi encontrado. Documentos digitalizados precisam de OCR antes da redação.');
  return output.save();
}

async function runOcr(file, searchablePdf = false) {
  const pdfjs = await loadPdfJs();
  const { PDFDocument, StandardFonts, rgb } = await import(PDF_LIB);
  const { createWorker } = await import('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/+esm');
  const sourceBytes = await file.arrayBuffer();
  const input = await pdfjs.getDocument({ data: new Uint8Array(sourceBytes.slice(0)) }).promise;
  const source = await PDFDocument.load(sourceBytes);
  const output = searchablePdf ? await PDFDocument.create() : null;
  const font = searchablePdf ? await output.embedFont(StandardFonts.Helvetica) : null;
  const worker = await createWorker('por+eng');
  const pagesText = [];
  try {
    for (let index = 0; index < input.numPages; index += 1) {
      const page = await input.getPage(index + 1);
      const viewport = page.getViewport({ scale: 1.5, rotation: 0 });
      const canvas = document.createElement('canvas'); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const { data } = await worker.recognize(canvas);
      pagesText.push(data.text.trim());
      if (searchablePdf) {
        const original = source.getPage(index); const width = original.getWidth(); const height = original.getHeight();
        const target = output.addPage([width, height]);
        const image = await output.embedPng(await new Promise((resolve, reject) => canvas.toBlob(async (blob) => { if (!blob) return reject(new Error('Falha ao rasterizar a página.')); resolve(await blob.arrayBuffer()); }, 'image/png')));
        target.drawImage(image, { x: 0, y: 0, width, height });
        for (const word of data.words || []) {
          if (!word.text?.trim()) continue;
          const box = word.bbox; const x = box.x0 / canvas.width * width; const y = height - box.y1 / canvas.height * height;
          const size = Math.max(4, (box.y1 - box.y0) / canvas.height * height);
          target.drawText(word.text, { x, y, size, font, color: rgb(0, 0, 0), opacity: 0, maxWidth: Math.max(8, (box.x1 - box.x0) / canvas.width * width + 4) });
        }
      }
      canvas.width = 0; canvas.height = 0;
    }
  } finally { await worker.terminate(); }
  if (searchablePdf) return downloadBlob(new Blob([await output.save()], { type: 'application/pdf' }), 'pdf-toolbox-com-ocr.pdf');
  return downloadBlob(new Blob([pagesText.map((text, index) => `--- Página ${index + 1} ---\n${text}`).join('\n\n')], { type: 'text/plain;charset=utf-8' }), 'pdf-toolbox-ocr.txt');
}

function csvEscape(value) { return '"' + String(value ?? '').replace(/"/g, '""') + '"'; }

async function officeXmlText(file, matches, tagName) {
  const { unzipSync, strFromU8 } = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
  const archive = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const names = Object.keys(archive).filter((name) => matches(name)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!names.length) throw new Error('O documento não contém conteúdo compatível para extrair.');
  const parser = new DOMParser();
  return names.map((name) => {
    const xml = parser.parseFromString(strFromU8(archive[name]), 'application/xml');
    const values = Array.from(xml.getElementsByTagNameNS('*', tagName), (node) => node.textContent || '');
    return values.join(' ');
  }).join('\n\n');
}

export async function runDocumentTool(number, files, options = {}) {
  const first = files[0];
  if (number === 10) {
    const file = first; const suffix = file.name.split('.').pop().toLowerCase(); let text;
    if (suffix === 'docx') text = await officeXmlText(file, (name) => name === 'word/document.xml', 't');
    else if (['xlsx', 'xlsm'].includes(suffix)) { const imported = await import('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm'); const XLSX = imported.default || imported; const book = XLSX.read(await file.arrayBuffer(), { type: 'array' }); text = book.SheetNames.map((name) => `Planilha: ${name}\n${XLSX.utils.sheet_to_csv(book.Sheets[name])}`).join('\n\n'); }
    else if (suffix === 'pptx') text = await officeXmlText(file, (name) => /^ppt\/slides\/slide\d+\.xml$/.test(name), 't');
    else if (suffix === 'html' || suffix === 'htm') { const doc = new DOMParser().parseFromString(await file.text(), 'text/html'); doc.querySelectorAll('script,style,svg').forEach((node) => node.remove()); text = doc.body?.innerText || doc.body?.textContent || ''; }
    else if (['png','jpg','jpeg','webp'].includes(suffix)) return runDocumentTool(79, files, options);
    else text = await file.text();
    return downloadBlob(new Blob([await textPdf(text, file.name.replace(/\.[^.]+$/, ''))], { type: 'application/pdf' }), 'arquivo-para-pdf.pdf');
  }
  if (number === 17 || number === 18) {
    if (files.length < 2) throw new Error('Selecione pelo menos dois PDFs para combinar.');
    const { PDFDocument } = await import(PDF_LIB);
    const sources = await Promise.all(files.map(async (file) => PDFDocument.load(await file.arrayBuffer())));
    const output = await PDFDocument.create();
    if (number === 17) {
      for (const source of sources) for (const page of await output.copyPages(source, source.getPageIndices())) output.addPage(page);
    } else {
      const total = Math.max(...sources.map((source) => source.getPageCount()));
      for (let pageIndex = 0; pageIndex < total; pageIndex += 1) for (const source of sources) if (pageIndex < source.getPageCount()) output.addPage((await output.copyPages(source, [pageIndex]))[0]);
    }
    return downloadBlob(new Blob([await output.save()], { type: 'application/pdf' }), number === 17 ? 'pdf-toolbox-combinado.pdf' : 'pdf-toolbox-intercalado.pdf');
  }
  if (number === 89 || number === 90) return runOcr(first, number === 90);
  if (number === 45) {
    const pages = await extractPagesText(first);
    const { Document, Paragraph, HeadingLevel, Packer } = await import('https://cdn.jsdelivr.net/npm/docx@9.5.1/+esm');
    const children = [];
    pages.forEach((text, index) => { children.push(new Paragraph({ text: `Página ${index + 1}`, heading: HeadingLevel.HEADING_2 })); text.split(/\n/).forEach((line) => children.push(new Paragraph({ text: line || ' ' }))); });
    const docx = new Document({ sections: [{ children }] });
    return downloadBlob(await Packer.toBlob(docx), 'pdf-toolbox-texto.docx');
  }
  if (number === 46 || number === 55) {
    let text;
    if (number === 46) text = await officeXmlText(first, (name) => name === 'word/document.xml', 't');
    else { const raw = await first.text(); if (/\.html?$/i.test(first.name)) { const parser = new DOMParser(); const doc = parser.parseFromString(raw, 'text/html'); doc.querySelectorAll('script,style,svg').forEach((node) => node.remove()); text = doc.body?.innerText || doc.body?.textContent || ''; } else text = raw; }
    const bytes = await textPdf(text, first.name.replace(/\.[^.]+$/, ''));
    return downloadBlob(new Blob([bytes], { type: 'application/pdf' }), 'documento-convertido.pdf');
  }
  if (number === 47) {
    const xlsxModule = await import('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm'); const XLSX = xlsxModule.default || xlsxModule;
    const workbook = XLSX.read(await first.arrayBuffer(), { type: 'array' });
    const text = workbook.SheetNames.map((name) => `Planilha: ${name}\n${XLSX.utils.sheet_to_csv(workbook.Sheets[name])}`).join('\n\n');
    const bytes = await textPdf(text, first.name.replace(/\.[^.]+$/, ''));
    return downloadBlob(new Blob([bytes], { type: 'application/pdf' }), 'planilha-convertida.pdf');
  }
  if (number === 48) {
    const text = await officeXmlText(first, (name) => /^ppt\/slides\/slide\d+\.xml$/.test(name), 't');
    const bytes = await textPdf(text, first.name.replace(/\.[^.]+$/, ''));
    return downloadBlob(new Blob([bytes], { type: 'application/pdf' }), 'apresentacao-convertida.pdf');
  }
  if (number === 49) {
    const pages = await extractPagesText(first); const xlsxModule = await import('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm'); const XLSX = xlsxModule.default || xlsxModule;
    const workbook = XLSX.utils.book_new(); const sheet = XLSX.utils.aoa_to_sheet(pages.flatMap((text, index) => [[`Página ${index + 1}`], ...text.split(/\s{2,}/).map((line) => [line])])); XLSX.utils.book_append_sheet(workbook, sheet, 'Texto do PDF');
    return downloadBlob(new Blob([XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'pdf-toolbox-texto.xlsx');
  }
  if (number === 19) {
    const { PDFDocument } = await import(PDF_LIB); const source=await PDFDocument.load(await first.arrayBuffer()); const output=await PDFDocument.create();
    for(let i=source.getPageCount()-1;i>=0;i-=1) output.addPage((await output.copyPages(source,[i]))[0]);
    return downloadBlob(new Blob([await output.save()],{type:'application/pdf'}),'pdf-toolbox-ordem-invertida.pdf');
  }
  if (number === 9 || number === 73) {
    if (files.length < 2) throw new Error('Selecione dois PDFs para comparar.');
    const [left, right] = await Promise.all([extractPagesText(files[0]), extractPagesText(files[1])]);
    const rows = [];
    for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
      if ((left[i] || '') !== (right[i] || '')) rows.push(`Página ${i + 1}\nPDF A: ${left[i] || '(página ausente)'}\nPDF B: ${right[i] || '(página ausente)'}`);
    }
    return downloadBlob(new Blob([rows.join('\n\n') || 'Nenhuma diferença no texto extraível.'], { type: 'text/plain;charset=utf-8' }), 'comparacao-pdf.txt');
  }
  if (number === 51 || number === 52 || number === 91) {
    const pages = await extractPagesText(first);
    const content = number === 51
      ? '<!doctype html><meta charset="utf-8"><title>PDF convertido</title>' + pages.map((text, i) => `<section><h2>Página ${i + 1}</h2><p>${text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])}</p></section>`).join('')
      : pages.map((text, i) => `## Página ${i + 1}\n\n${text}`).join('\n\n');
    const mime = number === 51 ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8';
    return downloadBlob(new Blob([content], { type: mime }), number === 51 ? 'pdf-toolbox.html' : 'pdf-toolbox.md');
  }
  if (number === 53) {
    const pdfjs = await loadPdfJs();
    const { zipSync } = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await first.arrayBuffer()) }).promise;
    const filesToZip = {};
    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n); const viewport = page.getViewport({ scale: 1.25 });
      const canvas = document.createElement('canvas'); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const blob = await new Promise((resolve, reject) => canvas.toBlob((out) => out ? resolve(out) : reject(new Error('Falha ao converter página.')), 'image/png'));
      const base64 = await blob.arrayBuffer();
      const bytes = new Uint8Array(base64);
      let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
      const encoded = btoa(binary);
      filesToZip[`pagina-${String(n).padStart(3, '0')}.svg`] = new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}"><image width="100%" height="100%" href="data:image/png;base64,${encoded}"/></svg>`);
      canvas.width = 0; canvas.height = 0;
    }
    return downloadBlob(new Blob([zipSync(filesToZip)], { type: 'application/zip' }), 'pdf-toolbox-svg.zip');
  }
  if (number === 54) {
    const pdfjs = await loadPdfJs(); const UTIFmod = await import('https://cdn.jsdelivr.net/npm/utif@3.1.0/+esm'); const UTIF = UTIFmod.default || UTIFmod; const { zipSync } = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await first.arrayBuffer()) }).promise; const entries = {};
    for (let n = 1; n <= pdf.numPages; n += 1) { const page = await pdf.getPage(n); const viewport = page.getViewport({ scale: 1.3 }); const canvas = document.createElement('canvas'); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height); const context = canvas.getContext('2d', { willReadFrequently: true }); await page.render({ canvas, viewport }).promise; const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data; const tiff = UTIF.encodeImage(rgba, canvas.width, canvas.height); entries[`pagina-${String(n).padStart(3, '0')}.tif`] = new Uint8Array(tiff); canvas.width = 0; canvas.height = 0; }
    return downloadBlob(new Blob([zipSync(entries)], { type: 'application/zip' }), 'pdf-toolbox-tiff.zip');
  }
  if ([57, 58, 59, 60, 62, 63, 70, 100].includes(number)) {
    const terms = number === 70 ? options.text.split(',') : [];
    if (number === 70 && !terms.some((term) => term.trim())) throw new Error('Informe ao menos um termo para remover, separado por vírgulas.');
    const mode = number === 58 ? 'gray' : number === 59 ? 'bw' : number === 60 ? 'invert' : 'color';
    const bytes = await rasterize(first, mode, number === 57 ? 1 : 1.5, terms);
    const suffix = number === 70 ? 'censurado-rasterizado' : number === 58 ? 'tons-de-cinza' : number === 59 ? 'preto-e-branco' : number === 60 ? 'cores-invertidas' : number === 100 ? 'leitura-movel' : number === 57 ? 'imagens-reduzidas' : 'achatado';
    return downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `pdf-toolbox-${suffix}.pdf`);
  }
  if (number === 64) {
    const { PDFDocument } = await import(PDF_LIB);
    const parsed = await PDFDocument.load(await first.arrayBuffer());
    return downloadBlob(new Blob([await parsed.save()], { type: 'application/pdf' }), 'pdf-toolbox-regravado.pdf');
  }
  if (number === 69) {
    const { PDFDocument, PDFName } = await import(PDF_LIB);
    const pdf = await PDFDocument.load(await first.arrayBuffer());
    const infoRef = pdf.context.trailerInfo.Info;
    if (infoRef) {
      const info = pdf.context.lookup(infoRef);
      for (const key of ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer', 'CreationDate', 'ModDate']) info.delete(PDFName.of(key));
    }
    pdf.catalog.delete(PDFName.of('Metadata'));
    return downloadBlob(new Blob([await pdf.save()], { type: 'application/pdf' }), 'pdf-toolbox-sem-metadados.pdf');
  }
  if (number === 74) {
    const { PDFDocument } = await import('https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.11.0/+esm'); const pdf=await PDFDocument.load(await first.arrayBuffer());
    const ownerPassword=Array.from(crypto.getRandomValues(new Uint8Array(32)),(byte)=>byte.toString(16).padStart(2,'0')).join('');
    pdf.encrypt({userPassword:options.password,ownerPassword,permissions:{printing:options.allowPrint?'highResolution':'none'}});
    return downloadBlob(new Blob([await pdf.save()],{type:'application/pdf'}),'pdf-com-permissoes.pdf');
  }
  if (number === 75 || number === 94 || number === 95) {
    const { PDFDocument } = await import(PDF_LIB);
    const pdf = await PDFDocument.load(await first.arrayBuffer());
    const pages = pdf.getPages();
    const info = pages.map((page, index) => ({ pagina: index + 1, largura_pt: Math.round(page.getWidth() * 100) / 100, altura_pt: Math.round(page.getHeight() * 100) / 100, orientacao: page.getWidth() > page.getHeight() ? 'paisagem' : 'retrato' }));
    const report = number === 95 ? info : { paginas: pages.length, tamanho_bytes: first.size, metadata: pdf.getTitle() ? { titulo: pdf.getTitle(), autor: pdf.getAuthor(), assunto: pdf.getSubject(), criador: pdf.getCreator(), produtor: pdf.getProducer() } : {}, caracteristicas: ['Informações detectáveis pelo parser local; isto não é uma certificação de segurança.'], dimensoes: info };
    return downloadBlob(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json;charset=utf-8' }), number === 95 ? 'dimensoes-pdf.json' : 'relatorio-pdf.json');
  }
  if (number === 76) {
    const { PDFDocument } = await import(PDF_LIB); const pdf = await PDFDocument.create(); pdf.addPage([595.28, 841.89]);
    return downloadBlob(new Blob([await pdf.save()], { type: 'application/pdf' }), 'pdf-em-branco.pdf');
  }
  if (number === 77) {
    const bytes = await textPdf(options.text, options.title || 'Documento');
    return downloadBlob(new Blob([bytes], { type: 'application/pdf' }), 'texto-para-pdf.pdf');
  }
  if (number === 86) {
    const { PDFDocument } = await import(PDF_LIB); const pdf = await PDFDocument.load(await first.arrayBuffer()); const values = JSON.parse(options.text || '{}');
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('Informe um objeto JSON com nome e valor de cada campo.');
    const form = pdf.getForm(); const fields = new Map(form.getFields().map((field) => [field.getName(), field])); const missing = Object.keys(values).filter((name) => !fields.has(name));
    if (missing.length) throw new Error(`Campos não encontrados: ${missing.join(', ')}.`);
    for (const [name, value] of Object.entries(values)) { const field = fields.get(name); if (typeof field.setText === 'function') field.setText(String(value)); else if (typeof field.check === 'function') value ? field.check() : field.uncheck(); else throw new Error(`O campo “${name}” não aceita este tipo de valor.`); }
    form.updateFieldAppearances(); return downloadBlob(new Blob([await pdf.save()], { type: 'application/pdf' }), 'pdf-formulario-preenchido.pdf');
  }
  if (number === 87) {
    const { PDFDocument, StandardFonts, rgb } = await import(PDF_LIB); const pdf = await PDFDocument.create(); const page = pdf.addPage([595.28, 841.89]); const font = await pdf.embedFont(StandardFonts.Helvetica); const title = options.title || 'Formulário'; const fieldName = (options.text || 'campo').trim().replace(/[^\w.-]/g, '_').slice(0, 50) || 'campo';
    page.drawText(title, { x: 48, y: 780, size: 22, font, color: rgb(0.12, 0.2, 0.15) }); page.drawText(fieldName, { x: 48, y: 720, size: 12, font, color: rgb(0.12, 0.14, 0.12) });
    const field = pdf.getForm().createTextField(fieldName); field.addToPage(page, { x: 48, y: 665, width: 360, height: 36, borderWidth: 1, borderColor: rgb(0.35, 0.4, 0.36), backgroundColor: rgb(1, 1, 1) });
    return downloadBlob(new Blob([await pdf.save()], { type: 'application/pdf' }), 'formulario-preenchivel.pdf');
  }
  if (number === 88) {
    const { PDFDocument } = await import(PDF_LIB); const pdf = await PDFDocument.load(await first.arrayBuffer());
    const fields = pdf.getForm().getFields().map((field) => ({ nome: field.getName(), tipo: field.constructor.name, valor: typeof field.getText === 'function' ? field.getText() : undefined }));
    return downloadBlob(new Blob([JSON.stringify(fields, null, 2)], { type: 'application/json;charset=utf-8' }), 'campos-do-formulario.json');
  }
  if (number === 84 || number === 98) {
    const { PDFDocument } = await import(PDF_LIB); const sourceBytes = await first.arrayBuffer(); const source = await PDFDocument.load(sourceBytes); const output = await PDFDocument.create(); const embedded = await output.embedPdf(sourceBytes);
    if (number === 84) {
      const padded = Math.ceil(embedded.length / 4) * 4;
      for (let sheet = 0; sheet < padded / 4; sheet += 1) {
        const sides = [[padded - 1 - sheet * 2, sheet * 2], [sheet * 2 + 1, padded - 2 - sheet * 2]];
        for (const side of sides) { const page = output.addPage([842, 595]); side.forEach((idx, col) => { if (idx < embedded.length) page.drawPage(embedded[idx], { x: col * 421, y: 0, width: 421, height: 595 }); }); }
      }
    } else {
      for (let start = 0; start < embedded.length; start += 4) { const page = output.addPage([842, 595]); for (let i = 0; i < 4 && start + i < embedded.length; i += 1) { const col = i % 2; const row = Math.floor(i / 2); page.drawPage(embedded[start + i], { x: col * 421, y: 297.5 - row * 297.5, width: 421, height: 297.5 }); } }
    }
    return downloadBlob(new Blob([await output.save()], { type: 'application/pdf' }), number === 84 ? 'pdf-toolbox-livreto.pdf' : 'pdf-varias-paginas-por-folha.pdf');
  }
  if (number === 80 || number === 81 || number === 82 || number === 83) {
    const titles = {80:'Cartão',81:'Currículo',82:'Carta de apresentação',83:'Fatura'};
    const bytes = await textPdf(options.text, options.title || titles[number]);
    return downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `pdf-toolbox-${titles[number].toLowerCase().replaceAll(' ','-')}.pdf`);
  }
  if (number === 85) {
    const { PDFDocument } = await import(PDF_LIB); const input = await PDFDocument.load(await first.arrayBuffer()); const output = await PDFDocument.create();
    for (const original of input.getPages()) { const {width,height}=original.getSize(); for(let row=0;row<2;row+=1) for(let col=0;col<2;col+=1) { const left=col*width,bottom=(1-row)*height; const crop=await input.embedPage(original,{left,bottom,right:left+width,top:bottom+height}); const target=output.addPage([width,height]); target.drawPage(crop,{x:0,y:0,width,height}); } }
    return downloadBlob(new Blob([await output.save()], { type: 'application/pdf' }), 'pdf-poster-em-4-folhas.pdf');
  }
  if (number === 93) {
    const pages = await extractPagesText(first); const rows = [['Página', 'Texto extraível'], ...pages.map((text, index) => [index + 1, text])];
    return downloadBlob(new Blob([rows.map((row) => row.map(csvEscape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'texto-e-tabelas-pdf.csv');
  }
  if (number === 20) {
    const { PDFDocument } = await import(PDF_LIB); const source = await PDFDocument.load(await first.arrayBuffer()); const indexes = parsePages(options.pages || '1', source.getPageCount()); const output = await PDFDocument.create();
    for (let index = 0; index < source.getPageCount(); index += 1) { const pages = await output.copyPages(source, [index]); output.addPage(pages[0]); if (indexes.includes(index)) output.addPage(await output.copyPages(source, [index]).then((copies) => copies[0])); }
    return downloadBlob(new Blob([await output.save()], { type: 'application/pdf' }), 'pdf-toolbox-paginas-duplicadas.pdf');
  }
  if (number === 22) {
    const { PDFDocument } = await import(PDF_LIB); const { zipSync } = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
    const source=await PDFDocument.load(await first.arrayBuffer()); const filesToZip={};
    for(const [name,parity] of [['pares',0],['impares',1]]) { const output=await PDFDocument.create(); for(let i=0;i<source.getPageCount();i+=1) if((i+1)%2===parity) output.addPage((await output.copyPages(source,[i]))[0]); filesToZip[`${name}.pdf`]=new Uint8Array(await output.save()); }
    return downloadBlob(new Blob([zipSync(filesToZip)],{type:'application/zip'}),'paginas-pares-e-impares.zip');
  }
  if (number === 24) {
    const { PDFDocument } = await import(PDF_LIB); const input=await PDFDocument.load(await first.arrayBuffer()); const output=await PDFDocument.create();
    for(const page of input.getPages()) { const {width,height}=page.getSize(); const left=await input.embedPage(page,{left:0,bottom:0,right:width/2,top:height}); const right=await input.embedPage(page,{left:width/2,bottom:0,right:width,top:height}); const a=output.addPage([width/2,height]); a.drawPage(left,{x:0,y:0,width:width/2,height}); const b=output.addPage([width/2,height]); b.drawPage(right,{x:0,y:0,width:width/2,height}); }
    return downloadBlob(new Blob([await output.save()],{type:'application/pdf'}),'pdf-toolbox-dividido-ao-meio.pdf');
  }
  if (number === 79) {
    if (!files.length || files.length > 4) throw new Error('Selecione de uma a quatro imagens.');
    const { PDFDocument } = await import(PDF_LIB); const pdf = await PDFDocument.create(); const page = pdf.addPage([842, 595]); const cellW = 395; const cellH = 270;
    for (let i = 0; i < files.length; i += 1) { let bytes = await files[i].arrayBuffer(); let image; const mime = files[i].type;
      if (mime === 'image/webp' || /\.webp$/i.test(files[i].name)) { const bitmap = await createImageBitmap(files[i]); const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height; canvas.getContext('2d').drawImage(bitmap, 0, 0); bytes = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? blob.arrayBuffer().then(resolve) : reject(new Error('Falha ao converter a imagem WebP.')), 'image/png')); image = await pdf.embedPng(bytes); canvas.width = 0; canvas.height = 0; bitmap.close(); }
      else image = mime === 'image/png' || /\.png$/i.test(files[i].name) ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
      const col = i % 2; const row = Math.floor(i / 2); const scale = Math.min(cellW / image.width, cellH / image.height); const width = image.width * scale; const height = image.height * scale;
      page.drawImage(image, { x: col * 421 + (cellW - width) / 2 + 13, y: row * 297.5 + (cellH - height) / 2 + 13, width, height });
    }
    return downloadBlob(new Blob([await pdf.save()], { type: 'application/pdf' }), 'colagem-de-imagens.pdf');
  }
  if (number === 101) {
    const pages = await extractPagesText(first); const { PDFDocument } = await import(PDF_LIB); const pdf = await PDFDocument.load(await first.arrayBuffer());
    const data = { nome: first.name, bytes: first.size, paginas: pages.map((texto, index) => ({ pagina: index + 1, texto })) , metadados: { titulo: pdf.getTitle(), autor: pdf.getAuthor(), assunto: pdf.getSubject() } };
    return downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }), 'pdf-toolbox.json');
  }
  if (number === 102) {
    if (!crypto.subtle) throw new Error('SHA-256 requer navegador em contexto seguro, como HTTPS ou localhost.');
    const digest = await crypto.subtle.digest('SHA-256', await first.arrayBuffer()); const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    return downloadBlob(new Blob([`${hex}  ${first.name}\n`], { type: 'text/plain;charset=utf-8' }), 'sha256.txt');
  }
  if (number === 103) {
    if (!crypto.subtle) throw new Error('SHA-256 requer navegador em contexto seguro, como HTTPS ou localhost.');
    const [a, b] = await Promise.all(files.map(async (file) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())), (byte) => byte.toString(16).padStart(2, '0')).join('')));
    const report = { arquivo_a: files[0].name, sha256_a: a, arquivo_b: files[1].name, sha256_b: b, correspondem: a === b };
    return downloadBlob(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json;charset=utf-8' }), 'integridade-arquivos.json');
  }
  if (number >= 104 && number <= 108) {
    const pages = await extractPagesText(first); const text = pages.join('\n');
    const stop = new Set('a ao aos as com como da das de do dos e em entre era essa esse esta este eu foi foram há isso já mais mas mesmo meu minha muito na nas no nos nossa o os ou para pela pelas pelo pelos por qual quando que quem se sem seu sua também tem ter um uma umas uns você'.split(' '));
    const words = text.toLocaleLowerCase('pt-BR').match(/[\p{L}]{4,}/gu) || []; const frequency = new Map();
    words.forEach((word) => { if (!stop.has(word)) frequency.set(word, (frequency.get(word) || 0) + 1); });
    const keywords = [...frequency].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([palavra, ocorrencias]) => ({ palavra, ocorrencias }));
    if (number === 105) return downloadBlob(new Blob([JSON.stringify(keywords, null, 2)], { type: 'application/json;charset=utf-8' }), 'palavras-chave.json');
    const sentences = text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter((sentence) => sentence.length > 40);
    if (number === 104) {
      const lower = ` ${text.toLocaleLowerCase('pt-BR')} `; const scores = { pt: [' de ',' que ',' para ',' com ',' não ',' uma ',' são '], en: [' the ',' and ',' of ',' to ',' is ',' with ',' are '], es: [' de ',' que ',' para ',' con ',' una ',' los ',' las '], fr: [' de ',' que ',' le ',' la ',' les ',' une ',' avec '] }; const names = { pt: 'português', en: 'inglês', es: 'espanhol', fr: 'francês' };
      const ranking = Object.entries(scores).map(([code, terms]) => ({ codigo: code, idioma: names[code], evidencias: terms.reduce((sum, term) => sum + (lower.split(term).length - 1), 0) })).sort((a, b) => b.evidencias - a.evidencias);
      return downloadBlob(new Blob([JSON.stringify({ idioma_estimado: ranking[0]?.evidencias ? ranking[0].idioma : 'indeterminado', candidatos: ranking, metodo: 'heurística baseada em palavras funcionais; não é uma validação linguística' }, null, 2)], { type: 'application/json;charset=utf-8' }), 'idioma-estimado.json');
    }
    const score = (sentence) => (sentence.toLocaleLowerCase('pt-BR').match(/[\p{L}]{4,}/gu) || []).reduce((sum, word) => sum + (frequency.get(word) || 0), 0);
    if (number === 106) { const summary = sentences.map((sentence, index) => ({ sentence, index, score: score(sentence) })).sort((a, b) => b.score - a.score).slice(0, 8).sort((a, b) => a.index - b.index).map((item) => item.sentence); return downloadBlob(new Blob([summary.join('\n\n') || text.slice(0, 2500)], { type: 'text/plain;charset=utf-8' }), 'resumo-heuristico.txt'); }
    const cards = keywords.slice(0, 12).map(({ palavra }) => { const sentence = sentences.find((item) => item.toLocaleLowerCase('pt-BR').includes(palavra)); return sentence ? { pergunta: number === 107 ? `Que ideia ou definição o documento associa a “${palavra}”?` : sentence.replace(new RegExp(palavra, 'i'), '_____'), resposta: number === 107 ? sentence : palavra } : null; }).filter(Boolean);
    const output = cards.map((card, index) => `${index + 1}. ${card.pergunta}\nResposta: ${card.resposta}`).join('\n\n');
    return downloadBlob(new Blob([output || 'Não foi possível gerar itens: extraia texto selecionável de um PDF mais longo.'], { type: 'text/plain;charset=utf-8' }), number === 107 ? 'flashcards-heuristicos.txt' : 'quiz-heuristico.txt');
  }
  if (number === 96) {
    if (!options.text.trim()) throw new Error('Informe um texto ou link para gerar o QR Code.');
    const qrModule = await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm'); const QRCode = qrModule.default || qrModule;
    const qr = QRCode(0, 'M'); qr.addData(options.text); qr.make();
    const image = new Image(); image.src = qr.createDataURL(8, 2); await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; canvas.getContext('2d').drawImage(image, 0, 0);
    const png = await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Não foi possível exportar o QR Code.')), 'image/png'));
    return downloadBlob(png, 'qr-code.png');
  }
  if (number === 97) {
    if (!options.text.trim()) throw new Error('Informe um texto ou link para inserir no QR Code.');
    const qr = await runDocumentTool(96, [], options); const { PDFDocument } = await import(PDF_LIB); const pdf = await PDFDocument.load(await first.arrayBuffer()); const image = await pdf.embedPng(await qr.blob.arrayBuffer());
    const page = pdf.getPage(0); const width = Math.min(140, page.getWidth() * 0.25); page.drawImage(image, { x: page.getWidth() - width - 24, y: 24, width, height: width });
    return downloadBlob(new Blob([await pdf.save()], { type: 'application/pdf' }), 'pdf-com-qr-code.pdf');
  }
  if (number === 71) {
    const length = Number(options.length);
    if (!Number.isInteger(length) || length < 8 || length > 128) throw new Error('Escolha um tamanho entre 8 e 128 caracteres.');
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*+-_?';
    const limit = Math.floor(256 / alphabet.length) * alphabet.length;
    let password = '';
    while (password.length < length) {
      const random = crypto.getRandomValues(new Uint8Array(Math.ceil((length - password.length) * 1.5)));
      for (const value of random) { if (value < limit) password += alphabet[value % alphabet.length]; if (password.length === length) break; }
    }
    return downloadBlob(new Blob([password], { type: 'text/plain;charset=utf-8' }), 'senha-gerada.txt');
  }
  throw new Error('Esta ferramenta ainda não foi implementada para processamento local.');
}
