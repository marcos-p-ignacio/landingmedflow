(function () {
  const analytics = window.AutivisAnalytics;
  const banner = document.querySelector('[data-consent-banner]');
  if (!analytics || !banner) return;
  let opener;
  banner.hidden = !analytics.needsChoice();
  const preview = banner.querySelector('[data-consent-preview]');
  preview.hidden = analytics.isProduction();

  document.querySelectorAll('[data-consent-open]').forEach((button) => {
    button.addEventListener('click', () => {
      opener = button;
      banner.hidden = false;
      banner.focus();
    });
  });
  banner.querySelectorAll('[data-consent-choice]').forEach((button) => {
    button.addEventListener('click', () => {
      banner.hidden = true;
      opener?.focus();
      analytics.choose(button.getAttribute('data-consent-choice'));
    });
  });
})();
