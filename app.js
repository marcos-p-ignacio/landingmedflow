const nav = document.querySelector("[data-nav-menu]");
const toggle = document.querySelector("[data-nav-toggle]");
const modal = document.querySelector("[data-modal]");
const panel = modal?.querySelector(".panel");
const form = document.querySelector("[data-form]");
const status = document.querySelector("[data-status]");
const pageRegions = [document.querySelector("header"), document.querySelector("main"), document.querySelector("footer")].filter(Boolean);
const focusableSelector = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
let previousFocus;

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

function openModal() {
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

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("[type=submit]");
  button.disabled = true;
  status.textContent = "Enviando...";
  try {
    const payload = Object.fromEntries(new FormData(form).entries());
    const response = await fetch("/api/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Não foi possível enviar agora.");
    status.textContent = "Solicitação enviada. Nossa equipe entrará em contato.";
    form.reset();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

const slides = [
  { k: "Visão executiva do fluxo", t: "O volume e os gargalos ficam visíveis.", p: "Acompanhe o fluxo das solicitações, a distribuição por status e os pontos que precisam de ação.", i: "assets/product-screenshots/dashboard-demo-v2.png", a: "Dashboard demonstrativo da AutiVis" },
  { k: "Solicitações centralizadas", t: "Cada pedido mantém contexto e continuidade.", p: "A equipe acompanha status, pendências e responsáveis em uma visão única, sem perder o histórico.", i: "assets/product-screenshots/solicitacoes-demo-v2.png", a: "Lista demonstrativa de solicitações na AutiVis" },
  { k: "Análise estruturada por IA", t: "A informação chega organizada para revisão.", p: "Documentos e pontos de atenção são estruturados para apoiar a conferência e preservar a decisão humana.", i: "assets/product-screenshots/analise-ia-demo-v2.png", a: "Análise demonstrativa estruturada por IA na AutiVis" },
];
let slideIndex = 0;
const carousel = {
  kicker: document.querySelector("[data-kicker]"),
  title: document.querySelector("[data-title]"),
  text: document.querySelector("[data-text]"),
  image: document.querySelector("[data-image]"),
  count: document.querySelector("[data-count]"),
};

function renderSlide(direction) {
  slideIndex = (slideIndex + slides.length) % slides.length;
  const slide = slides[slideIndex];
  const animated = [carousel.kicker, carousel.title, carousel.text, carousel.image];
  const update = () => {
    carousel.kicker.textContent = slide.k;
    carousel.title.textContent = slide.t;
    carousel.text.textContent = slide.p;
    carousel.image.src = slide.i;
    carousel.image.alt = slide.a;
    carousel.count.textContent = `0${slideIndex + 1} / 0${slides.length}`;
  };
  if (window.gsap) {
    gsap.to(animated, { opacity: 0, y: direction * 12, duration: 0.2, onComplete: () => {
      update();
      gsap.fromTo(animated, { opacity: 0, y: -direction * 12 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.04 });
    } });
  } else update();
}

document.querySelector("[data-next]")?.addEventListener("click", () => { slideIndex += 1; renderSlide(1); });
document.querySelector("[data-prev]")?.addEventListener("click", () => { slideIndex -= 1; renderSlide(-1); });

if (window.gsap && window.ScrollTrigger && !matchMedia("(prefers-reduced-motion:reduce)").matches) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.from(".hero .eyebrow,.hero h1,.lead,.actions", { opacity: 0, y: 35, duration: 1.1, stagger: 0.1, ease: "power3.out" });
  gsap.fromTo("[data-product]", { scale: 0.82, opacity: 0.25 }, { scale: 1, opacity: 1, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom 65%", scrub: 1 } });
  const reveal = document.querySelector("[data-reveal]");
  reveal.innerHTML = reveal.textContent.trim().split(/\s+/).map((word) => `<span>${word} </span>`).join("");
  gsap.to(reveal.children, { color: "#07152f", stagger: 0.04, scrollTrigger: { trigger: reveal, start: "top 78%", end: "bottom 48%", scrub: true } });
  gsap.utils.toArray(".steps article").forEach((step) => gsap.from(step, { opacity: 0.25, y: 70, scrollTrigger: { trigger: step, start: "top 82%", end: "top 48%", scrub: true } }));
}
