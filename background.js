const api = globalThis.browser ?? globalThis.chrome;
const FILES = ['src/stats.js', 'src/data.js', 'src/slides.js', 'src/music.js', 'src/wrapped.js'];

// MAIN world: fetch runs as the page itself, so the Odoo session cookie goes along.
const inject = (tabId) => api.scripting.executeScript({target: {tabId}, world: 'MAIN', files: FILES});

api.action.onClicked.addListener(async (tab) => {
  try {
    await inject(tab.id);
  } catch {
    // Browser pages and stores refuse injection: open odoo.com and start there once it has loaded.
    // shortcut: the listener lives in memory, so a worker stopped before the page loads drops it; the user then clicks the button.
    const created = await api.tabs.create({url: 'https://www.odoo.com/odoo'});
    const onUpdated = (tabId, change) => {
      if (tabId !== created.id || change.status !== 'complete') return;
      api.tabs.onUpdated.removeListener(onUpdated);
      inject(tabId).catch(() => {});
    };
    api.tabs.onUpdated.addListener(onUpdated);
  }
});

api.runtime.onMessage.addListener((message, sender) => {
  if (message === 'open-wrapped' && sender.tab) inject(sender.tab.id);
});
