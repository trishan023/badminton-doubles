/* Warm Editorial toast behaviour for plain-HTML apps (no build, no dependencies).
   <script src=".../packages/css/toast.js"></script>
   const t = weToast({ message: 'Saved to your library', variant: 'success', action: { label: 'Undo', onClick: undo } });
   t.dismiss(); t.update({ message: 'Done', variant: 'success' });
   Rules (from the spec): auto-dismiss after 4s; the timer pauses while the toast has focus (and while hovered);
   errors never auto-dismiss; loading toasts stay until updated or dismissed.
   While any toast shows, <body> has the class `has-toast` so the screen can add bottom padding.
   On screens without a tab bar, add <div class="we-toast-region we-toast-region--no-tabbar"></div> yourself
   (or call weToast.noTabbar = true before the first toast). */
(function (global) {
  var DURATION = 4000;
  var ICONS = {
    success: '<svg class="we-toast__icon we-toast__icon--success" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    error: '<svg class="we-toast__icon we-toast__icon--error" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.2v.3"/></svg>',
    loading: '<span class="we-spinner" aria-hidden="true"></span>'
  };
  function region() {
    var r = document.querySelector('.we-toast-region');
    if (!r) { r = document.createElement('div'); r.className = 'we-toast-region' + (weToast.noTabbar ? ' we-toast-region--no-tabbar' : ''); r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); }
    return r;
  }
  function autoDismisses(variant, duration) { return variant !== 'error' && variant !== 'loading' && duration !== Infinity && duration > 0; }

  function weToast(opts) {
    if (typeof opts === 'string') opts = { message: opts };
    var el = document.createElement('div');
    el.className = 'we-toast';
    var timer = null, remaining = 0, startedAt = 0, hovered = false, focused = false, state = {};

    function clear() { if (timer) { clearTimeout(timer); timer = null; } }
    function start() {
      clear();
      if (!autoDismisses(state.variant, state.duration) || hovered || focused) return;
      startedAt = Date.now(); timer = setTimeout(dismiss, remaining);
    }
    function pause() { if (timer) { remaining -= Date.now() - startedAt; clear(); } }
    function render(o) {
      state = Object.assign({ variant: 'neutral', duration: DURATION }, state, o);
      el.setAttribute('role', state.variant === 'error' ? 'alert' : 'status');
      el.setAttribute('aria-live', state.variant === 'error' ? 'assertive' : 'polite');
      el.innerHTML = (ICONS[state.variant] || '') + '<span class="we-toast__msg"></span>';
      el.querySelector('.we-toast__msg').textContent = state.message || '';
      if (state.action) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'we-toast__action'; b.textContent = state.action.label;
        b.onclick = function () { if (state.action.onClick) state.action.onClick(); dismiss(); };
        el.appendChild(b);
      }
      remaining = state.duration; start();
    }
    function dismiss() {
      clear(); var r = el.parentNode; if (r) r.removeChild(el);
      if (r && !r.querySelector('.we-toast')) document.body.classList.remove('has-toast');
      if (state.onDismiss) state.onDismiss();
    }

    el.addEventListener('focusin', function () { focused = true; pause(); });
    el.addEventListener('focusout', function (e) { if (!el.contains(e.relatedTarget)) { focused = false; start(); } });
    el.addEventListener('mouseenter', function () { hovered = true; pause(); });
    el.addEventListener('mouseleave', function () { hovered = false; start(); });

    region().appendChild(el);
    document.body.classList.add('has-toast');
    render(opts);
    return { el: el, dismiss: dismiss, update: render };
  }
  weToast.DURATION = DURATION;
  weToast.autoDismisses = autoDismisses;
  global.weToast = weToast;
  if (typeof module === 'object' && module.exports) module.exports = weToast;
})(typeof window !== 'undefined' ? window : globalThis);
