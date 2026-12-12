/* Gera as páginas estáticas de ferramentas e o sitemap.
 * Uso: node scripts/generate-tool-pages.mjs
 * Reexecute depois de mudar js/catalog.js ou o conteúdo abaixo.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { tools } from '../js/catalog.js';

const SITE = 'https://mago-booleano.github.io/PDF-ToolBox';
const VERSION = '1.0.2-1';
const TODAY = '2026-12-10';

const esc = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const toolContent = {
  reader: {
    slug: 'leitor-de-pdf',
    title: 'Leitor de PDF online grátis, sem upload',
    meta: 'Abra e leia PDFs no navegador com zoom, navegação por páginas, busca por texto, tela cheia e modo escuro. Seu arquivo não é enviado a servidores.',
    intro: [
      'O leitor de PDF do PDF Toolbox abre documentos diretamente no navegador, sem instalar programa e sem enviar o arquivo para a nuvem. Ele foi pensado para consultas rápidas: visualize páginas, aplique zoom, pesquise palavras e alterne para o modo escuro quando precisar.',
      'Como a leitura acontece no seu dispositivo, o conteúdo do documento permanece sob seu controle. É uma opção prática para quem recebe PDFs por mensagem ou baixa arquivos e quer conferir o conteúdo antes de editar.'
    ],
    steps: [
      'Abra a ferramenta Leitor de PDF e escolha um arquivo do dispositivo.',
      'Use os controles para avançar, voltar, aplicar zoom ou ajustar a página à largura.',
      'Acione a busca para localizar um trecho e destaque as ocorrências.',
      'Ative a tela cheia ou o modo escuro para uma leitura mais confortável.'
    ],
    highlights: [
      'Zoom, ajuste de largura e rotação de visualização',
      'Pesquisa de texto dentro do documento',
      'Tema claro e escuro com um clique',
      'Arquivos processados localmente, até 50 MB'
    ],
    tips: [
      'PDFs digitalizados como imagem não têm texto pesquisável; nesse caso, use uma ferramenta de OCR.',
      'Se o documento tiver muitas páginas, prefira a navegação por página em vez do modo contínuo em aparelhos com pouca memória.',
      'O leitor não altera o arquivo original. Para mudanças permanentes, use as ferramentas de edição e organização.'
    ],
    faq: [
      ['O leitor envia meu PDF para a internet?', 'Não. O arquivo é lido pelo navegador no seu dispositivo e não é transmitido para servidores do PDF Toolbox.'],
      ['Consigo ler PDFs protegidos por senha?', 'O leitor pode solicitar a senha definida no documento. Se você não a conhece, não é possível abrir o conteúdo.'],
      ['Funciona no celular?', 'Sim. A interface se adapta a telas pequenas e mantém os controles principais acessíveis.']
    ],
    related: ['compress', 'organize', 'extract-text']
  },
  merge: {
    slug: 'unir-pdf',
    title: 'Unir PDFs online grátis e organizar a ordem',
    meta: 'Combine vários PDFs em um único arquivo no navegador. Adicione, ordene e remova documentos antes de unir, sem enviar seus arquivos.',
    intro: [
      'Unir PDFs é útil para juntar contratos, anexos, comprovantes e capítulos em um único documento. A ferramenta do PDF Toolbox permite adicionar vários arquivos, conferir a ordem na lista e gerar o PDF final sem sair da página.',
      'Todo o processamento ocorre no navegador. Você pode reorganizar os itens antes de executar a união e baixar o resultado imediatamente após a conclusão.'
    ],
    steps: [
      'Abra a ferramenta Unir PDFs e adicione dois ou mais arquivos PDF.',
      'Arraste os itens ou use as setas para definir a ordem final.',
      'Remova algum arquivo adicionado por engano, se necessário.',
      'Clique em unir e baixe o PDF combinado gerado no navegador.'
    ],
    highlights: [
      'Vários PDFs em um único documento',
      'Ordenação antes da união',
      'Processamento local, sem upload',
      'Limite de 50 MB por arquivo'
    ],
    tips: [
      'Confira a ordem das páginas antes de unir: o resultado segue exatamente a lista exibida.',
      'PDFs com tamanhos de página diferentes são mantidos como estão, sem redimensionamento automático.',
      'Se um arquivo estiver protegido por senha, remova a proteção antes de uni-lo.'
    ],
    faq: [
      ['Quantos PDFs posso unir?', 'Não há um número fixo na interface, mas o limite de 50 MB por arquivo e a memória do dispositivo influenciam o desempenho.'],
      ['A qualidade do PDF muda ao unir?', 'Não. A ferramenta combina as páginas existentes sem recomprimir o conteúdo.'],
      ['Posso unir PDFs com tamanhos de página diferentes?', 'Sim. Cada página mantém o tamanho original.']
    ],
    related: ['split', 'organize', 'compress']
  },
  split: {
    slug: 'dividir-pdf',
    title: 'Dividir PDF online: separe páginas em arquivos',
    meta: 'Divida um PDF em vários arquivos por intervalo, páginas avulsas ou grupos. Processamento local no navegador, sem upload.',
    intro: [
      'Dividir um PDF ajuda a separar seções, extrair capítulos ou distribuir apenas as páginas necessárias. A ferramenta permite escolher intervalos e páginas avulsas e gera arquivos independentes.',
      'O documento original não é alterado. Todo o trabalho é feito na memória do navegador e o resultado é baixado para o seu dispositivo.'
    ],
    steps: [
      'Abra Dividir PDF e selecione o documento.',
      'Informe os intervalos desejados, como 1-3 ou 5,8-10.',
      'Confira a prévia das divisões antes de confirmar.',
      'Baixe os arquivos gerados individualmente.'
    ],
    highlights: [
      'Divisão por intervalo de páginas',
      'Extração de páginas avulsas',
      'Original preservado',
      'Resultados baixados localmente'
    ],
    tips: [
      'Use vírgulas para páginas separadas e hífens para intervalos.',
      'Para extrair poucas páginas, a ferramenta Extrair páginas pode ser mais direta.',
      'Nomes de arquivo numerados facilitam a organização depois do download.'
    ],
    faq: [
      ['Posso dividir em um arquivo por página?', 'Sim. Informe cada página ou use a opção de separação disponível na interface.'],
      ['O PDF original é modificado?', 'Não. A divisão gera novos arquivos e mantém o original intacto.'],
      ['Funciona com PDFs grandes?', 'Arquivos até 50 MB são aceitos; acima disso, o navegador pode ficar sem memória.']
    ],
    related: ['merge', 'extract-pages', 'remove-pages']
  },
  organize: {
    slug: 'reorganizar-paginas-pdf',
    title: 'Reorganizar páginas de PDF online',
    meta: 'Mude a ordem das páginas, remova, duplique e gire páginas de PDF visualmente. Tudo no navegador, com prévia antes de salvar.',
    intro: [
      'A ferramenta de organização mostra as páginas do seu PDF como cartões para que você possa reordenar, remover, duplicar e girar antes de salvar. É a forma mais direta de montar um documento na sequência correta.',
      'A prévia ajuda a evitar erros em documentos longos. Quando terminar, o novo PDF é gerado localmente e baixado.'
    ],
    steps: [
      'Abra Reorganizar páginas e selecione o PDF.',
      'Arraste as miniaturas para a posição desejada.',
      'Remova, duplique ou gire páginas conforme necessário.',
      'Salve e baixe o documento reorganizado.'
    ],
    highlights: [
      'Reordenação visual por miniaturas',
      'Remoção e duplicação de páginas',
      'Rotação individual',
      'Prévia antes de gerar o arquivo'
    ],
    tips: [
      'Documentos com muitas páginas podem demorar para renderizar miniaturas em celulares.',
      'Use a rotação permanente quando todas as páginas estiverem de cabeça para baixo.',
      'Salve uma cópia antes de mudanças grandes em documentos importantes.'
    ],
    faq: [
      ['A reorganização altera o arquivo original?', 'Não. Um novo PDF é gerado com a ordem escolhida.'],
      ['Posso desfazer uma alteração?', 'Recarregue o arquivo para voltar ao estado original antes de salvar.'],
      ['As miniaturas refletem o conteúdo real?', 'Sim, elas são renderizadas a partir das páginas do documento.']
    ],
    related: ['remove-pages', 'rotate', 'merge']
  },
  'remove-pages': {
    slug: 'remover-paginas-pdf',
    title: 'Remover páginas de PDF online grátis',
    meta: 'Exclua páginas indesejadas de um PDF e baixe o documento limpo. Processamento no navegador, sem enviar o arquivo.',
    intro: [
      'Remover páginas é útil para excluir folhas em branco, anexos desnecessários ou seções que não devem ser compartilhadas. A ferramenta permite selecionar as páginas a excluir e gera uma nova versão do documento.',
      'O arquivo original permanece no seu dispositivo. Apenas o novo PDF, sem as páginas escolhidas, é baixado.'
    ],
    steps: [
      'Abra Remover páginas e escolha o PDF.',
      'Selecione as páginas que devem ser excluídas.',
      'Confira a quantidade restante antes de confirmar.',
      'Gere e baixe o novo documento.'
    ],
    highlights: [
      'Seleção de páginas para excluir',
      'Prévia das páginas restantes',
      'Original preservado',
      'Sem upload para servidores'
    ],
    tips: [
      'Confira a numeração antes de excluir: a contagem começa em 1.',
      'Para excluir muitas páginas, divida o documento em partes e una apenas as desejadas.',
      'Se o objetivo é ocultar informação sensível, remover a página não é suficiente em PDFs com camadas ocultas; revise o arquivo final.'
    ],
    faq: [
      ['Posso recuperar uma página removida?', 'Sim, desde que mantenha o PDF original. O novo arquivo é independente.'],
      ['A ferramenta apaga metadados?', 'Ela remove as páginas selecionadas; metadados podem permanecer no novo arquivo.'],
      ['Posso remover várias páginas de uma vez?', 'Sim, selecione todas as páginas indesejadas antes de gerar o PDF.']
    ],
    related: ['extract-pages', 'organize', 'split']
  },
  'extract-pages': {
    slug: 'extrair-paginas-pdf',
    title: 'Extrair páginas de PDF online',
    meta: 'Extraia páginas específicas de um PDF e crie um novo arquivo apenas com elas. Rápido, local e sem upload.',
    intro: [
      'Extrair páginas cria um novo PDF contendo apenas as folhas escolhidas. É ideal para enviar um trecho de um relatório, separar um capítulo ou isolar um formulário assinado.',
      'A ferramenta mantém a qualidade das páginas e não modifica o documento de origem.'
    ],
    steps: [
      'Abra Extrair páginas e selecione o PDF.',
      'Informe as páginas ou intervalos que devem compor o novo arquivo.',
      'Confira a seleção na prévia.',
      'Gere e baixe o PDF com apenas as páginas escolhidas.'
    ],
    highlights: [
      'Extração por página ou intervalo',
      'Novo arquivo sem alterar o original',
      'Mantém a qualidade das páginas',
      'Processamento local'
    ],
    tips: [
      'Use intervalos como 2-4 para extrair páginas consecutivas.',
      'Se precisar de cada página em um arquivo separado, use Dividir PDF.',
      'Revise o resultado antes de compartilhar para confirmar que nenhuma página importante ficou de fora.'
    ],
    faq: [
      ['A extração remove as páginas do original?', 'Não. O original continua intacto; um novo arquivo é criado.'],
      ['Posso extrair páginas fora de ordem?', 'Sim, informe a sequência desejada conforme a interface permitir.'],
      ['O texto continua selecionável?', 'Sim, a extração copia as páginas sem rasterizar o conteúdo.']
    ],
    related: ['split', 'remove-pages', 'organize']
  },
  rotate: {
    slug: 'girar-paginas-pdf',
    title: 'Girar páginas de PDF permanentemente',
    meta: 'Corrija páginas de cabeça para baixo ou de lado e salve a rotação no PDF. Processamento local no navegador.',
    intro: [
      'Girar páginas corrige digitalizações invertidas e páginas em orientação errada. Diferente da rotação apenas visual do leitor, esta ferramenta salva a nova orientação no arquivo.',
      'A operação é feita localmente e pode ser aplicada a todas as páginas ou apenas às selecionadas, conforme a interface.'
    ],
    steps: [
      'Abra Girar páginas e selecione o PDF.',
      'Escolha o sentido e quantas páginas devem girar.',
      'Confira a prévia da orientação.',
      'Salve e baixe o PDF corrigido.'
    ],
    highlights: [
      'Rotação permanente em 90, 180 ou 270 graus',
      'Aplicação em páginas selecionadas',
      'Prévia antes de salvar',
      'Sem envio de arquivos'
    ],
    tips: [
      'Use 180 graus para páginas completamente invertidas.',
      'Se apenas uma página estiver de lado, selecione somente ela.',
      'A rotação afeta a visualização e a impressão do documento.'
    ],
    faq: [
      ['A rotação é salva no arquivo?', 'Sim. O PDF baixado já contém a nova orientação.'],
      ['Posso girar só uma página?', 'Sim, selecione a página desejada antes de aplicar.'],
      ['Isso reduz a qualidade?', 'Não. A rotação altera a orientação sem recomprimir o conteúdo.']
    ],
    related: ['organize', 'compress', 'merge']
  },
  watermark: {
    slug: 'marca-dagua-pdf',
    title: 'Adicionar marca d’água em PDF online',
    meta: 'Insira texto de marca d’água em PDFs para indicar confidencialidade, rascunho ou autoria. Processamento local.',
    intro: [
      'Uma marca d’água ajuda a identificar rascunhos, documentos confidenciais ou cópias controladas. A ferramenta permite adicionar texto com posição, tamanho e transparência ajustáveis.',
      'O PDF é processado no navegador, então o conteúdo não sai do seu dispositivo. O resultado é um novo arquivo com a marca aplicada.'
    ],
    steps: [
      'Abra Adicionar marca d’água e selecione o PDF.',
      'Digite o texto, como “Confidencial” ou “Rascunho”.',
      'Ajuste posição, tamanho, cor e opacidade.',
      'Aplique e baixe o documento com a marca.'
    ],
    highlights: [
      'Texto personalizado',
      'Controle de posição e tamanho',
      'Opacidade ajustável',
      'Aplicação local no navegador'
    ],
    tips: [
      'Prefira marcas discretas para não prejudicar a leitura.',
      'Para documentos oficiais, confirme se a marca d’água é permitida pelas regras da organização.',
      'Marca d’água não substitui criptografia nem controle de acesso.'
    ],
    faq: [
      ['A marca d’água pode ser removida?', 'Como é incorporada ao PDF, a remoção exige edição específica e pode não ser trivial.'],
      ['Posso usar uma imagem como marca?', 'A ferramenta atual trabalha com texto; para imagens, use a ferramenta de inserir imagem quando disponível.'],
      ['A marca aparece em todas as páginas?', 'Sim, conforme a configuração aplicada na interface.']
    ],
    related: ['sign', 'protect', 'compress']
  },
  'images-pdf': {
    slug: 'imagens-para-pdf',
    title: 'Converter imagens em PDF online',
    meta: 'Junte JPG, PNG e outras imagens em um único PDF, na ordem que quiser. Conversão local no navegador.',
    intro: [
      'Transformar imagens em PDF é útil para digitalizações fotográficas, comprovantes e portfólios. A ferramenta combina as imagens selecionadas em um documento com uma página por imagem.',
      'A conversão acontece no navegador e o PDF é gerado a partir dos arquivos locais, sem upload.'
    ],
    steps: [
      'Abra Imagens para PDF e selecione as imagens.',
      'Ordene os arquivos conforme a sequência desejada.',
      'Confira a prévia e as opções de página.',
      'Gere e baixe o PDF.'
    ],
    highlights: [
      'Várias imagens em um só PDF',
      'Ordem personalizável',
      'Suporte a JPG e PNG',
      'Conversão local'
    ],
    tips: [
      'Imagens muito grandes aumentam o tamanho final do PDF.',
      'Fotos na mesma orientação produzem um documento mais uniforme.',
      'Para reduzir o tamanho, comprima o PDF depois da conversão.'
    ],
    faq: [
      ['A qualidade da imagem é preservada?', 'A imagem é incorporada ao PDF; a qualidade final depende da resolução original e das opções escolhidas.'],
      ['Posso converter várias imagens de uma vez?', 'Sim, selecione múltiplos arquivos e defina a ordem.'],
      ['Aceita HEIC?', 'O suporte depende do navegador. Formatos como JPG e PNG são os mais compatíveis.']
    ],
    related: ['photo-pdf', 'compress', 'pdf-jpg']
  },
  'pdf-jpg': {
    slug: 'pdf-para-jpg',
    title: 'Converter PDF em JPG online',
    meta: 'Transforme páginas de PDF em imagens JPG para compartilhar ou usar em apresentações. Conversão local no navegador.',
    intro: [
      'Converter PDF em JPG é prático quando você precisa usar uma página em um site, slide ou aplicativo que não aceita PDF. Cada página pode ser exportada como imagem.',
      'A renderização ocorre no navegador com o PDF.js, sem enviar o documento para servidores externos.'
    ],
    steps: [
      'Abra PDF para JPG e selecione o PDF.',
      'Escolha as páginas e a qualidade desejada.',
      'Gere as imagens.',
      'Baixe os arquivos JPG individualmente ou em conjunto.'
    ],
    highlights: [
      'Uma imagem por página',
      'Escolha de páginas e qualidade',
      'Renderização local',
      'Ideal para apresentações e sites'
    ],
    tips: [
      'Para texto nítido, aumente a resolução de saída.',
      'JPG é adequado para fotos; para gráficos com transparência, prefira PNG.',
      'Arquivos com muitas páginas podem consumir bastante memória.'
    ],
    faq: [
      ['O texto continua selecionável?', 'Não. A saída é uma imagem; o texto deixa de ser pesquisável.'],
      ['Posso converter só uma página?', 'Sim, selecione a página desejada antes de gerar.'],
      ['Qual resolução devo usar?', 'Depende do destino: telas aceitam resoluções menores; impressão exige mais detalhe.']
    ],
    related: ['pdf-png', 'pdf-text', 'compress']
  },
  'pdf-png': {
    slug: 'pdf-para-png',
    title: 'Converter PDF em PNG online',
    meta: 'Exporte páginas de PDF como imagens PNG com boa qualidade para documentos, sites e materiais gráficos.',
    intro: [
      'O PNG preserva melhor bordas, gráficos e áreas com transparência do que o JPG. Use esta opção quando a página tiver tabelas, logotipos ou linhas finas.',
      'A conversão é local: o PDF é renderizado no navegador e as imagens são baixadas diretamente.'
    ],
    steps: [
      'Abra PDF para PNG e escolha o documento.',
      'Selecione as páginas e a resolução de saída.',
      'Gere as imagens PNG.',
      'Baixe os arquivos gerados.'
    ],
    highlights: [
      'Saída PNG nítida',
      'Seleção de páginas',
      'Renderização no navegador',
      'Sem upload do PDF'
    ],
    tips: [
      'PNG costuma gerar arquivos maiores que JPG em páginas com muitas cores.',
      'Para páginas com muito texto, aumente a resolução para evitar serrilhado.',
      'Comprima as imagens depois, se precisar reduzir o tamanho.'
    ],
    faq: [
      ['PNG é melhor que JPG?', 'Depende do conteúdo: PNG preserva detalhes e transparência; JPG gera arquivos menores para fotos.'],
      ['O PDF original é alterado?', 'Não. As imagens são arquivos novos.'],
      ['Posso exportar todas as páginas?', 'Sim, conforme a seleção disponível na interface.']
    ],
    related: ['pdf-jpg', 'pdf-text', 'images-pdf']
  },
  'pdf-text': {
    slug: 'pdf-para-txt',
    title: 'Converter PDF em TXT online',
    meta: 'Extraia o texto de PDFs para um arquivo TXT simples. Útil para copiar, pesquisar e reutilizar conteúdo.',
    intro: [
      'Converter PDF em TXT gera um arquivo de texto puro com o conteúdo textual do documento. É útil para copiar trechos, fazer buscas e importar informações em outros programas.',
      'A extração acontece no navegador. Documentos digitalizados como imagem podem não conter texto reconhecível; nesse caso, é necessário OCR.'
    ],
    steps: [
      'Abra PDF para TXT e selecione o arquivo.',
      'Escolha as páginas que deseja extrair.',
      'Gere o texto.',
      'Baixe o arquivo TXT resultante.'
    ],
    highlights: [
      'Texto puro, sem formatação complexa',
      'Seleção de páginas',
      'Processamento local',
      'Bom ponto de partida para análise'
    ],
    tips: [
      'Tabelas podem perder o alinhamento no TXT.',
      'Se o texto vier vazio, o PDF provavelmente é uma imagem digitalizada.',
      'Revise o resultado antes de usar em citações ou documentos oficiais.'
    ],
    faq: [
      ['O TXT mantém a formatação?', 'Não. Ele contém apenas o texto, sem layout, imagens ou cores.'],
      ['Por que a extração saiu vazia?', 'O arquivo pode ser digitalizado como imagem ou usar fontes sem mapeamento de texto.'],
      ['A conversão altera o PDF?', 'Não. O TXT é um novo arquivo.']
    ],
    related: ['extract-text', 'pdf-jpg', 'compress']
  },
  compress: {
    slug: 'comprimir-pdf',
    title: 'Comprimir PDF online grátis',
    meta: 'Reduza o tamanho de PDFs para enviar por e-mail ou economizar espaço. Ajuste a qualidade e processe localmente.',
    intro: [
      'Comprimir PDF reduz o tamanho do arquivo, o que ajuda a respeitar limites de anexo e a economizar armazenamento. A ferramenta permite escolher o nível de compressão conforme a necessidade.',
      'O processamento ocorre no navegador e mantém o documento no seu dispositivo. Sempre confira o resultado para garantir que a qualidade continua adequada.'
    ],
    steps: [
      'Abra Comprimir PDF e selecione o documento.',
      'Escolha o nível de compressão desejado.',
      'Aguarde o processamento e compare o tamanho final.',
      'Baixe o PDF comprimido.'
    ],
    highlights: [
      'Redução de tamanho ajustável',
      'Opções de qualidade',
      'Processamento local',
      'Resultado baixado diretamente'
    ],
    tips: [
      'Compressão agressiva pode deixar imagens e textos menores menos nítidos.',
      'Para documentos com muitas imagens, o ganho costuma ser maior.',
      'Guarde o original caso precise de máxima qualidade depois.'
    ],
    faq: [
      ['A compressão é reversível?', 'Não. O PDF comprimido é um novo arquivo; mantenha o original para reverter.'],
      ['Quanto o arquivo diminui?', 'Depende do conteúdo. PDFs com imagens grandes costumam reduzir mais.'],
      ['O texto perde qualidade?', 'O texto geralmente permanece legível; imagens podem ser suavizadas conforme o nível escolhido.']
    ],
    related: ['pdf-jpg', 'merge', 'protect']
  },
  protect: {
    slug: 'proteger-pdf-com-senha',
    title: 'Proteger PDF com senha online',
    meta: 'Adicione senha a um PDF para restringir a abertura do arquivo. Criptografia aplicada no navegador, sem upload.',
    intro: [
      'Proteger um PDF com senha ajuda a evitar acesso não autorizado ao conteúdo. A ferramenta aplica criptografia ao arquivo e define a senha necessária para abri-lo.',
      'A operação é feita localmente. A senha não é enviada para servidores e não é armazenada pelo PDF Toolbox; guarde-a com segurança, pois sem ela o arquivo não poderá ser aberto.'
    ],
    steps: [
      'Abra Proteger PDF com senha e selecione o documento.',
      'Defina uma senha forte e confirme.',
      'Aplique a proteção.',
      'Baixe o PDF protegido e teste a abertura.'
    ],
    highlights: [
      'Criptografia do arquivo',
      'Senha definida por você',
      'Processamento local',
      'Compatível com leitores comuns'
    ],
    tips: [
      'Use uma senha longa e exclusiva, de preferência com gerenciador de senhas.',
      'Não há recuperação de senha: sem ela, o conteúdo não pode ser aberto.',
      'Proteção por senha não impede a captura de tela por quem já tem acesso ao documento aberto.'
    ],
    faq: [
      ['O PDF Toolbox guarda minha senha?', 'Não. A senha é usada apenas no processamento local e não é transmitida.'],
      ['Consigo remover a senha depois?', 'Sim, usando a ferramenta de desbloqueio se você souber a senha.'],
      ['A proteção impede impressão e cópia?', 'A ferramenta aplica proteção de abertura por senha; restrições adicionais dependem do formato e do leitor.']
    ],
    related: ['unlock', 'sign', 'compress']
  },
  unlock: {
    slug: 'desbloquear-pdf',
    title: 'Desbloquear PDF com senha conhecida',
    meta: 'Remova a senha de um PDF quando você já a conhece, para facilitar o uso cotidiano. Processamento local.',
    intro: [
      'O desbloqueio remove a proteção de abertura de um PDF quando você informa a senha correta. É útil para documentos próprios que você não quer digitar a senha a cada acesso.',
      'Esta ferramenta não descobre nem quebra senhas. Ela apenas remove uma proteção que você já pode contornar legitimamente.'
    ],
    steps: [
      'Abra Desbloquear PDF com senha conhecida e selecione o arquivo.',
      'Digite a senha atual do documento.',
      'Execute o desbloqueio.',
      'Baixe a versão sem senha e guarde-a com cuidado.'
    ],
    highlights: [
      'Remove a senha de abertura',
      'Requer a senha correta',
      'Não quebra proteções',
      'Processamento no navegador'
    ],
    tips: [
      'Use apenas em documentos que você tem direito de modificar.',
      'O arquivo desbloqueado fica sem proteção; armazene-o em local seguro.',
      'Se você esqueceu a senha, esta ferramenta não pode ajudar.'
    ],
    faq: [
      ['A ferramenta descobre senhas?', 'Não. É necessário informar a senha correta para remover a proteção.'],
      ['O PDF original é alterado?', 'Não. Uma nova versão desbloqueada é gerada.'],
      ['Posso desbloquear qualquer PDF?', 'Somente aqueles cuja senha você conhece e que você tem autorização para modificar.']
    ],
    related: ['protect', 'sign', 'organize']
  },
  sign: {
    slug: 'assinar-pdf',
    title: 'Assinar PDF visualmente online',
    meta: 'Adicione uma assinatura visual ou rubrica a um PDF, escolhendo página e posição. Processamento local no navegador.',
    intro: [
      'A assinatura visual insere uma imagem ou traço de assinatura na página do PDF. É adequada para orçamentos, recibos e documentos internos que exigem uma marca visual.',
      'Importante: assinatura visual não é o mesmo que assinatura digital com certificado. Para validade jurídica com certificado ICP-Brasil, use uma ferramenta específica.'
    ],
    steps: [
      'Abra Assinar PDF e selecione o documento.',
      'Crie ou selecione sua assinatura visual.',
      'Escolha a página e a posição.',
      'Aplique e baixe o PDF assinado.'
    ],
    highlights: [
      'Assinatura visual personalizada',
      'Posicionamento na página',
      'Processamento local',
      'Download imediato'
    ],
    tips: [
      'Use uma imagem de assinatura com fundo transparente para melhor resultado.',
      'Confira se a assinatura não cobre informações importantes.',
      'Para contratos que exigem validade jurídica, prefira assinatura digital certificada.'
    ],
    faq: [
      ['A assinatura tem validade jurídica?', 'A assinatura visual é uma marca gráfica. Validade jurídica com certificado exige assinatura digital específica.'],
      ['Posso assinar várias páginas?', 'Sim, conforme as opções de posicionamento da ferramenta.'],
      ['Minha assinatura é enviada?', 'Não. Ela é aplicada localmente ao PDF.']
    ],
    related: ['watermark', 'protect', 'organize']
  },
  'photo-pdf': {
    slug: 'fotos-para-pdf',
    title: 'Criar PDF a partir de fotos online',
    meta: 'Converta fotos em um PDF organizado, com uma página por imagem. Sem upload e sem instalar aplicativo.',
    intro: [
      'Criar um PDF a partir de fotos é útil para digitalizar documentos com o celular, montar portfólios ou enviar comprovantes em um único arquivo. A ferramenta organiza as imagens em páginas.',
      'As fotos são processadas no navegador. Você pode ordenar os arquivos antes de gerar o PDF e baixar o resultado na hora.'
    ],
    steps: [
      'Abra Criar PDF a partir de fotos e selecione as imagens.',
      'Ordene as fotos conforme a sequência desejada.',
      'Confira a prévia das páginas.',
      'Gere e baixe o PDF.'
    ],
    highlights: [
      'Uma foto por página',
      'Ordenação antes da geração',
      'Ideal para digitalizações rápidas',
      'Conversão local'
    ],
    tips: [
      'Fotografe documentos com boa iluminação e sem sombras.',
      'Fotos na mesma orientação geram um PDF mais uniforme.',
      'Se o arquivo ficar grande, comprima o PDF depois.'
    ],
    faq: [
      ['As fotos perdem qualidade?', 'Elas são incorporadas ao PDF; a qualidade final depende da resolução original.'],
      ['Posso girar fotos antes de converter?', 'A orientação segue a imagem; ajuste a foto antes ou use a rotação no PDF gerado.'],
      ['Funciona offline?', 'Sim, depois que a página e as bibliotecas necessárias estiverem em cache.']
    ],
    related: ['images-pdf', 'compress', 'rotate']
  },
  'extract-text': {
    slug: 'extrair-texto-pdf',
    title: 'Extrair texto de PDF online',
    meta: 'Copie e baixe o texto contido em PDFs para reutilizar em documentos, planilhas e pesquisas. Processamento local.',
    intro: [
      'A extração de texto recupera o conteúdo textual de um PDF para que você possa copiar, pesquisar ou importar em outro programa. É útil para relatórios, artigos e contratos.',
      'PDFs digitalizados como imagem não têm texto embutido. Nesses casos, é preciso aplicar reconhecimento óptico de caracteres (OCR) antes de extrair.'
    ],
    steps: [
      'Abra Extrair texto de PDF e selecione o documento.',
      'Escolha as páginas ou o intervalo desejado.',
      'Execute a extração e revise o texto.',
      'Copie o conteúdo ou baixe o arquivo de texto.'
    ],
    highlights: [
      'Texto de uma ou várias páginas',
      'Revisão antes de baixar',
      'Sem upload do documento',
      'Compatível com PDFs digitais'
    ],
    tips: [
      'Ordem de leitura em colunas pode variar; revise o resultado.',
      'Tabelas podem perder o alinhamento.',
      'Para PDFs escaneados, use OCR antes da extração.'
    ],
    faq: [
      ['Por que o texto não aparece?', 'O PDF pode ser uma imagem digitalizada sem camada de texto.'],
      ['A extração preserva parágrafos?', 'Ela tenta manter quebras, mas o resultado pode variar conforme o layout.'],
      ['Posso extrair apenas uma página?', 'Sim, informe a página ou o intervalo desejado.']
    ],
    related: ['pdf-text', 'reader', 'compress']
  }
};

const byId = new Map(tools.map((tool) => [tool.id, tool]));

function head({ title, description, canonical, type = 'website', schema = '' }) {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#090b0a" />
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:type" content="${type}" />
    <meta property="og:site_name" content="PDF Toolbox" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${SITE}/assets/icons/icon-512.png" />
    <meta property="og:image:width" content="512" />
    <meta property="og:image:height" content="512" />
    <meta property="og:image:alt" content="Ícone do PDF Toolbox" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${SITE}/assets/icons/icon-512.png" />
    <title>${esc(title)}</title>
    <link rel="manifest" href="../manifest.webmanifest" />
    <link rel="icon" type="image/svg+xml" href="../assets/icons/icon.svg" />
    <link rel="icon" type="image/png" sizes="32x32" href="../assets/icons/favicon-32.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="../assets/icons/apple-touch-icon.png" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="../css/style.css?v=${VERSION}" />
    <link rel="stylesheet" href="../css/responsive.css?v=${VERSION}" />
    <script type="module" src="../js/pwa.js?v=${VERSION}"></script>
    <script type="module" src="../js/consent.js?v=${VERSION}"></script>
${schema}
  </head>`;
}

function header(active = '') {
  return `  <body>
    <a class="skip-link" href="#conteudo">Ir para o conteúdo</a>
    <div class="site-shell page-shell">
      <header class="topbar">
        <a class="brand" href="../index.html" aria-label="PDFToolbox — página inicial">
          <span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span>
          <span>PDF<span class="brand-light">Toolbox</span></span>
        </a>
        <nav class="top-nav" aria-label="Navegação principal">
          <a class="nav-link${active === 'tools' ? ' active' : ''}" href="../ferramentas/">Ferramentas</a>
          <a class="nav-link" href="../index.html#como-funciona">Como funciona</a>
        </nav>
        <div class="topbar-actions">
          <a class="privacy-pill" href="../privacidade.html"><span class="status-dot"></span> Privacidade</a>
        </div>
      </header>`;
}

function footer() {
  return `      <footer class="footer">
        <a class="brand footer-brand" href="../index.html" aria-label="PDFToolbox — página inicial">
          <span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span>
          <span>PDF<span class="brand-light">Toolbox</span></span>
        </a>
        <p>Feito para deixar o trabalho com PDFs mais simples.</p>
        <span class="footer-note"><span class="status-dot"></span> Processamento local no navegador. Sem envio de arquivos.</span>
        <nav class="footer-links" aria-label="Informações e privacidade">
          <a href="../ferramentas/">Ferramentas</a>
          <a href="../privacidade.html">Privacidade</a>
          <a href="../termos.html">Termos</a>
          <a href="../cookies.html">Cookies</a>
          <a href="../contato.html">Contato</a>
          <button type="button" data-consent-open>Preferências de cookies</button>
        </nav>
        <span class="copyright">© 2026 PDF Toolbox · v1.0.2</span>
      </footer>
    </div>
  </body>
</html>
`;
}

function relatedCards(ids) {
  return ids
    .map((id) => {
      const content = toolContent[id];
      const tool = byId.get(id);
      if (!content || !tool) return '';
      return `          <a class="related-card" href="${content.slug}.html">
            <strong>${esc(tool.name)}</strong>
            <span>${esc(content.meta.split('.')[0])}.</span>
          </a>`;
    })
    .join('\n');
}

function faqMarkup(faq) {
  return faq
    .map(
      ([q, a]) => `          <div class="faq-item">
            <h3>${esc(q)}</h3>
            <p>${esc(a)}</p>
          </div>`
    )
    .join('\n');
}

async function buildToolPage(id) {
  const content = toolContent[id];
  const tool = byId.get(id);
  if (!content || !tool) {
    console.warn('Ignorando ferramenta sem conteúdo:', id);
    return null;
  }
  const canonical = `${SITE}/ferramentas/${content.slug}.html`;
  const title = `${content.title} — PDF Toolbox`;
  const schema = `    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "PDF Toolbox", "item": "${SITE}/" },
              { "@type": "ListItem", "position": 2, "name": "Ferramentas", "item": "${SITE}/ferramentas/" },
              { "@type": "ListItem", "position": 3, "name": ${JSON.stringify(tool.name)}, "item": "${canonical}" }
            ]
          },
          {
            "@type": "SoftwareApplication",
            "name": ${JSON.stringify(tool.name)},
            "url": "${canonical}",
            "applicationCategory": "UtilitiesApplication",
            "operatingSystem": "Any",
            "inLanguage": "pt-BR",
            "isAccessibleForFree": true,
            "offers": { "@type": "Offer", "price": "0", "priceCurrency": "BRL" },
            "description": ${JSON.stringify(content.meta)}
          },
          {
            "@type": "FAQPage",
            "mainEntity": [
${content.faq
  .map(
    ([q, a]) => `              { "@type": "Question", "name": ${JSON.stringify(q)}, "acceptedAnswer": { "@type": "Answer", "text": ${JSON.stringify(a)} } }`
  )
  .join(',\n')}
            ]
          }
        ]
      }
    </script>`;

  const html = `${head({ title, description: content.meta, canonical, schema })}
${header('tools')}

      <main class="page-main" id="conteudo">
        <nav class="page-eyebrow" aria-label="Trilha de navegação">
          <a href="../ferramentas/">Ferramentas</a> <span aria-hidden="true">/</span> <span>${esc(tool.category)}</span>
        </nav>
        <h1>${esc(content.title)}</h1>
        <p class="page-lead">${esc(content.intro[0])}</p>
        <div class="page-actions">
          <a class="button button-primary" href="../index.html?tool=${esc(id)}">Abrir ferramenta <span aria-hidden="true">↗</span></a>
          <a class="button" href="../ferramentas/">Ver todas as ferramentas</a>
        </div>
        <p class="page-note">Gratuito · Processamento local no navegador · Até 50 MB por arquivo</p>

        <p>${esc(content.intro[1])}</p>

        <h2>O que a ferramenta faz</h2>
        <ul>
${content.highlights.map((item) => `          <li>${esc(item)}</li>`).join('\n')}
        </ul>

        <h2>Como usar</h2>
        <ol class="steps-list">
${content.steps.map((step) => `          <li>${esc(step)}</li>`).join('\n')}
        </ol>

        <h2>Dicas para um bom resultado</h2>
        <ul>
${content.tips.map((tip) => `          <li>${esc(tip)}</li>`).join('\n')}
        </ul>

        <div class="page-card">
          <h2 style="margin-top:0">Privacidade</h2>
          <p style="margin-bottom:0">
            O ${esc(tool.name)} é executado no seu navegador. O arquivo não é enviado
            para servidores do PDF Toolbox. Saiba mais na
            <a href="../privacidade.html">Política de Privacidade</a>.
          </p>
        </div>

        <h2>Perguntas frequentes</h2>
${faqMarkup(content.faq)}

        <h2>Ferramentas relacionadas</h2>
        <div class="related-grid">
${relatedCards(content.related)}
        </div>

        <p class="page-note">
          Categoria: ${esc(tool.category)}. Veja o
          <a href="../ferramentas/">catálogo completo de ferramentas de PDF</a>.
        </p>
      </main>

${footer()}`;
  await writeFile(new URL(`../ferramentas/${content.slug}.html`, import.meta.url), html, 'utf8');
  return { id, slug: content.slug };
}

function catalogCard(tool) {
  if (!tool.available) {
    return `          <article class="page-card">
            <h3 style="margin-top:0">${esc(tool.name)}</h3>
            <p style="margin-bottom:0">${esc(tool.description)} <span class="page-note">Indisponível nesta versão.</span></p>
          </article>`;
  }
  const content = toolContent[tool.id];
  const href = content ? `./${content.slug}.html` : `../index.html?tool=${esc(tool.id)}`;
  return `          <a class="related-card" href="${href}">
            <strong>${esc(tool.name)}</strong>
            <span>${esc(tool.description)}</span>
          </a>`;
}

async function buildCatalogPage() {
  const canonical = `${SITE}/ferramentas/`;
  const available = tools.filter((tool) => tool.available).length;
  const groups = [];
  for (const category of [...new Set(tools.map((tool) => tool.category))]) {
    const list = tools.filter((tool) => tool.category === category);
    groups.push(`        <h2>${esc(category)}</h2>
        <p>${esc(list[0]?.description || '')} ${list.filter((t) => t.available).length} de ${list.length} ferramentas disponíveis nesta categoria.</p>
        <div class="related-grid">
${list.map(catalogCard).join('\n')}
        </div>`);
  }

  const schema = `    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "PDF Toolbox", "item": "${SITE}/" },
              { "@type": "ListItem", "position": 2, "name": "Ferramentas", "item": "${canonical}" }
            ]
          },
          {
            "@type": "CollectionPage",
            "name": "Ferramentas de PDF — PDF Toolbox",
            "url": "${canonical}",
            "inLanguage": "pt-BR",
            "isPartOf": { "@type": "WebSite", "name": "PDF Toolbox", "url": "${SITE}/" }
          }
        ]
      }
    </script>`;

  const html = `${head({
    title: 'Ferramentas de PDF gratuitas — PDF Toolbox',
    description: `Catálogo com ${tools.length} ferramentas para PDF: unir, dividir, organizar, comprimir, converter, proteger, assinar e mais. ${available} disponíveis para uso local no navegador.`,
    canonical,
    schema
  })}
${header('tools')}

      <main class="page-main" id="conteudo">
        <span class="page-eyebrow">CATÁLOGO COMPLETO</span>
        <h1>Ferramentas de PDF</h1>
        <p class="page-lead">
          ${available} ferramentas disponíveis para trabalhar com PDFs direto no
          navegador, com processamento local e sem upload dos seus documentos.
          Escolha uma categoria ou abra o aplicativo para buscar por nome.
        </p>
        <div class="page-actions">
          <a class="button button-primary" href="../index.html#ferramentas">Abrir o aplicativo <span aria-hidden="true">↗</span></a>
          <a class="button" href="../privacidade.html">Como funciona a privacidade</a>
        </div>

        <div class="page-grid">
          <div class="page-card">
            <h3 style="margin-top:0">Processamento local</h3>
            <p style="margin-bottom:0">Os arquivos são lidos e transformados no seu navegador, não em um servidor remoto.</p>
          </div>
          <div class="page-card">
            <h3 style="margin-top:0">Sem cadastro</h3>
            <p style="margin-bottom:0">Não é necessário criar conta nem informar e-mail para usar as ferramentas.</p>
          </div>
          <div class="page-card">
            <h3 style="margin-top:0">Limite de 50 MB</h3>
            <p style="margin-bottom:0">Cada arquivo pode ter até 50 MB. PDFs muito grandes dependem da memória do dispositivo.</p>
          </div>
        </div>

${groups.join('\n\n')}

        <h2>Ferramentas planejadas</h2>
        <p>
          Alguns recursos aparecem como indisponíveis porque exigem tecnologia que
          ainda não está disponível de forma confiável no navegador, como redação
          definitiva de conteúdo, validação de assinatura digital e conformidade
          PDF/A. Elas permanecem no catálogo para transparência.
        </p>
      </main>

${footer()}`;
  await writeFile(new URL('../ferramentas/index.html', import.meta.url), html, 'utf8');
  return { slug: 'index' };
}

async function buildSitemap(slugs) {
  const urls = [
    ['/', '1.0'],
    ['/ferramentas/', '0.9'],
    ['/privacidade.html', '0.4'],
    ['/termos.html', '0.3'],
    ['/cookies.html', '0.3'],
    ['/contato.html', '0.4'],
    ...slugs.map((slug) => [`/ferramentas/${slug}.html`, '0.8'])
  ];
  const body = urls
    .map(
      ([path, priority]) => `  <url>
    <loc>${SITE}${path}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>${path === '/' ? 'weekly' : 'monthly'}</changefreq>
    <priority>${priority}</priority>
  </url>`
    )
    .join('\n');
  await writeFile(
    new URL('../sitemap.xml', import.meta.url),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    'utf8'
  );
}

await mkdir(new URL('../ferramentas', import.meta.url), { recursive: true });
const built = [];
for (const id of Object.keys(toolContent)) {
  const result = await buildToolPage(id);
  if (result) built.push(result.slug);
}
await buildCatalogPage();
await buildSitemap(built);

console.log(`Páginas geradas: ${built.length} ferramentas + catálogo + sitemap.`);
console.log(built.join('\n'));
