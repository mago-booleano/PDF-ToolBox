// PDF24's unlock flow also requires the current password. Decrypt and resave
// the source PDF directly instead of rebuilding its pages as images.
export async function unlockPdf(file, password) {
  if (typeof password !== 'string') {
    throw new Error('Informe a senha atual do PDF.');
  }

  try {
    const { PDFDocument } = await import('https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.11.0/+esm');
    const source = new Uint8Array(await file.arrayBuffer());
    const document = await PDFDocument.load(source, { password });
    return new Blob([await document.save()], { type: 'application/pdf' });
  } catch (error) {
    throw new Error('Não foi possível desbloquear o PDF. Confira a senha e tente novamente.');
  }
}
