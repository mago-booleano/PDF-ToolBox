const panels = new Map();

const noFileTools = new Set([71, 76, 77, 80, 81, 82, 83, 87, 96, 97]);
const multiFileTools = new Set([9, 17, 18, 28, 39, 73, 79]);
const fileAccept = {
  10: '.docx,.xlsx,.xlsm,.pptx,.html,.htm,.txt,.png,.jpg,.jpeg,.webp',
  46: '.docx',
  47: '.xlsx,.xlsm',
  48: '.pptx',
  55: '.html,.htm,.txt',
  28: 'application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg',
  79: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
  96: '',
  97: ''
};
const fieldSpecs = {
  9: [{ name: 'password', label: 'Senha dos PDFs (se houver)', type: 'password' }],
  20: [{ name: 'pages', label: 'Páginas para duplicar', value: '1' }],
  21: [{ name: 'pages', label: 'Intervalo de páginas', placeholder: '1-3,5' }],
  22: [{ name: 'parity', label: 'Páginas', type: 'select', options: [['par', 'Pares'], ['impar', 'Ímpares']] }],
  23: [{ name: 'password', label: 'Senha dos PDFs (se houver)', type: 'password' }],
  25: [{ name: 'text', label: 'Nome do marcador', value: 'Marcador' }, { name: 'page', label: 'Página', type: 'number', value: '1' }],
  26: [{ name: 'find', label: 'Texto a substituir' }, { name: 'text', label: 'Texto novo' }, { name: 'pages', label: 'Páginas', value: 'todas' }, { name: 'size', label: 'Tamanho do texto', type: 'number', value: '12' }],
  27: [{ name: 'text', label: 'Texto para inserir', type: 'textarea' }, { name: 'pages', label: 'Páginas', value: 'todas' }, { name: 'x', label: 'Posição X (pt)', type: 'number', value: '50' }, { name: 'y', label: 'Posição Y (pt)', type: 'number', value: '80' }, { name: 'size', label: 'Tamanho', type: 'number', value: '18' }],
  28: [{ name: 'pages', label: 'Páginas', value: 'todas' }, { name: 'x', label: 'Posição X (pt)', type: 'number', value: '50' }, { name: 'y', label: 'Posição Y (pt)', type: 'number', value: '80' }, { name: 'width', label: 'Largura (pt)', type: 'number', value: '180' }, { name: 'height', label: 'Altura (pt)', type: 'number', value: '120' }],
  29: [{ name: 'pages', label: 'Páginas', value: 'todas' }, { name: 'x', label: 'Posição X (pt)', type: 'number', value: '50' }, { name: 'y', label: 'Posição Y (pt)', type: 'number', value: '80' }, { name: 'width', label: 'Largura (pt)', type: 'number', value: '120' }, { name: 'height', label: 'Altura (pt)', type: 'number', value: '60' }],
  30: [{ name: 'text', label: 'Comentário', type: 'textarea' }, { name: 'pages', label: 'Páginas', value: 'todas' }, { name: 'x', label: 'Posição X (pt)', type: 'number', value: '50' }, { name: 'y', label: 'Posição Y (pt)', type: 'number', value: '80' }],
  31: [{ name: 'text', label: 'Nota adesiva', type: 'textarea' }, { name: 'pages', label: 'Páginas', value: 'todas' }, { name: 'x', label: 'Posição X (pt)', type: 'number', value: '50' }, { name: 'y', label: 'Posição Y (pt)', type: 'number', value: '80' }],
  32: [{ name: 'text', label: 'Texto para destacar' }, { name: 'pages', label: 'Páginas', value: 'todas' }],
  33: [{ name: 'text', label: 'Texto para sublinhar' }, { name: 'pages', label: 'Páginas', value: 'todas' }],
  34: [{ name: 'text', label: 'Texto para riscar' }, { name: 'pages', label: 'Páginas', value: 'todas' }],
  35: [{ name: 'pages', label: 'Páginas', value: 'todas' }, { name: 'shape', label: 'Forma', type: 'select', options: [['retangulo', 'Retângulo'], ['ellipse', 'Elipse']] }, { name: 'x', label: 'Posição X (pt)', type: 'number', value: '50' }, { name: 'y', label: 'Posição Y (pt)', type: 'number', value: '80' }, { name: 'width', label: 'Largura (pt)', type: 'number', value: '120' }, { name: 'height', label: 'Altura (pt)', type: 'number', value: '60' }],
  36: [{ name: 'text', label: 'Texto da marca-d’água', value: 'Confidencial' }, { name: 'pages', label: 'Páginas', value: 'todas' }, { name: 'size', label: 'Tamanho', type: 'number', value: '24' }],
  37: [{ name: 'pages', label: 'Páginas', value: 'todas' }],
  38: [{ name: 'text', label: 'Texto do carimbo', value: 'APROVADO' }, { name: 'pages', label: 'Páginas', value: 'todas' }, { name: 'x', label: 'Posição X (pt)', type: 'number', value: '50' }, { name: 'y', label: 'Posição Y (pt)', type: 'number', value: '80' }, { name: 'size', label: 'Tamanho', type: 'number', value: '18' }],
  39: [{ name: 'password', label: 'Senha dos PDFs (se houver)', type: 'password' }],
  40: [{ name: 'width', label: 'Largura da página (pt)', type: 'number', value: '595' }, { name: 'height', label: 'Altura da página (pt)', type: 'number', value: '842' }],
  70: [{ name: 'text', label: 'Termos a censurar (separados por vírgula)', type: 'textarea' }, { name: 'password', label: 'Senha do PDF (se houver)', type: 'password' }],
  71: [{ name: 'length', label: 'Tamanho da senha', type: 'number', value: '20' }],
  65: [{ name: 'password', label: 'Senha do PDF (se houver)', type: 'password' }],
  72: [{ name: 'password', label: 'Senha do PDF (se houver)', type: 'password' }],
  74: [{ name: 'password', label: 'Senha atual do PDF (se houver)', type: 'password' }, { name: 'new_password', label: 'Nova senha para abrir', type: 'password' }, { name: 'owner_password', label: 'Senha de proprietário (opcional)', type: 'password' }, { name: 'permissions', label: 'Permissões (máscara)', type: 'number', value: '-1' }],
  77: [{ name: 'title', label: 'Título', value: 'Documento' }, { name: 'text', label: 'Conteúdo', type: 'textarea' }],
  80: [{ name: 'title', label: 'Nome ou título', value: 'Cartão' }, { name: 'text', label: 'Texto do cartão', type: 'textarea' }],
  81: [{ name: 'title', label: 'Nome completo', value: 'Currículo' }, { name: 'text', label: 'Resumo, experiência e formação', type: 'textarea' }],
  82: [{ name: 'title', label: 'Título', value: 'Carta de apresentação' }, { name: 'text', label: 'Conteúdo da carta', type: 'textarea' }],
  83: [{ name: 'title', label: 'Identificação da fatura', value: 'Fatura' }, { name: 'text', label: 'Cliente, itens e valores', type: 'textarea' }],
  86: [{ name: 'password', label: 'Senha atual do PDF (se houver)', type: 'password' }, { name: 'fields', label: 'Campos em JSON (nome: valor)', type: 'textarea', value: '{}' }],
  87: [{ name: 'title', label: 'Título do formulário', value: 'Formulário' }],
  89: [{ name: 'language', label: 'Idioma do OCR (instale os dados do Tesseract)', value: 'por+eng' }, { name: 'password', label: 'Senha do PDF (se houver)', type: 'password' }],
  90: [{ name: 'language', label: 'Idioma do OCR (instale os dados do Tesseract)', value: 'por+eng' }, { name: 'password', label: 'Senha do PDF (se houver)', type: 'password' }],
  96: [{ name: 'text', label: 'Texto ou link para o QR Code', type: 'textarea' }],
  97: [{ name: 'text', label: 'Link ou texto para o QR Code do PDF', type: 'textarea' }]
};

const passwordTools = new Set([17, 18, 19, 20, 21, 22, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 40, 44, 45, 49, 50, 51, 52, 53, 54, 57, 58, 59, 60, 61, 62, 63, 64, 65, 69, 72, 73, 75, 84, 85, 88, 92, 93, 94, 95, 98, 100]);
const twoPdfTools = new Set([9, 17, 18, 39, 73]);
const toolNotes = {
  9: 'A comparação verifica o texto extraível, não diferenças visuais ou de diagramação.',
  10: 'Converte o texto de arquivos Office/HTML para PDF; a diagramação original não é preservada.',
  23: 'Gera um PDF por marcador de nível 1. O documento precisa ter marcadores.',
  26: 'Substitui texto selecionável; a fonte e a diagramação podem mudar.',
  39: 'Sobrepõe páginas dos dois PDFs na mesma posição.',
  45: 'Exporta o texto extraível para DOCX; não recria o layout original.',
  46: 'Converte parágrafos de Word para PDF; tabelas, imagens e diagramação não são preservadas.',
  47: 'Converte células com dados para PDF; não preserva fórmulas, estilos ou layout.',
  48: 'Converte o texto dos slides para PDF; imagens e layout não são preservados.',
  50: 'Cada página do PDF vira uma imagem em um slide; o texto não fica editável.',
  51: 'Exporta o texto extraível para HTML simples, sem recriar imagens ou layout.',
  53: 'Os SVGs contêm as páginas como imagens rasterizadas, não como vetores editáveis.',
  54: 'As páginas são exportadas como imagens em um arquivo TIFF multipágina.',
  55: 'Aceita arquivos HTML locais; não acessa páginas pela internet.',
  58: 'Converte as páginas em imagens; o texto deixa de ser selecionável.',
  59: 'Converte as páginas em imagens preto e branco; o texto deixa de ser selecionável.',
  60: 'Converte as páginas em imagens com cores invertidas; o texto deixa de ser selecionável.',
  62: 'Rasteriza as páginas; o texto deixa de ser selecionável.',
  63: 'Achata o conteúdo rasterizando as páginas; o texto deixa de ser selecionável.',
  64: 'Regrava PDFs que ainda podem ser abertos; não recupera arquivos severamente danificados.',
  65: 'OCR/PDF-A exige Tesseract e pode exigir Ghostscript, instalados neste computador.',
  70: 'A censura remove texto selecionável; texto dentro de imagens precisa de OCR antes.',
  72: 'Verifica integridade da assinatura sem buscar certificados confiáveis; a confiança da cadeia não é avaliada.',
  73: 'Compara o texto extraível, não diferenças visuais ou de diagramação.',
  79: 'A colagem aceita até quatro imagens.',
  80: 'Cria um cartão simples com título e texto.',
  81: 'Cria um currículo simples a partir do texto informado.',
  82: 'Cria uma carta simples a partir do texto informado.',
  83: 'Cria uma fatura em texto; não calcula valores nem impostos.',
  84: 'Organiza páginas para impressão frente e verso e dobra.',
  86: 'Informe os nomes exatos dos campos do formulário em JSON.',
  87: 'Cria um PDF preenchível com um campo de texto.',
  89: 'O OCR usa Tesseract e os idiomas instalados localmente; páginas com texto já extraível são mantidas.',
  90: 'O OCR usa Tesseract e os idiomas instalados localmente; páginas com texto já extraível são mantidas.',
  97: 'O QR Code guarda um link ou texto; para abrir o PDF, use um link acessível ao leitor.',
  99: 'O endireitamento rasteriza as páginas e limita o ajuste a inclinações pequenas.',
  100: 'Recria o texto em páginas simples para celular; imagens e layout não são preservados.'
};

function createField(spec) {
  const label = document.createElement('label');
  label.className = 'server-tool-field';
  label.append(document.createTextNode(spec.label));
  let control;
  if (spec.type === 'textarea') {
    control = document.createElement('textarea');
    control.rows = 4;
  } else if (spec.type === 'select') {
    control = document.createElement('select');
    spec.options.forEach(([value, title]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = title;
      control.append(option);
    });
  } else {
    control = document.createElement('input');
    control.type = spec.type || 'text';
  }
  control.name = spec.name;
  if (spec.value !== undefined) control.value = spec.value;
  if (spec.placeholder) control.placeholder = spec.placeholder;
  label.append(control);
  return label;
}

function acceptedTypes(number) {
  if (fileAccept[number]) return fileAccept[number];
  return number === 79
    ? 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp'
    : 'application/pdf,.pdf';
}

function filenameFrom(response, number) {
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  return match ? match[1] : 'pdf-toolbox-ferramenta-' + number;
}

export function openServerTool(tool) {
  let panel = panels.get(tool.number);
  if (!panel) {
    panel = document.createElement('section');
    panel.className = 'merge-panel split-panel server-tool-panel';
    const heading = document.createElement('h3');
    heading.textContent = tool.name;
    const description = document.createElement('p');
    description.textContent = tool.description + ' O arquivo será enviado ao servidor que hospeda este site para processamento.' + (toolNotes[tool.number] ? ' ' + toolNotes[tool.number] : '');
    panel.append(heading, description);

    const form = document.createElement('form');
    form.className = 'server-tool-form';
    if (!noFileTools.has(tool.number)) {
      const fileLabel = document.createElement('label');
      fileLabel.className = 'server-tool-field';
      fileLabel.append(document.createTextNode(twoPdfTools.has(tool.number)
        ? 'Selecione os PDFs na ordem desejada'
        : tool.number === 28 ? 'Selecione o PDF e uma imagem' : tool.number === 79 ? 'Selecione imagens' : 'Selecione o arquivo'));
      const input = document.createElement('input');
      input.type = 'file';
      input.name = 'files';
      input.accept = acceptedTypes(tool.number);
      input.multiple = multiFileTools.has(tool.number);
      if (twoPdfTools.has(tool.number) || tool.number === 28) input.multiple = true;
      fileLabel.append(input);
      form.append(fileLabel);
    }
    (fieldSpecs[tool.number] || []).forEach((field) => form.append(createField(field)));
    if (passwordTools.has(tool.number) && !(fieldSpecs[tool.number] || []).some((field) => field.name === 'password')) {
      form.append(createField({ name: 'password', label: 'Senha do PDF (se houver)', type: 'password' }));
    }

    const submit = document.createElement('button');
    submit.className = 'tool-launch';
    submit.type = 'submit';
    submit.textContent = 'Processar e baixar';
    const status = document.createElement('div');
    status.className = 'server-tool-status';
    status.setAttribute('role', 'status');
    form.append(submit, status);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const input = form.querySelector('input[type="file"]');
      const selected = input ? Array.from(input.files) : [];
      const required = noFileTools.has(tool.number) ? 0 : twoPdfTools.has(tool.number) || tool.number === 28 ? 2 : 1;
      if (selected.length < required) {
        status.textContent = required === 2 ? 'Selecione os dois arquivos necessários.' : 'Selecione um arquivo antes de processar.';
        return;
      }
      if (tool.number === 79 && selected.length > 4) {
        status.textContent = 'A colagem aceita até quatro imagens.';
        return;
      }
      if (selected.some((file) => file.size > 50 * 1024 * 1024)) {
        status.textContent = 'Cada arquivo deve ter no máximo 50 MB.';
        return;
      }
      submit.disabled = true;
      status.textContent = 'Processando no servidor local…';
      try {
        const body = new FormData(form);
        if (input) {
          body.delete('files');
          selected.forEach((file) => body.append('files', file));
        }
        const result = await fetch('/api/tools/' + tool.number, { method: 'POST', body });
        if (!result.ok) {
          const detail = await result.json().catch(() => ({}));
          throw new Error(detail.error || 'Não foi possível processar o arquivo.');
        }
        const blob = await result.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filenameFrom(result, tool.number);
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        status.textContent = 'Arquivo processado e baixado.';
      } catch (error) {
        status.textContent = error.message.includes('Failed to fetch')
          ? 'Inicie o servidor local com “python server.py” e abra http://127.0.0.1:8000.'
          : error.message || 'Não foi possível concluir a ferramenta.';
      } finally {
        submit.disabled = false;
      }
    });
    panel.append(form);
    document.querySelector('.tools-section').prepend(panel);
    panels.set(tool.number, panel);
  }
  panel.scrollIntoView({ behavior: 'smooth' });
}
