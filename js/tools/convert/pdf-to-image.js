import * as pdfjs from 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.mjs';

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Não foi possível renderizar a imagem.')), type, quality));
}

export async function pdfToImages(file, selection, format = 'png', scale = 1.5) {
  const pdfDoc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  let indexes;
  if (selection.trim().toLowerCase() === 'todas') indexes = Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1);
  else {
    indexes = [...new Set(selection.split(',').flatMap(part => {
      const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      if (!m) throw new Error('Informe páginas como 1,3-5 ou “todas”.');
      const a = Number(m[1]), b = Number(m[2] || m[1]);
      if (a < 1 || b < a || b > pdfDoc.numPages) throw new Error(`Intervalo inválido: ${part}. O PDF tem ${pdfDoc.numPages} páginas.`);
      return Array.from({ length: b - a + 1 }, (_, i) => a + i);
    }))].sort((a,b)=>a-b);
  }
  if (!indexes.length) throw new Error('Selecione ao menos uma página.');
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const extension = format === 'jpg' ? 'jpg' : 'png';
  const images=[];
  for (const number of indexes) {
    const page=await pdfDoc.getPage(number); const viewport=page.getViewport({scale});
    const canvas=globalThis.document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    await page.render({canvas,viewport}).promise;
    const blob=await canvasBlob(canvas,mime,0.9);images.push({name:`pagina-${String(number).padStart(3,'0')}.${extension}`,blob});
    canvas.width=0;canvas.height=0;
  }
  if(images.length===1)return {blob:images[0].blob,filename:images[0].name};
  const {zipSync}=await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
  const entries={};for(const image of images)entries[image.name]=new Uint8Array(await image.blob.arrayBuffer());
  return {blob:new Blob([zipSync(entries)],{type:'application/zip'}),filename:`pdf-toolbox-imagens-${extension}.zip`};
}
