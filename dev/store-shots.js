// Store screenshots, 1280x800, from the demo page (fake data only).
// Run with the Playwright MCP browser_run_code_unsafe (filename) while `python3 -m http.server 8765` serves this folder.
async (page) => {
  const OUT = '/home/odoo/Documents/odoo-wrapped/store/screenshots/';
  const SHOTS = [
    {file: '1-start.png', profile: 'dev', title: 'Your year in Odoo, in one click', text: 'Click 🎁 Wrapped in Odoo\'s top bar. It finds what you did this year: timesheets, sales, pipeline, messages and meetings.'},
    {file: '2-hours.png', profile: 'dev', kicker: 'In ', title: 'Every hour, counted', text: 'Hours, streaks, your busiest month and the weekday you love most.'},
    {file: '3-sales.png', profile: 'sales', kicker: 'In ', title: 'Not on timesheets? Deals count too', text: 'Sales, win rate, messages and meetings get their own slides.'},
    {file: '4-hide-names.png', profile: 'dev', kicker: 'Your #1 project', hideNames: true, title: 'Hide client names in one tap', text: 'Blur every project and client name before you take a screenshot.'},
    {file: '5-sound.png', profile: 'dev', kicker: 'Your year has a sound', title: 'A soundtrack made from your data', text: 'Tempo, mood and key come from your year. Generated live, no audio files.'},
    {file: '6-card.png', profile: 'dev', kicker: 'That\'s a wrap', title: 'A card to share, numbers only', text: 'No client or customer names on it, and nothing ever leaves your browser.'},
  ];
  await page.setViewportSize({width: 1280, height: 800});
  await page.addInitScript(() => localStorage.clear());
  const kicker = () => page.evaluate(() => document.querySelector('odoo-wrapped').shadowRoot.querySelector('.slide:not(.leaving) .kicker')?.textContent || '');
  for (const shot of SHOTS) {
    await page.goto(`http://127.0.0.1:8765/dev/demo.html?profile=${shot.profile}`);
    await page.waitForFunction(() => document.querySelector('odoo-wrapped')?.shadowRoot.querySelector('[data-act=play]'), null, {timeout: 20000});
    await page.evaluate(({title, text}) => {
      const root = document.querySelector('odoo-wrapped').shadowRoot;
      const style = document.createElement('style');
      style.textContent = `
        .backdrop { justify-content: flex-end; padding-right: 120px; backdrop-filter: none;
          background: radial-gradient(120% 120% at 0% 0%, #8a5a7e 0%, #3a1b5c 45%, #17113a 100%); }
        .nav, .hint { display: none; }
        .caption { position: absolute; left: 96px; top: 50%; transform: translateY(-50%); width: 540px; color: #fff; }
        .caption small { display: block; margin-bottom: 22px; font: 800 15px/1 Inter, system-ui, sans-serif; letter-spacing: .18em; text-transform: uppercase; color: #ff9ad5; }
        .caption h2 { margin-bottom: 22px; font: 900 56px/1.02 Inter, system-ui, sans-serif; letter-spacing: -.035em; }
        .caption p { font: 500 22px/1.45 Inter, system-ui, sans-serif; opacity: .86; }`;
      root.append(style);
      const caption = document.createElement('div');
      caption.className = 'caption';
      caption.innerHTML = '<small>Wrapped for Odoo</small><h2></h2><p></p>';
      caption.querySelector('h2').textContent = title;
      caption.querySelector('p').textContent = text;
      root.querySelector('.backdrop').prepend(caption);
    }, shot);
    if (shot.kicker) {
      await page.evaluate(() => document.querySelector('odoo-wrapped').shadowRoot.querySelector('[data-act=play]').click());
      await page.waitForTimeout(400);
      await page.keyboard.press(' ');
      for (let step = 0; step < 30 && !(await kicker()).startsWith(shot.kicker); step++) {
        await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(200);
      }
      if (shot.hideNames) await page.keyboard.press('h');
    }
    await page.waitForTimeout(2800);
    await page.screenshot({path: OUT + shot.file});
  }
  return SHOTS.map((shot) => shot.file);
}
