export async function mergePdfs(files, onProgress = () => {}) {
  const pdfLib = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const output = await pdfLib.PDFDocument.create();
  for (let index = 0; index < files.length; index += 1) {
    const bytes = await files[index].arrayBuffer();
    const source = await pdfLib.PDFDocument.load(bytes);
    const pages = await output.copyPages(source, source.getPageIndices());
    pages.forEach((page) => output.addPage(page));
    onProgress(index + 1, files.length);
  }
  return new Blob([await output.save()], { type: 'application/pdf' });
}
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}