const icons = {
  book: '<path d="M5 4.8A2.8 2.8 0 0 1 7.8 2H20v16H7.8A2.8 2.8 0 0 0 5 20.8z"/><path d="M5 5v16m3-16h8"/>',
  merge: '<path d="M7 4H4v3m13-3h3v3M4 17v3h3m13-3v3h-3"/><path d="M7 12h10m-4-4 4 4-4 4"/>',
  split: '<path d="M4 5h5a4 4 0 0 1 4 4v6a4 4 0 0 0 4 4h3"/><path d="m16 15 4 4-4 4M4 19h5"/>',
  compress: '<path d="M8 3H4v4m12-4h4v4M4 17v4h4m12-4v4h-4"/><path d="M9 9 4 4m11 5 5-5M9 15l-5 5m11-5 5 5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  pages: '<path d="M7 3h10l4 4v14H7z"/><path d="M17 3v5h4M3 7v14h4m4-9h7m-7 4h7"/>',
  stamp: '<path d="M12 3a3 3 0 0 0-3 3c0 2 1.4 3 1.4 5H8a2 2 0 0 0-2 2v2h12v-2a2 2 0 0 0-2-2h-2.4C13.6 9 15 8 15 6a3 3 0 0 0-3-3Z"/><path d="M5 18h14v3H5z"/>',
  pen: '<path d="m4 16.5 10.8-10.8a2.1 2.1 0 0 1 3 3L7 19.5 3 21z"/><path d="m13.5 7.5 3 3M3 21c2-.5 2.5-1 3-3"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  unlock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.7-1.5"/>',
  rotate: '<path d="M20 7v5h-5"/><path d="M20 12a8 8 0 1 1-2.3-5.7L20 9"/>',
  file: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8m-8 4h8"/>'
};

const categoryDescriptions = {
  'Leitura e visualização': 'Visualize, navegue e pesquise documentos PDF.',
  'Organização de documentos': 'Organize a ordem e as páginas dos seus PDFs.',
  'Edição de PDF': 'Adicione conteúdo, anotações e ajustes aos documentos.',
  'Conversão de arquivos': 'Converta PDFs e outros formatos de arquivo.',
  'Compressão, otimização e reparação': 'Ajuste o tamanho e a compatibilidade dos PDFs.',
  'Segurança e privacidade': 'Cuide do acesso, das assinaturas e dos dados dos PDFs.',
  'Criação de documentos': 'Crie documentos PDF a partir de conteúdo e modelos.',
  'Formulários, OCR e ferramentas avançadas': 'Preencha, analise e extraia informações de PDFs.',
  'Extras e utilidades': 'Use ferramentas complementares para trabalhar com PDFs.'
};

const catalogGroups = [
  ['Leitura e visualização', 'book', [
    ['Leitor de PDF', 'Alta'],
    ['Zoom de PDF', 'Alta'],
    ['Navegação por páginas', 'Alta'],
    ['Miniaturas de páginas', 'Alta'],
    ['Pesquisa de texto em PDF', 'Alta'],
    ['Tela cheia', 'Alta'],
    ['Rotação de visualização', 'Alta'],
    ['Visualizador com modo escuro', 'Alta'],
    ['Comparador de dois PDFs', 'Média'],
    ['Visualizador de outros arquivos como PDF', 'Média']
  ]],
  ['Organização de documentos', 'pages', [
    ['Unir PDFs', 'Alta'],
    ['Dividir PDF', 'Alta'],
    ['Reorganizar páginas', 'Alta'],
    ['Remover páginas', 'Alta'],
    ['Extrair páginas', 'Alta'],
    ['Girar páginas permanentemente', 'Alta'],
    ['Intercalar páginas de PDFs', 'Alta'],
    ['Montar vários PDFs', 'Média'],
    ['Inverter ordem das páginas', 'Alta'],
    ['Duplicar páginas', 'Alta'],
    ['Dividir por intervalo', 'Alta'],
    ['Dividir páginas pares e ímpares', 'Média'],
    ['Dividir por marcadores', 'Média'],
    ['Cortar páginas ao meio', 'Média'],
    ['Adicionar marcadores', 'Média']
  ]],
  ['Edição de PDF', 'pen', [
    ['Editar texto de PDF', 'Média'],
    ['Adicionar texto', 'Alta'],
    ['Adicionar imagens', 'Alta'],
    ['Desenhar no PDF', 'Alta'],
    ['Adicionar comentários', 'Alta'],
    ['Adicionar notas adesivas', 'Média'],
    ['Destacar texto', 'Alta'],
    ['Sublinhado', 'Alta'],
    ['Riscar texto', 'Alta'],
    ['Adicionar formas', 'Alta'],
    ['Adicionar marca-d’água', 'Alta'],
    ['Adicionar números de página', 'Alta'],
    ['Adicionar carimbo', 'Média'],
    ['Sobrepor PDFs', 'Média'],
    ['Alterar tamanho da página', 'Alta']
  ]],
  ['Conversão de arquivos', 'image', [
    ['Imagens para PDF', 'Alta'],
    ['PDF para JPG', 'Alta'],
    ['PDF para PNG', 'Alta'],
    ['PDF para TXT', 'Alta'],
    ['PDF para Word (DOCX)', 'Média'],
    ['Word para PDF', 'Alta'],
    ['Excel para PDF', 'Média'],
    ['PowerPoint para PDF', 'Média'],
    ['PDF para Excel', 'Média'],
    ['PDF para PowerPoint', 'Média'],
    ['PDF para HTML', 'Média'],
    ['PDF para Markdown', 'Média'],
    ['PDF para SVG', 'Média'],
    ['PDF para TIFF', 'Média'],
    ['HTML ou página web para PDF', 'Alta']
  ]],
  ['Compressão, otimização e reparação', 'compress', [
    ['Comprimir PDF', 'Alta'],
    ['Reduzir resolução de imagens', 'Alta'],
    ['PDF em tons de cinza', 'Alta'],
    ['PDF em preto e branco', 'Média'],
    ['Inverter cores do PDF', 'Média'],
    ['Otimizar PDF para web', 'Média'],
    ['Rasterizar PDF', 'Média'],
    ['Achatar PDF', 'Alta'],
    ['Reparar PDF corrompido', 'Média'],
    ['Converter para PDF/A', 'Média']
  ]],
  ['Segurança e privacidade', 'shield', [
    ['Proteger PDF com senha', 'Alta'],
    ['Desbloquear PDF com senha conhecida', 'Média'],
    ['Assinar PDF', 'Alta'],
    ['Remover metadados', 'Alta'],
    ['Censurar informações definitivamente', 'Média'],
    ['Gerador de senhas', 'Alta'],
    ['Verificar assinaturas', 'Média'],
    ['Verificar alterações no PDF', 'Média'],
    ['Definir permissões de PDF', 'Média'],
    ['Verificar segurança do documento', 'Média']
  ]],
  ['Criação de documentos', 'file', [
    ['Criar PDF em branco', 'Alta'],
    ['Escrever e exportar para PDF', 'Alta'],
    ['Criar PDF a partir de fotos', 'Alta'],
    ['Criar colagem em PDF', 'Média'],
    ['Criar cartão PDF', 'Média'],
    ['Criar currículo PDF', 'Alta'],
    ['Criar carta de apresentação', 'Alta'],
    ['Criar fatura em PDF', 'Média'],
    ['Criar livreto', 'Média'],
    ['Criar pôster a partir de PDF', 'Média']
  ]],
  ['Formulários, OCR e ferramentas avançadas', 'file', [
    ['Preencher formulário PDF', 'Alta'],
    ['Criar formulário preenchível', 'Média'],
    ['Extrair campos de formulário', 'Média'],
    ['OCR de PDF', 'Média'],
    ['OCR para documentos digitalizados', 'Média'],
    ['Extrair texto de PDF', 'Alta'],
    ['Extrair imagens de PDF', 'Alta'],
    ['Copiar texto e tabelas', 'Média'],
    ['Analisar propriedades do PDF', 'Alta'],
    ['Detectar tamanho e orientação de páginas', 'Alta']
  ]],
  ['Extras e utilidades', 'file', [
    ['Gerador de QR Code', 'Alta'],
    ['PDF para QR Code', 'Média'],
    ['Imprimir várias páginas por folha', 'Média'],
    ['Endireitar digitalizações', 'Média'],
    ['PDF para leitura otimizada em celular', 'Alta']
  ]]
];

const firstPhase = new Set([1, 2, 5, 11, 12, 13, 14, 15, 16, 36, 41, 42, 43, 44, 56, 68, 71, 81, 86, 96, 98]);
const serverToolNumbers = new Set([
  9, 10, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 37, 38, 39, 40,
  45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 57, 58, 59, 60, 61, 62, 63, 64, 69, 70, 71, 73, 74, 75,
  65, 72, 76, 77, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 92, 93, 94, 95, 96, 97, 98, 99, 100
]);
const actions = {
  1: 'reader', 2: 'reader', 3: 'reader', 4: 'reader', 5: 'reader', 6: 'reader', 7: 'reader', 8: 'reader',
  11: 'merge', 12: 'split', 13: 'organize', 14: 'organize', 15: 'split', 16: 'rotate',
  36: 'watermark', 41: 'images-pdf', 42: 'pdf-images', 43: 'pdf-images', 44: 'convert',
  56: 'compress', 66: 'protect', 67: 'unlock', 68: 'sign', 78: 'images-pdf', 91: 'convert'
};
const ids = {
  1: 'reader', 11: 'merge', 12: 'split', 13: 'organize', 14: 'remove-pages', 15: 'extract-pages',
  16: 'rotate', 36: 'watermark', 41: 'images-pdf', 42: 'pdf-jpg', 43: 'pdf-png',
  44: 'pdf-text', 56: 'compress', 66: 'protect', 67: 'unlock', 68: 'sign',
  78: 'photo-pdf', 91: 'extract-text'
};
const actionLabels = {
  server: 'Abrir ferramenta',
  reader: 'Abrir no leitor',
  merge: 'Selecionar e unir',
  split: 'Dividir ou extrair páginas',
  organize: 'Organizar páginas',
  rotate: 'Girar páginas',
  watermark: 'Adicionar marca-d’água',
  'images-pdf': 'Criar PDF',
  'pdf-images': 'Converter em imagens',
  convert: 'Extrair texto',
  compress: 'Comprimir PDF',
  protect: 'Proteger com senha',
  unlock: 'Desbloquear com senha',
  sign: 'Assinar visualmente'
};

export const categories = catalogGroups.map(([category]) => category);
export const tools = [];

let number = 0;
for (const [category, icon, entries] of catalogGroups) {
  for (const [name, priority] of entries) {
    number += 1;
    const phase = firstPhase.has(number) ? 1 : number <= 40 ? 2 : number <= 55 ? 3 : number <= 75 ? 4 : 5;
    const action = actions[number] || (serverToolNumbers.has(number) ? 'server' : null);
    tools.push({
      id: ids[number] || 'tool-' + number,
      number,
      name,
      description: categoryDescriptions[category],
      category,
      icon: actions[number] === 'merge' ? 'merge'
        : actions[number] === 'split' ? 'split'
          : actions[number] === 'rotate' ? 'rotate'
            : actions[number] === 'watermark' ? 'stamp'
              : actions[number] === 'sign' ? 'pen'
                : actions[number] === 'protect' ? 'shield'
                  : actions[number] === 'unlock' ? 'unlock'
                    : icon,
      priority,
      phase,
      available: Boolean(action),
      serverBacked: action === 'server',
      action,
      actionLabel: actionLabels[action] || ''
    });
  }
}

export function iconMarkup(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[name] || icons.file) + '</svg>';
}
