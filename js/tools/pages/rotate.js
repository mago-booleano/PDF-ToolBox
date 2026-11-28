import { parsePageSelection } from '../split/split.js';
export async function rotatePdf(file, pages, angle) {
  const { PDFDocument, degrees } = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const indexes = pages.trim().toLowerCase() === 'todas' ? pdf.getPageIndices() : parsePageSelection(pages, pdf.getPageCount());
  for (const index of indexes) { const page=pdf.getPage(index); page.setRotation(degrees((page.getRotation().angle + Number(angle)) % 360)); }
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}
