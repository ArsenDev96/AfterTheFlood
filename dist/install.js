'use strict';

const installButton = document.querySelector('#install-game');
const installHelp = document.querySelector('#install-help');
let installPrompt;

const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const installInstructions = appleMobile
  ? 'Open this link in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App, tap Add, and launch the game from its icon.'
  : 'Open your browser menu and look for Install app or Add to Home screen. Then launch After the Flood from its icon.';

if (!standalone) {
  installButton.hidden = false;

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
  });

  installButton.addEventListener('click', async () => {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = undefined;
      try {
        await prompt.prompt();
        return;
      } catch {
        // Show the browser menu instructions if the prompt is unavailable.
      }
    }
    installHelp.textContent = installInstructions;
    installHelp.hidden = !installHelp.hidden;
    installButton.setAttribute('aria-expanded', String(!installHelp.hidden));
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = undefined;
    installButton.hidden = true;
    installHelp.hidden = true;
  });
}
