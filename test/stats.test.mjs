import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

globalThis.window = globalThis;
vm.runInThisContext(readFileSync(new URL('../src/stats.js', import.meta.url), 'utf8'));
const Stats = window.OdooWrappedStats;

const line = (date, hours, project, task, name = '', type = 'billable_time') => ({
  date, unit_amount: hours, project_id: project, task_id: task, name, timesheet_invoice_type: type,
});
const ACME = [1, 'Acme Rollout'];
const INTERNAL = [2, 'Internal Project'];
const REPORT = [10, 'Invoice report'];
const MEETINGS = [20, 'Meetings'];

// Mon 2026-03-02 .. Fri 03-06, weekend skipped, Mon 03-09 continues the streak, Wed 03-11 breaks it.
const lines = [
  line('2026-03-02', 4, ACME, REPORT, 'fix invoice report'),
  line('2026-03-02', 4, INTERNAL, MEETINGS, 'weekly meeting', 'non_billable'),
  line('2026-03-03', 8, ACME, REPORT, 'fix invoice report'),
  line('2026-03-04', 8, ACME, REPORT, 'invoice layout'),
  line('2026-03-05', 8, ACME, REPORT),
  line('2026-03-06', 8, ACME, REPORT),
  line('2026-03-09', 10, ACME, REPORT, 'go live'),
  line('2026-03-11', 8, ACME, REPORT),
  line('2026-01-15', 2, INTERNAL, MEETINGS, 'kickoff meeting', 'non_billable'),
];

test('timesheet year', () => {
  const work = Stats.timesheets({lines, previousHours: 50, tasks: [{project_id: ACME}, {project_id: ACME}, {project_id: INTERNAL}]});
  assert.equal(work.totalHours, 60);
  assert.equal(work.workedDays, 8);
  assert.equal(work.peakMonth, 2);
  assert.equal(work.favoriteWeekday, 0); // Monday: 4 + 4 + 10
  assert.equal(work.streak.length, 6); // 03-02 .. 03-09 across the weekend
  assert.equal(work.firstProject, 'Meetings');
  assert.equal(work.busiestDay.hours, 10);
  assert.equal(work.longestEntry.description, 'go live');
  assert.deepEqual(work.topProjects.map((project) => project.name), ['Acme Rollout']); // internal hidden
  assert.equal(work.topTask.days, 7);
  assert.equal(work.billableShare, 54 / 60);
  assert.deepEqual(work.topTaskProject, {name: 'Acme Rollout', count: 2});
  assert.equal(work.topWords[0].word, 'fix');
  assert.ok(!work.topWords.some((entry) => entry.word === 'invoice')); // part of the task name "Invoice report"
  assert.equal(work.restDayHours, 0);
  assert.equal(work.contextsPerDay, 9 / 8);
});

test('20.0 billable_type keys', () => {
  const work = Stats.timesheets({lines: [
    {date: '2026-05-04', unit_amount: 6, project_id: ACME, task_id: REPORT, name: '', billable_type: '04_billable_time'},
    {date: '2026-05-04', unit_amount: 2, project_id: ACME, task_id: REPORT, name: '', billable_type: '09_non_billable'},
  ]});
  assert.equal(work.billableShare, 0.75);
});

test('salesperson without timesheets', () => {
  const sales = Stats.sales({orders: [
    {date_order: '2026-02-10 09:00:00', amount_untaxed: 1000, currency_id: [1, 'AED'], partner_id: [7, 'Globex']},
    {date_order: '2026-02-20 09:00:00', amount_untaxed: 5000, currency_id: [1, 'AED'], partner_id: [8, 'Initech']},
    {date_order: '2026-06-01 09:00:00', amount_untaxed: 2000, currency_id: [1, 'AED'], partner_id: [7, 'Globex']},
  ]});
  assert.deepEqual([sales.count, sales.customers, sales.peakMonth, sales.biggest.amount, sales.total.amount], [3, 2, 1, 5000, 8000]);

  const pipeline = Stats.pipeline({won: 6, lost: 4, wonLeads: [
    {create_date: '2026-01-01 00:00:00', date_closed: '2026-01-11 00:00:00'},
    {create_date: '2026-01-01 00:00:00', date_closed: '2026-01-31 00:00:00'},
  ]});
  assert.deepEqual([pipeline.winRate, pipeline.avgDays, pipeline.fastestDays], [0.6, 20, 10]);

  const messages = Stats.messages({total: 100, byHour: [{'date:hour_number': 23, __count: 30}, {'date:hour_number': 10, __count: 70}],
    byModel: [{model: 'discuss.channel', __count: 80}, {model: 'crm.lead', __count: 20}]});
  assert.deepEqual([messages.peakHour, messages.nightShare, messages.chatShare], [10, 0.3, 0.8]);

  // 2026-03-02 21:30 UTC is already Tuesday in Dubai.
  const meetings = Stats.meetings({events: [{start: '2026-03-02 21:30:00', duration: 1.5}], tz: 'Asia/Dubai'});
  assert.equal(meetings.favoriteWeekday, 1);

  const stats = Stats.finish({year: 2026, sales, pipeline, messages, meetings});
  assert.equal(stats.lead, 'sales');
  assert.equal(stats.timesheets, null);
  assert.equal(stats.persona.title, 'The Night Owl'); // 30% of messages after 21:00 beats 3 deals
  assert.equal(stats.sound.minor, false); // 60% win rate
  assert.deepEqual(stats.card.map((cell) => cell.title), ['Deals closed', 'Customers', 'Win rate', 'Messages sent', 'Meetings', 'Soundtrack']);
  assert.equal(stats.busiestMonth, 1);
});

test('share card never carries billable share', () => {
  const stats = Stats.finish({year: 2026, timesheets: Stats.timesheets({lines})});
  assert.ok(!stats.card.some((cell) => cell.title === 'Billable'));
});

test('timesheets lead when present', () => {
  const stats = Stats.finish({year: 2026, timesheets: Stats.timesheets({lines}), messages: Stats.messages({total: 50})});
  assert.equal(stats.lead, 'timesheets');
  assert.equal(stats.persona.title, 'The Deep Diver'); // 1.1 contexts a day
  assert.equal(stats.sound.bpm, 93);
  assert.equal(stats.sound.key, 'D major'); // (60 h + 50 messages) % 12 = D, 90% billable
});

test('empty year', () => {
  assert.deepEqual(Stats.finish({year: 2026}), {year: 2026, empty: true});
});
