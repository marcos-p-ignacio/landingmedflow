const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const appSource = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');

function element(attrs = {}) {
  return { attrs, listeners: {}, hidden: true, textContent: '',
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener(name, cb) { this.listeners[name] = cb; },
    setAttribute(name, value) { this.attrs[name] = value; },
    getAttribute(name) { return this.attrs[name] ?? null; },
    removeAttribute(name) { delete this.attrs[name]; },
    querySelector() { return null; }, querySelectorAll() { return []; }, focus() {},
  };
}

function setup(transport) {
  const events = [], submit = element(), firstInput = element(), banner = element(), status = element();
  const modal = element(), form = element(), close = element();
  const ctas = ['navigation', 'hero', 'final'].map(value => element({ 'data-cta-location': value }));
  form.elements = { form_started_at: { value: '' } };
  form.reset = () => { form.elements.form_started_at.value = ''; };
  form.querySelector = selector => selector === '[type=submit]' ? submit : firstInput;
  modal.querySelector = () => element();
  const next = element(), prev = element();
  const single = { '[data-modal]': modal, '[data-form]': form, '[data-status]': status,
    '[data-consent-banner]': banner, '[data-next]': next, '[data-prev]': prev };
  for (const key of ['kicker', 'title', 'text', 'image', 'count']) single['[data-' + key + ']'] = element();
  const document = { ...element(), body: element(), activeElement: element(),
    querySelector: sel => single[sel] || null,
    querySelectorAll: sel => sel === '[data-demo-open]' ? ctas : sel === '[data-demo-close]' ? [close] : [],
  };
  let requests = 0;
  const context = {
    document, window: { addEventListener() {}, AutivisAnalytics: {
      track(name, params) { events.push(JSON.parse(JSON.stringify({ name, params }))); },
    } },
    requestAnimationFrame: callback => callback(),
    fetch: async () => { requests++; return transport(); },
    FormData: class { entries() { return [['nome', 'Pessoa Sintética'], ['email', 'synthetic@example.com']]; } },
  };
  vm.runInNewContext(appSource, context);
  return { events, banner, form, submit, status, next, prev, requests: () => requests,
    open(index) { ctas[index].listeners.click({ currentTarget: ctas[index] }); },
    close() { close.listeners.click(); },
    input() { form.listeners.input({ target: { name: 'nome' } }); },
    send() { return form.listeners.submit({ preventDefault() {} }); },
  };
}

test('identifica origem dos três CTAs, início único e estado de fechamento', () => {
  const f = setup();
  for (let index = 0; index < 3; index++) {
    f.open(index);
    assert.equal(f.banner.inert, true);
    f.input(); f.input(); f.close();
    assert.equal(f.banner.inert, false);
  }
  for (const name of ['cta_click', 'demo_open', 'demo_start', 'demo_close']) {
    const selected = f.events.filter(e => e.name === name);
    assert.equal(selected.length, 3);
    assert.deepEqual(selected.map(e => e.params.cta_location), ['navigation', 'hero', 'final']);
  }
  assert.ok(f.events.filter(e => e.name === 'demo_close').every(e => e.params.form_state === 'started'));
});

test('conversão exige confirmação explícita e não duplica envio pendente', async () => {
  let resolve;
  const f = setup(() => new Promise(done => { resolve = done; }));
  f.open(2);
  const pending = f.send();
  await f.send();
  assert.equal(f.requests(), 1);
  resolve({ ok: true, status: 200, json: async () => ({ ok: true, lead_recorded: true }) });
  await pending;
  assert.equal(f.events.filter(e => e.name === 'generate_lead').length, 1);
  assert.equal(f.events.find(e => e.name === 'generate_lead').params.cta_location, 'final');
  assert.equal(f.submit.disabled, false);
  assert.ok(Number(f.form.elements.form_started_at.value) > 0);
  assert.doesNotMatch(JSON.stringify(f.events), /Pessoa|synthetic@example/);
  f.close();
  assert.equal(f.events.at(-1).params.form_state, 'sent');
});

test('resposta silenciosa antispam não vira conversão', async () => {
  const f = setup(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) }));
  f.open(1); await f.send();
  assert.equal(f.events.filter(e => e.name === 'generate_lead').length, 0);
});

test('erros enviam apenas categoria fechada e nunca a mensagem do servidor', async () => {
  for (const [status, category] of [[429, 'rate_limit'], [400, 'validation'], [502, 'server'], [200, 'server'], [0, 'network']]) {
    const f = setup(async () => {
      if (!status) throw new Error('synthetic@example.com');
      return { ok: status === 200, status, json: async () => ({ error: 'synthetic@example.com' }) };
    });
    f.open(1); await f.send();
    assert.equal(f.events.at(-1).name, 'demo_error');
    assert.equal(f.events.at(-1).params.error_type, category);
    assert.doesNotMatch(JSON.stringify(f.events), /synthetic@example/);
    assert.equal(f.events.filter(e => e.name === 'generate_lead').length, 0);
    assert.equal(f.submit.disabled, false);
  }
});

test('carrossel usa identificadores fixos e distingue direção', () => {
  const f = setup();
  f.next.listeners.click(); f.prev.listeners.click(); f.prev.listeners.click();
  assert.deepEqual(f.events.map(e => e.params), [
    { slide_id: 'requests', direction: 'next' }, { slide_id: 'dashboard', direction: 'previous' },
    { slide_id: 'analysis', direction: 'previous' },
  ]);
});

test('CSP de produção e servidor local permanecem iguais e sem unsafe-inline/eval', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, '../vercel.json'), 'utf8'));
  const csp = vercel.headers[0].headers.find(h => h.key === 'Content-Security-Policy').value;
  const server = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
  assert.ok(server.includes(JSON.stringify(csp)));
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  assert.match(csp, /https:\/\/www\.googletagmanager\.com\/gtag\/js/);
  assert.match(csp, /https:\/\/\*\.clarity\.ms/);
  assert.doesNotMatch(csp, /bing\.com/);
});

test('formulário, modal e retorno mascarados; sem snippet Clarity incondicional', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.match(html, /<form data-form data-clarity-mask="true">/);
  assert.match(html, /data-modal data-clarity-mask="true"/);
  assert.match(html, /data-status data-clarity-mask="true"/);
  assert.doesNotMatch(html, /data-clarity-unmask|clarity\.ms\/tag/);
  assert.match(html, /Google Analytics e Microsoft Clarity/);
  assert.match(html, /reproduzir a navegação/);
});
