
// Single-language bootloader.
(function() {
  // Application path.
  var appName = location.pathname.match(/\/([-\w]+)(\.html)?$/);
  appName = appName ? appName[1].replace('-', '/') : 'index';

  // Only one language.
  var lang = 'en';
  window['BlocklyGamesLanguages'] = [lang];
  window['BlocklyGamesLang'] = lang;

  // Load the language pack.
  var script = document.createElement('script');
  script.src = appName + '/generated/' + lang + '/compressed.js';
  script.type = 'text/javascript';
  // CKM Arcade: add the back link once the game bundle has built its DOM.
  script.onload = function() {
    var back = document.createElement('script');
    back.src = '/js/arcade-back.js';
    document.body.appendChild(back);
  };
  document.head.appendChild(script);
})();
