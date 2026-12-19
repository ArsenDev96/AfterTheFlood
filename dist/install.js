'use strict';
// The header's Install game button. Where the browser offers its own install prompt
// (beforeinstallprompt), the button opens that prompt directly. iPhone and iPad have no
// such prompt, so there it opens the Add to Home Screen steps (#install-sheet, via ui.js).
// Anywhere else, and in the installed app, the button stays hidden.

const installButton = document.querySelector('#install-game');
const installedView = matchMedia('(display-mode: standalone)');
let installPrompt;

const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => installedView.matches || navigator.standalone === true;
// Install moments for analytics.js; a no-op without it, and never an error.
const reportInstall = (name, detail) => { try { globalThis.GameAnalytics?.report?.(name, detail); } catch {} };

function syncInstallButton() {
  installButton.hidden = installed() || !(appleMobile || installPrompt);
}

if (appleMobile) {
  installButton.setAttribute('aria-haspopup', 'dialog');
  installButton.setAttribute('aria-controls', 'install-sheet');
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  syncInstallButton();
});

installButton.addEventListener('click', async () => {
  if (!installPrompt) {
    if (appleMobile) reportInstall('pwa_install_requested', {method: 'ios_instructions'});
    return;
  }
  reportInstall('pwa_install_requested', {method: 'browser_prompt'});
  // A prompt can be shown only once. The browser sends a new one later if it can.
  const prompt = installPrompt;
  installPrompt = undefined;
  syncInstallButton();
  try {
    await prompt.prompt();
  } catch {
    // The browser refused to show the prompt.
  }
});

window.addEventListener('appinstalled', () => {
  reportInstall('pwa_installed');
  installPrompt = undefined;
  syncInstallButton();
});
installedView.addEventListener?.('change', syncInstallButton);
syncInstallButton();
