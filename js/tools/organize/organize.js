import * as pdfjs from 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.mjs';

export async function mountOrganizer(file, host, download) {
  const { PDFDocument, degrees } = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const sourceBytes = await file.arrayBuffer();
  const source = await PDFDocument.load(sourceBytes);
  const view = await pdfjs.getDocument({ data: new Uint8Array(sourceBytes.slice(0)) }).promise;
  const pages = Array.from({ length: source.getPageCount() }, (_, index) => ({ source: index, rotation: 0, deleted: false }));
  host.replaceChildren();
  const grid = document.createElement('div'); grid.className = 'organize-grid'; host.append(grid);
  async function render() {
    grid.replaceChildren();
    for (let index = 0; index < pages.length; index += 1) {
      const item = pages[index]; if (item.deleted) continue;
      const card = document.createElement('article'); card.className = 'organize-page';
      const canvas = document.createElement('canvas'); const page = await view.getPage(item.source + 1);
      const viewport = page.getViewport({ scale: 0.2, rotation: item.rotation }); canvas.width = viewport.width; canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      const label = document.createElement('span'); label.textContent = `Página ${item.source + 1}`;
      const controls = document.createElement('div'); controls.className = 'organize-controls';
      const button = (text, title, action) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.title = title; b.onclick = action; return b; };
      controls.append(button('↑','Mover para cima',()=>move(index,-1)),button('↓','Mover para baixo',()=>move(index,1)),button('↻','Girar 90°',()=>{item.rotation=(item.rotation+90)%360;render()}),button('×','Excluir página',()=>{item.deleted=true;render()}));
      card.append(canvas,label,controls); grid.append(card);
    }
  }
  function move(index, direction) { const visible=pages.map((p,i)=>p.deleted?-1:i).filter(i=>i>=0); const pos=visible.indexOf(index), target=visible[pos+direction]; if(target===undefined)return; [pages[index],pages[target]]=[pages[target],pages[index]]; render(); }
  await render();
  return async () => {
    const selected=pages.filter(p=>!p.deleted); if(!selected.length)throw new Error('Mantenha ao menos uma página.');
    const output=await PDFDocument.create();
    for(const item of selected){const [page]=await output.copyPages(source,[item.source]);page.setRotation(degrees(item.rotation));output.addPage(page)}
    download(new Blob([await output.save()],{type:'application/pdf'}),'pdf-toolbox-organizado.pdf');
  };
}
