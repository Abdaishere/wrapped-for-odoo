// Story slides built from the year's stats: one block per source, the lead source first.
window.OdooWrappedSlides = (() => {
  const {MONTHS, WEEKDAYS} = window.OdooWrappedStats;

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
  // Client-identifying text: blurred when the viewer turns on "hide names".
  const nm = (value) => `<span class="nm">${esc(value)}</span>`;
  const fmt = (value, digits = 0) => Number(value).toLocaleString('en', {minimumFractionDigits: digits, maximumFractionDigits: digits});
  const pct = (share) => `${Math.round(share * 100)}%`;
  const money = (amount, currency) => `${fmt(amount)} ${currency || ''}`.trim();
  const dayLabel = (day, options = {month: 'short', day: 'numeric'}) => new Date(day * 86400000).toLocaleDateString('en', {...options, timeZone: 'UTC'});
  const hourLabel = (hour) => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
  const fitSize = (text, base = 13) => `${Math.max(6.5, Math.min(base, 170 / Math.max(String(text).length, 1))).toFixed(1)}cqw`;
  const plural = (count, word) => `${fmt(count)} ${word}${count === 1 ? '' : 's'}`;
  const monthChart = (values, peak) => {
    const top = Math.max(...values) || 1;
    return `<div class="chart in" style="--d:1">${values.map((value, month) => `
      <div class="col ${month === peak ? 'peak' : ''}" style="--h:${(value / top).toFixed(3)}; --i:${month}"><i></i><span>${MONTHS[month][0]}</span></div>`).join('')}
    </div>`;
  };

  function timesheetSlides(s, year, lead) {
    const slides = [];
    const add = (theme, html, options = {}) => slides.push({theme, html, ...options});
    const delta = s.previousHours ? (s.totalHours - s.previousHours) / s.previousHours : null;

    add('plum', `
      <p class="kicker in">In ${year} you logged</p>
      <div class="huge in" style="--d:1" data-count="${s.totalHours}">0</div>
      <p class="unit in" style="--d:2">hours</p>
      <p class="lead in" style="--d:3">That's ${fmt(s.totalHours / 8)} full workdays.<br>Or ${fmt(s.totalHours / 24)} days straight, no sleep.</p>
      ${delta === null ? '' : `<p class="chip in" style="--d:4">${delta >= 0 ? '▲' : '▼'} ${pct(Math.abs(delta))} vs ${year - 1}</p>`}`, {level: 1});

    if (s.topProjects.length) {
      const [top, ...rest] = s.topProjects;
      add('pink', `
        <p class="kicker in">Your #1 project</p>
        <p class="big in" style="--d:1; font-size:${fitSize(top.name)}">${nm(top.name)}</p>
        <p class="lead in" style="--d:2">${fmt(top.hours)} hours, ${pct(top.share)} of your year.</p>
        ${lead && rest.length ? `<ol class="ranks">${rest.map((project, index) => `
          <li class="in" style="--d:${index + 3}"><b>${index + 2}</b><span>${nm(project.name)}</span><em>${fmt(project.hours)}h</em></li>`).join('')}</ol>` : ''}`);
    }
    if (!lead) return slides;

    slides.splice(1, 0, {theme: 'lime', level: 2, html: `
      <p class="kicker in">You showed up on</p>
      <div class="huge in" style="--d:1" data-count="${s.workedDays}">0</div>
      <p class="unit in" style="--d:2">days</p>
      <div class="card in" style="--d:3"><b>${s.streak.length} days in a row</b>: your longest streak, ${dayLabel(s.streak.start)} to ${dayLabel(s.streak.end)}.</div>
      <p class="lead in" style="--d:4">It all started on ${dayLabel(s.firstDay, {month: 'long', day: 'numeric'})}, with <b>${nm(s.firstProject)}</b>.</p>`});

    slides.splice(2, 0, {theme: 'blue', level: 2, html: `
      <p class="kicker in">Your year, month by month</p>
      ${monthChart(s.monthly, s.peakMonth)}
      <p class="big in" style="--d:2">${MONTHS[s.peakMonth]}</p>
      <p class="lead in" style="--d:3">was your busiest month: ${fmt(s.monthly[s.peakMonth])} hours.</p>`});

    const busiestWeekdayHours = Math.max(...s.weekdayHours);
    slides.splice(3, 0, {theme: 'sun', html: `
      <p class="kicker in">Turns out you're a</p>
      <p class="big in" style="--d:1">${WEEKDAYS[s.favoriteWeekday]}<br>person.</p>
      <div class="bubbles in" style="--d:2">${s.weekdayHours.map((hours, day) => `
        <div class="bubble ${day === s.favoriteWeekday ? 'fav' : ''}" style="--s:${Math.max(hours / busiestWeekdayHours, 0.06).toFixed(3)}; --i:${day}"><b></b><span>${WEEKDAYS[day].slice(0, 2)}</span></div>`).join('')}
      </div>
      <p class="lead in" style="--d:3">${fmt(s.weekdayHours[s.favoriteWeekday])} hours on ${WEEKDAYS[s.favoriteWeekday]}s.${s.restDayHours >= 1 ? ` And ${fmt(s.restDayHours)} on your days off. We saw that.` : ''}</p>`});

    if (s.topTask) {
      add('night', `
        <p class="kicker in">Your most-played track</p>
        <div class="in" style="--d:1"><div class="vinyl"></div></div>
        <p class="big in" style="--d:2; font-size:${fitSize(s.topTask.name, 10)}">${nm(s.topTask.name)}</p>
        <p class="lead in" style="--d:3">${nm(s.topTask.project)}</p>
        <p class="chip in" style="--d:4">${fmt(s.topTask.hours, 1)}h, on repeat for ${s.topTask.days} days</p>`);
    }

    if (s.billableShare !== null) {
      const share = s.billableShare;
      const verdict = share >= 0.85 ? 'Customers got their money\'s worth.'
        : share >= 0.6 ? 'Mostly customer work, with time left to sharpen the saw.'
          : share >= 0.3 ? 'A healthy mix of customer work and everything that keeps the lights on.'
            : 'You kept the machine running behind the scenes.';
      add('teal', `
        <p class="kicker in">Billable hours</p>
        ${donut(share)}
        <p class="lead in" style="--d:2">${verdict}</p>`);
    }

    if (s.tasksDone) {
      add('cream', `
        ${fallingChecks()}
        <p class="kicker in">You closed</p>
        <div class="huge in" style="--d:1" data-count="${s.tasksDone}">0</div>
        <p class="unit in" style="--d:2">tasks</p>
        ${s.topTaskProject ? `<p class="lead in" style="--d:3">${s.topTaskProject.count} of them in <b>${nm(s.topTaskProject.name)}</b>.</p>` : ''}`);
    }

    const entry = s.longestEntry;
    add('sun', `
      <p class="kicker in">Your longest day</p>
      <p class="big date in" style="--d:1">${dayLabel(s.busiestDay.day, {weekday: 'long', month: 'long', day: 'numeric'})}</p>
      <div class="huge mid in" style="--d:2" data-count="${s.busiestDay.hours}" data-digits="1">0</div>
      <p class="unit in" style="--d:3">hours in one day</p>
      ${entry ? `<div class="card in" style="--d:4">Biggest single entry: <b>${fmt(entry.hours, 1)}h</b> on ${nm(entry.task || entry.project)}</div>` : ''}`);

    if (s.topWords.length >= 3) {
      add('lime', `
        <p class="kicker in">Your top genres</p>
        <p class="lead in" style="--d:1">a.k.a. the words you typed most</p>
        <div class="cloud">${s.topWords.map((word, index) => `<span class="in" style="--d:${(index * 0.6 + 2).toFixed(1)}; font-size:${(14 - index * 0.95).toFixed(1)}cqw">${nm(word.word)}</span>`).join('')}</div>
        <p class="fine in" style="--d:9">"${nm(s.topWords[0].word)}" showed up ${fmt(s.topWords[0].count)} times.</p>`);
    }

    const switching = s.contextsPerDay;
    add('blue', `
      <p class="kicker in">On an average day you jumped between</p>
      <div class="huge in" style="--d:1" data-count="${switching}" data-digits="1">0</div>
      <p class="unit in" style="--d:2">tasks</p>
      <div class="meter in" style="--d:3"><div class="track"><i style="--p:${Math.min((switching - 1) / 4, 1).toFixed(3)}"></i></div>
        <div class="ticks"><span>Deep focus</span><span>Balanced</span><span>Juggler</span></div></div>
      <p class="lead in" style="--d:4">${switching < 1.8 ? 'One thing at a time, done right.' : switching < 3 ? 'Enough variety to keep it fun.' : 'Your brain has more tabs open than your browser.'}</p>`);
    return slides;
  }

  function donut(share) {
    return `<div class="donut in" style="--d:1"><svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="50"/><circle class="value" cx="60" cy="60" r="50" style="--p:${share.toFixed(3)}"/></svg>
      <span data-count="${share * 100}" data-suffix="%">0%</span></div>`;
  }

  function fallingChecks(glyph = '✓') {
    const items = Array.from({length: 14}, (_, index) => `<i style="--x:${(index * 7.3 + 2) % 96}%; --s:${5 + (index * 37) % 7}cqw; --t:${(4 + (index * 13) % 5).toFixed(1)}s; --delay:-${(index * 0.7).toFixed(1)}s; --r:${index % 2 ? 40 : -40}deg">${glyph}</i>`).join('');
    return `<div class="checks" aria-hidden="true">${items}</div>`;
  }

  function salesSlides(s, year, lead) {
    const slides = [{theme: 'sun', level: 1, html: `
      ${fallingChecks('$')}
      <p class="kicker in">In ${year} you closed</p>
      <div class="huge in" style="--d:1" data-count="${s.count}">0</div>
      <p class="unit in" style="--d:2">deals</p>
      <p class="lead in" style="--d:3">with ${plural(s.customers, 'different customer')}${s.total ? `, worth <b>${esc(money(s.total.amount, s.total.currency))}</b>` : ''}.</p>`}];
    slides.push({theme: 'night', html: `
      <p class="kicker in">Your biggest deal</p>
      <div class="huge mid in" style="--d:1" data-count="${s.biggest.amount}">0</div>
      <p class="unit in" style="--d:2">${esc(s.biggest.currency)}</p>
      <p class="lead in" style="--d:3">Signed ${dayLabel(s.biggest.day, {month: 'long', day: 'numeric'})}.</p>`});
    if (lead) {
      slides.push({theme: 'blue', level: 2, html: `
        <p class="kicker in">Deals, month by month</p>
        ${monthChart(s.monthly, s.peakMonth)}
        <p class="big in" style="--d:2">${MONTHS[s.peakMonth]}</p>
        <p class="lead in" style="--d:3">was your best month: ${plural(s.monthly[s.peakMonth], 'deal')}.</p>`});
    }
    return slides;
  }

  function pipelineSlides(s) {
    const days = s.avgDays === null ? '' : `<p class="card in" style="--d:3">On average a deal took <b>${fmt(s.avgDays)} days</b> from first contact to won. Your fastest: ${fmt(s.fastestDays)}.</p>`;
    return [{theme: 'teal', html: `
      <p class="kicker in">Win rate</p>
      ${donut(s.winRate)}
      <p class="lead in" style="--d:2">You won ${fmt(s.won)} of ${plural(s.won + s.lost, 'opportunity').replace(/ys$/, 'ies')} you closed.</p>
      ${days}`}];
  }

  function messageSlides(s, year, lead) {
    const slides = [];
    if (lead || !s.hasHours) {
      slides.push({theme: 'lime', html: `
        <p class="kicker in">In ${year} you sent</p>
        <div class="huge in" style="--d:1" data-count="${s.total}">0</div>
        <p class="unit in" style="--d:2">messages</p>
        <div class="split in" style="--d:3"><i style="--p:${s.chatShare.toFixed(3)}"></i><b></b></div>
        <div class="legend in" style="--d:3"><span>${pct(s.chatShare)} in chats</span><span>${pct(1 - s.chatShare)} on records</span></div>`});
    }
    if (s.hasHours) {
      const top = Math.max(...s.hours) || 1;
      const verdict = s.nightShare >= 0.15 ? `And ${pct(s.nightShare)} after 9 PM. The moon has seen your best work.`
        : s.morningShare >= 0.12 ? `${pct(s.morningShare)} before 8 AM, while half the office was still asleep.`
          : 'Right in the flow of the workday.';
      slides.push({theme: 'night', html: `
        <p class="kicker in">${lead ? 'You were most talkative at' : `${fmt(s.total)} messages, mostly at`}</p>
        <div class="clock in" style="--d:1">
          ${s.hours.map((count, hour) => `<i class="${hour === s.peakHour ? 'peak' : ''}" style="--i:${hour}; --v:${(count / top).toFixed(3)}"></i>`).join('')}
          <span class="hour">${hourLabel(s.peakHour)}</span>
          <em style="top:0; left:50%">12 AM</em><em style="top:50%; left:100%">6 AM</em><em style="top:100%; left:50%">12 PM</em><em style="top:50%; left:0">6 PM</em>
        </div>
        <p class="lead in" style="--d:2">${verdict}</p>`});
    }
    return slides;
  }

  function meetingSlides(s) {
    return [{theme: 'plum', html: `
      <p class="kicker in">You sat through</p>
      <div class="huge in" style="--d:1" data-count="${s.count}">0</div>
      <p class="unit in" style="--d:2">meetings</p>
      <p class="lead in" style="--d:3">${fmt(s.hours)} hours in total. That's ${fmt(s.hours / 8, 1)} workdays of "can everyone see my screen?"</p>
      <p class="chip in" style="--d:4">Busiest on ${WEEKDAYS[s.favoriteWeekday]}s · longest: ${fmt(s.longest, 1)}h</p>`}];
  }

  const BLOCKS = {timesheets: timesheetSlides, sales: salesSlides, pipeline: pipelineSlides, messages: messageSlides, meetings: meetingSlides};

  function build(stats, firstName) {
    const order = [stats.lead, ...Object.keys(BLOCKS).filter((key) => key !== stats.lead)].filter((key) => stats[key]);
    const slides = order.flatMap((key) => BLOCKS[key](stats[key], stats.year, key === stats.lead));
    slides.push({theme: 'night', sound: true, duration: 10000, html: `
      <p class="kicker in">Your year has a sound</p>
      <div class="in" style="--d:1"><canvas class="radial" width="640" height="640"></canvas></div>
      <p class="big in" style="--d:2">${stats.sound.bpm} BPM</p>
      <p class="lead in" style="--d:3">in ${stats.sound.key}</p>
      <p class="fine in" style="--d:4">This track is made from your year in Odoo. ${esc(stats.sound.why)} Nobody else has this exact song.</p>`});
    slides.push({theme: 'plum', duration: 8500, html: `
      <p class="kicker in">Your Odoo personality</p>
      <div class="in" style="--d:1"><div class="badge"><span>${stats.persona.emoji}</span></div></div>
      <p class="big in" style="--d:2">${esc(stats.persona.title)}</p>
      <p class="lead in" style="--d:3">${esc(stats.persona.line)}</p>`});
    slides.push({theme: 'night', level: 1, summary: true, duration: Infinity, html: `
      <p class="kicker in">That's a wrap, ${esc(firstName)}.</p>
      <div class="in" style="--d:1"><img class="card-img" alt="Your ${stats.year} Odoo Wrapped summary card"></div>
      <div class="actions in" style="--d:2"><button data-act="download">Download card</button><button class="ghost" data-act="replay">Replay</button></div>`});
    return slides.map((slide) => ({duration: 7500, level: 3, ...slide}));
  }

  return {build, esc, fmt, pct};
})();
