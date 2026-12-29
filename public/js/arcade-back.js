// Injects a consistent "back to arcade" link into self-hosted games.
(function () {
  if (window.__ckmArcadeBackLoaded) return;
  window.__ckmArcadeBackLoaded = true;

  var gameMatch = window.location.pathname.match(/^\/games\/([a-z0-9-]+)\//);
  var gameId = gameMatch ? gameMatch[1] : null;
  if (gameId) document.documentElement.classList.add('arcade-game-' + gameId);

  if (!document.querySelector('link[href="/css/arcade-back.css"]')) {
    var style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = '/css/arcade-back.css';
    document.head.appendChild(style);
  }

  // Pages with a scrolling layout or a header/footer need the link in normal
  // flow so it never covers their content. Everything else gets the floating pill.
  var inlineMounts = {
    'darwins-garage': '.masthead__tools',
    'elevator-saga': '.header',
    'tensorflow-playground': 'header',
  };
  var inlineSelector = gameId ? inlineMounts[gameId] : null;

  var link = document.createElement('a');
  link.className = 'arcade-back' + (inlineSelector ? ' arcade-back-inline' : '');
  link.href = '/';
  link.setAttribute('aria-label', 'Back to CKM Arcade');
  link.title = 'Back to CKM Arcade';
  link.setAttribute('data-arcade-back', 'true');
  link.innerHTML =
    '<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">' +
    '<path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg><span>Arcade</span>';

  if (inlineSelector) {
    var mountInline = function () {
      var target = document.querySelector(inlineSelector);
      if (target) {
        if (!link.isConnected) target.insertBefore(link, target.firstChild);
        return;
      }
      if (document.body && !link.isConnected) document.body.appendChild(link);
    };
    if (document.body) mountInline();
    else document.addEventListener('DOMContentLoaded', mountInline);
    window.addEventListener('load', mountInline);
    return;
  }

  var mount = function () {
    if (!document.body) return;
    var existing = document.querySelector('.arcade-back');
    if (existing) {
      // Some games (Blockly Games) rebuild the body; make sure our link stays attached.
      if (existing !== link && !existing.hasAttribute('data-arcade-back')) existing.remove();
      if (link.isConnected) return;
    }
    document.body.appendChild(link);
  };

  var start = function () {
    mount();
    if (typeof MutationObserver !== 'undefined' && document.body) {
      var observer = new MutationObserver(function () {
        if (!link.isConnected) mount();
      });
      observer.observe(document.body, { childList: true });
    }
  };

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
  window.addEventListener('load', mount);
})();
