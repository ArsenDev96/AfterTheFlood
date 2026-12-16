'use strict';

const gameView = document.querySelector('main');
const fullscreenButton = document.querySelector('#fullscreen');
let expandedInPage = false;

function syncGameView() {
  const nativeFullscreen = document.fullscreenElement === gameView;
  const expanded = nativeFullscreen || expandedInPage;
  gameView.classList.toggle('game-expanded', expanded);
  if (expanded) gameView.scrollTop = 0;
  fullscreenButton.textContent = nativeFullscreen
    ? 'Exit full screen'
    : expandedInPage ? 'Exit game view' : 'Full screen';
}

fullscreenButton.addEventListener('click', async () => {
  if (document.fullscreenElement === gameView) {
    await document.exitFullscreen();
    return;
  }
  if (expandedInPage) {
    expandedInPage = false;
    syncGameView();
    return;
  }
  if (document.fullscreenEnabled && typeof gameView.requestFullscreen === 'function') {
    try {
      await gameView.requestFullscreen();
      return;
    } catch {
      // A browser or embedded preview can deny native fullscreen.
    }
  }
  expandedInPage = true;
  syncGameView();
});

document.addEventListener('fullscreenchange', syncGameView);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && expandedInPage) {
    expandedInPage = false;
    syncGameView();
  }
});
fullscreenButton.hidden = false;
