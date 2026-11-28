export async function imagesToPdf(files, pageSize = 'fit') {
  if (!files.length) throw new Error('Selecione ao menos uma imagem.');
  const { PDFDocument } = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const doc = await PDFDocument.create();
  for (const file of files) {
    const bytes = await file.arrayBuffer();
    let image;
    if (file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)) image = await doc.embedJpg(bytes);
    else if (file.type === 'image/png' || /\.png$/i.test(file.name)) image = await doc.embedPng(bytes);
    else throw new Error(`${file.name}: formato não suportado. Use JPG ou PNG.`);
    const natural = image.scale(1);
    const size = pageSize === 'a4' ? [595.28, 841.89] : pageSize === 'letter' ? [612, 792] : [natural.width, natural.height];
    const page = doc.addPage(size);
    const scale = Math.min(size[0] / natural.width, size[1] / natural.height);
    const width = natural.width * scale, height = natural.height * scale;
    page.drawImage(image, { x: (size[0] - width) / 2, y: (size[1] - height) / 2, width, height });
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
