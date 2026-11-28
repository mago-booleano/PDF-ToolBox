import { parsePageSelection } from '../split/split.js';

export async function signPdf(file, imageBytes, imageType, options) {
  const { PDFDocument } = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const image = imageType === 'image/jpeg' ? await pdf.embedJpg(imageBytes) : await pdf.embedPng(imageBytes);
  const pages = options.pages.trim().toLowerCase() === 'todas' ? pdf.getPageIndices() : parsePageSelection(options.pages, pdf.getPageCount());
  for (const index of pages) {
    const page = pdf.getPage(index), { width, height } = page.getSize();
    const targetWidth = Math.min(Number(options.width) || 150, width * 0.7);
    const targetHeight = targetWidth * image.height / image.width;
    const margin = 28;
    const x = options.position === 'left' ? margin : options.position === 'center' ? (width-targetWidth)/2 : width-targetWidth-margin;
    const y = options.position === 'top' ? height-targetHeight-margin : options.position === 'center' ? (height-targetHeight)/2 : margin;
    page.drawImage(image, { x, y, width: targetWidth, height: targetHeight });
  }
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}
