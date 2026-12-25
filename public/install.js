/* "Install this app" hint for phones. No dependencies.
 *
 * The same file lives in five apps: Calendar/public, Gym/public,
 * Wealth/wealth-frontend-main/public, Personals/personals-frontend/public and
 * Numbers/numbers-frontend-push. Change one, copy it to the others.
 *
 * Android (Chrome): a real Install button, through beforeinstallprompt.
 * iPhone / iPad: Apple gives pages no way to open the install dialog, so it
 * says where the command is, in the phone's language: that is how the command
 * is written on the screen. Never shown on a computer, inside the installed
 * app, or again once closed.
 *
 *   <script src="/install.js" data-app="Calendar" data-bottom="88" defer></script>
 *   data-bottom: px to stay clear of the app's own bottom bar or button.
 */
(function () {
  "use strict";
  var KEY = "install-hint-closed";
  var me = document.currentScript;
  var app = (me && me.dataset.app) || document.title;
  var bottom = Number(me && me.dataset.bottom) || 12;
  var it = /^it/i.test(navigator.language);

  var installed =
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;
  if (installed || !window.matchMedia("(pointer: coarse)").matches) return;
  try {
    if (localStorage.getItem(KEY)) return;
  } catch (e) {
    /* storage blocked: show it, it just can't be remembered */
  }

  var box = null;
  function close(remember) {
    if (box) box.remove();
    box = null;
    if (!remember) return;
    try {
      localStorage.setItem(KEY, "1");
    } catch (e) {}
  }

  function el(tag, css, text) {
    var n = document.createElement(tag);
    n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  }

  function show(line, onInstall) {
    if (box || !document.body) return;
    var title = (it ? "Installa " : "Install ") + app;
    // z-index: above the page, below every app's drawers, sheets and dialogs.
    box = el(
      "div",
      "position:fixed;left:12px;right:12px;bottom:calc(" + bottom + "px + env(safe-area-inset-bottom,0px));" +
        "z-index:15;display:flex;align-items:center;gap:12px;box-sizing:border-box;max-width:460px;margin:0 auto;" +
        "padding:8px 4px 8px 12px;border-radius:18px;background:#1F1F23;color:#F1F1F3;" +
        "box-shadow:0 0 0 1px rgba(255,255,255,.08),0 12px 32px rgba(0,0,0,.32);font-size:14px;font-weight:400;line-height:1.35",
    );
    box.id = "install-hint";
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", title);

    // On a login page it goes to the top: at the bottom of a short screen (or
    // with the keyboard open) it would sit on the form's button. The selector
    // is the login field of each app, not any password field.
    var css = document.createElement("style");
    css.textContent =
      "body:has([autocomplete=current-password],#access-code,#gym-password)>#install-hint{top:12px;bottom:auto!important}";
    box.appendChild(css);

    var icon = document.querySelector('link[rel="apple-touch-icon"]');
    if (icon) {
      var img = el("img", "width:40px;height:40px;border-radius:10px;flex:none;outline:1px solid rgba(255,255,255,.1);outline-offset:-1px");
      img.src = icon.href;
      img.alt = "";
      box.appendChild(img);
    }

    var text = el("div", "flex:1;min-width:0");
    text.appendChild(el("div", "font-weight:500;font-size:15px", title));
    text.appendChild(el("div", "font-size:13px;color:#A6A6AE", line));
    box.appendChild(text);

    var button = "appearance:none;border:0;margin:0;font:inherit;cursor:pointer;flex:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent;";
    if (onInstall) {
      var go = el("button", button + "height:44px;padding:0 18px;border-radius:22px;background:#F1F1F3;color:#151518;font-weight:500", it ? "Installa" : "Install");
      go.type = "button";
      go.onclick = onInstall;
      box.appendChild(go);
    }
    var x = el("button", button + "width:44px;height:44px;background:none;color:#A6A6AE;font-size:22px;line-height:1", "\u00d7");
    x.type = "button";
    x.setAttribute("aria-label", it ? "Chiudi" : "Close");
    x.onclick = function () {
      close(true);
    };
    box.appendChild(x);
    document.body.appendChild(box);
  }

  // Chrome may offer again right after a "Cancel": one answer per visit is enough.
  var asked = false;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    if (asked) return;
    show(it ? "A schermo intero, dalla Home." : "Opens full screen, from your Home Screen.", function () {
      asked = true;
      close(false);
      e.prompt();
    });
  });
  window.addEventListener("appinstalled", function () {
    close(true);
  });

  // iPadOS calls itself a Mac; only a real iPad has touch points.
  var ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  // Safari keeps Share in the page menu, unless the user moved the tab bar.
  if (ios)
    show(
      it
        ? "Tocca Condividi (pu\u00f2 essere nel menu del browser), poi \u201cAggiungi alla schermata Home\u201d."
        : "Tap Share (it may be in the browser menu), then \u201cAdd to Home Screen\u201d.",
    );
})();
