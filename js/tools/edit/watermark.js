import { parsePageSelection } from '../split/split.js';

export async function addWatermark(file, options) {
  const { PDFDocument, StandardFonts, rgb, degrees } = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const pages = options.pages.trim().toLowerCase() === 'todas'
    ? pdf.getPageIndices()
    : parsePageSelection(options.pages, pdf.getPageCount());
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const opacity = Math.min(1, Math.max(0.05, Number(options.opacity) / 100));
  for (const index of pages) {
    const page = pdf.getPage(index), { width, height } = page.getSize();
    const size = Math.max(6, Math.min(200, Number(options.size) || 36));
    const textWidth = font.widthOfTextAtSize(options.text, size);
    const x = options.position === 'top' ? 24 : options.position === 'bottom' ? 24 : (width - textWidth) / 2;
    const y = options.position === 'top' ? height - size - 24 : options.position === 'bottom' ? 24 : height / 2;
    page.drawText(options.text, { x, y, size, font, color: rgb(0.35,0.35,0.35), opacity, rotate: degrees(Number(options.rotation) || 0) });
  }
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}
