// Reads one person's year from Odoo with the tab's own session. Read-only: search_count, search_read, grouping.
window.OdooWrappedData = (() => {
  const Stats = window.OdooWrappedStats;
  let context = {};

  async function jsonRpc(url, params) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({jsonrpc: '2.0', method: 'call', id: Date.now(), params}),
    });
    const body = await response.json();
    if (body.error) {
      const error = new Error(body.error.data?.message || body.error.message);
      error.odooName = body.error.data?.name || '';
      throw error;
    }
    return body.result;
  }

  const call = (model, method, args, kwargs = {}) =>
    jsonRpc(`/web/dataset/call_kw/${model}/${method}`, {model, method, args, kwargs: {context, ...kwargs}});
  const count = (model, domain, kwargs) => call(model, 'search_count', [domain], kwargs);
  const read = (model, domain, fields, kwargs) => call(model, 'search_read', [domain, fields], kwargs);
  // formatted_read_group from 19.0, read_group before it.
  // One grouped sum instead of fetching rows; null when nothing matches.
  const total = (model, domain, field) => call(model, 'formatted_read_group', [domain, []], {aggregates: [`${field}:sum`, '__count']})
    .then(([row]) => (row?.__count ? row[`${field}:sum`] : null))
    .catch(() => call(model, 'read_group', [domain, [`${field}:sum`], []], {lazy: false}).then(([row]) => (row?.__count ? row[field] : null)));
  const group = (model, domain, groupby) => call(model, 'formatted_read_group', [domain, [groupby]], {aggregates: ['__count']})
    .catch(() => call(model, 'read_group', [domain, ['__count'], [groupby]], {lazy: false}));

  const fieldsCache = new Map();
  function fieldsOf(model) {
    if (!fieldsCache.has(model)) {
      fieldsCache.set(model, call(model, 'fields_get', [], {attributes: ['type']}).then(Object.keys, () => []));
    }
    return fieldsCache.get(model);
  }
  const between = (field, year) => [[field, '>=', `${year}-01-01 00:00:00`], [field, '<', `${year + 1}-01-01 00:00:00`]];

  async function loadSession() {
    let info;
    try {
      info = await jsonRpc('/web/session/get_session_info', {});
    } catch (error) {
      return error.odooName?.includes('SessionExpired') ? {loggedOut: true} : {notOdoo: true};
    }
    if (!info?.uid) return {loggedOut: true};
    const companies = Object.keys(info.user_companies?.allowed_companies || {}).map(Number);
    context = {...info.user_context, ...(companies.length ? {allowed_company_ids: companies} : {})};
    const [user] = await call('res.users', 'read', [[info.uid], ['partner_id', 'tz']])
      .catch(() => call('res.users', 'read', [[info.uid], ['partner_id']]));
    return {uid: info.uid, name: info.name, partnerId: user.partner_id[0], tz: user.tz || context.tz};
  }

  // Each source answers "how much did this person do here this year?" with a count, then loads only if it passes `min`.
  // A missing app or missing access rights counts as zero.
  const SOURCES = [
    {
      key: 'timesheets', label: 'Timesheets', unit: 'entries', min: 20,
      async domain({uid}, year) {
        const fields = await fieldsOf('account.analytic.line');
        return [
          ['user_id', '=', uid], ['project_id', '!=', false], ['date', '>=', `${year}-01-01`], ['date', '<=', `${year}-12-31`],
          ...['holiday_id', 'global_leave_id'].filter((field) => fields.includes(field)).map((field) => [field, '=', false]),
        ];
      },
      async detect(person, year) {
        return count('account.analytic.line', await this.domain(person, year));
      },
      async load(person, year) {
        const [lineFields, taskFields] = await Promise.all([fieldsOf('account.analytic.line'), fieldsOf('project.task')]);
        const spec = ['date', 'unit_amount', 'project_id', 'task_id', 'name', 'timesheet_invoice_type', 'billable_type'].filter((field) => lineFields.includes(field));
        const done = taskFields.includes('state')
          ? ['|', ['state', '=', '1_done'], ['stage_id.name', 'ilike', 'done']]
          : [['stage_id.name', 'ilike', 'done']];
        const [lines, previousHours, tasks] = await Promise.all([
          read('account.analytic.line', await this.domain(person, year), spec, {order: 'date asc, id asc'}),
          total('account.analytic.line', await this.domain(person, year - 1), 'unit_amount'),
          read('project.task', [['user_ids', 'in', [person.uid]], ...between('date_last_stage_update', year), ...done], ['project_id'],
            {context: {...context, active_test: false}}).catch(() => []),
        ]);
        return Stats.timesheets({lines, previousHours, tasks});
      },
    },
    {
      key: 'sales', label: 'Sales', unit: 'orders', min: 3,
      domain: ({uid}, year) => [['user_id', '=', uid], ['state', '=', 'sale'], ...between('date_order', year)],
      detect(person, year) {
        return count('sale.order', this.domain(person, year));
      },
      async load(person, year) {
        const orders = await read('sale.order', this.domain(person, year), ['date_order', 'amount_untaxed', 'currency_id', 'partner_id'], {order: 'date_order asc'});
        return Stats.sales({orders});
      },
    },
    {
      key: 'pipeline', label: 'Pipeline', unit: 'deals decided', min: 5,
      async domains({uid}, year) {
        const fields = await fieldsOf('crm.lead');
        const mine = [['user_id', '=', uid], ['type', '=', 'opportunity'], ...between('date_closed', year)];
        return fields.includes('won_status')
          ? {won: [...mine, ['won_status', '=', 'won']], lost: [...mine, ['won_status', '=', 'lost']]}
          : {won: [...mine, ['stage_id.is_won', '=', true]], lost: [...mine, ['active', '=', false], ['probability', '=', 0]]};
      },
      async detect(person, year) {
        const domains = await this.domains(person, year);
        const [won, lost] = await Promise.all([count('crm.lead', domains.won), count('crm.lead', domains.lost, {context: {...context, active_test: false}})]);
        this.counts = {won, lost};
        return won + lost;
      },
      async load(person, year) {
        const domains = await this.domains(person, year);
        const wonLeads = await read('crm.lead', domains.won, ['create_date', 'date_closed'], {limit: 1000});
        return Stats.pipeline({...this.counts, wonLeads});
      },
    },
    {
      key: 'messages', label: 'Messages', unit: 'messages', min: 30,
      domain: ({partnerId}, year) => [['author_id', '=', partnerId], ['message_type', '=', 'comment'], ...between('date', year)],
      async detect(person, year) {
        this.byModel = await group('mail.message', this.domain(person, year), 'model');
        this.total = this.byModel.reduce((sum, row) => sum + row.__count, 0);
        return this.total;
      },
      async load(person, year) {
        const byHour = await group('mail.message', this.domain(person, year), 'date:hour_number').catch(() => []);
        return Stats.messages({total: this.total, byHour, byModel: this.byModel});
      },
    },
    {
      key: 'meetings', label: 'Meetings', unit: 'meetings', min: 5,
      domain: ({partnerId}, year) => [['partner_ids', 'in', [partnerId]], ['allday', '=', false], ...between('start', year)],
      detect(person, year) {
        return count('calendar.event', this.domain(person, year));
      },
      async load(person, year) {
        const events = await read('calendar.event', this.domain(person, year), ['start', 'duration']);
        return Stats.meetings({events, tz: person.tz});
      },
    },
  ];

  // onProgress(key, state, found): state is checking, none, loading, done or failed.
  async function loadYear(person, year, onProgress = () => {}) {
    const parts = {};
    await Promise.all(SOURCES.map(async (template) => {
      const source = Object.create(template); // per-run scratch space for counts
      onProgress(source.key, 'checking');
      const found = await source.detect(person, year).catch(() => 0);
      if (found < source.min) {
        onProgress(source.key, 'none', found);
        return;
      }
      onProgress(source.key, 'loading', found);
      try {
        parts[source.key] = await source.load(person, year);
        onProgress(source.key, 'done', found);
      } catch {
        onProgress(source.key, 'failed', found);
      }
    }));
    return Stats.finish({year, ...parts});
  }

  return {loadSession, loadYear, SOURCES: SOURCES.map(({key, label, unit}) => ({key, label, unit}))};
})();
