export async function compressPdf(file) {
  const { PDFDocument } = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const bytes = await pdf.save({ useObjectStreams: true, objectsPerTick: 50 });
  return { blob: new Blob([bytes], { type: 'application/pdf' }), originalSize: file.size, finalSize: bytes.length };
}
