// Stands in for an Odoo server so the overlay can be designed without a database.
(() => {
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const PROJECTS = [
    {id: 11, name: 'Acme Corp - Implementation', weight: 5, tasks: ['Inventory valuation report', 'Custom approval flow', 'Data migration scripts']},
    {id: 12, name: 'Globex Upgrade 17 to 19', weight: 3, tasks: ['Upgrade custom modules', 'Fix upgrade tracebacks']},
    {id: 13, name: 'Initech Support', weight: 2, tasks: ['Ticket backlog', 'POS sync issue']},
    {id: 14, name: 'Umbrella Website', weight: 1, tasks: ['Website theme', 'Checkout flow']},
    {id: 15, name: 'Stark Industries POS', weight: 2, tasks: ['Loyalty program', 'Receipt layout']},
    {id: 16, name: 'Internal Project', weight: 2, tasks: ['Meetings', 'Training']},
  ];
  const WEIGHTED = PROJECTS.flatMap((project) => Array(project.weight).fill(project));
  const DESCRIPTIONS = ['fix invoice report', 'meeting with client', 'code review', 'analysis of stock flow', 'deploy on staging',
    'debug POS sync', 'write tests', 'upgrade custom modules', 'call with PM', 'fix access rights', 'refactor wizard', 'demo prep', '/'];
  const MONTH_LOAD = [0.9, 1, 1.25, 1, 0.95, 0.8, 0.7, 0.85, 1.05, 1.15, 1.1, 0.9];

  function yearLines(year, scale) {
    const lines = [];
    for (let time = Date.UTC(year, 0, 1); time <= Date.UTC(year, 11, 31) && time <= Date.now(); time += 86400000) {
      const date = new Date(time);
      const weekend = [0, 6].includes(date.getUTCDay());
      if ((weekend && random() > 0.05) || random() < 0.07) continue;
      let left = (6.5 + random() * 3) * scale * MONTH_LOAD[date.getUTCMonth()];
      while (left > 0.25) {
        const project = pick(WEIGHTED);
        const taskIndex = PROJECTS.indexOf(project) * 10 + Math.floor(random() * project.tasks.length);
        const hours = Math.min(left, Math.round((0.5 + random() * (random() < 0.04 ? 9 : 3)) * 4) / 4);
        lines.push({
          date: date.toISOString().slice(0, 10),
          unit_amount: hours,
          project_id: [project.id, project.name],
          task_id: [100 + taskIndex, project.tasks[taskIndex % 10]],
          name: pick(DESCRIPTIONS),
          timesheet_invoice_type: project.id === 16 || random() < 0.12 ? 'non_billable' : 'billable_time',
        });
        left -= hours;
      }
    }
    return lines;
  }

  // ?profile=dev (default), sales (no timesheets) or empty.
  const profile = new URLSearchParams(location.search).get('profile') || 'dev';
  const thisYear = new Date().getFullYear();
  const data = profile === 'dev' ? {[thisYear]: yearLines(thisYear, 1), [thisYear - 1]: yearLines(thisYear - 1, 0.9)} : {};
  const FIELDS = ['date', 'unit_amount', 'project_id', 'task_id', 'name', 'timesheet_invoice_type', 'holiday_id', 'global_leave_id', 'state', 'user_ids', 'stage_id', 'won_status'];
  const CUSTOMERS = ['Acme Corp', 'Globex', 'Initech', 'Umbrella', 'Stark Industries', 'Wayne Enterprises', 'Hooli', 'Vandelay Imports'];
  const stamp = (month, day, hour) => `${thisYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ${String(hour).padStart(2, '0')}:00:00`;
  const someDay = (hour = 8) => stamp(1 + Math.floor(random() * 11), 1 + Math.floor(random() * 27), hour);
  const orders = profile === 'sales'
    ? Array.from({length: 38}, () => ({date_order: someDay(), amount_untaxed: Math.round(2000 + random() ** 3 * 180000), currency_id: [1, 'AED'], partner_id: [1, pick(CUSTOMERS)]}))
    : [];
  const wonLeads = Array.from({length: 29}, () => {
    const month = 1 + Math.floor(random() * 10);
    return {create_date: stamp(month, 2, 8), date_closed: stamp(month + 1, 1 + Math.floor(random() * 27), 8)};
  });
  const messageTotal = {dev: 4210, sales: 3120, empty: 0}[profile];
  const hourWeight = (hour) => (profile === 'sales'
    ? Math.exp(-((hour - 9.5) ** 2) / 8) + (hour >= 5 && hour < 8 ? 0.5 : 0)
    : Math.exp(-((hour - 14) ** 2) / 18) + (hour >= 21 || hour < 2 ? 0.4 : 0));
  const events = Array.from({length: {dev: 96, sales: 214, empty: 0}[profile]}, () => ({start: someDay(5 + Math.floor(random() * 8)), duration: [0.5, 0.5, 1, 1, 1.5, 2, 3][Math.floor(random() * 7)]}));
  const leaves = profile === 'empty' ? [] : [
    {date_from: stamp(8, 3, 5), number_of_days: 10}, {date_from: stamp(4, 12, 5), number_of_days: 2},
    {date_from: stamp(12, 24, 5), number_of_days: 3}, {date_from: stamp(6, 1, 5), number_of_days: 1},
  ];
  const counts = {
    'account.analytic.line': () => (data[thisYear] || []).length,
    'sale.order': () => orders.length,
    'crm.lead': (domain) => (profile !== 'sales' ? 0 : JSON.stringify(domain).includes('"won"') ? 29 : 17),
    'mail.message': () => messageTotal,
    'calendar.event': () => events.length,
    'hr.leave': () => leaves.length,
  };
  const pickFields = (records, fields) => records.map((record) => Object.fromEntries(fields.map((field) => [field, record[field]])));

  window.fetch = async (url, options) => {
    const request = JSON.parse(options.body);
    const reply = (result) => new Response(JSON.stringify({jsonrpc: '2.0', id: request.id, result}), {headers: {'Content-Type': 'application/json'}});
    await new Promise((resolve) => setTimeout(resolve, 300 + random() * 900));
    if (url === '/web/session/get_session_info') {
      const name = profile === 'sales' ? 'Lina Sales (LISA)' : 'Sam Demo (SDEM)';
      return reply({uid: 2, name, user_context: {lang: 'en_US', tz: 'Asia/Dubai'}, user_companies: {allowed_companies: {1: {}}}});
    }
    const [model, method] = url.split('/').slice(-2);
    const {args} = request.params;
    if (method === 'fields_get') return reply(Object.fromEntries(FIELDS.map((field) => [field, {type: 'char'}])));
    if (method === 'read' && model === 'res.users') return reply([{id: 2, partner_id: [3, 'Demo'], tz: 'Asia/Dubai'}]);
    if (method === 'search_count') return reply(counts[model]?.(args[0]) ?? 0);
    if (method === 'formatted_read_group') {
      if (!args[1].length) {
        const year = Number(args[0].find((term) => term[0] === 'date')[2].slice(0, 4));
        const yearLines = data[year] || [];
        return reply([{__count: yearLines.length, 'unit_amount:sum': yearLines.reduce((total, line) => total + line.unit_amount, 0)}]);
      }
      if (args[1][0] === 'date:hour_number') return reply(Array.from({length: 24}, (_, hour) => ({'date:hour_number': hour, __count: Math.round(hourWeight(hour) * 300)})));
      return reply([{model: 'discuss.channel', __count: Math.round(messageTotal * 0.7)}, {model: 'project.task', __count: Math.round(messageTotal * 0.3)}]);
    }
    if (method === 'search_read') {
      if (model === 'account.analytic.line') {
        const year = Number(args[0].find((term) => term[0] === 'date')[2].slice(0, 4));
        return reply(pickFields(data[year] || [], args[1]));
      }
      if (model === 'project.task') return reply(Array.from({length: 53}, () => ({project_id: [pick(PROJECTS).id, pick(PROJECTS).name]})));
      if (model === 'sale.order') return reply(pickFields(orders, args[1]));
      if (model === 'crm.lead') return reply(pickFields(wonLeads, args[1]));
      if (model === 'calendar.event') return reply(pickFields(events, args[1]));
      if (model === 'hr.leave') return reply(pickFields(leaves, args[1]));
    }
    throw new Error(`fake-odoo: no answer for ${url}`);
  };
})();
