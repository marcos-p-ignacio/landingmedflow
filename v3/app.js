const nav = document.querySelector("[data-nav-menu]");
const toggle = document.querySelector("[data-nav-toggle]");
const modal = document.querySelector("[data-modal]");
const panel = modal?.querySelector(".panel");
const form = document.querySelector("[data-form]");
const status = document.querySelector("[data-status]");
const pageRegions = [document.querySelector("header"), document.querySelector("main"), document.querySelector("footer"), document.querySelector('[data-consent-banner]')].filter(Boolean);
const focusableSelector = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
let previousFocus;
let ctaLocation = 'hero';
let formStarted = false;
let formSent = false;
function measure(name, params) {
  try { window.AutivisAnalytics?.track(name, params); } catch (_) { /* Analytics never blocks the form. */ }
}
document.querySelectorAll('[data-measure-link]').forEach((link) => {
  link.addEventListener('click', () => measure('navigation_click', { link_id: link.getAttribute('data-measure-link') }));
});

function setMenu(open) {
  nav?.classList.toggle("open", open);
  toggle?.setAttribute("aria-expanded", String(open));
  toggle?.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
}

toggle?.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setMenu(false)));
document.addEventListener("click", (event) => {
  if (nav?.classList.contains("open") && !event.target.closest(".nav")) setMenu(false);
});
window.addEventListener("resize", () => {
  if (window.innerWidth > 900) setMenu(false);
});

function openModal(event) {
  ctaLocation = event.currentTarget.getAttribute('data-cta-location');
  formStarted = false;
  formSent = false;
  measure('cta_click', { cta_location: ctaLocation });
  measure('demo_open', { cta_location: ctaLocation });
  previousFocus = document.activeElement;
  modal.hidden = false;
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("lock");
  pageRegions.forEach((region) => {
    region.inert = true;
    region.setAttribute("aria-hidden", "true");
  });
  if (form?.elements.form_started_at) form.elements.form_started_at.value = String(Date.now());
  requestAnimationFrame(() => form?.querySelector("input:not([type='hidden'])")?.focus());
}

function closeModal() {
  measure('demo_close', { cta_location: ctaLocation, form_state: formSent ? 'sent' : formStarted ? 'started' : 'untouched' });
  modal.hidden = true;
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("lock");
  pageRegions.forEach((region) => {
    region.inert = false;
    region.removeAttribute("aria-hidden");
  });
  previousFocus?.focus();
}

function trapModalFocus(event) {
  if (event.key !== "Tab" || modal.hidden) return;
  const focusable = [...panel.querySelectorAll(focusableSelector)]
    .filter((element) => element.tabIndex >= 0 && element.offsetParent !== null);
  if (!focusable.length) {
    event.preventDefault();
    panel.focus();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

document.querySelectorAll("[data-demo-open]").forEach((button) => button.addEventListener("click", openModal));
document.querySelectorAll("[data-demo-close]").forEach((button) => button.addEventListener("click", closeModal));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!modal.hidden) closeModal();
    else setMenu(false);
  }
  trapModalFocus(event);
});

form?.addEventListener('input', (event) => {
  if (formStarted || !['nome', 'empresa', 'cargo', 'email', 'whatsapp'].includes(event.target.name)) return;
  formStarted = true;
  measure('demo_start', { cta_location: ctaLocation });
});

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("[type=submit]");
  if (button.disabled) return;
  button.disabled = true;
  const submittedLocation = ctaLocation;
  let errorType = 'network';
  measure('demo_submit', { cta_location: submittedLocation });
  status.textContent = "Enviando...";
  try {
    const payload = Object.fromEntries(new FormData(form).entries());
    const response = await fetch("/api/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok !== true) {
      errorType = response.status === 429 ? 'rate_limit' : response.status >= 400 && response.status < 500 ? 'validation' : 'server';
      throw new Error(data.error || "Não foi possível enviar agora.");
    }
    if (data.lead_recorded === true) measure('generate_lead', { cta_location: submittedLocation });
    formSent = true;
    status.textContent = "Solicitação enviada. Nossa equipe entrará em contato.";
    form.reset();
    form.elements.form_started_at.value = String(Date.now());
    formStarted = false;
  } catch (error) {
    measure('demo_error', { cta_location: submittedLocation, error_type: errorType });
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

// Product screens (tabs)
const shots = [
  { id: "dashboard", src: "/assets/product-screenshots/dashboard-demo-v3.png", alt: "Dashboard demonstrativo da AutiVis com solicitações por status", t: "O volume e os gargalos ficam visíveis.", cap: "Acompanhe o fluxo das solicitações, a distribuição por status e os pontos que precisam de ação." },
  { id: "requests", src: "/assets/product-screenshots/solicitacoes-demo-v3.png", alt: "Lista demonstrativa de solicitações na AutiVis", t: "Cada pedido mantém contexto e continuidade.", cap: "A equipe acompanha status, pendências e responsáveis em uma visão única, sem perder o histórico." },
  { id: "analysis", src: "/assets/product-screenshots/analise-ia-demo-v3.png", alt: "Análise demonstrativa estruturada por IA na AutiVis", t: "A informação chega organizada para revisão.", cap: "Documentos e pontos de atenção são estruturados para apoiar a conferência e preservar a decisão humana." },
];
const tabs = [...document.querySelectorAll("[data-tab]")];
const shotImg = document.querySelector("[data-shot-img]");
const shotCap = document.querySelector("[data-shot-caption]");
const shotPanel = document.querySelector("[data-shot]");
let shotIndex = 0;
function selectTab(i, focus) {
  const prev = shotIndex;
  shotIndex = (i + shots.length) % shots.length;
  tabs.forEach((t, k) => { t.setAttribute("aria-selected", String(k === shotIndex)); t.tabIndex = k === shotIndex ? 0 : -1; });
  if (focus) tabs[shotIndex].focus();
  if (prev === shotIndex) return;
  measure("product_slide", { slide_id: shots[shotIndex].id, direction: shotIndex > prev ? "next" : "previous" });
  shotPanel.setAttribute("aria-labelledby", tabs[shotIndex].id);
  const s = shots[shotIndex];
  shotImg.classList.add("swap");
  setTimeout(() => { shotImg.src = s.src; shotImg.alt = s.alt; shotCap.replaceChildren(Object.assign(document.createElement("b"), { textContent: s.t }), " " + s.cap); shotImg.classList.remove("swap"); }, 220);
}
tabs.forEach((t, k) => {
  t.addEventListener("click", () => selectTab(k));
  t.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); selectTab(shotIndex + 1, true); }
    if (e.key === "ArrowLeft") { e.preventDefault(); selectTab(shotIndex - 1, true); }
  });
});

// Hero tiles: a synthetic day ticking by (all data demonstrativo)
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const day = [
  { clock: "06h58", room: "Pedido", hour: "0431", proc: "Colecistectomia videolaparoscópica", meta: "Paciente M.A.S. · dados anonimizados", review: "Revisão registrada por enfermeiro auditor", status: "ok", ok: 9, wait: 2, pend: 1 },
  { clock: "08h40", room: "Pedido", hour: "0432", proc: "Hernioplastia inguinal unilateral", meta: "Paciente J.R.P. · dados anonimizados", review: "Revisão registrada por médico auditor", status: "ok", ok: 10, wait: 1, pend: 1 },
  { clock: "10h05", room: "Pedido", hour: "0433", proc: "Fundoplicatura videolaparoscópica", meta: "Paciente C.L.T. · dados anonimizados", review: "Aguardando revisão do analista administrativo", status: "wait", ok: 10, wait: 2, pend: 0 },
  { clock: "12h20", room: "Pedido", hour: "0434", proc: "Artroplastia total de joelho", meta: "Paciente A.F.O. · OPME conferido", review: "Revisão registrada por médico auditor", status: "ok", ok: 11, wait: 1, pend: 0 },
];
const pendCases = [
  { name: "Artroplastia total de joelho · pedido 0427", items: [["done", "Pedido médico"], ["miss", "Laudo de imagem"], ["miss", "Justificativa de OPME"], ["check", "Critério de DUT a conferir"]] },
  { name: "Artroplastia total de joelho · pedido 0427", items: [["done", "Pedido médico"], ["done", "Laudo de imagem"], ["miss", "Justificativa de OPME"], ["check", "Critério de DUT a conferir"]] },
  { name: "Artroplastia total de joelho · pedido 0427", items: [["done", "Pedido médico"], ["done", "Laudo de imagem"], ["done", "Justificativa de OPME"], ["done", "Critério de DUT conferido"]] },
  { name: "Hérnia umbilical · pedido 0433", items: [["done", "Pedido médico"], ["miss", "Exame de imagem"], ["done", "Indicação compatível com o procedimento"], ["check", "Critério de DUT a conferir"]] },
];
const $ = (s) => document.querySelector(s);
const el = {
  clock: $("[data-day-clock]"), room: $("[data-next-room]"), hour: $("[data-next-hour]"), proc: $("[data-next-proc]"), meta: $("[data-next-meta]"), status: $("[data-next-status]"),
  ok: $("[data-day-ok]"), wait: $("[data-day-wait]"), pend: $("[data-day-pend]"), segOk: $("[data-seg=ok]"), segWait: $("[data-seg=wait]"), segPend: $("[data-seg=pend]"),
  review: $("[data-next-review]"), pCase: $("[data-pend-case]"), pList: $("[data-pend-list]"), pFoot: $("[data-pend-foot]"),
};
const okIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
const waitIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3.2l2 1.3"/></svg>';
function tick(node) { if (!node || reduceMotion) return; node.classList.remove("tick"); void node.offsetWidth; node.classList.add("tick"); }
function renderDay(i) {
  const d = day[i % day.length];
  el.clock.textContent = d.clock; el.room.textContent = d.room; el.hour.textContent = d.hour;
  el.proc.textContent = d.proc; el.meta.textContent = d.meta; if (el.review) el.review.textContent = d.review;
  el.status.className = "chip " + (d.status === "ok" ? "chip-ok" : "chip-wait");
  el.status.innerHTML = (d.status === "ok" ? okIcon : waitIcon) + (d.status === "ok" ? "Pronto para envio" : "Em revisão humana");
  el.ok.textContent = d.ok; el.wait.textContent = d.wait; el.pend.textContent = d.pend;
  el.segOk.style.flexGrow = d.ok; el.segWait.style.flexGrow = d.wait; el.segPend.style.flexGrow = d.pend;
  [el.hour, el.proc, el.clock].forEach(tick);
}
function renderPend(i) {
  const c = pendCases[i % pendCases.length];
  el.pCase.textContent = c.name;
  el.pList.innerHTML = c.items.map(([k, t]) => `<li class="${k}">${t}</li>`).join("");
  const missing = c.items.filter(([k]) => k === "miss").length;
  el.pFoot.classList.toggle("ok", missing === 0);
  el.pFoot.textContent = missing === 0 ? "Pronto para revisão humana e envio" : `${missing} ${missing === 1 ? "item" : "itens"} antes do envio à operadora`;
}
if (el.clock && !reduceMotion) {
  let step = 0, running = true;
  const hero = document.querySelector(".hero");
  new IntersectionObserver(([e]) => { running = e.isIntersecting; }).observe(hero);
  setInterval(() => {
    if (!running || document.hidden) return;
    step += 1;
    renderDay(step);
    renderPend(step);
  }, 3800);
}

// Wheel: steps travel along an arc as the visitor scrolls
const wheel = document.querySelector("[data-wheel]");
if (wheel) {
  const steps = [...wheel.querySelectorAll(".step")];
  const arc = wheel.querySelector("[data-arc]");
  const n = steps.length;
  wheel.style.setProperty("--n", n);
  const nums = steps.map((_, i) => {
    const s = document.createElement("span");
    s.className = "arc-num";
    s.textContent = String(i + 1).padStart(2, "0");
    arc.appendChild(s);
    return s;
  });
  const GAP = 26; // degrees between numbers
  let active = -1, frame = 0;
  const update = () => {
    frame = 0;
    const desktop = innerWidth > 900;
    if (!desktop) { steps.forEach((st) => st.classList.add("is-on")); active = -1; return; }
    const b = wheel.getBoundingClientRect();
    const total = b.height - innerHeight;
    const p = Math.max(0, Math.min(1, -b.top / Math.max(1, total)));
    const raw = p * (n - 1), base = Math.floor(raw), f = raw - base;
    const t = Math.max(0, Math.min(1, (f - 0.3) / 0.4));
    const pos = Math.min(n - 1, base + t * t * (3 - 2 * t)); // rest on each step, travel between them
    const R = arc.clientWidth / 2;
    nums.forEach((el, i) => {
      const deg = (i - pos) * GAP;
      const rad = deg * Math.PI / 180;
      const d = Math.abs(deg);
      el.style.transform = `translate(${(Math.cos(rad) * R + 22).toFixed(1)}px, ${(Math.sin(rad) * R).toFixed(1)}px) translateY(-50%) rotate(${deg.toFixed(2)}deg)`;
      el.style.opacity = Math.max(0, 1 - d / 95).toFixed(3);
      el.style.color = d < GAP / 2 ? "var(--ink)" : "#7b8aa3";
    });
    const idx = Math.round(pos);
    if (idx !== active) {
      active = idx;
      steps.forEach((st, k) => st.classList.toggle("is-on", k === idx));
    }
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(update); };
  update();
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", () => { active = -1; steps.forEach((st) => st.classList.remove("is-on")); queue(); });
}

// Room preview bars (positions set via CSSOM so the CSP stays strict)
document.querySelectorAll(".track i[data-s]").forEach((bar) => {
  bar.style.setProperty("--s", bar.dataset.s + "%");
  bar.style.setProperty("--w", bar.dataset.w + "%");
});
