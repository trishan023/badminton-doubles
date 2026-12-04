/* Tiny inline icon set (1.6px stroke, 24 grid). Drawn for this system; MIT-style reuse within our apps. */
window.WE_ICONS = {
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  home:'<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  book:'<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z"/>',
  note:'<path d="M6 3.5h9l3.5 3.5v13a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z"/><path d="M9 11h6M9 15h4"/>',
  user:'<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c1.2-3.6 4-5.3 7.5-5.3s6.3 1.7 7.5 5.3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  chev:'<path d="m9 6 6 6-6 6"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  alert:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.2v.3"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.3"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  bookmark:'<path d="M7 4h10v16.5l-5-3.6-5 3.6z"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon:'<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6"/>',
  more:'<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  wifi:'<path d="M3 9a13 13 0 0 1 18 0M6.5 12.5a8 8 0 0 1 11 0M10 16a3 3 0 0 1 4 0"/><path d="m4 4 16 16"/>'
};
window.weIcon = (n, cls='') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WE_ICONS[n]}</svg>`;
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-icon]').forEach(el => { el.insertAdjacentHTML('afterbegin', weIcon(el.dataset.icon, el.dataset.iconClass||'')); });
  const t = new URLSearchParams(location.search).get('theme'); if (t) document.documentElement.dataset.theme = t;
});
/* Hand-drawn-feel spot illustration: an open book with a loose leaf. Original artwork. */
window.WE_ART_BOOK = `<svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <ellipse cx="62" cy="50" rx="34" ry="26" fill="var(--we-accent)" stroke="none" opacity=".9"/>
  <path d="M18 64c12-5 26-5 40 2 14-7 30-7 44-2"/>
  <path d="M22 60V26c11-4 23-3 36 4v34c-12-6-24-7-36-4z" fill="var(--we-surface)"/>
  <path d="M58 30c13-7 26-8 38-4v34c-12-3-25-2-38 4z" fill="var(--we-surface)"/>
  <path d="M29 34c7-1.5 14-1 21 1.5M29 41c7-1.5 14-1 21 1.5M29 48c5-1 10-.8 15 .6M66 35c7-2.5 14-3 21-2M66 42c7-2.5 14-3 21-2M66 49c5-1.8 10-2.2 14-1.6"/>
  <path d="M93 14c-6 3-9 8-8 14 6-1 10-6 8-14z" fill="var(--we-hue-sage)"/><path d="M85 28c2-4 4-7 7-10"/>
</svg>`;
