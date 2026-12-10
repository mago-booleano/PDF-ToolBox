/* PDF Toolbox — consentimento de cookies e tecnologias de publicidade.
 *
 * Não carrega nenhum script de terceiros por conta própria. A escolha fica
 * salva apenas no localStorage do dispositivo. Quando o Google AdSense for
 * aprovado, carregue o script de anúncios somente depois de
 * `pdfToolboxConsent.get()?.choice === 'accepted'`, usando o ID real do
 * publisher (nunca invente um ID).
 */
const STORAGE_KEY = 'pdf-toolbox-consent';
const CONSENT_VERSION = 1;

let banner = null;

function readConsent() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.version === CONSENT_VERSION ? parsed : null;
  } catch (error) {
    return null;
  }
}

function saveConsent(choice) {
  const value = {
    choice,
    version: CONSENT_VERSION,
    date: new Date().toISOString()
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch (error) {
    // Sem localStorage o banner ainda funciona durante a sessão.
  }
  window.dispatchEvent(new CustomEvent('pdf-toolbox-consent', { detail: value }));
  return value;
}

function buildBanner() {
  if (banner) return banner;

  const cookiesUrl = new URL('../cookies.html', import.meta.url).href;
  banner = document.createElement('section');
  banner.className = 'consent-banner';
  banner.setAttribute('role', 'dialog');
  banner.setAttribute('aria-modal', 'false');
  banner.setAttribute('aria-labelledby', 'consent-title');
  banner.innerHTML =
    '<div class="consent-copy">' +
    '<strong id="consent-title">Cookies e privacidade</strong>' +
    '<p>Usamos apenas armazenamento local essencial para lembrar sua escolha. ' +
    'Com o seu consentimento, podemos usar cookies de publicidade (Google AdSense) ' +
    'para manter o PDF Toolbox gratuito. Seus PDFs nunca são enviados por este site.</p>' +
    '</div>' +
    '<div class="consent-actions">' +
    '<button type="button" class="consent-button consent-reject">Recusar</button>' +
    '<button type="button" class="consent-button consent-accept">Aceitar</button>' +
    '<a class="consent-link" href="' + cookiesUrl + '">Saiba mais</a>' +
    '</div>';

  banner.querySelector('.consent-accept').addEventListener('click', () => {
    saveConsent('accepted');
    closeBanner();
  });
  banner.querySelector('.consent-reject').addEventListener('click', () => {
    saveConsent('rejected');
    closeBanner();
  });

  document.body.append(banner);
  return banner;
}

function closeBanner() {
  if (!banner) return;
  banner.classList.add('is-closing');
  const current = banner;
  banner = null;
  setTimeout(() => current.remove(), 200);
}

export function getConsent() {
  return readConsent();
}

export function openConsentBanner() {
  buildBanner();
  banner.classList.remove('is-closing');
}

if (typeof window !== 'undefined') {
  window.pdfToolboxConsent = {
    get: getConsent,
    open: openConsentBanner
  };
}

document.querySelectorAll('[data-consent-open]').forEach((trigger) => {
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    openConsentBanner();
  });
});

readConsent();
if (!readConsent()) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', openConsentBanner, { once: true });
  } else {
    openConsentBanner();
  }
}
