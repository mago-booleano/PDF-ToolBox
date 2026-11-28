export function parsePageSelection(input, pageCount) {
  const result = new Set();
  for (const token of input.split(',').map((part) => part.trim()).filter(Boolean)) {
    const match = token.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!match) throw new Error('Use páginas como 1-3,5.');
    const start = Number(match[1]);
    const end = Number(match[2] || match[1]);
    if (start < 1 || end < start || end > pageCount) throw new Error(`Intervalo inválido: ${token}. O PDF tem ${pageCount} páginas.`);
    for (let page = start; page <= end; page += 1) result.add(page - 1);
  }
  if (!result.size) throw new Error('Informe ao menos uma página.');
  return [...result].sort((a, b) => a - b);
}

export async function splitPdf(file, selection, separate = false) {
  const { PDFDocument } = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const source = await PDFDocument.load(await file.arrayBuffer());
  const pages = parsePageSelection(selection, source.getPageCount());
  if (!separate) {
    const output = await PDFDocument.create();
    (await output.copyPages(source, pages)).forEach((page) => output.addPage(page));
    return { blob: new Blob([await output.save()], { type: 'application/pdf' }), filename: 'pdf-toolbox-paginas.pdf' };
  }
  const { zipSync } = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
  const files = {};
  for (const index of pages) {
    const output = await PDFDocument.create();
    const [page] = await output.copyPages(source, [index]);
    output.addPage(page);
    files[`pagina-${String(index + 1).padStart(3, '0')}.pdf`] = new Uint8Array(await output.save());
  }
  return { blob: new Blob([zipSync(files)], { type: 'application/zip' }), filename: 'pdf-toolbox-paginas.zip' };
}
