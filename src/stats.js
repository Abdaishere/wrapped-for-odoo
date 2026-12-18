// Year-in-review math over Odoo records. No DOM, no network.
window.OdooWrappedStats = (() => {
  const DAY_MS = 86400000;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const SOURCES = ['timesheets', 'sales', 'pipeline', 'messages', 'meetings'];
  const WORK_SOURCES = ['timesheets', 'sales', 'pipeline'];
  // Ranked lists skip these projects and tasks; their hours still count in the totals.
  const HIDDEN_PROJECT = /internal|time ?off|oxp/i;
  // timesheet_invoice_type up to 19.0, billable_type (numbered keys) from 20.0.
  const BILLABLE_TYPE = /^(\d+_)?billable_(time|fixed|milestones|manual)$/;
  const CHAT_MODELS = ['discuss.channel', 'mail.channel'];
  const STOPWORDS = new Set((
    'the and for with from into onto this that these those then than are was were been have has had not but ' +
    'you your our out off all any can its via per how why what who when where which will would should could ' +
    'also just more some task tasks'
  ).split(' '));
  const PERSONAS = [
    {emoji: '🤹', title: 'The Juggler', line: 'Five tabs, three clients, one you. Switching context is your cardio.', score: (s) => s.timesheets?.contextsPerDay / 2.6},
    {emoji: '🤿', title: 'The Deep Diver', line: 'One problem at a time, all the way down. Focus is your superpower.', score: (s) => s.timesheets && 1.5 / Math.max(s.timesheets.contextsPerDay, 0.5)},
    {emoji: '🏃', title: 'The Marathoner', line: 'Long days, steady pace, and you still crossed every finish line.', score: (s) => s.timesheets?.avgPerDay / 8.6},
    {emoji: '✅', title: 'The Closer', line: 'Tasks go in, Done comes out. You finish what you start.', score: (s) => s.timesheets?.tasksDone / 200},
    {emoji: '💸', title: 'The Billable Machine', line: 'Every hour counts, and yours counted for customers.', score: (s) => s.timesheets?.billableShare / 0.82},
    {emoji: '🧭', title: 'The Explorer', line: 'New project? Say less. You went everywhere this year.', score: (s) => s.timesheets?.projectCount / 12},
    {emoji: '🛡️', title: 'The Weekend Warrior', line: 'Days off are a suggestion. We saw those weekend timesheets.', score: (s) => s.timesheets && s.timesheets.restDayHours / s.timesheets.totalHours / 0.05},
    {emoji: '⏱️', title: 'The Metronome', line: 'Day after day, like clockwork. Consistency is your rhythm.', score: (s) => s.timesheets?.streak.length / 35},
    {emoji: '🌧️', title: 'The Rainmaker', line: 'Deals kept falling from the sky. You made it rain.', score: (s) => s.sales?.count / 25},
    {emoji: '🤝', title: 'The Dealmaker', line: 'When you go for a deal, you get it.', score: (s) => s.pipeline && s.pipeline.won + s.pipeline.lost >= 8 && s.pipeline.winRate / 0.45},
    {emoji: '🦉', title: 'The Night Owl', line: 'Your best ideas arrive after dark, and so do your messages.', score: (s) => s.messages?.hasHours && s.messages.nightShare / 0.15},
    {emoji: '🐦', title: 'The Early Bird', line: 'Inbox zero before everyone else has had their coffee.', score: (s) => s.messages?.hasHours && s.messages.morningShare / 0.12},
    {emoji: '💬', title: 'The Connector', line: 'If something happened this year, you probably messaged about it.', score: (s) => s.messages?.total / 4000},
    {emoji: '📅', title: 'The Meeting Maestro', line: 'Your calendar is a work of art. Mostly blocks of color.', score: (s) => s.meetings?.hours / 220},
  ];

  const label = (many2one) => (Array.isArray(many2one) ? many2one[1] : null);
  const dayNumber = (isoDate) => Date.UTC(+isoDate.slice(0, 4), +isoDate.slice(5, 7) - 1, +isoDate.slice(8, 10)) / DAY_MS;
  const weekdayOf = (day) => (new Date(day * DAY_MS).getUTCDay() + 6) % 7; // 0 = Monday
  const monthOf = (isoDate) => +isoDate.slice(5, 7) - 1;
  const parseUtc = (datetime) => new Date(`${datetime.replace(' ', 'T')}Z`); // Odoo sends UTC "YYYY-MM-DD HH:MM:SS"
  const indexOfMax = (values) => values.indexOf(Math.max(...values));
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  // days: sorted unique day numbers. A gap made only of rest weekdays keeps the streak alive.
  function longestStreak(days, restWeekdays) {
    let best = {length: 0, start: null, end: null};
    let start = days[0];
    let length = 0;
    let previous = null;
    for (const day of days) {
      if (previous !== null) {
        for (let gap = previous + 1; gap < day; gap++) {
          if (!restWeekdays.has(weekdayOf(gap))) {
            start = day;
            length = 0;
            break;
          }
        }
      }
      length += 1;
      if (length > best.length) best = {length, start, end: day};
      previous = day;
    }
    return best;
  }

  function timesheets({lines, previousHours = null, tasks = []}) {
    if (!lines.length) return null;
    let totalHours = 0;
    let billableHours = 0;
    const billableTypeOf = (line) => line.timesheet_invoice_type ?? line.billable_type;
    const hasBillable = lines.some((line) => billableTypeOf(line) !== undefined);
    const monthly = Array(12).fill(0);
    const weekdayHours = Array(7).fill(0);
    const weekdayDays = Array(7).fill(0);
    const days = new Map();
    const projects = new Map();
    const taskHours = new Map();
    const words = new Map();
    let firstLine = lines[0];
    let longestLine = null;

    for (const line of lines) {
      const hours = line.unit_amount || 0;
      const day = dayNumber(line.date);
      const project = label(line.project_id) || 'No project';
      const hidden = HIDDEN_PROJECT.test(project) || HIDDEN_PROJECT.test(label(line.task_id) || '');
      totalHours += hours;
      if (BILLABLE_TYPE.test(billableTypeOf(line) || '')) billableHours += hours;
      monthly[monthOf(line.date)] += hours;
      weekdayHours[weekdayOf(day)] += hours;
      if (!days.has(day)) {
        days.set(day, {hours: 0, contexts: new Set()});
        weekdayDays[weekdayOf(day)] += 1;
      }
      const dayEntry = days.get(day);
      dayEntry.hours += hours;
      dayEntry.contexts.add(line.task_id ? `task ${line.task_id[0]}` : `project ${project}`);
      if (line.date < firstLine.date) firstLine = line;
      if (!hidden) {
        if (!projects.has(project)) projects.set(project, {name: project, hours: 0});
        projects.get(project).hours += hours;
        if (line.task_id) {
          const taskId = line.task_id[0];
          if (!taskHours.has(taskId)) taskHours.set(taskId, {name: line.task_id[1], project, hours: 0, days: new Set()});
          const taskEntry = taskHours.get(taskId);
          taskEntry.hours += hours;
          taskEntry.days.add(day);
        }
        if (!longestLine || hours > longestLine.unit_amount) longestLine = line;
      }
      const labelWords = new Set(`${project} ${label(line.task_id) || ''}`.toLowerCase().split(/[^\p{L}\p{N}]+/u));
      for (const word of String(line.name || '').toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
        // Words from the line's own project or task name are mostly client names: keep them out of the cloud.
        if (word.length < 3 || /^\d+$/.test(word) || STOPWORDS.has(word) || labelWords.has(word)) continue;
        words.set(word, (words.get(word) || 0) + 1);
      }
    }

    const sortedDays = [...days.keys()].sort((a, b) => a - b);
    const busiestWeekdayCount = Math.max(...weekdayDays);
    const restWeekdays = new Set([0, 1, 2, 3, 4, 5, 6].filter((weekday) => weekdayDays[weekday] < busiestWeekdayCount * 0.2));
    const [busiestDay, busiestDayEntry] = [...days.entries()].reduce((best, entry) => (entry[1].hours > best[1].hours ? entry : best));
    const topTask = [...taskHours.values()].sort((a, b) => b.hours - a.hours)[0];
    const tasksByProject = new Map();
    for (const task of tasks) {
      const project = label(task.project_id) || 'No project';
      tasksByProject.set(project, (tasksByProject.get(project) || 0) + 1);
    }
    const [topTaskProjectName, topTaskProjectCount] = [...tasksByProject.entries()].sort((a, b) => b[1] - a[1])[0] || [];

    return {
      totalHours,
      previousHours,
      workedDays: days.size,
      avgPerDay: totalHours / days.size,
      monthly,
      peakMonth: indexOfMax(monthly),
      weekdayHours,
      favoriteWeekday: indexOfMax(weekdayHours),
      restDayHours: sum([...restWeekdays].map((weekday) => weekdayHours[weekday])),
      streak: longestStreak(sortedDays, restWeekdays),
      firstDay: dayNumber(firstLine.date),
      firstProject: label(firstLine.task_id) || label(firstLine.project_id) || 'No project',
      busiestDay: {day: busiestDay, hours: busiestDayEntry.hours},
      longestEntry: longestLine && {
        hours: longestLine.unit_amount,
        project: label(longestLine.project_id),
        task: label(longestLine.task_id),
        description: longestLine.name && longestLine.name !== '/' ? longestLine.name : '',
      },
      topProjects: [...projects.values()]
        .sort((a, b) => b.hours - a.hours)
        .slice(0, 5)
        .map((project) => ({...project, share: project.hours / totalHours})),
      projectCount: projects.size,
      topTask: topTask && {name: topTask.name, project: topTask.project, hours: topTask.hours, days: topTask.days.size},
      billableShare: hasBillable ? billableHours / totalHours : null,
      tasksDone: tasks.length,
      topTaskProject: topTaskProjectName ? {name: topTaskProjectName, count: topTaskProjectCount} : null,
      contextsPerDay: sum([...days.values()].map((entry) => entry.contexts.size)) / days.size,
      topWords: [...words.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([word, count]) => ({word, count})),
    };
  }

  function sales({orders}) {
    if (!orders.length) return null;
    const monthly = Array(12).fill(0);
    const customers = new Set();
    const currencies = new Set(orders.map((order) => label(order.currency_id)));
    // shortcut: biggest deal compares raw amounts, so a mixed-currency year can pick the wrong one.
    let biggest = orders[0];
    for (const order of orders) {
      monthly[monthOf(order.date_order)] += 1;
      customers.add(label(order.partner_id));
      if (order.amount_untaxed > biggest.amount_untaxed) biggest = order;
    }
    return {
      count: orders.length,
      customers: customers.size,
      monthly,
      peakMonth: indexOfMax(monthly),
      biggest: {amount: biggest.amount_untaxed, currency: label(biggest.currency_id), day: dayNumber(biggest.date_order)},
      total: currencies.size === 1 ? {amount: sum(orders.map((order) => order.amount_untaxed)), currency: [...currencies][0]} : null,
    };
  }

  function pipeline({won, lost, wonLeads = []}) {
    if (won + lost === 0) return null;
    const closingDays = wonLeads
      .filter((lead) => lead.create_date && lead.date_closed)
      .map((lead) => Math.max(0, (parseUtc(lead.date_closed) - parseUtc(lead.create_date)) / DAY_MS));
    return {
      won,
      lost,
      winRate: won / (won + lost),
      avgDays: closingDays.length ? sum(closingDays) / closingDays.length : null,
      fastestDays: closingDays.length ? Math.min(...closingDays) : null,
    };
  }

  function messages({total, byHour = [], byModel = []}) {
    if (!total) return null;
    const hours = Array(24).fill(0);
    for (const row of byHour) hours[row['date:hour_number']] += row.__count;
    const counted = sum(hours);
    const share = (from, to) => sum(hours.filter((_, hour) => (from < to ? hour >= from && hour < to : hour >= from || hour < to))) / (counted || 1);
    const chat = sum(byModel.filter((row) => CHAT_MODELS.includes(row.model)).map((row) => row.__count));
    return {
      total,
      hours,
      hasHours: counted > 0,
      peakHour: indexOfMax(hours),
      nightShare: share(21, 5),
      morningShare: share(5, 8),
      chatShare: chat / total,
    };
  }

  function meetings({events, tz}) {
    if (!events.length) return null;
    let weekdayName;
    try {
      weekdayName = new Intl.DateTimeFormat('en-US', {weekday: 'long', timeZone: tz || 'UTC'});
    } catch {
      weekdayName = new Intl.DateTimeFormat('en-US', {weekday: 'long', timeZone: 'UTC'});
    }
    const weekdays = Array(7).fill(0);
    for (const event of events) weekdays[WEEKDAYS.indexOf(weekdayName.format(parseUtc(event.start)))] += 1;
    const durations = events.map((event) => event.duration || 0);
    return {count: events.length, hours: sum(durations), longest: Math.max(...durations), weekdays, favoriteWeekday: indexOfMax(weekdays), perWeek: events.length / 52};
  }

  const LEAD_WEIGHT = {
    timesheets: (part) => part.totalHours / 400,
    sales: (part) => part.count / 15,
    pipeline: (part) => part.won / 40, // one slide only: a weak opener next to sales
    messages: (part) => part.total / 3000,
    meetings: (part) => part.count / 150,
  };

  // The soundtrack is a function of the year: the busiest signal sets the tempo, success sets the mood.
  function soundOf(stats) {
    const {timesheets: work, sales: deals, pipeline: funnel, messages: chat, meetings: calendar} = stats;
    const tempo = [
      work && {value: (work.contextsPerDay - 1) / 5, why: 'how often you switched tasks'},
      chat && {value: chat.total / 250 / 40, why: 'how much you chatted'},
      calendar && {value: calendar.perWeek / 15, why: 'how packed your calendar was'},
      deals && {value: deals.count / 60, why: 'how many deals you closed'},
    ].filter(Boolean).reduce((best, signal) => (signal.value > best.value ? signal : best), {value: 0, why: 'the rhythm of your year'});
    const mood = [
      work && work.billableShare !== null && {bright: work.billableShare >= 0.6, why: 'your billable share'},
      funnel && {bright: funnel.winRate >= 0.5, why: 'your win rate'},
    ].find(Boolean);
    const minor = !mood?.bright;
    const root = Math.round((work?.totalHours || 0) + (deals?.count || 0) + (chat?.total || 0) + (calendar?.count || 0)) % 12;
    return {
      bpm: Math.round(92 + clamp(tempo.value, 0, 1) * 44),
      root,
      minor,
      key: `${NOTES[root]} ${minor ? 'minor' : 'major'}`,
      why: `Tempo from ${tempo.why}${mood ? `, mood from ${mood.why}` : ''}, key from everything you did this year.`,
    };
  }

  // Share card: lead source first, then one number from each other source. Counts only: no names, no billable share.
  function cardOf(stats) {
    const {timesheets: work, sales: deals, pipeline: funnel, messages: chat, meetings: calendar} = stats;
    const cells = {
      timesheets: work && [
        ['Hours logged', work.totalHours, 'number'], ['Days showed up', work.workedDays, 'number'], ['Longest streak', work.streak.length, 'days'],
        work.tasksDone > 0 && ['Tasks closed', work.tasksDone, 'number'],
      ],
      sales: deals && [['Deals closed', deals.count, 'number'], ['Customers', deals.customers, 'number']],
      pipeline: funnel && [['Win rate', funnel.winRate, 'percent']],
      messages: chat && [['Messages sent', chat.total, 'number']],
      meetings: calendar && [['Meetings', calendar.count, 'number']],
    };
    const lists = [stats.lead, ...SOURCES.filter((key) => key !== stats.lead)].map((key) => (cells[key] || []).filter(Boolean));
    const [lead, ...others] = lists;
    const picked = [...lead.slice(0, 2), ...others.map((list) => list[0]).filter(Boolean), ...lead.slice(2), ...others.flatMap((list) => list.slice(1))];
    return [...picked.slice(0, 5), ['Soundtrack', stats.sound.bpm, 'bpm']].map(([title, value, kind]) => ({title, value, kind}));
  }

  function finish({year, ...parts}) {
    const present = SOURCES.filter((key) => parts[key]);
    if (!present.length) return {year, empty: true};
    const work = present.filter((key) => WORK_SOURCES.includes(key));
    const lead = (work.length ? work : present).reduce((best, key) => (LEAD_WEIGHT[key](parts[key]) > LEAD_WEIGHT[best](parts[best]) ? key : best));
    const stats = {year, empty: false, lead, ...Object.fromEntries(SOURCES.map((key) => [key, parts[key] || null]))};
    const persona = PERSONAS.reduce((best, candidate) => ((candidate.score(stats) || 0) > (best.score(stats) || 0) ? candidate : best));
    stats.persona = {emoji: persona.emoji, title: persona.title, line: persona.line};
    stats.sound = soundOf(stats);
    stats.card = cardOf(stats);
    stats.busiestMonth = work.includes('timesheets') ? parts.timesheets.peakMonth : parts.sales?.peakMonth ?? null;
    return stats;
  }

  return {timesheets, sales, pipeline, messages, meetings, finish, MONTHS, WEEKDAYS};
})();
