// On odoo.com: a "Wrapped" button in Odoo's top bar. Styles live in launcher.css.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const BUTTON_ID = 'odoo-wrapped-launcher';

  function addButton() {
    const systray = document.querySelector('.o_menu_systray');
    if (!systray || document.getElementById(BUTTON_ID)) return;
    const button = document.createElement('button');
    button.id = BUTTON_ID;
    button.type = 'button';
    button.title = 'Open my Wrapped for Odoo (Alt+Shift+W)';
    button.setAttribute('aria-label', 'Open my Wrapped for Odoo');
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg><span>Wrapped</span>';
    // Only a real click: page scripts calling .click() do not start it.
    button.addEventListener('click', (event) => event.isTrusted && api.runtime.sendMessage('open-wrapped'));
    systray.prepend(button);
  }

  // Odoo re-renders its navbar on navigation: put the button back whenever it disappears.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      addButton();
    });
  }).observe(document.documentElement, {childList: true, subtree: true});
})();
