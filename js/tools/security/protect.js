export async function protectPdf(file, password, ownerPassword, allowPrint = true) {
  if (password.length < 6) throw new Error('Use uma senha com pelo menos 6 caracteres.');
  const { PDFDocument } = await import('https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.11.0/+esm');
  const document = await PDFDocument.load(await file.arrayBuffer());
  document.encrypt({
    userPassword: password,
    ownerPassword: ownerPassword || password,
    permissions: { printing: allowPrint ? 'highResolution' : 'none' }
  });
  return new Blob([await document.save()], { type: 'application/pdf' });
}
