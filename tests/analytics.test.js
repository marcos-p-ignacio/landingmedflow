const test = require('node:test');
const assert = require('node:assert/strict');
const createAnalytics = require('../analytics');
const ID = 'G-GCS8P12TYV';
const KEY = 'autivis.analytics-consent.v2';
const saved = (choice = 'granted', expiresAt = Date.now() + 60000) => JSON.stringify({ version: 2, choice, expiresAt });

function fixture({ url = 'https://www.autivishealth.com/', referrer = '', storage = null, legacyStorage = null, brokenStorage = false } = {}) {
  let value = storage;
  const scripts = [], deletedCookies = [], observers = [], listeners = {};
  let reloads = 0;
  const win = {
    location: Object.assign(new URL(url), { reload() { reloads++; } }),
    localStorage: {
      getItem(key) { if (brokenStorage) throw new Error('unavailable'); return key === KEY ? value : legacyStorage; },
      setItem(key, next) { assert.equal(key, KEY); if (brokenStorage) throw new Error('unavailable'); value = next; },
    },
    document: {
      visibilityState: 'visible',
      referrer,
      get cookie() { return '_ga=old; _ga_GCS8P12TYV=old; _clck=old; _clsk=old; essential=keep'; },
      set cookie(next) { deletedCookies.push(next); },
      createElement(tag) { assert.equal(tag, 'script'); return {}; },
      head: { appendChild(tag) { scripts.push(tag); } },
      querySelectorAll() { return []; },
    },
    addEventListener(name, callback) { listeners[name] = callback; },
    IntersectionObserver: class {
      constructor(callback) { this.callback = callback; this.disconnected = false; observers.push(this); }
      observe() {}
      unobserve() {}
      disconnect() { this.disconnected = true; }
    },
  };
  const api = createAnalytics(win);
  return { win, api, scripts, deletedCookies, observers,
    commands: () => (win.dataLayer || []).map(args => Array.from(args)),
    reloads: () => reloads,
    storage: () => value,
    storageEvent(next, key = KEY) { value = next; listeners.storage({ key }); },
  };
}

test('sem consentimento válido não inicia scripts nem enfileira eventos', () => {
  for (const storage of [null, 'malformed', '{}', saved('denied'), saved('granted', Date.now() - 1)]) {
    const f = fixture({ storage });
    assert.equal(f.api.track('cta_click', { cta_location: 'hero' }), false);
    assert.equal(f.scripts.length, 0);
    assert.equal(f.commands().length, 0);
  }
});

test('localhost, IP, preview e HTTP nunca enviam, mesmo com aceite', () => {
  for (const url of ['http://localhost:5173', 'https://127.0.0.1', 'https://preview.vercel.app', 'http://www.autivishealth.com', 'https://autivishealth.com.example.org']) {
    const f = fixture({ url, storage: saved() });
    f.api.choose('granted');
    assert.equal(f.api.isProduction(), false);
    assert.equal(f.scripts.length, 0);
    assert.equal(f.api.track('cta_click', { cta_location: 'hero' }), false);
  }
});

test('ambos os domínios iniciam uma tag por serviço após aceite, sem publicidade', () => {
  for (const host of ['autivis.ai', 'www.autivis.ai', 'autivishealth.com', 'www.autivishealth.com']) {
    const f = fixture({ url: 'https://' + host });
    assert.equal(f.api.needsChoice(), true);
    f.api.choose('granted');
    f.api.choose('granted');
    assert.equal(f.api.needsChoice(), false);
    assert.equal(f.scripts.length, 2);
    assert.equal(f.scripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=' + ID);
    assert.equal(f.scripts[1].src, 'https://www.clarity.ms/tag/y9leiwpx6f');
    assert.equal(f.scripts[1].referrerPolicy, 'no-referrer');
    assert.deepEqual(f.win.clarity.q.map(c => Array.from(c)), [
      ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
    ]);
    const commands = f.commands();
    assert.deepEqual(commands[0], ['consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
    assert.deepEqual(commands[1], ['consent', 'update', { analytics_storage: 'granted' }]);
    const config = commands.find(c => c[0] === 'config')[2];
    assert.equal(config.send_page_view, false);
    assert.equal(config.allow_google_signals, false);
    assert.equal(config.allow_ad_personalization_signals, false);
    assert.equal(config.cookie_update, false);
    assert.equal(config.cookie_expires, 180 * 86400);
    assert.equal(commands.filter(c => c[1] === 'page_view').length, 1);
  }
});

test('eventos usam listas fechadas, descartam valores livres e limpam a URL', () => {
  const f = fixture({ storage: saved(), url: 'https://www.autivishealth.com/?email=synthetic@example.com#private' });
  assert.equal(f.api.track('cta_click', { cta_location: 'hero', email: 'synthetic@example.com' }), true);
  for (const [name, params] of [['arbitrary', {}], ['cta_click', { cta_location: 'synthetic@example.com' }], ['demo_error', { cta_location: 'hero', error_type: 'private error' }], ['cta_click', {}], ['__proto__', {}]]) {
    assert.equal(f.api.track(name, params), false);
  }
  const event = f.commands().at(-1);
  assert.deepEqual(event, ['event', 'cta_click', {
    cta_location: 'hero', page_location: 'https://www.autivishealth.com/', page_referrer: '',
    page_title: 'AutiVis Health | IA para pré-autorização cirúrgica', send_to: ID,
  }]);
  assert.doesNotMatch(JSON.stringify(f.commands()), /synthetic|private/);
});

test('revogação interrompe ambos os serviços, limpa suas filas/cookies e recarrega', () => {
  const f = fixture({ storage: saved() });
  f.api.choose('denied');
  assert.equal(f.win['ga-disable-' + ID], true);
  assert.equal(f.observers[0].disconnected, true);
  assert.equal(f.reloads(), 1);
  assert.equal(f.api.track('cta_click', { cta_location: 'hero' }), false);
  assert.ok(f.deletedCookies.length > 0);
  assert.ok(f.deletedCookies.every(c => /^(?:_ga(?:_GCS8P12TYV)?|_clck|_clsk)=; Max-Age=0/.test(c)));
  assert.deepEqual(f.win.clarity.q.map(c => Array.from(c)), [
    ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }], ['stop'],
  ]);
  assert.equal(fixture({ storage: f.storage() }).scripts.length, 0);
});

test('revogação ou limpeza em outra aba interrompe a coleta', () => {
  for (const next of [null, saved('denied')]) {
    const f = fixture({ storage: saved() });
    f.storageEvent(next, next ? KEY : null);
    assert.equal(f.win['ga-disable-' + ID], true);
    assert.equal(f.reloads(), 1);
  }
});

test('storage bloqueado não autoriza implicitamente e permite escolha na sessão', () => {
  const f = fixture({ brokenStorage: true });
  assert.equal(f.scripts.length, 0);
  f.api.choose('invalid');
  assert.equal(f.api.needsChoice(), true);
  f.api.choose('granted');
  assert.equal(f.scripts.length, 2);
  f.api.choose('denied');
  assert.equal(f.win['ga-disable-' + ID], true);
});

test('aceite antigo de GA não autoriza Clarity nem é migrado silenciosamente', () => {
  const oldChoice = JSON.stringify({ version: 1, choice: 'granted', expiresAt: Date.now() + 60000 });
  for (const options of [{ legacyStorage: oldChoice }, { storage: oldChoice }]) {
    const f = fixture(options);
    assert.equal(f.api.needsChoice(), true);
    assert.equal(f.scripts.length, 0);
    assert.equal(f.win.clarity, undefined);
  }
});

test('Clarity não inicia com URL/referrer livre; GA continua com URL sanitizada', () => {
  for (const options of [
    { url: 'https://www.autivishealth.com/?email=synthetic@example.com' },
    { url: 'https://www.autivishealth.com/?utm_source=example' },
    { url: 'https://www.autivishealth.com/#synthetic@example.com' },
    { url: 'https://www.autivishealth.com/private' },
    { referrer: 'https://example.com/private?email=synthetic@example.com' },
    { referrer: 'https://example.com/private' },
    { referrer: 'invalid' },
  ]) {
    const f = fixture({ ...options, storage: saved() });
    assert.equal(f.scripts.length, 1);
    assert.equal(f.win.clarity, undefined);
    assert.doesNotMatch(JSON.stringify(f.commands()), /synthetic|utm_source|private/);
  }
});

test('Clarity permite âncoras públicas da landing e referrer de origem', () => {
  for (const hash of ['', '#inicio', '#conteudo', '#solucao', '#como-funciona', '#seguranca']) {
    const f = fixture({ url: 'https://www.autivishealth.com/' + hash, referrer: 'https://www.google.com/', storage: saved() });
    assert.equal(f.scripts.length, 2);
  }
});

test('falha ao parar Clarity não impede limpeza de cookies e recarga', () => {
  const f = fixture({ storage: saved() });
  f.win.clarity = () => { throw new Error('blocked provider'); };
  f.api.choose('denied');
  assert.equal(f.reloads(), 1);
  assert.ok(f.deletedCookies.some(c => c.startsWith('_clck=')));
  assert.equal(f.api.track('cta_click', { cta_location: 'hero' }), false);
});

test('impressões só começam após aceite e não são duplicadas', () => {
  const f = fixture();
  assert.equal(f.observers.length, 0);
  f.api.choose('granted');
  const entry = (attr, val, ratio = 1) => ({ isIntersecting: true, intersectionRatio: ratio,
    target: { getAttribute(name) { return name === attr ? val : null; } } });
  const entries = [entry('data-cta-location', 'hero'), entry('data-measure-section', 'product')];
  const callback = f.observers[0].callback;
  f.win.document.visibilityState = 'hidden';
  callback(entries);
  assert.equal(f.commands().filter(c => ['cta_view', 'section_view'].includes(c[1])).length, 0);
  f.win.document.visibilityState = 'visible';
  callback([entry('data-cta-location', 'hero', 0.1)]);
  callback(entries);
  callback(entries);
  assert.equal(f.commands().filter(c => c[1] === 'cta_view').length, 1);
  assert.equal(f.commands().filter(c => c[1] === 'section_view').length, 1);
});
