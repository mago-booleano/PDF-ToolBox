import * as pdfjsLib from 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.mjs';
import { formatBytes } from '../../utils.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.mjs';

const view = document.querySelector('#reader-view');
const home = document.querySelector('main');
const footer = document.querySelector('.footer');
const pageCanvas = document.querySelector('#reader-canvas');
const pageWrap = document.querySelector('#reader-page-wrap');
const pageInput = document.querySelector('#reader-page-current');
const pageTotal = document.querySelector('#reader-page-total');
const zoomLabel = document.querySelector('#reader-zoom-label');
const status = document.querySelector('#reader-status');
const scrollArea = document.querySelector('#reader-scroll');
const sidebar = document.querySelector('#reader-sidebar');
const thumbs = document.querySelector('#reader-thumbnails');
const searchPopover = document.querySelector('#reader-search-popover');
const searchInput = document.querySelector('#reader-search-input');
const searchCount = document.querySelector('#reader-search-count');
const highlights = document.querySelector('#reader-search-highlights');

let pdfDocument = null;
let loadingTask = null;
let currentFile = null;
let currentPage = 1;
let scale = 1;
let rotation = 0;
let fitMode = 'width';
let renderTask = null;
let renderRequestId = 0;
let searchRun = 0;
let searchHits = [];
let activeHit = -1;
let hitsByPage = new Map();
let resizeTimer = 0;
let thumbnailRun = 0;
let openRequestId = 0;
let thumbnailObserver = null;
let thumbnailsDocument = null;
let indexedQuery = '';
let pinchGesture = null;

function setStatus(message, kind = '') {
  status.textContent = message;
  status.className = 'reader-status' + (kind ? ' ' + kind : '');
}

function showReaderShell() {
  home.hidden = true;
  footer.hidden = true;
  view.hidden = false;
  document.body.classList.add('reader-open');
  document.title = (currentFile ? currentFile.name + ' — ' : '') + 'Leitor PDF | PDF Toolbox';
}

function showHomeShell() {
  view.hidden = true;
  home.hidden = false;
  footer.hidden = false;
  document.body.classList.remove('reader-open');
  document.title = 'PDF Toolbox — Ferramentas para PDF';
}

function getPageScale(page) {
  const viewport = page.getViewport({ scale: 1, rotation });
  if (fitMode === 'manual') return scale;
  const width = Math.max(240, scrollArea.offsetWidth - 64);
  const height = Math.max(240, scrollArea.offsetHeight - 44);
  if (fitMode === 'page') return Math.min(width / viewport.width, height / viewport.height);
  return width / viewport.width;
}

function captureScrollAnchor(clientX, clientY) {
  const pageRect = pageCanvas.getBoundingClientRect();
  const scrollRect = scrollArea.getBoundingClientRect();
  if (!pageRect.width || !pageRect.height) return null;
  const x = clientX ?? scrollRect.left + scrollArea.clientLeft + scrollArea.clientWidth / 2;
  const y = clientY ?? scrollRect.top + scrollArea.clientTop + scrollArea.clientHeight / 2;
  return {
    pageX: Math.max(0, Math.min(1, (x - pageRect.left) / pageRect.width)),
    pageY: Math.max(0, Math.min(1, (y - pageRect.top) / pageRect.height)),
    screenX: x - scrollRect.left - scrollArea.clientLeft,
    screenY: y - scrollRect.top - scrollArea.clientTop
  };
}

function restoreScrollAnchor(anchor) {
  if (!anchor) return;
  const pageRect = pageCanvas.getBoundingClientRect();
  const scrollRect = scrollArea.getBoundingClientRect();
  scrollArea.scrollLeft = Math.max(0,
    scrollArea.scrollLeft + pageRect.left - scrollRect.left - scrollArea.clientLeft +
    anchor.pageX * pageRect.width - anchor.screenX);
  scrollArea.scrollTop = Math.max(0,
    scrollArea.scrollTop + pageRect.top - scrollRect.top - scrollArea.clientTop +
    anchor.pageY * pageRect.height - anchor.screenY);
}

function updateControls() {
  pageInput.value = String(currentPage);
  pageTotal.textContent = pdfDocument ? String(pdfDocument.numPages) : '—';
  zoomLabel.textContent = Math.round(scale * 100) + '%';
  document.querySelector('#reader-prev').disabled = currentPage <= 1;
  document.querySelector('#reader-next').disabled = !pdfDocument || currentPage >= pdfDocument.numPages;
}

async function renderCurrentPage({ anchor = null, resetScroll = false } = {}) {
  if (!pdfDocument) return;
  const requestId = ++renderRequestId;
  if (renderTask) {
    const previousTask = renderTask;
    previousTask.cancel();
    try { await previousTask.promise; } catch {}
    if (renderTask === previousTask) renderTask = null;
  }
  if (requestId !== renderRequestId || !pdfDocument) return;
  const documentForRender = pdfDocument;
  const pageNumber = currentPage;
  const page = await documentForRender.getPage(pageNumber);
  if (requestId !== renderRequestId || documentForRender !== pdfDocument || pageNumber !== currentPage) return;
  scale = Math.min(getPageScale(page), 4);
  const viewport = page.getViewport({ scale, rotation });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2.5);
  const maxPixels = 16_000_000;
  const maxDimension = 8192;
  const ratioLimit = Math.sqrt(maxPixels / (viewport.width * viewport.height));
  const dimensionLimit = maxDimension / Math.max(viewport.width, viewport.height);
  const outputScale = Math.min(pixelRatio, ratioLimit, dimensionLimit);
  const context = pageCanvas.getContext('2d', { alpha: false });
  pageCanvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
  pageCanvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
  pageCanvas.style.width = Math.floor(viewport.width) + 'px';
  pageCanvas.style.height = Math.floor(viewport.height) + 'px';
  pageWrap.style.width = Math.floor(viewport.width) + 'px';
  pageWrap.style.height = Math.floor(viewport.height) + 'px';
  highlights.replaceChildren();
  const task = page.render({
    canvasContext: context,
    viewport,
    transform: outputScale === 1 ? null : [outputScale, 0, 0, outputScale, 0, 0],
    background: '#ffffff'
  });
  renderTask = task;
  try {
    await task.promise;
  } catch (error) {
    if (error?.name !== 'RenderingCancelledException') throw error;
  } finally {
    if (renderTask === task) renderTask = null;
  }
  if (requestId !== renderRequestId || documentForRender !== pdfDocument || pageNumber !== currentPage) return;
  pageWrap.style.transform = '';
  pageWrap.style.transformOrigin = '';
  pageWrap.style.willChange = '';
  if (resetScroll) {
    scrollArea.scrollTop = 0;
    scrollArea.scrollLeft = 0;
  } else {
    restoreScrollAnchor(anchor);
  }
  drawHighlights(pageNumber, viewport);
  updateControls();
  pageCanvas.setAttribute('aria-label', 'Página ' + pageNumber + ' de ' + documentForRender.numPages);
  renderThumbnails();
}

function drawHighlights(pageNumber, viewport) {
  highlights.replaceChildren();
  const hits = hitsByPage.get(pageNumber) || [];
  hits.forEach((hit) => {
    const box = document.createElement('span');
    const [x1, y1, x2, y2] = hit.rect;
    const corners = [
      viewport.convertToViewportPoint(x1, y1),
      viewport.convertToViewportPoint(x1, y2),
      viewport.convertToViewportPoint(x2, y1),
      viewport.convertToViewportPoint(x2, y2)
    ];
    const left = Math.min(...corners.map((point) => point[0]));
    const top = Math.min(...corners.map((point) => point[1]));
    const right = Math.max(...corners.map((point) => point[0]));
    const bottom = Math.max(...corners.map((point) => point[1]));
    box.className = 'reader-search-highlight' + (searchHits[activeHit] === hit.parentHit ? ' is-current' : '');
    box.style.left = left + 'px';
    box.style.top = top + 'px';
    box.style.width = Math.max(2, right - left) + 'px';
    box.style.height = Math.max(4, bottom - top) + 'px';
    highlights.append(box);
  });
}

function updateThumbnailSelection(scrollToPage = false) {
  thumbs.querySelector('.reader-thumbnail.is-active')?.classList.remove('is-active');
  const active = thumbs.querySelector('[data-page="' + currentPage + '"]');
  if (!active) return;
  active.classList.add('is-active');
  active.setAttribute('aria-current', 'page');
  if (scrollToPage) active.scrollIntoView({ block: 'nearest' });
}

async function paintThumbnail(button, pageNumber, documentForThumbs, run) {
  if (!button.isConnected || button.dataset.inView !== 'true' || button.dataset.painting === 'true') return;
  if (button.querySelector('canvas').width > 1) return;
  button.dataset.painting = 'true';
  const token = (Number(button.dataset.paintToken) || 0) + 1;
  button.dataset.paintToken = String(token);
  const canvas = button.querySelector('canvas');
  try {
    const page = await documentForThumbs.getPage(pageNumber);
    if (run !== thumbnailRun || documentForThumbs !== pdfDocument ||
        button.dataset.inView !== 'true' || Number(button.dataset.paintToken) !== token) return;
    const viewportAtOne = page.getViewport({ scale: 1, rotation });
    const thumbScale = Math.min(116 / viewportAtOne.width, 140 / viewportAtOne.height);
    const viewport = page.getViewport({ scale: thumbScale, rotation });
    const ratio = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.ceil(viewport.width * ratio);
    canvas.height = Math.ceil(viewport.height * ratio);
    canvas.style.width = Math.ceil(viewport.width) + 'px';
    canvas.style.height = Math.ceil(viewport.height) + 'px';
    const task = page.render({
      canvasContext: canvas.getContext('2d', { alpha: false }),
      viewport,
      transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0],
      background: '#fff'
    });
    button.renderTask = task;
    try {
      await task.promise;
    } finally {
      if (button.renderTask === task) button.renderTask = null;
    }
  } catch (error) {
    if (error?.name !== 'RenderingCancelledException') console.warn('Miniatura indisponível:', error);
    canvas.width = 0;
    canvas.height = 0;
  } finally {
    if (Number(button.dataset.paintToken) === token) delete button.dataset.painting;
  }
}

function clearThumbnail(button) {
  button.dataset.inView = 'false';
  button.dataset.paintToken = String((Number(button.dataset.paintToken) || 0) + 1);
  const canvas = button.querySelector('canvas');
  const task = button.renderTask;
  if (!task) {
    delete button.dataset.painting;
    canvas.width = 0;
    canvas.height = 0;
    return;
  }
  task.cancel();
  task.promise.catch(() => {}).finally(() => {
    button.renderTask = null;
    delete button.dataset.painting;
    canvas.width = 0;
    canvas.height = 0;
    if (button.dataset.inView === 'true' && pdfDocument) {
      paintThumbnail(button, Number(button.dataset.page), pdfDocument, thumbnailRun);
    }
  });
}

function renderThumbnails(force = false) {
  if (!pdfDocument || sidebar.hidden) return;
  const documentForThumbs = pdfDocument;
  if (thumbnailsDocument === documentForThumbs && !force) {
    updateThumbnailSelection(true);
    return;
  }
  thumbnailRun += 1;
  const run = thumbnailRun;
  thumbnailObserver?.disconnect();
  thumbs.querySelectorAll('.reader-thumbnail').forEach(clearThumbnail);
  thumbnailsDocument = documentForThumbs;
  thumbs.replaceChildren();
  document.querySelector('#thumbnail-count').textContent = pdfDocument.numPages + ' páginas';
  for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'reader-thumbnail';
    button.dataset.page = String(pageNumber);
    button.setAttribute('aria-label', 'Ir para a página ' + pageNumber);
    button.setAttribute('aria-current', pageNumber === currentPage ? 'page' : 'false');
    button.dataset.inView = 'false';
    button.addEventListener('click', () => goToPage(pageNumber));
    const canvas = document.createElement('canvas');
    canvas.width = 0;
    canvas.height = 0;
    const label = document.createElement('span');
    label.textContent = String(pageNumber);
    button.append(canvas, label);
    thumbs.append(button);
  }
  if ('IntersectionObserver' in window) {
    thumbnailObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const button = entry.target;
        const pageNumber = Number(button.dataset.page);
        if (entry.isIntersecting) {
          button.dataset.inView = 'true';
          paintThumbnail(button, pageNumber, documentForThumbs, run);
        } else {
          clearThumbnail(button);
        }
      });
    }, { root: sidebar, rootMargin: '180px 0px', threshold: 0.01 });
    thumbs.querySelectorAll('.reader-thumbnail').forEach((button) => thumbnailObserver.observe(button));
  }
  updateThumbnailSelection(true);
}

async function goToPage(pageNumber) {
  if (!pdfDocument) return;
  const nextPage = Math.max(1, Math.min(pdfDocument.numPages, Math.floor(Number(pageNumber) || 1)));
  if (nextPage === currentPage) {
    pageInput.value = String(currentPage);
    return;
  }
  currentPage = nextPage;
  updateControls();
  try {
    await renderCurrentPage({ resetScroll: true });
  } catch (error) {
    setStatus('Não foi possível renderizar esta página. Tente novamente.', 'is-error');
    console.error(error);
  }
}

function changeZoom(delta) {
  fitMode = 'manual';
  scale = Math.max(.35, Math.min(4, scale * (1 + delta)));
  renderCurrentPage({ anchor: captureScrollAnchor() }).catch((error) => {
    setStatus('Falha ao atualizar o zoom.', 'is-error');
    console.error(error);
  });
}

function setFit(mode) {
  fitMode = mode;
  renderCurrentPage({ anchor: captureScrollAnchor() }).catch((error) => {
    setStatus('Falha ao ajustar a página.', 'is-error');
    console.error(error);
  });
}

function resetZoom() {
  fitMode = 'manual';
  scale = 1;
  renderCurrentPage({ anchor: captureScrollAnchor() }).catch((error) => {
    setStatus('Falha ao restaurar o zoom padrão.', 'is-error');
    console.error(error);
  });
}

function touchDistance(touches) {
  return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
}

function touchCenter(touches) {
  return {
    x: (touches[0].clientX + touches[1].clientX) / 2,
    y: (touches[0].clientY + touches[1].clientY) / 2
  };
}

function startPinch(event) {
  if (event.touches.length < 2 || !pdfDocument) return;
  event.preventDefault();
  const center = touchCenter(event.touches);
  const anchor = captureScrollAnchor(center.x, center.y);
  if (!anchor) return;
  pinchGesture = {
    anchor,
    center,
    distance: touchDistance(event.touches),
    scale,
    nextScale: scale
  };
  pageWrap.style.transformOrigin =
    (anchor.pageX * pageCanvas.clientWidth) + 'px ' +
    (anchor.pageY * pageCanvas.clientHeight) + 'px';
  pageWrap.style.willChange = 'transform';
}

function movePinch(event) {
  if (!pinchGesture || event.touches.length < 2) return;
  event.preventDefault();
  const center = touchCenter(event.touches);
  const factor = touchDistance(event.touches) / Math.max(1, pinchGesture.distance);
  pinchGesture.nextScale = Math.max(.35, Math.min(4, pinchGesture.scale * factor));
  pinchGesture.currentCenter = center;
  const previewScale = pinchGesture.nextScale / pinchGesture.scale;
  pageWrap.style.transform =
    'translate3d(' + (center.x - pinchGesture.center.x) + 'px, ' +
    (center.y - pinchGesture.center.y) + 'px, 0) scale(' + previewScale + ')';
  zoomLabel.textContent = Math.round(pinchGesture.nextScale * 100) + '%';
}

function finishPinch() {
  if (!pinchGesture) return;
  const gesture = pinchGesture;
  pinchGesture = null;
  const scrollRect = scrollArea.getBoundingClientRect();
  const center = gesture.currentCenter || gesture.center;
  gesture.anchor.screenX = center.x - scrollRect.left - scrollArea.clientLeft;
  gesture.anchor.screenY = center.y - scrollRect.top - scrollArea.clientTop;
  fitMode = 'manual';
  scale = gesture.nextScale;
  updateControls();
  renderCurrentPage({ anchor: gesture.anchor }).catch((error) => {
    pageWrap.style.transform = '';
    pageWrap.style.transformOrigin = '';
    pageWrap.style.willChange = '';
    setStatus('Falha ao atualizar o zoom.', 'is-error');
    console.error(error);
  });
}

function makeRect(item) {
  const matrix = item.transform;
  const x = matrix[4];
  const y = matrix[5];
  const height = item.height || Math.hypot(matrix[2], matrix[3]);
  return [x, y - height, x + item.width, y];
}

async function searchDocument() {
  const query = searchInput.value.trim().toLocaleLowerCase('pt-BR');
  const run = ++searchRun;
  indexedQuery = query;
  searchHits = [];
  activeHit = -1;
  hitsByPage = new Map();
  highlights.replaceChildren();
  if (!query) {
    searchCount.textContent = 'Digite para pesquisar';
    setStatus('');
    return;
  }
  setStatus('Pesquisando texto no documento…');
  searchCount.textContent = 'Pesquisando…';
  try {
    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      if (run !== searchRun) return;
      const page = await pdfDocument.getPage(pageNumber);
      const content = await page.getTextContent();
      let combined = '';
      const positions = [];
      content.items.forEach((item) => {
        if (!item.str) return;
        const start = combined.length;
        combined += item.str;
        positions.push({ start, end: combined.length, rect: makeRect(item) });
        combined += item.hasEOL ? '\n' : ' ';
      });
      const normalizedText = combined.toLocaleLowerCase('pt-BR');
      let offset = 0;
      while ((offset = normalizedText.indexOf(query, offset)) !== -1) {
        const end = offset + query.length;
        const rects = positions.filter((part) => part.end > offset && part.start < end).map((part) => part.rect);
        const hit = { page: pageNumber, rects };
        searchHits.push(hit);
        if (!hitsByPage.has(pageNumber)) hitsByPage.set(pageNumber, []);
        rects.forEach((rect) => hitsByPage.get(pageNumber).push({ rect, parentHit: hit }));
        offset = Math.max(end, offset + 1);
      }
      if (pageNumber % 12 === 0 || pageNumber === pdfDocument.numPages) {
        setStatus('Pesquisando… página ' + pageNumber + ' de ' + pdfDocument.numPages);
      }
    }
    if (run !== searchRun) return;
    if (searchHits.length) {
      activeHit = 0;
      searchCount.textContent = '1 de ' + searchHits.length;
      if (searchHits[0].page !== currentPage) {
        await goToPage(searchHits[0].page);
      } else {
        const page = await pdfDocument.getPage(currentPage);
        drawHighlights(currentPage, page.getViewport({ scale, rotation }));
      }
      setStatus(searchHits.length + (searchHits.length === 1 ? ' ocorrência encontrada.' : ' ocorrências encontradas.'));
    } else {
      searchCount.textContent = '0 resultados';
      setStatus('Nenhum resultado encontrado. PDFs digitalizados podem precisar de OCR.', 'is-muted');
    }
  } catch (error) {
    setStatus('Não foi possível pesquisar este documento.', 'is-error');
    searchCount.textContent = 'Busca indisponível';
    console.error(error);
  }
}

function moveSearchHit(direction) {
  if (!searchHits.length) return;
  activeHit = (activeHit + direction + searchHits.length) % searchHits.length;
  const hit = searchHits[activeHit];
  searchCount.textContent = (activeHit + 1) + ' de ' + searchHits.length;
  if (hit.page !== currentPage) {
    goToPage(hit.page);
  } else if (pdfDocument) {
    pdfDocument.getPage(currentPage).then((page) => {
      drawHighlights(currentPage, page.getViewport({ scale, rotation }));
    });
  }
}

function downloadOriginal() {
  if (!currentFile) return;
  const url = URL.createObjectURL(currentFile);
  const link = document.createElement('a');
  link.href = url;
  link.download = currentFile.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyCurrentPageText() {
  if (!pdfDocument) return;
  try {
    const page = await pdfDocument.getPage(currentPage);
    const content = await page.getTextContent();
    const text = content.items
      .filter((item) => typeof item.str === 'string')
      .map((item) => item.str + (item.hasEOL ? '\n' : ' '))
      .join('')
      .trim();

    if (!text) {
      setStatus('Esta página não contém texto copiável. PDFs digitalizados podem precisar de OCR.', 'is-muted');
      return;
    }

    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {}
    }
    if (!copied) {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.append(field);
      field.select();
      copied = document.execCommand('copy');
      field.remove();
    }

    setStatus(copied ? 'Texto da página copiado.' : 'Não foi possível acessar a área de transferência.', copied ? '' : 'is-error');
  } catch (error) {
    console.error(error);
    setStatus('Não foi possível extrair o texto desta página.', 'is-error');
  }
}

function printOriginal() {
  if (!currentFile) return;
  const url = URL.createObjectURL(currentFile);
  const printFrame = document.createElement('iframe');
  printFrame.title = 'Documento PDF para impressão';
  printFrame.className = 'print-frame';
  printFrame.onload = () => {
    setTimeout(() => {
      try {
        printFrame.contentWindow.focus();
        printFrame.contentWindow.print();
      } catch (error) {
        window.open(url, '_blank', 'noopener');
        setStatus('O documento foi aberto em outra aba para impressão.', 'is-muted');
      }
      setTimeout(() => {
        printFrame.remove();
        URL.revokeObjectURL(url);
      }, 60_000);
    }, 500);
  };
  printFrame.src = url;
  document.body.append(printFrame);
}

export async function openReader(file) {
  if (!file) return;
  const openId = ++openRequestId;
  if (loadingTask) {
    try { await loadingTask.destroy(); } catch {}
  }
  thumbnailObserver?.disconnect();
  thumbs.querySelectorAll('.reader-thumbnail').forEach(clearThumbnail);
  thumbnailsDocument = null;
  currentFile = file;
  pdfDocument = null;
  currentPage = 1;
  scale = 1;
  rotation = 0;
  fitMode = 'width';
  sidebar.hidden = window.matchMedia('(max-width: 620px)').matches;
  pinchGesture = null;
  pageWrap.style.transform = '';
  pageWrap.style.transformOrigin = '';
  pageWrap.style.willChange = '';
  searchRun += 1;
  thumbnailRun += 1;
  renderRequestId += 1;
  indexedQuery = '';
  searchHits = [];
  activeHit = -1;
  hitsByPage = new Map();
  showReaderShell();
  document.querySelector('#reader-file-name').textContent = file.name;
  document.querySelector('#reader-file-size').textContent = formatBytes(file.size) + ' · processado no dispositivo';
  searchInput.value = '';
  searchPopover.hidden = true;
  setStatus('Abrindo PDF…');
  thumbs.replaceChildren();
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (openId !== openRequestId) return;
    const task = pdfjsLib.getDocument({ data: bytes, useSystemFonts: true });
    loadingTask = task;
    let passwordCancelled = false;
    task.onPassword = (updatePassword, reason) => {
      const label = reason === 2
        ? 'Senha incorreta. Tente novamente:'
        : 'Este documento está protegido. Digite a senha:';
      const password = window.prompt(label, '');
      if (password === null) {
        passwordCancelled = true;
        task.destroy();
        setStatus('A abertura do documento foi cancelada.', 'is-muted');
        return;
      }
      updatePassword(password);
    };
    pdfDocument = await task.promise;
    if (openId !== openRequestId) return;
    pageTotal.textContent = String(pdfDocument.numPages);
    document.querySelector('#thumbnail-count').textContent = pdfDocument.numPages + ' páginas';
    setStatus(pdfDocument.numPages + (pdfDocument.numPages === 1 ? ' página carregada.' : ' páginas carregadas.'));
    await renderCurrentPage({ resetScroll: true });
  } catch (error) {
    if (openId !== openRequestId) return;
    console.error(error);
    if (passwordCancelled) {
      setStatus('A abertura do documento foi cancelada.', 'is-muted');
      return;
    }
    if (error?.name === 'PasswordException') {
      setStatus('Senha necessária ou incorreta. Tente abrir o documento novamente.', 'is-error');
    } else if (error?.name === 'InvalidPDFException' || error?.name === 'FormatError') {
      setStatus('Este arquivo não parece ser um PDF válido ou está danificado.', 'is-error');
    } else {
      setStatus('Não foi possível abrir este PDF. Confira o arquivo e tente novamente.', 'is-error');
    }
    pageTotal.textContent = '—';
    thumbs.replaceChildren();
  }
}

export async function closeReader() {
  openRequestId += 1;
  searchRun += 1;
  thumbnailRun += 1;
  renderRequestId += 1;
  if (renderTask) {
    renderTask.cancel();
    renderTask = null;
  }
  thumbnailObserver?.disconnect();
  thumbs.querySelectorAll('.reader-thumbnail').forEach(clearThumbnail);
  thumbnailsDocument = null;
  const task = loadingTask;
  loadingTask = null;
  pdfDocument = null;
  currentFile = null;
  pinchGesture = null;
  pageWrap.style.transform = '';
  pageWrap.style.transformOrigin = '';
  pageWrap.style.willChange = '';
  if (task) {
    try { await task.destroy(); } catch {}
  }
  pageCanvas.width = 0;
  pageCanvas.height = 0;
  thumbs.replaceChildren();
  if (document.fullscreenElement) {
    try { await document.exitFullscreen(); } catch {}
  }
  showHomeShell();
}

document.querySelector('#reader-back').addEventListener('click', closeReader);
document.querySelector('#reader-prev').addEventListener('click', () => goToPage(currentPage - 1));
document.querySelector('#reader-next').addEventListener('click', () => goToPage(currentPage + 1));
pageInput.addEventListener('change', () => goToPage(pageInput.value));
pageInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') goToPage(pageInput.value);
});
document.querySelector('#reader-zoom-out').addEventListener('click', () => changeZoom(-.15));
document.querySelector('#reader-zoom-in').addEventListener('click', () => changeZoom(.15));
document.querySelector('#reader-zoom-reset').addEventListener('click', resetZoom);
document.querySelector('#reader-fit-width').addEventListener('click', () => setFit('width'));
document.querySelector('#reader-fit-page').addEventListener('click', () => setFit('page'));
scrollArea.addEventListener('touchstart', startPinch, { passive: false });
scrollArea.addEventListener('touchmove', movePinch, { passive: false });
scrollArea.addEventListener('touchend', (event) => {
  if (pinchGesture && event.touches.length < 2) finishPinch();
}, { passive: false });
scrollArea.addEventListener('touchcancel', finishPinch, { passive: false });
document.querySelector('#reader-rotate').addEventListener('click', () => {
  rotation = (rotation + 90) % 360;
  thumbnailsDocument = null;
  renderCurrentPage({ anchor: captureScrollAnchor() }).catch((error) => setStatus('Não foi possível girar a página.', 'is-error'));
});
document.querySelector('#reader-sidebar-toggle').addEventListener('click', () => {
  sidebar.hidden = !sidebar.hidden;
  renderCurrentPage();
});
document.querySelector('#reader-sidebar-close').addEventListener('click', () => {
  sidebar.hidden = true;
  renderCurrentPage();
});
document.querySelector('#reader-search-toggle').addEventListener('click', () => {
  searchPopover.hidden = !searchPopover.hidden;
  if (!searchPopover.hidden) searchInput.focus();
});
document.querySelector('#reader-search-close').addEventListener('click', () => {
  searchPopover.hidden = true;
  searchInput.value = '';
  searchRun += 1;
  indexedQuery = '';
  searchHits = [];
  hitsByPage = new Map();
  highlights.replaceChildren();
  setStatus('');
});
let searchTimer = 0;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(searchDocument, 350);
});
searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    clearTimeout(searchTimer);
    const query = searchInput.value.trim().toLocaleLowerCase('pt-BR');
    if (query !== indexedQuery) searchDocument();
    else if (event.shiftKey) moveSearchHit(-1);
    else if (searchHits.length) moveSearchHit(1);
    else searchDocument();
  }
});
document.querySelector('#reader-search-prev').addEventListener('click', () => moveSearchHit(-1));
document.querySelector('#reader-search-next').addEventListener('click', () => moveSearchHit(1));
document.querySelector('#reader-copy-page').addEventListener('click', copyCurrentPageText);
document.querySelector('#reader-download').addEventListener('click', downloadOriginal);
document.querySelector('#reader-print').addEventListener('click', printOriginal);
document.querySelector('#reader-theme').addEventListener('click', (event) => {
  const light = view.classList.toggle('reader-light');
  event.currentTarget.setAttribute('aria-pressed', String(light));
});
document.querySelector('#reader-fullscreen').addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) await view.requestFullscreen();
    else await document.exitFullscreen();
  } catch {
    setStatus('A tela cheia não está disponível neste navegador.', 'is-muted');
  }
});

window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (pdfDocument && fitMode !== 'manual') renderCurrentPage();
  }, 180);
});

document.addEventListener('keydown', (event) => {
  if (view.hidden) return;
  const activeTag = document.activeElement?.tagName;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) {
    if (event.key === 'Escape' && document.activeElement === searchInput) searchPopover.hidden = true;
    return;
  }
  if (event.key === 'ArrowLeft' || event.key === 'PageUp') goToPage(currentPage - 1);
  if (event.key === 'ArrowRight' || event.key === 'PageDown') goToPage(currentPage + 1);
  if (event.key === '+' || event.key === '=') changeZoom(.15);
  if (event.key === '-') changeZoom(-.15);
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault();
    searchPopover.hidden = false;
    searchInput.focus();
  }
  if (event.key === 'Escape' && !searchPopover.hidden) searchPopover.hidden = true;
});
