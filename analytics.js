/* Eventos da landing: somente nomes e parâmetros previamente autorizados. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.AutivisAnalytics = factory(root);
})(typeof window === 'undefined' ? undefined : window, function (win) {
  'use strict';
  const ID = 'G-GCS8P12TYV';
  const CLARITY_ID = 'y9leiwpx6f';
  // New purpose: a GA-only choice never authorizes session recordings.
  const KEY = 'autivis.analytics-consent.v2';
  const LIFETIME = 180 * 24 * 60 * 60 * 1000;
  const hosts = ['autivis.ai', 'www.autivis.ai', 'autivishealth.com', 'www.autivishealth.com'];
  const production = win.location.protocol === 'https:' && hosts.includes(win.location.hostname);
  const sources = ['navigation', 'hero', 'final'];
  const sections = ['hero', 'challenge', 'solution', 'process', 'product', 'security', 'final'];
  const schema = {
    cta_click: { cta_location: sources },
    cta_view: { cta_location: sources },
    demo_open: { cta_location: sources },
    demo_start: { cta_location: sources },
    demo_submit: { cta_location: sources },
    generate_lead: { cta_location: sources },
    demo_close: { cta_location: sources, form_state: ['untouched', 'started', 'sent'] },
    demo_error: { cta_location: sources, error_type: ['network', 'rate_limit', 'validation', 'server'] },
    navigation_click: { link_id: ['solution', 'process', 'security', 'learn_more', 'email'] },
    product_slide: { slide_id: ['dashboard', 'requests', 'analysis'], direction: ['next', 'previous'] },
    section_view: { section_id: sections },
  };
  let consent = readConsent();
  let initialized = false;
  let pageViewSent = false;
  let observer;
  let clarityStarted = false;
  const seen = new Set();
  function readConsent() {
    try {
      const saved = JSON.parse(win.localStorage.getItem(KEY));
      if (saved?.version === 2 && ['granted', 'denied'].includes(saved.choice)
        && Number.isFinite(saved.expiresAt) && saved.expiresAt > Date.now()) return saved;
    } catch (_) { /* Storage can be unavailable; default to no tracking. */ }
    return null;
  }
  function allowed() { return production && consent?.choice === 'granted' && consent.expiresAt > Date.now(); }
  function gtag() { win.dataLayer.push(arguments); }
  function pageContext() {
    return { page_location: win.location.origin + '/', page_referrer: '',
      page_title: 'AutiVis Health | IA para pré-autorização cirúrgica' };
  }
  function track(name, values = {}) {
    if (!allowed() || !initialized || !Object.prototype.hasOwnProperty.call(schema, name)) return false;
    const params = {};
    for (const [key, valid] of Object.entries(schema[name])) {
      if (!valid.includes(values[key])) return false;
      params[key] = values[key];
    }
    gtag('event', name, { ...params, ...pageContext(), send_to: ID });
    return true;
  }
  function stop() {
    win['ga-disable-' + ID] = true;
    observer?.disconnect();
    if (clarityStarted && typeof win.clarity === 'function') {
      // If the library is still loading, discard queued consent/events first.
      if (Array.isArray(win.clarity.q)) win.clarity.q.length = 0;
      try {
        win.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
        win.clarity('stop');
      } catch (_) { /* Cookie cleanup and page reload must still happen. */ }
    }
    // Remove only these integrations' first-party cookies, never other site data.
    for (const part of win.document.cookie.split(';')) {
      const name = part.trim().split('=')[0];
      if (!['_ga', '_ga_GCS8P12TYV', '_clck', '_clsk'].includes(name)) continue;
      const domains = ['', win.location.hostname, win.location.hostname.replace(/^www\./, '')];
      for (const domain of domains) {
        win.document.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax'
          + (domain ? '; domain=' + domain : '') + (production ? '; Secure' : '');
      }
    }
  }
  function clarityContextSafe() {
    // Clarity reads URL/referrer itself, unlike the controlled GA event payload.
    // Fail closed for free-form URLs; do not rewrite the visitor's address bar.
    const anchors = ['', '#inicio', '#conteudo', '#solucao', '#como-funciona', '#seguranca'];
    if (!['/', '/index.html'].includes(win.location.pathname) || win.location.search
      || !anchors.includes(win.location.hash)) return false;
    if (!win.document.referrer) return true;
    try {
      const referrer = new URL(win.document.referrer);
      return ['https:', 'http:'].includes(referrer.protocol)
        && ['/', '/index.html'].includes(referrer.pathname) && !referrer.search && !referrer.hash;
    } catch (_) { return false; }
  }
  function startClarity() {
    if (!allowed() || clarityStarted || !clarityContextSafe()) return;
    clarityStarted = true;
    win.clarity = win.clarity || function () { (win.clarity.q = win.clarity.q || []).push(arguments); };
    win.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
    const tag = win.document.createElement('script');
    tag.async = true;
    tag.referrerPolicy = 'no-referrer';
    tag.src = 'https://www.clarity.ms/tag/' + CLARITY_ID;
    win.document.head.appendChild(tag);
  }
  function observeViews() {
    if (!win.IntersectionObserver || observer) return;
    observer = new win.IntersectionObserver((entries) => {
      if (win.document.visibilityState === 'hidden') return;
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const target = entry.target;
        const source = target.getAttribute('data-cta-location');
        const section = target.getAttribute('data-measure-section');
        const key = source ? 'cta:' + source : 'section:' + section;
        if (seen.has(key)) continue;
        if (track(source ? 'cta_view' : 'section_view', source
          ? { cta_location: source } : { section_id: section })) {
          seen.add(key);
          observer.unobserve(target);
        }
      }
    }, { threshold: 0.5 });
    win.document.querySelectorAll('[data-cta-location],[data-measure-section]').forEach((element) => observer.observe(element));
  }
  function start() {
    if (!allowed() || initialized) return;
    initialized = true;
    win['ga-disable-' + ID] = false;
    win.dataLayer = win.dataLayer || [];
    win.gtag = gtag;
    gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied' });
    gtag('consent', 'update', { analytics_storage: 'granted' });
    gtag('js', new Date());
    gtag('config', ID, { ...pageContext(), send_page_view: false,
      allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_domain: win.location.hostname.replace(/^www\./, ''), cookie_path: '/',
      cookie_expires: LIFETIME / 1000, cookie_update: false, cookie_flags: 'SameSite=Lax;Secure' });
    if (!pageViewSent) {
      gtag('event', 'page_view', { ...pageContext(), send_to: ID });
      pageViewSent = true;
    }
    const tag = win.document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    win.document.head.appendChild(tag);
    startClarity();
    observeViews();
  }
  function choose(choice) {
    if (!['granted', 'denied'].includes(choice)) return;
    const wasStarted = initialized;
    consent = { version: 2, choice, expiresAt: Date.now() + LIFETIME };
    try { win.localStorage.setItem(KEY, JSON.stringify(consent)); } catch (_) { /* Session-only choice. */ }
    if (choice === 'granted') start();
    else {
      stop();
      // Unload both runtimes: do not keep running in cookieless tracking mode.
      if (wasStarted) win.location.reload();
    }
  }
  win.addEventListener('storage', (event) => {
    if (event.key !== KEY && event.key !== null) return;
    consent = readConsent();
    if (!allowed()) { stop(); if (initialized) win.location.reload(); }
    // Acceptance in another tab is applied on the next page load.
  });
  if (allowed()) start();
  else stop();
  return { track, choose, needsChoice: () => !consent, isProduction: () => production };
});
