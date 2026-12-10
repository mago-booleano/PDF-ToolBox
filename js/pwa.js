/* PDF Toolbox — instalação do PWA, atualizações e estado offline. */
const installTriggers = document.querySelectorAll('[data-install]');
const installStatus = document.querySelector('#install-status');
const installDialog = document.querySelector('#install-dialog');
const dialogIntro = document.querySelector('#install-dialog-intro');
const dialogSteps = document.querySelector('#install-dialog-steps');
const toastHost = document.querySelector('#pwa-toasts');

let deferredPrompt = null;
let registration = null;
let updateWorker = null;
let installedThisSession = false;
let hadController = Boolean(navigator.serviceWorker?.controller);

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    window.navigator.standalone === true
  );
}

function isIOS() {
  const ua = navigator.userAgent || '';
  const iOSDevice = /iPad|iPhone|iPod/.test(ua);
  const iPadDesktop = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iOSDevice || iPadDesktop;
}

function isSafari() {
  const ua = navigator.userAgent || '';
  return /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|CriOS|Android/.test(ua);
}

function showToast(message, options = {}) {
  if (!toastHost) return;
  const { actionLabel, onAction, duration = 6000 } = options;
  const toast = document.createElement('div');
  toast.className = 'pwa-toast';
  toast.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.textContent = message;
  toast.append(text);

  let timer = null;
  const dismiss = () => {
    if (timer) clearTimeout(timer);
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 220);
  };

  if (actionLabel && onAction) {
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'pwa-toast-action';
    action.textContent = actionLabel;
    action.addEventListener('click', () => {
      onAction();
      dismiss();
    });
    toast.append(action);
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'pwa-toast-close';
  close.setAttribute('aria-label', 'Fechar aviso');
  close.textContent = '×';
  close.addEventListener('click', dismiss);
  toast.append(close);

  toastHost.append(toast);
  if (duration > 0) timer = setTimeout(dismiss, duration);
}

function refreshInstallState() {
  const installed = isStandalone() || installedThisSession;
  document.documentElement.classList.toggle('pwa-installed', installed);
  installTriggers.forEach((trigger) => {
    trigger.hidden = installed;
  });
  if (installStatus) {
    installStatus.textContent = installed
      ? 'Aplicativo instalado neste dispositivo. Abra pelo ícone na tela inicial.'
      : 'Funciona em Android, iPhone, iPad e computadores. Sem loja de aplicativos.';
  }
}

function openInstallInstructions() {
  if (!installDialog || typeof installDialog.showModal !== 'function') {
    showToast('Abra o menu do navegador e escolha "Instalar aplicativo".', { duration: 9000 });
    return;
  }

  let intro = 'Adicione o PDF Toolbox à tela inicial e abra como um aplicativo.';
  let steps = [
    'Abra o menu do navegador (⋮ ou ⋯).',
    'Escolha "Instalar aplicativo" ou "Adicionar à tela inicial".',
    'Confirme para criar o ícone do PDF Toolbox.'
  ];

  if (isIOS()) {
    intro = 'No iPhone ou iPad, a instalação é feita pelo Safari em poucos toques.';
    steps = [
      'Toque no botão Compartilhar (□ com uma seta para cima).',
      'Role a lista e toque em "Adicionar à Tela de Início".',
      'Confirme em "Adicionar" para criar o ícone.'
    ];
  } else if (isSafari()) {
    intro = 'No Safari do Mac, adicione o site ao Dock para abrir como aplicativo.';
    steps = [
      'Clique em "Arquivo" na barra de menus.',
      'Escolha "Adicionar ao Dock".',
      'Confirme em "Adicionar".'
    ];
  } else if (!deferredPrompt) {
    intro = 'Seu navegador pode oferecer a instalação pelo menu ou pela barra de endereço.';
  }

  dialogIntro.textContent = intro;
  dialogSteps.replaceChildren(
    ...steps.map((step) => {
      const item = document.createElement('li');
      item.textContent = step;
      return item;
    })
  );
  installDialog.showModal();
}

async function requestInstall() {
  if (isStandalone()) {
    refreshInstallState();
    return;
  }

  if (!deferredPrompt) {
    openInstallInstructions();
    return;
  }

  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  promptEvent.prompt();
  try {
    const choice = await promptEvent.userChoice;
    if (choice.outcome === 'accepted') {
      showToast('Instalando o PDF Toolbox…');
    }
  } catch (error) {
    console.warn('[PWA] Instalação não concluída:', error);
  }
  refreshInstallState();
}

installTriggers.forEach((trigger) => {
  trigger.addEventListener('click', requestInstall);
});

if (installDialog) {
  installDialog.addEventListener('click', (event) => {
    if (event.target === installDialog) installDialog.close();
  });
  document.querySelectorAll('[data-dialog-close]').forEach((button) => {
    button.addEventListener('click', () => installDialog.close());
  });
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  refreshInstallState();
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  installedThisSession = true;
  refreshInstallState();
  showToast('PDF Toolbox instalado. O ícone já está na tela inicial.');
});

const standaloneQuery = window.matchMedia('(display-mode: standalone)');
if (standaloneQuery.addEventListener) {
  standaloneQuery.addEventListener('change', refreshInstallState);
}

function watchForUpdates() {
  if (!registration) return;
  registration.addEventListener('updatefound', () => {
    updateWorker = registration.installing;
    if (!updateWorker) return;
    updateWorker.addEventListener('statechange', () => {
      if (updateWorker.state === 'installed' && navigator.serviceWorker.controller) {
        // Aplica a atualização sem exigir ação do usuário; o app recarrega sozinho.
        updateWorker.postMessage('SKIP_WAITING');
      }
    });
  });
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  if (!secure) return;

  try {
    // Resolve a partir do módulo para funcionar também em subpáginas
    // (por exemplo, /ferramentas/unir-pdf.html).
    const swUrl = new URL('../sw.js', import.meta.url);
    const scope = new URL('../', import.meta.url);
    registration = await navigator.serviceWorker.register(swUrl.href, {
      scope: scope.pathname,
      updateViaCache: 'none'
    });
    watchForUpdates();
    registration.update().catch(() => {});
  } catch (error) {
    console.warn('[PWA] Não foi possível registrar o service worker:', error);
  }
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // A primeira instalação não deve recarregar; atualizações sim.
    if (!hadController) {
      hadController = true;
      return;
    }
    window.location.reload();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && registration) {
    registration.update().catch(() => {});
  }
});

window.addEventListener('online', () => {
  showToast('Conexão restabelecida.');
});

window.addEventListener('offline', () => {
  showToast('Você está offline. As ferramentas e bibliotecas já carregadas continuam funcionando.', {
    duration: 9000
  });
});

refreshInstallState();
window.addEventListener('load', registerServiceWorker, { once: true });
