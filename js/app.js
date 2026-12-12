import { tools, categories, iconMarkup } from './catalog.js';
import { MAX_FILE_SIZE, isPdf, formatBytes } from './utils.js';
import { initializeFileHandler } from './file-handler.js';
const grid = document.querySelector('#tools-grid');
const search = document.querySelector('#tool-search');
const categoryFilters = document.querySelector('#category-filters');
const catalogSummary = document.querySelector('#catalog-summary');
const emptyState = document.querySelector('#empty-state');
const fileInput = document.querySelector('#pdf-input');
const dropzone = document.querySelector('#dropzone');
const fileFeedback = document.querySelector('#file-feedback');
const selectedFiles = new Map();
let activeCategory = 'Todas';
let readerPickerPending = false;
let mergePickerPending = false;
let mergeFiles = [];
let mergePanel;
let splitPanel;
let organizePanel;
let imagesPanel;
let pdfImagesPanel;
let watermarkPanel;
let signPanel;
let protectPanel;
const utilityPanels = new Map();
const localToolPanels = new Map();
const backToTop = document.querySelector('#back-to-top');

function renderCategoryFilters() {
  const counts = new Map();
  tools.forEach((tool) => counts.set(tool.category, (counts.get(tool.category) || 0) + 1));
  const filters = [['Todas', tools.length], ...categories.map((category) => [category, counts.get(category)])];
  categoryFilters.replaceChildren();
  filters.forEach(([category, count]) => {
    const button = document.createElement('button');
    button.className = 'category-chip' + (activeCategory === category ? ' selected' : '');
    button.type = 'button';
    button.dataset.category = category;
    button.setAttribute('aria-pressed', String(activeCategory === category));
    button.append(document.createTextNode(category + ' '));
    const countLabel = document.createElement('span');
    countLabel.textContent = String(count);
    button.append(countLabel);
    categoryFilters.append(button);
  });
}

function renderTools() {
  const query = search.value.trim().toLocaleLowerCase('pt-BR');
  const visibleTools = tools.filter((tool) => {
    const matchesCategory = activeCategory === 'Todas' || tool.category === activeCategory;
    const searchable = (tool.name + ' ' + tool.description + ' ' + tool.category + ' ' + tool.priority + ' etapa ' + tool.phase).toLocaleLowerCase('pt-BR');
    return matchesCategory && searchable.includes(query);
  });

  grid.replaceChildren();
  visibleTools.forEach((tool, index) => {
    const card = document.createElement('article');
    card.className = 'tool-card' + (tool.available ? ' tool-card-ready' : '');
    card.dataset.toolId = tool.id;
    card.style.animationDelay = Math.min(index * 35, 210) + 'ms';
    card.innerHTML =
      '<div class="tool-card-top"><span class="tool-icon">' + iconMarkup(tool.icon) +
      '</span><span class="tool-number">#' + String(tool.number).padStart(2, '0') + '</span><span class="tool-step">' + (tool.available ? 'NO NAVEGADOR' : 'INDISPONÍVEL') + '</span></div>' +
      '<h3></h3><p></p><div class="tool-priority"></div><div class="tool-card-foot"><span></span><span aria-hidden="true">↗</span></div>';
    card.querySelector('h3').textContent = tool.name;
    card.querySelector('p').textContent = tool.description;
    card.querySelector('.tool-priority').textContent = 'Prioridade ' + tool.priority.toLocaleLowerCase('pt-BR');
    const foot = card.querySelector('.tool-card-foot');
    if (tool.action === 'merge') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', () => {
        if (!mergePanel) {
          mergePanel = document.createElement('section');
          mergePanel.className = 'merge-panel';
          mergePanel.innerHTML = '<h3>Unir PDFs</h3><p>Adicione arquivos, arraste para ordenar ou use as setas.</p><button type="button" class="tool-launch merge-add">Adicionar PDFs</button><div class="merge-drop">Solte PDFs aqui</div><div class="merge-list"></div><div class="merge-status" role="status"></div><button type="button" class="tool-launch merge-run">Unir e baixar</button>';
          document.querySelector('.tools-section').prepend(mergePanel);
          mergePanel.querySelector('.merge-add').onclick = () => { mergePickerPending = true; fileInput.click(); };
          mergePanel.querySelector('.merge-run').onclick = runMergeQueue;
          const mergeDrop = mergePanel.querySelector('.merge-drop');
          if (mergeDrop) {
            mergeDrop.addEventListener('dragover', event => { event.preventDefault(); mergeDrop.classList.add('is-dragging'); });
            mergeDrop.addEventListener('dragleave', () => mergeDrop.classList.remove('is-dragging'));
            mergeDrop.addEventListener('drop', event => { event.preventDefault(); mergeDrop.classList.remove('is-dragging'); addMergeFiles(event.dataTransfer.files); });
          }
        }
        mergePanel.scrollIntoView({ behavior: 'smooth' });
      });
      foot.replaceChildren(launch);
    } else if (['compress', 'unlock', 'rotate', 'convert'].includes(tool.action)) {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', () => openUtilityTool(tool.action));
      foot.replaceChildren(launch);
    } else if (tool.action === 'protect') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', openProtectTool);
      foot.replaceChildren(launch);
    } else if (tool.action === 'sign') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', openSignTool);
      foot.replaceChildren(launch);
    } else if (tool.action === 'watermark') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', openWatermarkTool);
      foot.replaceChildren(launch);
    } else if (tool.action === 'pdf-images') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', openPdfImagesTool);
      foot.replaceChildren(launch);
    } else if (tool.action === 'images-pdf') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', openImagesTool);
      foot.replaceChildren(launch);
    } else if (tool.action === 'organize') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch'; launch.type = 'button'; launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', openOrganizerTool); foot.replaceChildren(launch);
    } else if (tool.action === 'split') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', openSplitTool);
      foot.replaceChildren(launch);
    } else if (tool.action === 'document-tool') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', () => openDocumentTool(tool));
      foot.replaceChildren(launch);
    } else if (tool.action === 'local-edit') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', () => openLocalTool(tool));
      foot.replaceChildren(launch);
    } else if (tool.action === 'unsupported') {
      foot.querySelector('span').textContent = 'Requer tecnologia de redação segura ainda não disponível no navegador';
      const unavailable = document.createElement('button');
      unavailable.className = 'tool-launch';
      unavailable.type = 'button';
      unavailable.disabled = true;
      unavailable.textContent = tool.actionLabel;
      foot.replaceChildren(unavailable);
    } else if (tool.action === 'reader') {
      const launch = document.createElement('button');
      launch.className = 'tool-launch';
      launch.type = 'button';
      launch.textContent = tool.actionLabel + ' ↗';
      launch.addEventListener('click', () => {
        readerPickerPending = true;
        fileInput.click();
      });
      foot.replaceChildren(launch);
    } else {
      foot.querySelector('span').textContent = tool.category;
      const unavailable = document.createElement('button');
      unavailable.className = 'tool-launch'; unavailable.type = 'button'; unavailable.disabled = true;
      unavailable.textContent = 'Planejada';
      unavailable.setAttribute('aria-label', tool.name + ': planejada para a etapa ' + tool.phase);
      foot.replaceChildren(unavailable);
    }
    grid.append(card);
  });
  emptyState.hidden = visibleTools.length !== 0;
  const availableCount = visibleTools.filter((tool) => tool.available).length;
  catalogSummary.textContent = `${availableCount} disponíveis · ${visibleTools.length - availableCount} indisponíveis nesta versão`;
}

function openLocalTool(tool) {
  let panel = localToolPanels.get(tool.number);
  if (!panel) {
    const definitions = {
      27: { title: 'Adicionar texto', text: true, pages: true, placement: true },
      28: { title: 'Inserir imagem', image: true, pages: true, placement: true },
      29: { title: 'Desenhar no PDF', draw: true, pages: true },
      30: { title: 'Adicionar comentário visual', text: true, pages: true, placement: true },
      31: { title: 'Adicionar nota adesiva', text: true, pages: true, placement: true },
      32: { title: 'Destacar texto', text: true, pages: true, color: true },
      33: { title: 'Sublinhar texto', text: true, pages: true, color: true },
      34: { title: 'Riscar texto', text: true, pages: true, color: true },
      35: { title: 'Adicionar formas', shape: true, pages: true, placement: true },
      37: { title: 'Adicionar números de página', pages: true, placement: true },
      38: { title: 'Criar carimbo', text: true, pages: true, placement: true },
      39: { title: 'Sobrepor PDFs', overlay: true },
      40: { title: 'Redimensionar páginas', dimensions: true }
    };
    const spec = definitions[tool.number];
    panel = document.createElement('section');
    panel.className = 'merge-panel split-panel local-tool-panel';
    const heading = document.createElement('h3'); heading.textContent = spec.title;
    const description = document.createElement('p');
    description.textContent = 'O processamento é feito neste dispositivo. Arquivos de até 50 MB por PDF.';
    panel.append(heading, description);
    const file = document.createElement('input'); file.type = 'file'; file.accept = 'application/pdf,.pdf'; file.className = 'local-pdf';
    panel.append(file);
    if (spec.overlay) { const second = document.createElement('label'); second.textContent = 'PDF de sobreposição '; const input = document.createElement('input'); input.type = 'file'; input.accept = 'application/pdf,.pdf'; input.className = 'local-overlay'; second.append(input); panel.append(second); }
    if (spec.image) { const image = document.createElement('label'); image.textContent = 'Imagem PNG ou JPG '; const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/png,image/jpeg'; input.className = 'local-image'; image.append(input); panel.append(image); }
    if (spec.text) { const label = document.createElement('label'); label.textContent = spec.title === 'Destacar texto' || spec.title === 'Sublinhar texto' || spec.title === 'Riscar texto' ? 'Trecho de texto' : 'Texto'; const input = document.createElement('textarea'); input.className = 'local-text'; input.rows = 3; input.maxLength = 1000; label.append(input); panel.append(label); }
    if (spec.pages) { const label = document.createElement('label'); label.textContent = 'Páginas (ex.: todas ou 1-3,5) '; const input = document.createElement('input'); input.className = 'local-pages'; input.value = '1'; label.append(input); panel.append(label); }
    if (spec.placement) {
      const row = document.createElement('div'); row.className = 'local-tool-fields';
      for (const [cls, title, value] of [['local-x', 'X (pt)', '50'], ['local-y', 'Y (pt)', '80'], ['local-size', 'Tamanho (pt)', '18']]) { const label = document.createElement('label'); label.textContent = title + ' '; const input = document.createElement('input'); input.type = 'number'; input.className = cls; input.value = value; label.append(input); row.append(label); }
      panel.append(row);
    }
    if (spec.color) { const label = document.createElement('label'); label.textContent = 'Cor '; const input = document.createElement('input'); input.type = 'color'; input.className = 'local-color'; input.value = '#ffe36e'; label.append(input); panel.append(label); }
    if (spec.shape) { const row = document.createElement('div'); row.className = 'local-tool-fields'; const shape = document.createElement('select'); shape.className = 'local-shape'; for (const [v, t] of [['rectangle', 'Retângulo'], ['ellipse', 'Elipse'], ['line', 'Linha'], ['arrow', 'Seta']]) { const o = document.createElement('option'); o.value = v; o.textContent = t; shape.append(o) } const label = document.createElement('label'); label.textContent = 'Forma '; label.append(shape); row.append(label); for (const [cls, title, value] of [['local-width', 'Largura (pt)', '140'], ['local-height', 'Altura (pt)', '70']]) { const l = document.createElement('label'); l.textContent = title + ' '; const i = document.createElement('input'); i.type = 'number'; i.className = cls; i.value = value; l.append(i); row.append(l) } panel.append(row); }
    if (spec.dimensions) { const row = document.createElement('div'); row.className = 'local-tool-fields'; for (const [cls, title, value] of [['local-width', 'Largura (pt)', '595'], ['local-height', 'Altura (pt)', '842']]) { const label = document.createElement('label'); label.textContent = title + ' '; const input = document.createElement('input'); input.type = 'number'; input.min = '36'; input.max = '4000'; input.className = cls; input.value = value; label.append(input); row.append(label) } panel.append(row); }
    if (spec.draw) { const label = document.createElement('label'); label.textContent = 'Desenhe abaixo (a arte será inserida na página selecionada).'; const canvas = document.createElement('canvas'); canvas.width = 720; canvas.height = 220; canvas.className = 'local-draw-canvas'; label.append(canvas); panel.append(label); const ctx = canvas.getContext('2d'); ctx.strokeStyle = '#17251f'; ctx.lineWidth = 4; ctx.lineCap = 'round'; let drawing = false; const point = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height } }; canvas.addEventListener('pointerdown', e => { drawing = true; canvas.setPointerCapture(e.pointerId); const p = point(e); ctx.beginPath(); ctx.moveTo(p.x, p.y) }); canvas.addEventListener('pointermove', e => { if (!drawing) return; const p = point(e); ctx.lineTo(p.x, p.y); ctx.stroke() }); canvas.addEventListener('pointerup', () => drawing = false); canvas.addEventListener('pointercancel', () => drawing = false); const clear = document.createElement('button'); clear.type = 'button'; clear.className = 'tool-launch'; clear.textContent = 'Limpar desenho'; clear.onclick = () => ctx.clearRect(0, 0, canvas.width, canvas.height); panel.append(clear); }
    const run = document.createElement('button'); run.type = 'button'; run.className = 'tool-launch local-tool-run'; run.textContent = 'Processar e baixar'; const status = document.createElement('div'); status.className = 'local-tool-status'; status.setAttribute('role', 'status'); panel.append(run, status);
    run.addEventListener('click', async () => { const source = file.files[0]; if (!source || !isPdf(source) || source.size > MAX_FILE_SIZE) { status.textContent = 'Selecione um PDF válido de até 50 MB.'; return } if (spec.overlay) { const overlay = panel.querySelector('.local-overlay').files[0]; if (!overlay || !isPdf(overlay) || overlay.size > MAX_FILE_SIZE) { status.textContent = 'Selecione também um PDF de sobreposição válido.'; return } } if (spec.image) { const image = panel.querySelector('.local-image').files[0]; if (!image || image.size > MAX_FILE_SIZE) { status.textContent = 'Selecione uma imagem PNG ou JPG de até 50 MB.'; return } } if (spec.text && !panel.querySelector('.local-text').value.trim()) { status.textContent = 'Preencha o texto solicitado.'; return } run.disabled = true; status.textContent = 'Processando localmente…'; try { const module = await import('./tools/local-edit.js'); const result = await module.processLocalEdit(tool.number, source, { text: panel.querySelector('.local-text')?.value || '', pages: panel.querySelector('.local-pages')?.value || 'todas', x: Number(panel.querySelector('.local-x')?.value || 50), y: Number(panel.querySelector('.local-y')?.value || 80), size: Number(panel.querySelector('.local-size')?.value || 18), color: panel.querySelector('.local-color')?.value || '#17251f', shape: panel.querySelector('.local-shape')?.value || 'rectangle', width: Number(panel.querySelector('.local-width')?.value || 140), height: Number(panel.querySelector('.local-height')?.value || 70), image: panel.querySelector('.local-image')?.files[0] || null, overlay: panel.querySelector('.local-overlay')?.files[0] || null, canvas: panel.querySelector('.local-draw-canvas') || null }); const link = document.createElement('a'); link.href = URL.createObjectURL(result.blob); link.download = result.filename; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1200); status.textContent = 'Arquivo pronto: ' + result.filename } catch (error) { status.textContent = error.message || 'Não foi possível processar este PDF.' } finally { run.disabled = false } });
    document.querySelector('.tools-section').prepend(panel); localToolPanels.set(tool.number, panel);
  }
  panel.scrollIntoView({ behavior: 'smooth' });
}

const documentToolPanels = new Map();
function openDocumentTool(tool) {
  let panel = documentToolPanels.get(tool.number);
  if (!panel) {
    const number = tool.number;
    const noFile = [71, 76, 77, 80, 81, 82, 83, 87, 96].includes(number);
    const multiple = [9, 17, 18, 73, 79, 103].includes(number);
    const needsText = [25, 70, 74, 77, 80, 81, 82, 83, 86, 87, 96, 97].includes(number);
    const warning = ({
      57: 'Esta conversão rasteriza cada página em resolução reduzida; o texto deixa de ser selecionável.',
      58: 'A saída rasteriza as páginas em tons de cinza; o texto deixa de ser selecionável.',
      59: 'A saída rasteriza as páginas em preto e branco; o texto deixa de ser selecionável.',
      60: 'A saída rasteriza as páginas com cores invertidas; o texto deixa de ser selecionável.',
      62: 'Achatar rasteriza o documento inteiro e remove texto selecionável e campos interativos.',
      63: 'A rasterização substitui o conteúdo de cada página por uma imagem.',
      64: 'Só regrava PDFs que ainda podem ser abertos; não recupera documentos severamente corrompidos.',
      69: 'Remove campos comuns de metadados; não é uma garantia de sanitização de todos os objetos do PDF.',
      70: 'Redação permanente por rasterização: remove a camada de texto e reduz a resolução. Revise visualmente o PDF exportado.',
      74: 'Define uma senha de abertura e a permissão de impressão. Alguns leitores de PDF podem ignorar restrições de permissão.',
      75: 'O relatório mostra características detectáveis; não certifica que o PDF seja seguro.',
      89: 'OCR local com Tesseract. Na primeira execução, o navegador baixa os modelos de idioma; as páginas continuam no dispositivo.',
      90: 'Cria PDF com páginas rasterizadas e camada de texto OCR invisível. A primeira execução baixa os modelos de idioma.',
      100: 'A conversão não preserva texto pesquisável; por isso está desativada nesta versão.'
    })[number];
    panel = document.createElement('section'); panel.className = 'merge-panel split-panel document-tool-panel';
    const heading = document.createElement('h3'); heading.textContent = tool.name; panel.append(heading);
    const description = document.createElement('p'); description.textContent = warning || tool.description; panel.append(description);
    if (!noFile) { const label = document.createElement('label'); label.textContent = multiple ? number === 79 ? 'Selecione até quatro imagens' : number === 103 ? 'Selecione os dois arquivos para comparar' : 'Selecione os PDFs na ordem A e B' : 'Selecione o arquivo'; const input = document.createElement('input'); input.type = 'file'; input.accept = ({10:'.docx,.xlsx,.xlsm,.pptx,.html,.htm,.txt,.png,.jpg,.jpeg,.webp',46:'.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',47:'.xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',48:'.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation',55:'.html,.htm,.txt',79:'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',102:'*/*',103:'*/*'})[number] || 'application/pdf,.pdf'; input.multiple = multiple; input.className = 'document-files'; label.append(input); panel.append(label); }
    if (needsText && number !== 74) { const label = document.createElement('label'); label.textContent = number === 25 ? 'Título do marcador' : number === 70 ? 'Termos a remover, separados por vírgula' : number === 77 ? 'Conteúdo do PDF' : number === 80 ? 'Texto do cartão' : number === 81 ? 'Resumo, experiência e formação' : number === 82 ? 'Conteúdo da carta' : number === 83 ? 'Cliente, itens e valores' : number === 86 ? 'Campos preenchíveis em JSON' : number === 87 ? 'Nome do campo de texto' : 'Texto ou link'; const area = document.createElement('textarea'); area.rows = number === 77 ? 8 : number === 86 ? 6 : 3; area.className = 'document-text'; if (number === 25) area.value = 'Marcador'; if (number === 86) area.value = '{}'; if (number === 87) area.value = 'nome'; label.append(area); panel.append(label); }
    if (number === 74) { const label=document.createElement('label');label.textContent='Nova senha de abertura';const input=document.createElement('input');input.type='password';input.className='document-password';input.autocomplete='new-password';label.append(input);panel.append(label); }
    if (number === 74) { const label=document.createElement('label');label.className='split-check';const input=document.createElement('input');input.type='checkbox';input.className='document-allow-print';label.append(input,document.createTextNode(' Permitir impressão em alta resolução'));panel.append(label); }
    if ([77,80,81,82,83,87].includes(number)) { const label = document.createElement('label'); label.textContent = 'Título'; const input = document.createElement('input'); input.className = 'document-title'; input.value = ({80:'Cartão',81:'Currículo',82:'Carta de apresentação',83:'Fatura'}[number]||'Documento'); label.append(input); panel.append(label); }
    if (number === 25) { const label=document.createElement('label');label.textContent='Página';const input=document.createElement('input');input.type='number';input.min='1';input.value='1';input.className='document-bookmark-page';label.append(input);panel.append(label); }
    if (number === 20) { const label = document.createElement('label'); label.textContent = 'Páginas para duplicar (ex.: 1,3-4)'; const input = document.createElement('input'); input.className = 'document-pages'; input.value = '1'; label.append(input); panel.append(label); }
    if (number === 71) { const label = document.createElement('label'); label.textContent = 'Tamanho da senha (8 a 128)'; const input = document.createElement('input'); input.type = 'number'; input.min = '8'; input.max = '128'; input.value = '20'; input.className = 'document-length'; label.append(input); panel.append(label); }
    const run = document.createElement('button'); run.type = 'button'; run.className = 'tool-launch document-tool-run'; run.textContent = number === 71 ? 'Gerar senha' : number === 76 ? 'Criar PDF em branco' : number === 77 ? 'Criar PDF' : 'Processar e baixar'; const status = document.createElement('div'); status.className = 'local-tool-status'; status.setAttribute('role', 'status'); panel.append(run, status);
    run.addEventListener('click', async () => { const input = panel.querySelector('.document-files'); const files = input ? Array.from(input.files) : []; const minimumFiles = number === 79 ? 1 : multiple ? 2 : 1; if (!noFile && files.length < minimumFiles) { status.textContent = number === 79 ? 'Selecione ao menos uma imagem.' : multiple ? 'Selecione dois arquivos.' : 'Selecione um arquivo.'; return } if (number === 79 && files.length > 4) { status.textContent = 'A colagem aceita no máximo quatro imagens.'; return } const accepted = ({10:file=>/\.(docx|xlsx|xlsm|pptx|html?|txt|png|jpe?g|webp)$/i.test(file.name),45:file=>isPdf(file),46:file=>/\.docx$/i.test(file.name),47:file=>/\.(xlsx|xlsm)$/i.test(file.name),48:file=>/\.pptx$/i.test(file.name),55:file=>/\.(html?|txt)$/i.test(file.name),79:file=>/\.(png|jpe?g|webp)$/i.test(file.name),102:()=>true,103:()=>true}[number]) || isPdf; if (files.some(file => !accepted(file) || file.size > MAX_FILE_SIZE)) { status.textContent = 'Formato inválido ou arquivo acima de 50 MB.'; return } const text = panel.querySelector('.document-text')?.value || ''; if (needsText && !text.trim()) { status.textContent = 'Preencha o conteúdo solicitado.'; return } const password = panel.querySelector('.document-password')?.value || ''; if (number === 74 && !password) { status.textContent = 'Informe a senha para proteger o PDF.'; return } run.disabled = true; status.textContent = 'Processando neste dispositivo…'; try { const mod = await import('./tools/document-tools.js'); const result = await mod.runDocumentTool(number, files, { text, title: panel.querySelector('.document-title')?.value || 'Documento', pages: panel.querySelector('.document-pages')?.value || '1', length: Number(panel.querySelector('.document-length')?.value || 20), page: Number(panel.querySelector('.document-bookmark-page')?.value || 1), password, allowPrint: panel.querySelector('.document-allow-print')?.checked || false }); const link = document.createElement('a'); link.href = URL.createObjectURL(result.blob); link.download = result.filename; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1500); status.textContent = 'Arquivo pronto: ' + result.filename } catch (error) { status.textContent = error.message || 'Não foi possível processar este arquivo.' } finally { run.disabled = false } });
    document.querySelector('.tools-section').prepend(panel); documentToolPanels.set(number, panel);
  }
  panel.scrollIntoView({ behavior: 'smooth' });
}

function openUtilityTool(id) {
  let panel = utilityPanels.get(id);
  if (!panel) { panel = document.createElement('section'); panel.className = 'merge-panel split-panel'; panel.innerHTML = '<h3></h3><p></p><input class="utility-file" type="file" accept="application/pdf,.pdf"><div class="utility-options"></div><button class="tool-launch utility-run" type="button"></button><div class="utility-status" role="status"></div>'; const titles = { compress: 'Comprimir PDF', unlock: 'Desbloquear PDF', rotate: 'Girar páginas', convert: 'PDF para TXT e Word' }; const descriptions = { compress: 'Regrava a estrutura do PDF e compara o tamanho. Imagens já comprimidas podem não diminuir.', unlock: 'Use somente se você possui autorização e a senha de abertura do PDF.', rotate: 'Gira todas as páginas ou páginas selecionadas sem alterar o conteúdo.', convert: 'TXT extrai o texto disponível. DOCX fiel requer conversão especializada/OCR e não é simulada.' }; panel.querySelector('h3').textContent = titles[id]; panel.querySelector('p').textContent = descriptions[id]; const opts = panel.querySelector('.utility-options'); if (id === 'unlock') opts.innerHTML = '<label>Senha do PDF <input class="utility-password" type="password" autocomplete="current-password"></label>'; if (id === 'rotate') opts.innerHTML = '<label>Páginas <input class="utility-pages" value="todas" placeholder="todas ou 1-3,5"></label><label>Rotação <select class="utility-angle"><option value="90">90° horário</option><option value="180">180°</option><option value="270">90° anti-horário</option></select></label>'; if (id === 'convert') opts.innerHTML = '<label>Formato <select class="utility-format"><option value="txt">Texto (.txt)</option><option value="docx" disabled>Word (.docx) — conversor ainda não disponível</option></select></label>'; panel.querySelector('.utility-run').textContent = id === 'compress' ? 'Otimizar e baixar' : id === 'unlock' ? 'Remover senha e baixar' : id === 'rotate' ? 'Girar e baixar' : 'Converter e baixar'; panel.querySelector('.utility-run').onclick = async () => { const f = panel.querySelector('.utility-file').files[0], s = panel.querySelector('.utility-status'); if (!f || !isPdf(f) || f.size > MAX_FILE_SIZE) { s.textContent = 'Selecione um PDF válido de até 50 MB.'; return } s.textContent = 'Processando…'; try { let blob, name; if (id === 'compress') { const m = await import('./tools/optimize/compress.js'), r = await m.compressPdf(f); blob = r.blob; name = 'pdf-toolbox-comprimido.pdf'; const change = r.originalSize - r.finalSize, pct = Math.max(0, Math.round(change / r.originalSize * 100)); s.textContent = change > 0 ? `Redução real: ${pct}% (${formatBytes(r.originalSize)} → ${formatBytes(r.finalSize)}).` : `O PDF já estava otimizado; não houve redução (${formatBytes(r.originalSize)} → ${formatBytes(r.finalSize)}).` } if (id === 'unlock') { const m = await import('./tools/security/unlock.js'); blob = await m.unlockPdf(f, panel.querySelector('.utility-password').value); name = 'pdf-toolbox-desbloqueado.pdf'; s.textContent = 'PDF processado com a senha fornecida.' } if (id === 'rotate') { const m = await import('./tools/pages/rotate.js'); blob = await m.rotatePdf(f, panel.querySelector('.utility-pages').value, panel.querySelector('.utility-angle').value); name = 'pdf-toolbox-girado.pdf'; s.textContent = 'Páginas giradas e exportadas.' } if (id === 'convert') { const m = await import('./tools/convert/to-text.js'); blob = await m.pdfToText(f); name = 'pdf-toolbox-texto.txt'; s.textContent = 'Texto extraído. Páginas sem camada de texto podem resultar vazias; OCR não está incluído.' } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) } catch (e) { s.textContent = e.message || 'Não foi possível processar este PDF.' } }; document.querySelector('.tools-section').prepend(panel); utilityPanels.set(id, panel) } panel.scrollIntoView({ behavior: 'smooth' });
}

function openProtectTool() {
  if (!protectPanel) { protectPanel = document.createElement('section'); protectPanel.className = 'merge-panel split-panel'; protectPanel.innerHTML = '<h3>Proteger PDF</h3><p>Criptografia AES-256 com senha para abrir o documento. A senha não é enviada a servidores.</p><input class="protect-file" type="file" accept="application/pdf,.pdf"><label>Senha <input class="protect-password" type="password" minlength="6" autocomplete="new-password"></label><label>Confirmar senha <input class="protect-confirm" type="password" minlength="6" autocomplete="new-password"></label><label class="split-check"><input class="protect-print" type="checkbox" checked> Permitir impressão em alta resolução</label><button class="tool-launch protect-run" type="button">Criptografar e baixar</button><div class="protect-status" role="status"></div>'; document.querySelector('.tools-section').prepend(protectPanel); protectPanel.querySelector('.protect-run').onclick = async () => { const file = protectPanel.querySelector('.protect-file').files[0], pw = protectPanel.querySelector('.protect-password').value, confirm = protectPanel.querySelector('.protect-confirm').value, s = protectPanel.querySelector('.protect-status'); if (!file || !isPdf(file) || file.size > MAX_FILE_SIZE) { s.textContent = 'Selecione um PDF válido de até 50 MB.'; return } if (pw !== confirm) { s.textContent = 'As senhas não correspondem.'; return } s.textContent = 'Criptografando com AES-256…'; try { const { protectPdf } = await import('./tools/security/protect.js'); const blob = await protectPdf(file, pw, '', protectPanel.querySelector('.protect-print').checked); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pdf-toolbox-protegido.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); s.textContent = 'PDF protegido e baixado.' } catch (e) { s.textContent = e.message || 'Não foi possível proteger este PDF.' } } }
  protectPanel.scrollIntoView({ behavior: 'smooth' });
}

function openSignTool() {
  if (!signPanel) {
    signPanel = document.createElement('section'); signPanel.className = 'merge-panel split-panel'; signPanel.innerHTML = '<h3>Assinar PDF</h3><p>Assinatura visual inserida no documento; não é uma assinatura digital certificada.</p><input class="sign-pdf" type="file" accept="application/pdf,.pdf"><canvas class="sign-canvas" width="600" height="180"></canvas><div><button class="tool-launch sign-clear" type="button">Limpar assinatura</button><label>Ou importar imagem <input class="sign-image" type="file" accept="image/png,image/jpeg"></label></div><label>Páginas <input class="sign-pages" value="todas" placeholder="todas ou 1-3,5"></label><label>Largura <input class="sign-width" type="number" min="40" max="600" value="160"> pt</label><label>Posição <select class="sign-position"><option value="right">Inferior direita</option><option value="left">Inferior esquerda</option><option value="center">Centro</option><option value="top">Superior direita</option></select></label><button class="tool-launch sign-run" type="button">Aplicar assinatura e baixar</button><div class="sign-status" role="status"></div>'; document.querySelector('.tools-section').prepend(signPanel);
    const canvas = signPanel.querySelector('.sign-canvas'), ctx = canvas.getContext('2d'); ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.lineCap = 'round'; let drawing = false; const point = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height } }; canvas.addEventListener('pointerdown', e => { drawing = true; canvas.setPointerCapture(e.pointerId); const p = point(e); ctx.beginPath(); ctx.moveTo(p.x, p.y) }); canvas.addEventListener('pointermove', e => { if (!drawing) return; const p = point(e); ctx.lineTo(p.x, p.y); ctx.stroke() }); canvas.addEventListener('pointerup', () => drawing = false); canvas.addEventListener('pointercancel', () => drawing = false); signPanel.querySelector('.sign-clear').onclick = () => ctx.clearRect(0, 0, canvas.width, canvas.height);
    signPanel.querySelector('.sign-run').onclick = async () => { const file = signPanel.querySelector('.sign-pdf').files[0], imported = signPanel.querySelector('.sign-image').files[0], status = signPanel.querySelector('.sign-status'); if (!file || !isPdf(file) || file.size > MAX_FILE_SIZE) { status.textContent = 'Selecione um PDF válido de até 50 MB.'; return } const drawn = ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 0); if (!imported && !drawn) { status.textContent = 'Desenhe ou importe uma assinatura.'; return } status.textContent = 'Aplicando assinatura…'; try { let blobBytes, type; if (imported) { blobBytes = await imported.arrayBuffer(); type = imported.type } else { const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')); blobBytes = await blob.arrayBuffer(); type = 'image/png' } const { signPdf } = await import('./tools/edit/sign.js'); const out = await signPdf(file, blobBytes, type, { pages: signPanel.querySelector('.sign-pages').value, width: signPanel.querySelector('.sign-width').value, position: signPanel.querySelector('.sign-position').value }); const a = document.createElement('a'); a.href = URL.createObjectURL(out); a.download = 'pdf-toolbox-assinado.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); status.textContent = 'PDF com assinatura visual baixado.' } catch (e) { status.textContent = e.message || 'Não foi possível assinar o PDF.' } };
  }
  signPanel.scrollIntoView({ behavior: 'smooth' });
}

function openWatermarkTool() {
  if (!watermarkPanel) { watermarkPanel = document.createElement('section'); watermarkPanel.className = 'merge-panel split-panel'; watermarkPanel.innerHTML = '<h3>Adicionar marca d\'água</h3><p>Insira uma marca visual no PDF. O arquivo é processado neste navegador.</p><input class="wm-file" type="file" accept="application/pdf,.pdf"><label class="split-selection-label">Texto <input class="wm-text" maxlength="120" placeholder="Confidencial"></label><label>Tamanho <input class="wm-size" type="number" min="6" max="200" value="36"></label><label>Transparência <input class="wm-opacity" type="range" min="5" max="100" value="35"></label><label>Rotação <input class="wm-rotation" type="number" min="-180" max="180" value="0">°</label><label>Posição <select class="wm-position"><option value="center">Centro</option><option value="top">Topo</option><option value="bottom">Rodapé</option></select></label><label>Páginas <input class="wm-pages" value="todas" placeholder="todas ou 1-3,5"></label><button class="tool-launch wm-run" type="button">Aplicar e baixar</button><div class="wm-status" role="status"></div>'; document.querySelector('.tools-section').prepend(watermarkPanel); watermarkPanel.querySelector('.wm-run').onclick = async () => { const f = watermarkPanel.querySelector('.wm-file').files[0], text = watermarkPanel.querySelector('.wm-text').value.trim(), s = watermarkPanel.querySelector('.wm-status'); if (!f || !isPdf(f) || f.size > MAX_FILE_SIZE) { s.textContent = 'Selecione um PDF válido de até 50 MB.'; return } if (!text) { s.textContent = 'Informe o texto da marca d\'água.'; return } s.textContent = 'Aplicando marca d\'água…'; try { const { addWatermark } = await import('./tools/edit/watermark.js'); const blob = await addWatermark(f, { text, size: watermarkPanel.querySelector('.wm-size').value, opacity: watermarkPanel.querySelector('.wm-opacity').value, rotation: watermarkPanel.querySelector('.wm-rotation').value, position: watermarkPanel.querySelector('.wm-position').value, pages: watermarkPanel.querySelector('.wm-pages').value }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pdf-toolbox-marcado.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); s.textContent = 'PDF com marca d\'água baixado.' } catch (e) { s.textContent = e.message || 'Não foi possível aplicar a marca d\'água.' } } }
  watermarkPanel.scrollIntoView({ behavior: 'smooth' });
}

function openPdfImagesTool() {
  if (!pdfImagesPanel) { pdfImagesPanel = document.createElement('section'); pdfImagesPanel.className = 'merge-panel split-panel'; pdfImagesPanel.innerHTML = '<h3>PDF para imagens</h3><p>Exporte uma página ou várias. Múltiplas imagens são entregues em ZIP.</p><input class="pdf-images-file" type="file" accept="application/pdf,.pdf"><label class="split-selection-label">Páginas <input class="pdf-images-pages" value="todas" placeholder="1,3-5 ou todas"></label><label>Formato <select class="pdf-images-format"><option value="png">PNG</option><option value="jpg">JPG</option></select></label><label>Resolução <select class="pdf-images-scale"><option value="1">Padrão</option><option value="1.5" selected>Alta</option><option value="2">Muito alta</option></select></label><button class="tool-launch pdf-images-run" type="button">Converter e baixar</button><div class="pdf-images-status" role="status"></div>'; document.querySelector('.tools-section').prepend(pdfImagesPanel); pdfImagesPanel.querySelector('.pdf-images-run').onclick = async () => { const f = pdfImagesPanel.querySelector('.pdf-images-file').files[0], s = pdfImagesPanel.querySelector('.pdf-images-status'); if (!f || !isPdf(f) || f.size > MAX_FILE_SIZE) { s.textContent = 'Selecione um PDF válido de até 50 MB.'; return } s.textContent = 'Renderizando páginas…'; try { const { pdfToImages } = await import('./tools/convert/pdf-to-image.js'); const result = await pdfToImages(f, pdfImagesPanel.querySelector('.pdf-images-pages').value, pdfImagesPanel.querySelector('.pdf-images-format').value, Number(pdfImagesPanel.querySelector('.pdf-images-scale').value)); const a = document.createElement('a'); a.href = URL.createObjectURL(result.blob); a.download = result.filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); s.textContent = 'Imagens geradas e baixadas.' } catch (e) { s.textContent = e.message || 'Não foi possível converter o PDF.' } } }
  pdfImagesPanel.scrollIntoView({ behavior: 'smooth' });
}

function openImagesTool() {
  if (!imagesPanel) {
    imagesPanel = document.createElement('section'); imagesPanel.className = 'merge-panel images-panel';
    imagesPanel.innerHTML = '<h3>Imagens para PDF</h3><p>Selecione JPG ou PNG, ajuste a ordem e escolha o tamanho das páginas.</p><input class="images-file" type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" multiple><div class="images-list"></div><label>Tamanho da página <select class="images-size"><option value="fit">Ajustar à imagem</option><option value="a4">A4</option><option value="letter">Carta</option></select></label><button type="button" class="tool-launch images-export">Criar e baixar PDF</button><div class="images-status" role="status"></div>';
    document.querySelector('.tools-section').prepend(imagesPanel);
    const input = imagesPanel.querySelector('.images-file'), list = imagesPanel.querySelector('.images-list'), status = imagesPanel.querySelector('.images-status'); let files = [];
    const render = () => { list.replaceChildren(); files.forEach((file, i) => { const row = document.createElement('div'); row.className = 'file-item'; const name = document.createElement('span'); name.className = 'file-item-text'; name.textContent = `${i + 1}. ${file.name}`; const up = document.createElement('button'); up.className = 'file-open'; up.textContent = '↑'; up.disabled = !i; up.onclick = () => { [files[i - 1], files[i]] = [files[i], files[i - 1]]; render() }; const down = document.createElement('button'); down.className = 'file-open'; down.textContent = '↓'; down.disabled = i === files.length - 1; down.onclick = () => { [files[i + 1], files[i]] = [files[i], files[i + 1]]; render() }; const remove = document.createElement('button'); remove.className = 'file-remove'; remove.textContent = '×'; remove.onclick = () => { files.splice(i, 1); render() }; row.append(name, up, down, remove); list.append(row) }); };
    input.addEventListener('change', () => { for (const file of input.files) { if (!/^image\/(jpeg|png)$/.test(file.type)) { status.textContent = 'Use somente JPG ou PNG.'; continue } if (!files.some(x => x.name === file.name && x.size === file.size)) files.push(file) } render(); input.value = '' });
    imagesPanel.querySelector('.images-export').onclick = async () => { try { status.textContent = 'Gerando PDF…'; const { imagesToPdf } = await import('./tools/convert/image-to-pdf.js'); const blob = await imagesToPdf(files, imagesPanel.querySelector('.images-size').value); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pdf-toolbox-imagens.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); status.textContent = 'PDF criado e baixado.' } catch (e) { status.textContent = e.message || 'Não foi possível criar o PDF.' } };
  }
  imagesPanel.scrollIntoView({ behavior: 'smooth' });
}

function openOrganizerTool() {
  if (!organizePanel) {
    organizePanel = document.createElement('section'); organizePanel.className = 'merge-panel organize-panel';
    organizePanel.innerHTML = '<h3>Organizar páginas</h3><p>Reordene com as setas, gire ou exclua páginas antes de exportar.</p><input class="organize-file" type="file" accept="application/pdf,.pdf"><button class="tool-launch organize-load" type="button">Carregar páginas</button><div class="organize-status" role="status"></div><div class="organize-grid"></div><button class="tool-launch organize-export" type="button" disabled>Exportar PDF</button>';
    document.querySelector('.tools-section').prepend(organizePanel);
    const input = organizePanel.querySelector('.organize-file'), host = organizePanel.querySelector('.organize-grid'), status = organizePanel.querySelector('.organize-status');
    organizePanel.querySelector('.organize-load').onclick = async () => { const file = input.files[0]; if (!file || !isPdf(file) || file.size > MAX_FILE_SIZE) { status.textContent = 'Selecione um PDF válido de até 50 MB.'; return } status.textContent = 'Carregando miniaturas…'; try { const { mountOrganizer } = await import('./tools/organize/organize.js'); const save = await mountOrganizer(file, host, (blob, name) => { const { downloadBlob } = window.__pdfToolboxDownload || {}; if (downloadBlob) downloadBlob(blob, name); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) } }); organizePanel.querySelector('.organize-export').disabled = false; organizePanel.querySelector('.organize-export').onclick = async () => { try { await save(); status.textContent = 'PDF organizado e baixado.' } catch (e) { status.textContent = e.message } }; status.textContent = 'Páginas carregadas.' } catch (e) { status.textContent = e.message || 'Não foi possível abrir este PDF.' } };
  }
  organizePanel.scrollIntoView({ behavior: 'smooth' });
}

function openSplitTool() {
  if (!splitPanel) {
    splitPanel = document.createElement('section');
    splitPanel.className = 'merge-panel split-panel';
    splitPanel.innerHTML = '<h3>Dividir PDF</h3><p>Escolha páginas ou intervalos (por exemplo: 1-3,5). O processamento acontece neste navegador.</p><input class="split-file" type="file" accept="application/pdf,.pdf"><label class="split-selection-label">Páginas <input class="split-selection" type="text" placeholder="1-3,5" inputmode="numeric"></label><label class="split-check"><input class="split-individual" type="checkbox"> Baixar cada página separadamente em ZIP</label><button type="button" class="tool-launch split-run">Extrair páginas</button><div class="split-status" role="status" aria-live="polite"></div>';
    document.querySelector('.tools-section').prepend(splitPanel);
    const input = splitPanel.querySelector('.split-file');
    const selection = splitPanel.querySelector('.split-selection');
    const status = splitPanel.querySelector('.split-status');
    splitPanel.querySelector('.split-run').addEventListener('click', async () => {
      const file = input.files[0];
      if (!file) { status.textContent = 'Selecione um arquivo PDF.'; return; }
      if (!isPdf(file) || file.size > MAX_FILE_SIZE) { status.textContent = 'Selecione um PDF válido de até 50 MB.'; return; }
      const button = splitPanel.querySelector('.split-run');
      button.disabled = true; status.textContent = 'Processando PDFâ€¦';
      try {
        const { splitPdf } = await import('./tools/split/split.js');
        const result = await splitPdf(file, selection.value, splitPanel.querySelector('.split-individual').checked);
        const { downloadBlob } = await import('./tools/merge/merge.js');
        downloadBlob(result.blob, result.filename);
        status.textContent = `Arquivo pronto: ${result.filename}`;
      } catch (error) { status.textContent = error.message || 'Não foi possível dividir este PDF.'; }
      finally { button.disabled = false; }
    });
  }
  splitPanel.scrollIntoView({ behavior: 'smooth' });
}

function runMergeQueue() {
  if (mergeFiles.length < 2) { alert('Adicione pelo menos dois PDFs.'); return; }
  (async () => { try { const { mergePdfs, downloadBlob } = await import('./tools/merge/merge.js'); const blob = await mergePdfs(mergeFiles); downloadBlob(blob, 'pdf-toolbox-unido.pdf'); } catch (error) { console.error(error); alert('Não foi possível unir os PDFs selecionados.'); } })();
}

function setCategory(category) {
  activeCategory = category;
  categoryFilters.querySelectorAll('.category-chip').forEach((button) => {
    const selected = button.dataset.category === category;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  renderTools();
}

function showFileFeedback(message) {
  const item = document.createElement('p');
  item.className = 'feedback-message';
  item.textContent = message;
  fileFeedback.append(item);
}

async function openPdf(file) {
  try {
    const reader = await import('./tools/reader/reader.js');
    await reader.openReader(file);
  } catch (error) {
    console.error('O leitor PDF não pôde ser carregado:', error);
    showFileFeedback('Não foi possível carregar o leitor. Verifique a conexão e tente novamente.');
  }
}

function renderSelectedFiles() {
  fileFeedback.replaceChildren();
  selectedFiles.forEach((file, key) => {
    const row = document.createElement('div');
    row.className = 'file-item';
    const badge = document.createElement('span');
    badge.className = 'file-badge';
    badge.textContent = 'PDF';
    const details = document.createElement('span');
    details.className = 'file-item-text';
    const name = document.createElement('span');
    name.className = 'file-name';
    name.textContent = file.name;
    const size = document.createElement('span');
    size.className = 'file-size';
    size.textContent = formatBytes(file.size) + ' · disponível neste dispositivo';
    details.append(name, size);
    const open = document.createElement('button');
    open.className = 'file-open';
    open.type = 'button';
    open.textContent = 'Abrir';
    open.setAttribute('aria-label', 'Abrir ' + file.name + ' no leitor');
    open.addEventListener('click', () => openPdf(file));
    const remove = document.createElement('button');
    remove.className = 'file-remove';
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Remover ' + file.name);
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      selectedFiles.delete(key);
      renderSelectedFiles();
    });
    row.append(badge, details, open, remove);
    fileFeedback.append(row);
  });
}

function addMergeFiles(fileList) {
  for (const file of fileList) {
    if (!isPdf(file) || file.size > MAX_FILE_SIZE) { alert(file.name + ': PDF inválido ou acima de 50 MB.'); continue; }
    if (!mergeFiles.some(item => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) mergeFiles.push(file);
  }
  renderMergeQueue();
}

function renderMergeQueue() {
  if (!mergePanel) return;
  const list = mergePanel.querySelector('.merge-list');
  const status = mergePanel.querySelector('.merge-status');
  list.replaceChildren();
  mergeFiles.forEach((file, index) => {
    const row = document.createElement('div');
    row.className = 'file-item';
    row.draggable = true;
    row.dataset.index = index;
    const text = document.createElement('span');
    text.className = 'file-item-text';
    text.textContent = `${index + 1}. ${file.name} Â· ${formatBytes(file.size)}`;
    const up = document.createElement('button'); up.className = 'file-open'; up.textContent = '↑'; up.disabled = index === 0;
    up.onclick = () => { [mergeFiles[index - 1], mergeFiles[index]] = [mergeFiles[index], mergeFiles[index - 1]]; renderMergeQueue(); };
    const down = document.createElement('button'); down.className = 'file-open'; down.textContent = '↓'; down.disabled = index === mergeFiles.length - 1;
    down.onclick = () => { [mergeFiles[index + 1], mergeFiles[index]] = [mergeFiles[index], mergeFiles[index + 1]]; renderMergeQueue(); };
    const remove = document.createElement('button'); remove.className = 'file-remove'; remove.textContent = '×'; remove.setAttribute('aria-label', `Remover ${file.name}`);
    remove.onclick = () => { mergeFiles.splice(index, 1); renderMergeQueue(); };
    row.addEventListener('dragstart', (event) => event.dataTransfer.setData('text/plain', String(index)));
    row.addEventListener('dragover', (event) => event.preventDefault());
    row.addEventListener('drop', (event) => { event.preventDefault(); const from = Number(event.dataTransfer.getData('text/plain')); const [item] = mergeFiles.splice(from, 1); mergeFiles.splice(index, 0, item); renderMergeQueue(); });
    row.append(text, up, down, remove); list.append(row);
  });
  status.textContent = `${mergeFiles.length} PDF(s) na fila`;
}

async function mergeSelected(fileList) {
  addMergeFiles(fileList);
  return;
  const files = Array.from(fileList).filter((file) => isPdf(file) && file.size <= MAX_FILE_SIZE);
  if (files.length < 2) {
    alert('Selecione pelo menos dois PDFs válidos, com até 50 MB cada.');
    return;
  }
  const order = window.prompt('Ordem dos arquivos (use os números separados por vírgula):\n' +
    files.map((file, index) => (index + 1) + '. ' + file.name).join('\n'),
    files.map((_, index) => index + 1).join(','));
  if (order === null) return;
  const indexes = order.split(',').map((value) => Number(value.trim()) - 1);
  if (indexes.length !== files.length || new Set(indexes).size !== files.length ||
    indexes.some((index) => index < 0 || index >= files.length)) {
    alert('Informe cada número uma vez, sem deixar nenhum arquivo de fora.');
    return;
  }
  const sorted = indexes.map((index) => files[index]);
  try {
    const { mergePdfs, downloadBlob } = await import('./tools/merge/merge.js');
    const blob = await mergePdfs(sorted);
    downloadBlob(blob, 'pdf-toolbox-unido.pdf');
  } catch (error) {
    console.error(error);
    alert('Não foi possível unir os PDFs. Confira se os arquivos abrem e tente novamente.');
  }
}

function addFiles(fileList, shouldOpen = false) {
  const errors = [];
  const accepted = [];
  Array.from(fileList).forEach((file) => {
    if (!isPdf(file)) {
      errors.push(file.name + ': selecione um arquivo PDF.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      errors.push(file.name + ': o limite é 50 MB por arquivo.');
      return;
    }
    const key = file.name + ':' + file.size + ':' + file.lastModified;
    selectedFiles.set(key, file);
    accepted.push(file);
  });
  renderSelectedFiles();
  if (errors.length) showFileFeedback(errors.join(' '));
  fileInput.value = '';
  if (shouldOpen && accepted.length) openPdf(accepted[0]);
}

search.addEventListener('input', renderTools);
categoryFilters.addEventListener('click', (event) => {
  const button = event.target.closest('[data-category]');
  if (button) setCategory(button.dataset.category);
});
fileInput.addEventListener('change', () => {
  if (mergePickerPending) {
    mergePickerPending = false;
    mergeSelected(fileInput.files);
    fileInput.value = '';
    return;
  }
  const openFirst = readerPickerPending;
  readerPickerPending = false;
  addFiles(fileInput.files, openFirst);
});
fileInput.addEventListener('cancel', () => {
  readerPickerPending = false;
});
dropzone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    fileInput.click();
  }
});
['dragenter', 'dragover'].forEach((name) => dropzone.addEventListener(name, (event) => {
  event.preventDefault();
  dropzone.classList.add('is-dragging');
}));
['dragleave', 'drop'].forEach((name) => dropzone.addEventListener(name, (event) => {
  event.preventDefault();
  dropzone.classList.remove('is-dragging');
}));
dropzone.addEventListener('drop', (event) => addFiles(event.dataTransfer.files));

document.addEventListener('keydown', (event) => {
  if (document.body.classList.contains('reader-open')) return;
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    search.focus();
  }
  if (event.key === 'Escape' && document.activeElement === search) {
    search.value = '';
    renderTools();
    search.blur();
  }
});

function openToolById(toolId) {
  const tool = tools.find((item) => item.id === toolId);
  if (!tool || !tool.available) return;
  const card = grid.querySelector('[data-tool-id="' + tool.id + '"]');
  const launch = card?.querySelector('.tool-launch:not(:disabled)');
  if (!launch) return;
  if (tool.action === 'reader') {
    // O seletor de arquivos exige um clique real do usuário.
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    launch.focus({ preventScroll: true });
  } else {
    launch.click();
  }
  document.title = tool.name + ' — PDF Toolbox';
  const description = document.querySelector('meta[name="description"]');
  if (description) {
    description.setAttribute(
      'content',
      tool.description + ' Ferramenta gratuita do PDF Toolbox, com processamento local no navegador.'
    );
  }
}

function updateBackToTop() {
  backToTop.classList.toggle('is-visible', window.scrollY > 400);
}

window.addEventListener('scroll', updateBackToTop, { passive: true });
backToTop.addEventListener('click', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
});
updateBackToTop();

renderCategoryFilters();
renderTools();

const initialToolId = new URLSearchParams(window.location.search).get('tool');
if (initialToolId) openToolById(initialToolId);

// Arquivos enviados pelo Android (TWA) ou pelo PWA instalado entram pelo
// Launch Queue e seguem para o mesmo leitor usado pelo seletor de arquivos.
initializeFileHandler({
  openPdf,
  addFiles: (files) => addFiles(files, false),
  report: showFileFeedback
});
