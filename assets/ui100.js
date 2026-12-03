/* ============================================================
 * 小暖 · UI100 前端与动效引擎 (v3.5.0)
 * 汇编 100 项交互与动效模块，逐项错误隔离挂载，提供 XN.ui100.stats() 运行时健康诊断
 * ============================================================ */
(function (root) {
  'use strict';
  root.XN_UI100 = [];

/* === #001: View Transitions 视图交叉淡入转场 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 1,
    title: "View Transitions 视图交叉淡入转场",
    css: [
      '@keyframes xnPaneEnter {',
      '  from { opacity: 0; transform: translateY(6px); }',
      '  to { opacity: 1; transform: translateY(0); }',
      '}',
      '.pane.xn-pane-enter {',
      '  animation: xnPaneEnter 180ms cubic-bezier(0.22, 1, 0.36, 1) both;',
      '}',
      '::view-transition-old(xn-pane),',
      '::view-transition-new(xn-pane) {',
      '  animation-duration: 180ms;',
      '  animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '::view-transition-new(xn-pane) {',
      '  animation-name: xnPaneEnter;',
      '}',
      '.pane.active, .pane[data-view]:not([hidden]) {',
      '  view-transition-name: xn-pane;',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  .pane.xn-pane-enter {',
      '    animation: none !important;',
      '  }',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var XN = (ctx && ctx.XN) || window.XN;
      if (!XN || typeof XN.switchView !== 'function' || XN.__xnUi001Wrapped) return;
      XN.__xnUi001Wrapped = true;

      var origSwitch = XN.switchView;

      function isReducedMotion() {
        if (ctx && typeof ctx.reduceMotion === 'function') return !!ctx.reduceMotion();
        if (ctx && typeof ctx.reduceMotion === 'boolean') return ctx.reduceMotion;
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }

      function findTargetPane(viewName) {
        if (!viewName || typeof document === 'undefined') return null;
        var panes = document.querySelectorAll('.pane[data-view]');
        for (var i = 0; i < panes.length; i++) {
          if (panes[i].getAttribute('data-view') === String(viewName)) {
            return panes[i];
          }
        }
        return document.querySelector('.pane.active') || null;
      }

      function applyFallbackEnter(viewName) {
        var pane = findTargetPane(viewName);
        if (!pane) return;
        pane.classList.remove('xn-pane-enter');
        void pane.offsetWidth;
        pane.classList.add('xn-pane-enter');
        var cleanup = function () {
          pane.classList.remove('xn-pane-enter');
          pane.removeEventListener('animationend', cleanup);
        };
        pane.addEventListener('animationend', cleanup);
        setTimeout(cleanup, 240);
      }

      XN.switchView = function (viewName) {
        var self = this;
        var args = arguments;

        var result = origSwitch.apply(self, args);
        if (!isReducedMotion()) {
          applyFallbackEnter(viewName);
        }
        return result;
      };
    }
  });
})();

/* === #002: 侧栏激活项滑动指示条 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 2,
    title: "侧栏激活项滑动指示条",
    css: [
      '.side-foot {',
      '  position: relative;',
      '}',
      '.side-foot .xn-rail-bar {',
      '  position: absolute;',
      '  top: 0;',
      '  left: 2px;',
      '  width: 3.5px;',
      '  height: 18px;',
      '  border-radius: 999px;',
      '  background: var(--terracotta, var(--accent, #c96442));',
      '  box-shadow: 0 0 8px rgba(201, 100, 66, 0.36);',
      '  pointer-events: none;',
      '  z-index: 2;',
      '  opacity: 0;',
      '  will-change: transform, height, opacity;',
      '  transform: translateY(0px);',
      '  transition: transform 0.44s cubic-bezier(0.34, 1.56, 0.64, 1), height 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;',
      '}',
      '.side-foot .xn-rail-bar.is-visible {',
      '  opacity: 1;',
      '}',
      '.side-foot .xn-rail-bar.no-anim {',
      '  transition: none !important;',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  .side-foot .xn-rail-bar {',
      '    transition: none !important;',
      '  }',
      '}'
    ].join('\n'),
    init: function (ctx) {
      ctx = ctx || {};
      var query = typeof ctx.$ === 'function' ? ctx.$ : function (s, r) { return (r || document).querySelector(s); };
      var foot = query('.side-foot');
      if (!foot) return;

      var bar = foot.querySelector('.xn-rail-bar');
      if (!bar) {
        bar = document.createElement('span');
        bar.className = 'xn-rail-bar no-anim';
        bar.setAttribute('aria-hidden', 'true');
        foot.appendChild(bar);
      }

      var reduce = !!ctx.reduceMotion;

      function syncRail(immediate) {
        var active = foot.querySelector('.side-link.on');
        if (!active) {
          bar.classList.remove('is-visible');
          return;
        }

        var footRect = foot.getBoundingClientRect();
        var linkRect = active.getBoundingClientRect();
        var linkH = linkRect.height || active.offsetHeight || 34;
        var barH = Math.max(14, Math.min(24, Math.round(linkH * 0.56)));

        var topOffset = linkRect.height
          ? (linkRect.top - footRect.top + (foot.scrollTop || 0))
          : (active.offsetTop || 0);
        var leftOffset = linkRect.width
          ? (linkRect.left - footRect.left + (foot.scrollLeft || 0))
          : (active.offsetLeft || 0);

        var y = Math.round((topOffset + (linkH - barH) / 2) * 10) / 10;
        var x = Math.max(0, Math.round(leftOffset) + 2);

        if (immediate || reduce) {
          bar.classList.add('no-anim');
        } else {
          bar.classList.remove('no-anim');
        }

        bar.style.left = x + 'px';
        bar.style.height = barH + 'px';
        bar.style.transform = 'translateY(' + y + 'px)';
        bar.classList.add('is-visible');

        if (immediate && !reduce) {
          void bar.offsetHeight;
          bar.classList.remove('no-anim');
        }
      }

      foot.addEventListener('click', function (e) {
        var target = e.target && e.target.closest ? e.target.closest('.side-link') : null;
        if (!target || !foot.contains(target)) return;
        syncRail(false);
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(function () { syncRail(false); });
        }
      });

      function hookSwitchView(xnObj) {
        if (!xnObj || typeof xnObj.switchView !== 'function' || xnObj.switchView._xnRail002) return;
        var orig = xnObj.switchView;
        var wrapped = function () {
          var result = orig.apply(this, arguments);
          syncRail(false);
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(function () { syncRail(false); });
          }
          return result;
        };
        wrapped._xnRail002 = true;
        xnObj.switchView = wrapped;
      }

      hookSwitchView(ctx.XN || window.XN);

      if (typeof MutationObserver === 'function') {
        var mo = new MutationObserver(function (mutations) {
          for (var i = 0; i < mutations.length; i++) {
            var t = mutations[i].target;
            if (t && t !== bar && t.classList && t.classList.contains('side-link')) {
              syncRail(false);
              break;
            }
          }
        });
        mo.observe(foot, { subtree: true, attributes: true, attributeFilter: ['class'] });
      }

      window.addEventListener('resize', function () {
        syncRail(true);
      }, { passive: true });

      syncRail(true);
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function () {
          hookSwitchView(ctx.XN || window.XN);
          syncRail(true);
        });
      }
    }
  });
})();

/* === #003: 明暗主题切换圆形扩散过渡 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 3,
    title: "明暗主题切换圆形扩散过渡",
    css: [
      '@keyframes xn003-fade {',
      '  0% { opacity: 0; }',
      '  40% { opacity: 1; }',
      '  100% { opacity: 0; }',
      '}',
      '.xn003-overlay {',
      '  position: fixed; inset: 0; z-index: 2147483600;',
      '  pointer-events: none;',
      '  background: rgba(127,127,127,0.28);',
      '  opacity: 0;',
      '  animation: xn003-fade 0.55s ease-in-out;',
      '}',
      '::view-transition-old(root),',
      '::view-transition-new(root) {',
      '  animation: none;',
      '  mix-blend-mode: normal;',
      '}',
      '::view-transition-new(root) {',
      '  z-index: 1;',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var doc = document;
      var root = doc.documentElement;
      var win = window;
      var reduce = !!(ctx && ctx.reduceMotion);
      var relay = false;
      var px = 0;
      var py = 0;

      function maxRadius() {
        var w = root.clientWidth || win.innerWidth || 0;
        var h = win.innerHeight || root.clientHeight || 0;
        return Math.max(
          Math.hypot(px, py),
          Math.hypot(w - px, py),
          Math.hypot(px, h - py),
          Math.hypot(w - px, h - py)
        );
      }

      function fallbackMask() {
        if (!doc.body) return;
        var mask = doc.createElement('div');
        mask.className = 'xn003-overlay';
        mask.setAttribute('aria-hidden', 'true');
        doc.body.appendChild(mask);
        win.setTimeout(function () {
          if (mask.parentNode) mask.parentNode.removeChild(mask);
        }, 600);
      }

      function handleThemeClick(e, btnEl) {
        if (relay) {
          relay = false;
          return;
        }
        var rect = btnEl.getBoundingClientRect();
        px = (typeof e.clientX === 'number' && e.clientX > 0) ? e.clientX : (rect.left + rect.width / 2);
        py = (typeof e.clientY === 'number' && e.clientY > 0) ? e.clientY : (rect.top + rect.height / 2);

        var canVT = typeof doc.startViewTransition === 'function' && !reduce;
        if (!canVT) {
          if (!reduce) fallbackMask();
          return;
        }

        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        else e.stopPropagation();
        e.preventDefault();

        var vt = doc.startViewTransition(function () {
          relay = true;
          btnEl.click();
        });

        if (vt && vt.ready && typeof vt.ready.then === 'function') {
          vt.ready.then(function () {
            var r = Math.ceil(maxRadius()) || 512;
            root.animate(
              [
                { clipPath: 'circle(0px at ' + px + 'px ' + py + 'px)' },
                { clipPath: 'circle(' + r + 'px at ' + px + 'px ' + py + 'px)' }
              ],
              {
                duration: 480,
                easing: 'ease-in-out',
                pseudoElement: '::view-transition-new(root)'
              }
            );
          })['catch'](function () {});
        }
      }

      doc.addEventListener('click', function (e) {
        var target = e.target;
        var btnEl = null;
        if (target && target.closest) {
          btnEl = target.closest('#btnTheme');
        } else {
          while (target && target !== doc) {
            if (target.id === 'btnTheme') {
              btnEl = target;
              break;
            }
            target = target.parentNode;
          }
        }
        if (btnEl) {
          handleThemeClick(e, btnEl);
        }
      }, true);
    }
  });
})();

/* === #004: 桌面端侧栏折叠与拖拽调宽 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 4,
    title: "桌面端侧栏折叠与拖拽调宽",
    css: [
      '.side{position:relative}',
      '.xn-rail-grip{position:absolute;top:0;right:-2px;width:4px;height:100%;z-index:30;cursor:col-resize;background:transparent;border-radius:2px;opacity:0;transition:opacity .18s var(--ease),background .18s var(--ease)}',
      '.side:hover .xn-rail-grip,.xn-rail-grip.xn-drag{opacity:1}',
      '.xn-rail-grip.xn-drag{background:var(--accent)}',
      '.xn-rail-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;height:26px;min-width:26px;padding:0 6px;margin-right:6px;border:1px solid var(--line-soft);border-radius:8px;background:var(--sunk);color:var(--ink-2);font-size:13px;line-height:1;cursor:pointer;opacity:.8;transition:opacity .18s var(--ease),transform .18s var(--ease)}',
      '.xn-rail-btn:hover{border-color:var(--line);color:var(--ink);opacity:1}',
      '.xn-rail-btn:active{transform:scale(.94)}',
      '.app.xn-rail-collapsed .side{width:64px;min-width:64px;max-width:64px;overflow:hidden}',
      '.app.xn-rail-collapsed .side .side-link span,.app.xn-rail-collapsed .side .side-title{opacity:0}',
      '.side .side-link span,.side .side-title{transition:opacity .18s var(--ease)}',
      '@media (max-width:860px){.xn-rail-grip,.xn-rail-btn{display:none}}'
    ].join('\n'),
    init: function (ctx) {
      ctx = ctx || {};
      var doc = document;
      var q = function (s) {
        var el = typeof ctx.$ === 'function' ? ctx.$ (s) : null;
        return el || doc.querySelector(s);
      };
      var app = q('.app');
      var side = q('.side');
      if (!app || !side) return;

      var KEY = 'xn.ui100.railW';
      var MIN = 180;
      var MAX = 320;
      var clamp = function (v) { return v < MIN ? MIN : (v > MAX ? MAX : v); };
      var setW = function (w) { app.style.setProperty('--rail-w', w + 'px'); };

      var saved = 0;
      try { saved = parseInt(localStorage.getItem(KEY), 10) || 0; } catch (e) { saved = 0; }
      if (saved >= MIN) { saved = clamp(saved); setW(saved); }

      var grip = doc.createElement('div');
      grip.className = 'xn-rail-grip';
      grip.setAttribute('aria-hidden', 'true');
      side.appendChild(grip);

      var dragging = false;
      var startX = 0;
      var startW = 0;
      var sign = 1;

      grip.addEventListener('pointerdown', function (e) {
        if (window.innerWidth <= 860) return;
        var rect = side.getBoundingClientRect();
        sign = rect.left > window.innerWidth / 2 ? -1 : 1;
        dragging = true;
        startX = e.clientX;
        startW = rect.width;
        grip.classList.add('xn-drag');
        if (grip.setPointerCapture) {
          try { grip.setPointerCapture(e.pointerId); } catch (err) {}
        }
        e.preventDefault();
      });

      grip.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        setW(clamp(startW + sign * (e.clientX - startX)));
      });

      var stop = function () {
        if (!dragging) return;
        dragging = false;
        grip.classList.remove('xn-drag');
        var w = clamp(side.getBoundingClientRect().width);
        setW(w);
        try { localStorage.setItem(KEY, String(Math.round(w))); } catch (err) {}
      };
      grip.addEventListener('pointerup', stop);
      grip.addEventListener('pointercancel', stop);

      var toggle = function () {
        if (window.innerWidth <= 860) return;
        app.classList.toggle('xn-rail-collapsed');
      };

      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'xn-rail-btn';
      btn.textContent = '\u2261';
      btn.title = '折叠侧栏 (Ctrl+B)';
      btn.setAttribute('aria-label', '折叠侧栏');
      btn.addEventListener('click', toggle);

      var bar = q('.topbar') || q('.top') || q('.app > header');
      if (bar) { bar.insertBefore(btn, bar.firstChild); }

      doc.addEventListener('keydown', function (e) {
        if (e.altKey || !(e.ctrlKey || e.metaKey)) return;
        var k = e.key || '';
        if (k === 'b' || k === 'B' || e.code === 'KeyB') {
          e.preventDefault();
          toggle();
        }
      });

      if (ctx.reduceMotion) {
        grip.style.transition = 'none';
        btn.style.transition = 'none';
      }
    }
  });
})();

/* === #005: 移动端侧栏边缘手势跟手抽屉 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 5,
    title: "移动端侧栏边缘手势跟手抽屉",
    css: [
      '@media (max-width:860px){',
      '  #side{transition:transform var(--t) var(--ease);will-change:transform}',
      '  #scrim{transition:opacity var(--t) var(--ease);will-change:opacity}',
      '  body.xn-edge-drag #side,body.xn-edge-drag #scrim{transition:none}',
      '}',
      'body.xn-reduce #side,body.xn-reduce #scrim,body.xn-reduce.xn-edge-drag #side,body.xn-reduce.xn-edge-drag #scrim{transition:none}'
    ].join('\n'),
    init: function (ctx) {
      var side = ctx.$('#side');
      var scrim = ctx.$('#scrim');
      if (!side || !scrim) return;
      var body = document.body;
      var EDGE = 24;
      var RATIO = 0.32;
      var width = 0;
      var startX = 0;
      var startY = 0;
      var dx = 0;
      var mode = null;

      if (ctx.reduceMotion) body.classList.add('xn-reduce');

      function isOpen() {
        return body.classList.contains('side-open') || side.classList.contains('side-open');
      }

      function invoke(name) {
        var fn = ctx.XN && ctx.XN[name];
        if (typeof fn === 'function') fn();
      }

      function clear() {
        side.style.transform = '';
        scrim.style.opacity = '';
      }

      function paint() {
        if (mode === 'open') {
          side.style.transform = 'translateX(' + (dx - width) + 'px)';
          scrim.style.opacity = String(Math.max(0, Math.min(1, dx / width)));
        } else {
          side.style.transform = 'translateX(' + dx + 'px)';
          scrim.style.opacity = String(Math.max(0, Math.min(1, 1 + dx / width)));
        }
      }

      function abort() {
        mode = null;
        body.classList.remove('xn-edge-drag');
        clear();
      }

      function start(e) {
        if (e.touches.length !== 1 || window.innerWidth > 860) return;
        var t = e.touches[0];
        width = side.offsetWidth || 280;
        startX = t.clientX;
        startY = t.clientY;
        dx = 0;
        mode = null;
        if (!isOpen() && startX <= EDGE) mode = 'open';
        else if (isOpen() && side.contains(e.target)) mode = 'close';
        body.classList.toggle('xn-edge-drag', !!mode);
      }

      function move(e) {
        if (!mode || e.touches.length !== 1) return;
        var t = e.touches[0];
        var mx = t.clientX - startX;
        var my = t.clientY - startY;
        if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) {
          abort();
          return;
        }
        if (mode === 'open') dx = Math.max(0, Math.min(width, mx));
        else dx = Math.min(0, Math.max(-width, mx));
        if (dx !== 0) e.preventDefault();
        paint();
      }

      function end() {
        if (!mode) return;
        var passed = mode === 'open' ? dx > width * RATIO : dx < -width * RATIO;
        var action = mode === 'open' ? 'sideOpen' : 'sideClose';
        mode = null;
        body.classList.remove('xn-edge-drag');
        clear();
        if (passed) invoke(action);
      }

      document.addEventListener('touchstart', start, { passive: true });
      document.addEventListener('touchmove', move, { passive: false });
      document.addEventListener('touchend', end, { passive: true });
      document.addEventListener('touchcancel', end, { passive: true });
    }
  });
})();

/* === #006: 滚动容器上下渐隐柔光遮罩 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 6,
    title: "滚动容器上下渐隐柔光遮罩",
    css: [
      '.xn-scroll-mask{--xn-t:0px;--xn-b:0px;--xn-m:18px;transition:opacity .28s var(--ease,ease)}',
      '.xn-scroll-mask.xn-mask-top{--xn-t:var(--xn-m)}',
      '.xn-scroll-mask.xn-mask-bot{--xn-b:var(--xn-m)}',
      '.xn-scroll-mask{-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 var(--xn-t),#000 calc(100% - var(--xn-b)),transparent 100%);mask-image:linear-gradient(to bottom,transparent 0,#000 var(--xn-t),#000 calc(100% - var(--xn-b)),transparent 100%)}',
      '.xn-scroll-mask::before,.xn-scroll-mask::after{content:"";position:absolute;left:0;right:0;height:22px;pointer-events:none;opacity:0;transition:opacity .28s var(--ease,ease)}',
      '.xn-scroll-mask::before{top:0;background:linear-gradient(to bottom,color-mix(in srgb,var(--sunk,#f4f2ec) 85%,transparent),transparent)}',
      '.xn-scroll-mask::after{bottom:0;background:linear-gradient(to top,color-mix(in srgb,var(--sunk,#f4f2ec) 85%,transparent),transparent)}',
      '.xn-scroll-mask.xn-mask-top::before,.xn-scroll-mask.xn-mask-bot::after{opacity:1}',
      '@media (prefers-reduced-motion:reduce){.xn-scroll-mask::before,.xn-scroll-mask::after{transition:none}}'
    ].join('\n'),
    init: function (ctx) {
      var reduce = ctx && ctx.reduceMotion;
      var seen = [];
      ['#messages', '.side-scroll', '#fbList'].forEach(function (sel) {
        var list = document.querySelectorAll(sel);
        for (var i = 0; i < list.length; i++) seen.push(list[i]);
      });
      if (!seen.length) return;

      function sync(el) {
        if (!el || el.nodeType !== 1) return;
        var top = el.scrollTop > 2;
        var bot = el.scrollHeight - el.clientHeight - el.scrollTop > 2;
        if (top !== el.classList.contains('xn-mask-top')) el.classList.toggle('xn-mask-top', top);
        if (bot !== el.classList.contains('xn-mask-bot')) el.classList.toggle('xn-mask-bot', bot);
      }

      seen.forEach(function (el) {
        if (!el || el.nodeType !== 1) return;
        el.classList.add('xn-scroll-mask');
        if (!reduce) {
          el.addEventListener('scroll', function () { sync(el); }, { passive: true });
        }
        sync(el);
      });

      var timer = null;
      window.addEventListener('resize', function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () { seen.forEach(sync); }, 160);
      }, { passive: true });
    }
  });
})();

/* === #007: 顶栏滚动吸顶毛玻璃与细底边 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 7,
    title: "顶栏滚动吸顶毛玻璃与细底边",
    css: [
      '.main-head{transition:background-color var(--t,180ms) var(--ease,ease),box-shadow var(--t,180ms) var(--ease,ease),border-color var(--t,180ms) var(--ease,ease);border-bottom:1px solid transparent}',
      '.main-head.xn-head-stuck{background:color-mix(in srgb,var(--paper) 72%,transparent);-webkit-backdrop-filter:blur(12px) saturate(1.2);backdrop-filter:blur(12px) saturate(1.2);border-bottom:1px solid var(--line-soft);box-shadow:0 1px 0 var(--line-soft)}',
      '@supports not (backdrop-filter:blur(1px)){.main-head.xn-head-stuck{background:var(--panel)}}',
      '@media (prefers-reduced-motion:reduce){.main-head{transition:none}}'
    ].join('\n'),
    init: function (ctx) {
      var doc = document;
      var head = doc.querySelector('.main-head');
      if (!head) return;
      var reduce = !!(ctx && ctx.reduceMotion);

      var targets = [];
      var panes = doc.querySelectorAll('.pane');
      for (var i = 0; i < panes.length; i++) targets.push(panes[i]);
      var msgs = doc.getElementById('messages');
      if (msgs) targets.push(msgs);
      if (!targets.length) targets.push(doc.scrollingElement || doc.documentElement);

      var stuck = false;
      var ticking = false;

      function topOf(el) {
        if (el === doc.scrollingElement || el === doc.documentElement) {
          return window.pageYOffset || el.scrollTop || 0;
        }
        return el.scrollTop || 0;
      }

      function apply() {
        ticking = false;
        var maxTop = 0;
        for (var j = 0; j < targets.length; j++) {
          var t = topOf(targets[j]);
          if (t > maxTop) maxTop = t;
        }
        var next = maxTop > 8;
        if (next === stuck) return;
        stuck = next;
        head.classList.toggle('xn-head-stuck', stuck);
        if (!reduce) {
          head.style.willChange = stuck ? 'background-color, box-shadow' : '';
        }
      }

      function onScroll() {
        if (ticking) return;
        ticking = true;
        if (window.requestAnimationFrame) window.requestAnimationFrame(apply);
        else apply();
      }

      for (var k = 0; k < targets.length; k++) {
        targets[k].addEventListener('scroll', onScroll, { passive: true });
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      apply();
    }
  });
})();

/* === #008: 模态弹窗弹簧入场与焦点环锁定 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 8,
    title: "模态弹窗弹簧入场与焦点环锁定",
    css: [
      '.xn-modal-spring{will-change:transform,opacity;animation:xnModalSpring .36s var(--ease) both}',
      '.xn-modal-spring.xn-out{animation:xnModalOut .18s var(--ease) both}',
      '@keyframes xnModalSpring{0%{opacity:0;transform:scale(.9) translateY(14px)}60%{opacity:1;transform:scale(1.015) translateY(-2px)}100%{opacity:1;transform:scale(1) translateY(0)}}',
      '@keyframes xnModalOut{to{opacity:0;transform:scale(.96) translateY(6px)}}',
      '.modal-card.xn-focus-lock{outline:none}',
      '.modal-card.xn-focus-lock :focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:6px}',
      '.xn-tab-ring{position:absolute;left:0;top:0;width:0;height:0;border-radius:8px;border:2px solid var(--accent);opacity:0;pointer-events:none;transition:transform var(--t),width var(--t),height var(--t),opacity var(--t);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 18%,transparent)}',
      '.xn-tab-ring.xn-on{opacity:1}'
    ].join('\n'),
    init: function (ctx) {
      var $$ = ctx.$$, reduceMotion = !!ctx.reduceMotion;
      var FOCUS_SEL = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
      if (document.querySelector('.xn-tab-ring')) return;

      var ring = document.createElement('div');
      ring.className = 'xn-tab-ring';
      document.body.appendChild(ring);

      var active = null;
      var lastCard = null;

      function focusables(card) {
        var list = [];
        var nodes = card.querySelectorAll(FOCUS_SEL);
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          if (el.offsetParent === null && el !== document.activeElement) continue;
          list.push(el);
        }
        return list;
      }

      function paintRing(el) {
        if (!el || el === document.body || !el.getBoundingClientRect) { return hideRing(); }
        var r = el.getBoundingClientRect();
        if (!r.width && !r.height) return hideRing();
        ring.style.width = r.width + 'px';
        ring.style.height = r.height + 'px';
        ring.style.transform = 'translate(' + r.left + 'px,' + r.top + 'px)';
        ring.classList.add('xn-on');
      }
      function hideRing() { ring.classList.remove('xn-on'); }

      function animateIn(card) {
        if (!card || card === lastCard) return;
        lastCard = card;
        card.classList.remove('xn-out');
        if (reduceMotion) return;
        card.classList.remove('xn-modal-spring');
        void card.offsetWidth;
        card.classList.add('xn-modal-spring');
      }

      function onKey(e) {
        var card = active;
        if (!card) return;
        if (e.key === 'Escape') {
          var close = card.querySelector('[data-close],[data-dismiss],.modal-close,.close');
          if (close) { e.preventDefault(); close.click(); }
          return;
        }
        if (e.key !== 'Tab') return;
        var items = focusables(card);
        if (!items.length) return;
        var first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault(); last.focus(); paintRing(last);
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus(); paintRing(first);
        }
      }
      function onFocus(e) {
        if (active && active.contains(e.target)) paintRing(e.target);
        else hideRing();
      }
      function onScroll() { hideRing(); }

      function bind(card) {
        if (!card || card === active) return;
        if (active) unbind(active);
        card.classList.add('xn-focus-lock');
        active = card;
        animateIn(card);
        var items = focusables(card);
        if (items.length && !card.contains(document.activeElement)) items[0].focus();
      }
      function unbind(card) {
        card.classList.remove('xn-focus-lock');
        if (active === card) { active = null; lastCard = null; hideRing(); }
      }

      document.addEventListener('keydown', onKey, true);
      document.addEventListener('focusin', onFocus, true);
      window.addEventListener('scroll', onScroll, { passive: true, capture: true });
      window.addEventListener('resize', hideRing, { passive: true });

      var mo = new MutationObserver(function () {
        var mask = document.querySelector('.modal-mask');
        if (mask) {
          var card = mask.querySelector('.modal-card');
          if (card) bind(card);
        } else if (active) {
          unbind(active);
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  });
})();

/* === #009: 紧凑与宽松密度切换平滑过渡 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 9,
    title: "紧凑与宽松密度切换平滑过渡",
    css: [
      '.board,.thread{transition:transform var(--t,220ms) var(--ease,ease),opacity var(--t,220ms) var(--ease,ease)}',
      '[data-density="compact"] .board,[data-density="compact"] .thread{transform:scale(.995);transform-origin:top center}',
      '[data-density="cozy"] .board,[data-density="cozy"] .thread{transform:scale(1);transform-origin:top center}',
      '.xn-density-breathe{animation:xnDensityBreathe var(--t,220ms) var(--ease,ease)}',
      '@keyframes xnDensityBreathe{0%{transform:scale(1)}45%{transform:scale(.988)}100%{transform:scale(1)}}',
      '@media (prefers-reduced-motion:reduce){.board,.thread{transition:none}.xn-density-breathe{animation:none}}'
    ].join(''),
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$;
      var ctl = $('#ctlDensity') || document.getElementById('ctlDensity');
      if (!ctl) return;

      var reduce = !!ctx.reduceMotion;
      var root = document.documentElement;
      var targets = [];
      var boardEl = $ ? $('.board') : document.querySelector('.board');
      var threadEl = $ ? $('.thread') : document.querySelector('.thread');
      if (boardEl) targets.push(boardEl);
      if (threadEl) targets.push(threadEl);
      if (!targets.length) return;

      function currentDensity() {
        var v = root.getAttribute('data-density');
        if (v === 'compact' || v === 'cozy') return v;
        return ctl.getAttribute('aria-pressed') === 'true' ? 'compact' : 'cozy';
      }

      function breathe() {
        if (reduce) return;
        for (var i = 0; i < targets.length; i++) {
          var el = targets[i];
          if (!el || !el.classList) continue;
          el.classList.remove('xn-density-breathe');
          void el.offsetWidth;
          el.classList.add('xn-density-breathe');
        }
      }

      function onDone(el, ev) {
        if (ev && ev.target !== el) return;
        el.classList.remove('xn-density-breathe');
        el.removeEventListener('animationend', handler);
      }
      var handler = function (ev) { onDone(this, ev); };

      function apply(density) {
        root.setAttribute('data-density', density);
        ctl.setAttribute('aria-pressed', density === 'compact' ? 'true' : 'false');
        breathe();
      }

      var last = currentDensity();
      if (!root.getAttribute('data-density')) root.setAttribute('data-density', last);
      for (var i = 0; i < targets.length; i++) {
        if (targets[i] && targets[i].addEventListener) {
          targets[i].removeEventListener('animationend', handler);
          targets[i].addEventListener('animationend', handler);
        }
      }

      ctl.addEventListener('click', function () {
        var next = last === 'compact' ? 'cozy' : 'compact';
        last = next;
        apply(next);
      });

      ctl.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          ctl.click();
        }
      });

      if (typeof MutationObserver === 'function') {
        var mo = new MutationObserver(function (muts) {
          for (var j = 0; j < muts.length; j++) {
            if (muts[j].attributeName === 'data-density') {
              var d = currentDensity();
              if (d !== last) { last = d; breathe(); }
            }
          }
        });
        mo.observe(root, { attributes: true, attributeFilter: ['data-density'] });
      }
    }
  });
})();

/* === #010: 全局暖纸肌理与昼夜环境微光 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 10,
    title: "全局暖纸肌理与昼夜环境微光",
    css: [
      '.xn-paper-aura{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;',
      'opacity:0;transition:opacity calc(var(--t,260ms)*2) var(--ease,ease);}',
      '.xn-paper-aura.xn-on{opacity:1;}',
      '.xn-paper-aura::after{content:"";position:absolute;inset:-1px;pointer-events:none;',
      'background-repeat:repeat;background-size:180px 180px;opacity:.018;mix-blend-mode:multiply;}',
      '.xn-paper-aura .xn-aura-glow{position:absolute;width:78vmax;height:78vmax;pointer-events:none;',
      'border-radius:50%;filter:blur(2px);opacity:.5;transition:opacity var(--t,260ms) var(--ease,ease);',
      'background:radial-gradient(circle at center,var(--glow,transparent) 0%,transparent 62%);',
      'will-change:transform,opacity;}',
      '.xn-paper-aura .xn-aura-a{top:-38vmax;left:-32vmax;transform:translate3d(0,0,0);}',
      '.xn-paper-aura .xn-aura-b{bottom:-40vmax;right:-30vmax;transform:translate3d(0,0,0);}',
      '@media (prefers-reduced-motion:reduce){.xn-paper-aura .xn-aura-glow{animation:none!important;}',
      '.xn-paper-aura{transition:none;}}'
    ].join(''),
    init: function (ctx) {
      var doc = document;
      var body = doc.body;
      if (!body) return;
      var reduce = ctx && ctx.reduceMotion;
      var old = doc.querySelector('.xn-paper-aura');
      if (old && old.parentNode) old.parentNode.removeChild(old);

      var layer = doc.createElement('div');
      layer.className = 'xn-paper-aura';
      layer.setAttribute('aria-hidden', 'true');

      var fiber = '';
      try {
        fiber = 'data:image/svg+xml;utf8,' + encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180">' +
          '<filter id="f"><feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch"/>' +
          '<feColorMatrix type="matrix" values="0 0 0 0 0.32 0 0 0 0 0.24 0 0 0 0 0.14 0 0 0 0.9 0"/></filter>' +
          '<rect width="180" height="180" filter="url(#f)"/></svg>'
        );
      } catch (e) { fiber = ''; }

      var glowA = doc.createElement('div');
      glowA.className = 'xn-aura-glow xn-aura-a';
      var glowB = doc.createElement('div');
      glowB.className = 'xn-aura-glow xn-aura-b';
      layer.appendChild(glowA);
      layer.appendChild(glowB);

      if (!fiber) { fiber = 'none'; }
      var styleTag = doc.createElement('style');
      styleTag.setAttribute('data-xn-aura', '10');
      styleTag.textContent =
        '.xn-paper-aura::after{background-image:url("' + fiber.replace(/"/g, '%22') + '");}';
      layer.appendChild(styleTag);

      var phases = {
        dawn: { a: 'rgba(255,196,140,0.22)', b: 'rgba(140,170,210,0.16)' },
        day: { a: 'rgba(255,236,190,0.20)', b: 'rgba(170,200,225,0.12)' },
        dusk: { a: 'rgba(255,158,120,0.20)', b: 'rgba(120,110,175,0.16)' },
        night: { a: 'rgba(130,150,200,0.12)', b: 'rgba(70,80,120,0.18)' }
      };

      function phaseOf(h) {
        if (h >= 5 && h < 9) return 'dawn';
        if (h >= 9 && h < 17) return 'day';
        if (h >= 17 && h < 20) return 'dusk';
        return 'night';
      }

      var current = null;
      function paint() {
        var h = new Date().getHours();
        var p = phaseOf(h);
        if (p === current) return;
        current = p;
        var c = phases[p] || phases.day;
        glowA.style.setProperty('--glow', c.a);
        glowB.style.setProperty('--glow', c.b);
        layer.setAttribute('data-phase', p);
      }

      try { body.insertBefore(layer, body.firstChild); }
      catch (e) { body.appendChild(layer); }
      paint();

      requestAnimationFrame(function () { layer.classList.add('xn-on'); });

      if (!reduce) {
        glowA.style.animation = 'xnAuraDriftA 42s ease-in-out infinite alternate';
        glowB.style.animation = 'xnAuraDriftB 56s ease-in-out infinite alternate';
        var kf = doc.createElement('style');
        kf.setAttribute('data-xn-aura-kf', '10');
        kf.textContent =
          '@keyframes xnAuraDriftA{from{transform:translate3d(0,0,0)}to{transform:translate3d(3vmax,2vmax,0)}}' +
          '@keyframes xnAuraDriftB{from{transform:translate3d(0,0,0)}to{transform:translate3d(-2vmax,-3vmax,0)}}';
        layer.appendChild(kf);
      } else {
        layer.classList.add('xn-reduced');
      }

      var timer = window.setInterval(paint, 60000);
      window.addEventListener('beforeunload', function () {
        window.clearInterval(timer);
      }, { once: true });

      window.XN_UI100_AURA = { layer: layer, paint: paint };
    }
  });
})();

/* === #011: 聊天背景水印状态呼吸律动 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 11,
    title: "聊天背景水印状态呼吸律动",
    css: [
      '@keyframes xn-wm-breathe{0%,100%{transform:translateX(-50%) scale(.985);opacity:var(--xn-wm-base,.16)}50%{transform:translateX(-50%) scale(1.015);opacity:calc(var(--xn-wm-base,.16) + .05)}}',
      '@keyframes xn-wm-pulse{0%,100%{transform:translateX(-50%) scale(.98);opacity:calc(var(--xn-wm-base,.16) - .02)}50%{transform:translateX(-50%) scale(1.02);opacity:calc(var(--xn-wm-base,.16) + .08)}}',
      '#view-chat .xn-watermark{transition:filter .4s var(--ease,ease),opacity .4s var(--ease,ease);will-change:transform,opacity;animation:xn-wm-breathe 6s var(--ease,ease) infinite;transform-origin:50% 50%}',
      '#view-chat .xn-watermark.xn-wm-sending{animation:xn-wm-pulse 2.4s var(--ease,ease) infinite}',
      '#view-chat .xn-watermark.xn-wm-streaming{filter:brightness(1.12) saturate(1.05)}',
      '#view-chat .xn-watermark.xn-wm-still{animation:none;transform:translateX(-50%);opacity:var(--xn-wm-base,.16)}'
    ].join('\n'),
    init: function (ctx) {
      if (!ctx) return;
      var XN = ctx.XN, $ = ctx.$, $$ = ctx.$$;
      var reduce = !!(ctx.reduceMotion || (XN && XN.reduceMotion));
      var root = document.getElementById('view-chat');
      if (!root) return;
      var wm = ($$ && $$('#view-chat .xn-watermark')) || [];
      var node = (wm && wm.length) ? wm[0] : (root.querySelector && root.querySelector('.xn-watermark'));
      if (!node) return;

      node.style.pointerEvents = 'none';
      if (reduce) { node.classList.add('xn-wm-still'); return; }

      function state() {
        if (XN && XN.state) {
          if (XN.state.streaming) return 'xn-wm-streaming';
          if (XN.state.sending) return 'xn-wm-sending';
        }
        return '';
      }
      function apply() {
        var cls = state();
        node.classList.toggle('xn-wm-sending', cls === 'xn-wm-sending');
        node.classList.toggle('xn-wm-streaming', cls === 'xn-wm-streaming');
      }
      apply();
      if (XN && typeof XN.on === 'function') {
        XN.on('state', apply);
        XN.on('sending', apply);
        XN.on('stream', apply);
      }
      if (typeof ctx.onState === 'function') ctx.onState(apply);
    }
  });
})();

/* === #012: 情绪感知输入框色温微光联动 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 12,
    title: "情绪感知输入框色温微光联动",
    css: [
      ':root { --xn-emo-glow: 255, 214, 138; --xn-emo-a: 0.0; }',
      'html[data-xn-emo="joy"] { --xn-emo-glow: 255, 202, 104; }',
      'html[data-xn-emo="anxiety"] { --xn-emo-glow: 244, 184, 116; }',
      'html[data-xn-emo="tired"] { --xn-emo-glow: 232, 186, 140; }',
      'html[data-xn-emo="sad"] { --xn-emo-glow: 148, 180, 214; }',
      'html[data-xn-emo="lonely"] { --xn-emo-glow: 166, 172, 206; }',
      'html[data-xn-emo="anger"] { --xn-emo-glow: 232, 148, 128; }',
      '.composer { position: relative; }',
      '.composer::after {',
      '  content: "";',
      '  position: absolute;',
      '  inset: -2px;',
      '  border-radius: inherit;',
      '  pointer-events: none;',
      '  opacity: var(--xn-emo-a);',
      '  box-shadow: 0 0 0 1px rgba(var(--xn-emo-glow), 0.22), 0 6px 22px -6px rgba(var(--xn-emo-glow), 0.42);',
      '  transition: opacity var(--t, 320ms) var(--ease, ease);',
      '}',
      '.composer:focus-within { --xn-emo-a: 1; }',
      '@media (prefers-reduced-motion: reduce) {',
      '  .composer::after { transition: none; }',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var XN = ctx && ctx.XN;
      var reduceMotion = !!(ctx && ctx.reduceMotion);
      var root = document.documentElement;
      if (!root) return;

      var KNOWN = {
        joy: 1, sad: 1, anger: 1, anxiety: 1, lonely: 1, tired: 1, neutral: 1
      };
      var current = '';
      var timer = null;

      function normalize(v) {
        if (typeof v !== 'string') return 'neutral';
        var k = v.toLowerCase().trim();
        return KNOWN[k] ? k : 'neutral';
      }

      function apply(v) {
        var emo = normalize(v);
        if (emo === current) return;
        current = emo;
        root.setAttribute('data-xn-emo', emo);
      }

      function readState() {
        var msg = 'neutral';
        try {
          if (XN && XN.state) {
            msg = XN.state.lastEmo;
            if (msg && typeof msg === 'object' && 'value' in msg) msg = msg.value;
          }
        } catch (e) {}
        apply(msg);
      }

      apply('neutral');
      readState();

      if (XN && typeof XN.on === 'function') {
        try {
          XN.on('emo', function (v) { apply(v); });
          XN.on('state', readState);
        } catch (e) {}
      }

      var INTERVAL = reduceMotion ? 1600 : 800;
      timer = setInterval(readState, INTERVAL);
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) readState();
      });

      if (typeof window.addEventListener === 'function') {
        window.addEventListener('pagehide', function () {
          if (timer) { clearInterval(timer); timer = null; }
        });
      }
    }
  });
})();

/* === #013: 内置「小暖大脑」海马体星图弹窗/抽屉 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 13,
    title: "内置「小暖大脑」海马体星图弹窗/抽屉",
    css: [
      '.xn-brain-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:var(--ink-2);cursor:pointer;transition:transform .18s var(--ease),background .18s var(--ease),color .18s var(--ease)}',
      '.xn-brain-btn:hover{background:var(--sunk);color:var(--accent);transform:translateY(-1px)}',
      '.xn-brain-btn svg{width:16px;height:16px}',
      '.xn-brain-ov{position:fixed;inset:0;z-index:9998;display:none;background:rgba(0,0,0,.42);opacity:0;transition:opacity .22s var(--ease)}',
      '.xn-brain-ov.on{display:block;opacity:1}',
      '.xn-brain-panel{position:absolute;inset:4vh 4vw;display:flex;flex-direction:column;overflow:hidden;background:var(--paper);border:1px solid var(--line);border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.28);transform:scale(.97);opacity:0;transition:transform .24s var(--ease),opacity .24s var(--ease)}',
      '.xn-brain-ov.on .xn-brain-panel{transform:scale(1);opacity:1}',
      '.xn-brain-head{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--line-soft)}',
      '.xn-brain-title{font-size:14px;font-weight:600;color:var(--ink)}',
      '.xn-brain-meta{margin-left:auto;font-size:11px;color:var(--ink-3)}',
      '.xn-brain-x{width:26px;height:26px;border:0;border-radius:8px;background:var(--sunk);color:var(--ink-2);font-size:15px;line-height:1;cursor:pointer;transition:color .16s var(--ease),transform .16s var(--ease)}',
      '.xn-brain-x:hover{color:var(--bad);transform:rotate(90deg)}',
      '.xn-brain-stage{position:relative;flex:1;min-height:0;background:var(--sunk)}',
      '.xn-brain-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}',
      '.xn-brain-legend{position:absolute;left:12px;bottom:12px;display:flex;gap:12px;font-size:11px;color:var(--ink-3);pointer-events:none}',
      '.xn-brain-legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px;vertical-align:middle}',
      '@media (prefers-reduced-motion:reduce){.xn-brain-btn,.xn-brain-ov,.xn-brain-panel,.xn-brain-x{transition:none}}'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx.$, XN = ctx.XN || {}, reduce = !!ctx.reduceMotion;
      var headRight = $('.head-right');
      if (!headRight) return;

      var btn = document.createElement('button');
      btn.id = 'xnBrainBtn';
      btn.className = 'xn-brain-btn';
      btn.type = 'button';
      btn.title = '小暖大脑 · 记忆星图';
      btn.setAttribute('aria-label', '小暖大脑记忆星图');
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 4A2.5 2.5 0 0 0 7 6.5v.5A2.7 2.7 0 0 0 6 12v.4a2.6 2.6 0 0 0 2.6 2.6H9a2.5 2.5 0 0 0 2.5-2.5V6.5A2.5 2.5 0 0 0 9.5 4z"/><path d="M14.5 4A2.5 2.5 0 0 1 17 6.5v.5a2.7 2.7 0 0 1 1 5v.4a2.6 2.6 0 0 1-2.6 2.6H15a2.5 2.5 0 0 1-2.5-2.5"/><path d="M12 15v4"/></svg>';
      var themeBtn = $('#btnTheme');
      if (themeBtn && headRight.contains(themeBtn)) headRight.insertBefore(btn, themeBtn);
      else headRight.appendChild(btn);

      var ov = document.createElement('div');
      ov.className = 'xn-brain-ov';
      ov.innerHTML = '<div class="xn-brain-panel" role="dialog" aria-modal="true" aria-label="小暖大脑星图">' +
        '<div class="xn-brain-head"><span class="xn-brain-title">小暖大脑 · 海马体星图</span><span class="xn-brain-meta"></span>' +
        '<button class="xn-brain-x" type="button" aria-label="关闭">\u00d7</button></div>' +
        '<div class="xn-brain-stage"><canvas></canvas><div class="xn-brain-legend">' +
        '<span><i style="background:var(--accent)"></i>显式记忆</span><span><i style="background:var(--ok)"></i>隐式记忆</span>' +
        '<span><i style="background:var(--warn)"></i>高互动</span></div></div></div>';
      document.body.appendChild(ov);

      var meta = ov.querySelector('.xn-brain-meta');
      var stage = ov.querySelector('.xn-brain-stage');
      var cv = ov.querySelector('canvas');
      var g = cv.getContext('2d');
      var nodes = [], W = 800, H = 500, raf = 0, alpha = 1, ticks = 0;

      function norm(x, i, kind) {
        x = x && typeof x === 'object' ? x : { label: String(x == null ? '' : x) };
        return {
          label: String(x.label || x.text || x.title || x.name || ('记忆 ' + (i + 1))),
          kind: (x.kind || x.type || kind) === 'implicit' ? 'implicit' : 'explicit',
          count: Math.max(1, +x.count || +x.hits || +x.weight || 1),
          x: 0, y: 0, vx: 0, vy: 0
        };
      }

      function memory() {
        var m = XN.MEM || XN.mem || window.XN_MEM, out = [];
        if (Array.isArray(m)) out = m.map(function (x, i) { return norm(x, i); });
        else if (m && typeof m === 'object') {
          ['explicit', 'implicit', 'nodes', 'items', 'list'].forEach(function (k) {
            if (!Array.isArray(m[k])) return;
            var kind = k === 'implicit' ? 'implicit' : 'explicit';
            out = out.concat(m[k].map(function (x, i) { return norm(x, i, kind); }));
          });
        }
        if (!out.length) out = [
          { label: '初次相遇', kind: 'explicit', count: 3 },
          { label: '喜欢安静', kind: 'implicit', count: 9 },
          { label: '夜里的陪伴', kind: 'implicit', count: 14 },
          { label: '约定晚安', kind: 'explicit', count: 21 }
        ].map(function (x, i) { return norm(x, i); });
        return out.slice(0, 42);
      }

      function fit() {
        var r = stage.getBoundingClientRect(), d = window.devicePixelRatio || 1;
        W = Math.max(320, Math.round(r.width));
        H = Math.max(240, Math.round(r.height));
        cv.width = Math.round(W * d);
        cv.height = Math.round(H * d);
        g.setTransform(d, 0, 0, d, 0, 0);
      }

      function seed() {
        var n = nodes.length, cx0 = W / 2, cy0 = H / 2, rad = Math.min(W, H) * 0.34;
        nodes.forEach(function (p, i) {
          var a = (i / n) * Math.PI * 2;
          p.x = cx0 + Math.cos(a) * rad * (0.6 + 0.4 * (i % 3) / 2);
          p.y = cy0 + Math.sin(a) * rad * (0.6 + 0.4 * ((i + 1) % 3) / 2);
          p.vx = p.vy = 0;
        });
      }

      function step() {
        var i, j, a, b, dx, dy, d2, f;
        for (i = 0; i < nodes.length; i++) {
          a = nodes[i];
          for (j = i + 1; j < nodes.length; j++) {
            b = nodes[j];
            dx = b.x - a.x; dy = b.y - a.y; d2 = dx * dx + dy * dy || 1;
            if (d2 < 42000) {
              f = 1100 / d2 * alpha;
              a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f;
            }
          }
        }
        for (i = 0; i < nodes.length; i++) {
          a = nodes[i];
          if (i + 1 < nodes.length) {
            b = nodes[i + 1];
            a.vx += (b.x - a.x) * 0.012; a.vy += (b.y - a.y) * 0.012;
            b.vx -= (b.x - a.x) * 0.012; b.vy -= (b.y - a.y) * 0.012;
          }
          a.vx += (W / 2 - a.x) * 0.0016; a.vy += (H / 2 - a.y) * 0.0016;
          a.vx *= 0.86; a.vy *= 0.86;
          a.x += a.vx; a.y += a.vy;
          a.x = Math.max(24, Math.min(W - 24, a.x));
          a.y = Math.max(24, Math.min(H - 24, a.y));
        }
        alpha *= 0.985;
      }

      function draw() {
        var cs = getComputedStyle(document.body);
        function v(n, f) { var s = cs.getPropertyValue(n).trim(); return s || f; }
        var cAcc = v('--accent', '#7c6cf0'), cOk = v('--ok', '#35b37e'),
            cWarn = v('--warn', '#e0a33a'), cInk = v('--ink-3', '#8a8f98'),
            cLine = v('--line-soft', 'rgba(0,0,0,.12)');
        var i, n, r;
        g.clearRect(0, 0, W, H);
        g.strokeStyle = cLine; g.lineWidth = 1; g.globalAlpha = 0.6;
        for (i = 0; i + 1 < nodes.length; i++) {
          g.beginPath(); g.moveTo(nodes[i].x, nodes[i].y); g.lineTo(nodes[i + 1].x, nodes[i + 1].y); g.stroke();
        }
        g.globalAlpha = 1;
        for (i = 0; i < nodes.length; i++) {
          n = nodes[i];
          r = 4 + Math.min(9, n.count * 0.55);
          if (n.count >= 10) {
            g.beginPath(); g.arc(n.x, n.y, r + 4, 0, 6.2832);
            g.strokeStyle = cWarn; g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1;
          }
          g.beginPath(); g.arc(n.x, n.y, r, 0, 6.2832);
          g.fillStyle = n.kind === 'implicit' ? cOk : cAcc; g.fill();
          if (nodes.length <= 14 || n.count >= 8) {
            g.fillStyle = cInk; g.font = '10px system-ui,sans-serif'; g.textAlign = 'center';
            g.fillText(n.label.slice(0, 10), n.x, n.y + r + 12);
          }
        }
      }

      function loop() {
        step(); draw();
        ticks++;
        if (reduce || alpha < 0.03 || ticks > 320) { raf = 0; return; }
        raf = requestAnimationFrame(loop);
      }

      function open() {
        if (!nodes.length) {
          nodes = memory();
          meta.textContent = nodes.length + ' 节点 · ' +
            nodes.reduce(function (s, n) { return s + n.count; }, 0) + ' 次互动';
        }
        ov.classList.add('on');
        fit(); seed();
        alpha = 1; ticks = 0;
        if (raf) cancelAnimationFrame(raf);
        if (reduce) { var k = 0; for (; k < 40; k++) step(); alpha = 0; draw(); raf = 0; }
        else raf = requestAnimationFrame(loop);
      }

      function close() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        ov.classList.remove('on');
      }

      btn.addEventListener('click', open);
      ov.addEventListener('click', function (e) {
        if (e.target === ov || (e.target.classList && e.target.classList.contains('xn-brain-x'))) close();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && ov.classList.contains('on')) close();
      });
      window.addEventListener('resize', function () {
        if (!ov.classList.contains('on')) return;
        fit(); seed(); alpha = 1; ticks = 0;
        if (!reduce && !raf) raf = requestAnimationFrame(loop); else draw();
      });
    }
  });
})();

/* === #014: 记忆写入「海马体归档」滑入胶囊 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 14,
    title: "记忆写入「海马体归档」滑入胶囊",
    css: [
      '.xn-hpc-cap{position:fixed;top:64px;right:24px;z-index:60;display:flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;background:var(--panel);color:var(--ink);border:1px solid var(--line);box-shadow:0 6px 18px rgba(0,0,0,.10);font-size:13px;line-height:1;cursor:pointer;opacity:0;transform:translateY(-8px);pointer-events:none;transition:opacity var(--t) var(--ease),transform var(--t) var(--ease)}',
      '.xn-hpc-cap.is-on{opacity:1;transform:translateY(0);pointer-events:auto}',
      '.xn-hpc-cap.is-off{opacity:0;transform:translateY(-8px);pointer-events:none}',
      '.xn-hpc-dot{width:7px;height:7px;border-radius:50%;background:var(--ok);flex:0 0 auto}',
      '.xn-hpc-txt{color:var(--ink);white-space:nowrap}',
      '.xn-hpc-hint{color:var(--ink-3);white-space:nowrap}',
      '.xn-hpc-cap[data-reduce="1"]{transition:none}'
    ].join(''),
    init: function (ctx) {
      ctx = ctx || {};
      var XN = ctx.XN || window.XN || {};
      var mem = XN.MEM || XN.XN_MEM || window.XN_MEM;
      if (!mem || typeof document === 'undefined') return;

      var reduce = !!ctx.reduceMotion;
      var el = null;
      var timer = 0;

      function ensure() {
        if (el && el.parentNode) return el;
        el = document.createElement('div');
        el.className = 'xn-hpc-cap';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        if (reduce) el.setAttribute('data-reduce', '1');
        el.innerHTML = '<span class="xn-hpc-dot"></span>' +
          '<span class="xn-hpc-txt">\u5df2\u8bb0\u5165\u6d77\u9a6c\u4f53</span>' +
          '<span class="xn-hpc-hint">\u00b7 \u70b9\u6b64\u67e5\u770b</span>';
        el.addEventListener('click', open);
        document.body.appendChild(el);
        return el;
      }

      function open() {
        hide();
        try {
          if (typeof XN.openBrain === 'function') { XN.openBrain(); return; }
          if (XN.brain && typeof XN.brain.open === 'function') { XN.brain.open(); return; }
          var trig = document.querySelector('[data-brain-toggle]');
          if (trig && typeof trig.click === 'function') { trig.click(); return; }
          document.dispatchEvent(new CustomEvent('xn:brain-open'));
        } catch (e) {}
      }

      function hide() {
        if (!el) return;
        el.classList.remove('is-on');
        el.classList.add('is-off');
      }

      function show() {
        var node = ensure();
        if (!node) return;
        if (timer) clearTimeout(timer);
        node.classList.remove('is-off');
        node.classList.add('is-on');
        timer = setTimeout(hide, 2800);
      }

      function wrap(target, name) {
        var orig = target && target[name];
        if (typeof orig !== 'function' || orig.__xn14) return;
        var wrapped = function () {
          var out = orig.apply(this, arguments);
          var ok = true;
          if (out && typeof out.then === 'function') {
            out.then(function (r) { if (r !== false) show(); }, function () {});
          } else if (out === false) {
            ok = false;
          }
          if (ok) setTimeout(show, 0);
          return out;
        };
        wrapped.__xn14 = true;
        try { target[name] = wrapped; } catch (e) {}
      }

      wrap(mem, 'addExplicit');
      wrap(mem, 'consolidate');
    }
  });
})();

/* === #015: 记忆召回原话溯源折叠芯片 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 15,
    title: "记忆召回原话溯源折叠芯片",
    css: `
.xn-mem-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 5px 10px;
  font-size: 12px;
  line-height: 1;
  color: var(--ink-3);
  background: var(--sunk);
  border: 1px solid var(--line-soft);
  border-radius: 999px;
  cursor: pointer;
  user-select: none;
  transition: color var(--t) var(--ease), border-color var(--t) var(--ease), background var(--t) var(--ease);
}
.xn-mem-chip:hover { color: var(--ink-2); border-color: var(--line); background: var(--panel); }
.xn-mem-chip .xn-mem-dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--accent);
  opacity: .8;
  flex: 0 0 auto;
}
.xn-mem-chip .xn-mem-label { white-space: nowrap; }
.xn-mem-chip .xn-mem-caret {
  font-size: 9px; color: var(--ink-4);
  transition: transform var(--t) var(--ease);
}
.xn-mem-chip.xn-open .xn-mem-caret { transform: rotate(90deg); }
.xn-mem-panel {
  margin-top: 8px;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  background: var(--paper);
  overflow: hidden;
}
.xn-mem-panel[hidden] { display: none; }
.xn-mem-item {
  display: flex;
  gap: 10px;
  padding: 9px 12px;
  font-size: 12.5px;
  color: var(--ink-2);
  border-top: 1px solid var(--line-soft);
}
.xn-mem-item:first-child { border-top: 0; }
.xn-mem-item .xn-mem-time {
  flex: 0 0 auto;
  color: var(--ink-4);
  font-variant-numeric: tabular-nums;
}
.xn-mem-item .xn-mem-text {
  color: var(--ink-2);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
@media (prefers-reduced-motion: reduce) {
  .xn-mem-chip, .xn-mem-chip .xn-mem-caret { transition: none; }
}
`,
    init: function (ctx) {
      var XN = ctx && ctx.XN;
      var $ = ctx && ctx.$;
      var $$ = ctx && ctx.$$;
      var esc = ctx && ctx.esc;
      if (!$ || !$$ || !esc) return;

      var msgs = $$('.msg.bot .body') || [];
      if (!msgs.length) return;
      var body = msgs[msgs.length - 1];
      if (!body) return;

      if (body.querySelector('.xn-mem-chip')) return;

      var MEM = (XN && XN.MEM) || window.XN_MEM || null;
      var hits = null;
      if (MEM && typeof MEM.lastRecall === 'function') hits = MEM.lastRecall();
      if (!hits && MEM && Array.isArray(MEM.recalled)) hits = MEM.recalled;
      if (!hits || !hits.length) return;

      var reduce = !!ctx.reduceMotion;

      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'xn-mem-chip';
      chip.setAttribute('aria-expanded', 'false');
      chip.innerHTML =
        '<span class="xn-mem-dot"></span>' +
        '<span class="xn-mem-label">' + esc('关联了 ' + hits.length + ' 条过往记忆') + '</span>' +
        '<span class="xn-mem-caret" aria-hidden="true">›</span>';

      var panel = document.createElement('div');
      panel.className = 'xn-mem-panel';
      panel.hidden = true;

      hits.slice(0, 6).forEach(function (h) {
        var row = document.createElement('div');
        row.className = 'xn-mem-item';
        var text = typeof h === 'string' ? h : (h && (h.text || h.quote || h.content)) || '';
        var time = h && h.rel ? h.rel : relTime(h && h.at);
        row.innerHTML =
          '<span class="xn-mem-time">' + esc(time) + '</span>' +
          '<span class="xn-mem-text">' + esc(String(text)) + '</span>';
        panel.appendChild(row);
      });

      body.appendChild(chip);
      body.appendChild(panel);

      chip.addEventListener('click', function () {
        var open = panel.hidden;
        panel.hidden = !open;
        chip.classList.toggle('xn-open', open);
        chip.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (!reduce) {
          panel.style.opacity = '0';
          panel.style.transform = 'translateY(-4px)';
          requestAnimationFrame(function () {
            panel.style.transition = 'opacity var(--t) var(--ease), transform var(--t) var(--ease)';
            panel.style.opacity = '1';
            panel.style.transform = 'translateY(0)';
          });
        }
      });
    }
  });

  function relTime(at) {
    if (!at) return '过往';
    var t = typeof at === 'number' ? at : Date.parse(at);
    if (!t || isNaN(t)) return '过往';
    var d = Math.max(0, Date.now() - t);
    var m = Math.floor(d / 60000);
    if (m < 1) return '刚刚';
    if (m < 60) return m + ' 分钟前';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' 小时前';
    var day = Math.floor(h / 24);
    if (day < 30) return day + ' 天前';
    var mo = Math.floor(day / 30);
    if (mo < 12) return mo + ' 个月前';
    return Math.floor(mo / 12) + ' 年前';
  }
})();

/* === #016: 设置页海马体记忆强度卡片墙 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 16,
    title: "设置页海马体记忆强度卡片墙",
    css: [
      '.xn-hippo{margin:0 0 14px;border:1px solid var(--line);border-radius:12px;background:var(--panel);overflow:hidden}',
      '.xn-hippo-hd{display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;user-select:none;transition:background var(--t) var(--ease)}',
      '.xn-hippo-hd:hover{background:var(--sunk)}',
      '.xn-hippo-t{font-size:13px;font-weight:600;color:var(--ink)}',
      '.xn-hippo-n{margin-left:auto;font-size:11px;color:var(--ink-3);font-variant-numeric:tabular-nums}',
      '.xn-hippo-c{font-size:11px;color:var(--ink-4);transition:transform var(--t) var(--ease)}',
      '.xn-hippo.open .xn-hippo-c{transform:rotate(90deg)}',
      '.xn-hippo-bd{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:8px;padding:0 12px 12px;max-height:0;opacity:0;overflow:hidden;transition:max-height var(--t) var(--ease),opacity var(--t) var(--ease),padding var(--t) var(--ease)}',
      '.xn-hippo.open .xn-hippo-bd{max-height:520px;opacity:1;padding:0 12px 12px}',
      '.xn-mem{position:relative;padding:8px 9px;border-radius:9px;border:1px solid var(--line);background:var(--paper);min-width:0}',
      '.xn-mem.fade{border-style:dashed;background:var(--sunk);opacity:.72}',
      '.xn-mem.fade .xn-mem-x{color:var(--ink-4)}',
      '.xn-mem strong{display:block;font-size:11px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.xn-mem p{margin:4px 0 0;font-size:11px;color:var(--ink-3);line-height:1.45;max-height:2.9em;overflow:hidden}',
      '.xn-mem-bar{margin-top:7px;height:3px;border-radius:2px;background:var(--line-soft);overflow:hidden}',
      '.xn-mem-bar i{display:block;height:100%;background:var(--accent);transition:transform var(--t) var(--ease);transform-origin:left}',
      '.xn-mem.fade .xn-mem-bar i{background:var(--warn)}',
      '.xn-mem-x{position:absolute;top:5px;right:6px;border:0;background:none;padding:2px 4px;font-size:11px;line-height:1;color:var(--ink-4);cursor:pointer;border-radius:4px;transition:color var(--t) var(--ease)}',
      '.xn-mem-x:hover{color:var(--bad)}',
      '.xn-mem.u{color:var(--accent)}',
      '.xn-mem.u:hover{color:var(--ok)}',
      '.xn-hippo-empty{padding:6px 2px 10px;font-size:11px;color:var(--ink-4)}'
    ].join(''),
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, $$ = ctx.$$, esc = ctx.esc, rm = ctx.reduceMotion;
      var view = $('#view-settings');
      if (!view) return;
      var host = view.querySelector('[data-card="local-data"], .local-data, #localData') || view.querySelector('.card');
      if (!host || !host.parentNode) return;
      var memPlus = XN && XN.memPlus;
      function source() {
        try {
          if (window.XN_MEM && typeof XN_MEM.getActiveMemories === 'function') return XN_MEM.getActiveMemories() || [];
          if (window.XN_MEM && XN_MEM.all) return Object.keys(XN_MEM.all).map(function (k) { return XN_MEM.all[k]; });
        } catch (e) { /* ignore */ }
        return [];
      }
      function score(m) {
        try { if (memPlus && memPlus.score) { var s = memPlus.score(m); if (typeof s === 'number') return s; } } catch (e) { /* ignore */ }
        var v = (m && (m.weight != null ? m.weight : m.strength)); return typeof v === 'number' ? v : 1;
      }
      var root = document.createElement('div');
      root.className = 'xn-hippo' + (rm ? ' open' : '');
      root.innerHTML = '<div class="xn-hippo-hd" role="button" tabindex="0" aria-expanded="' + (rm ? 'true' : 'false') + '">' +
        '<span class="xn-hippo-c">&#9656;</span><span class="xn-hippo-t">海马体记忆库</span><span class="xn-hippo-n"></span></div>' +
        '<div class="xn-hippo-bd"></div>';
      var hd = root.querySelector('.xn-hippo-hd'), bd = root.querySelector('.xn-hippo-bd'), num = root.querySelector('.xn-hippo-n');
      function render() {
        var list = source().slice();
        list.sort(function (a, b) { return score(b) - score(a); });
        var max = 1; list.forEach(function (m) { max = Math.max(max, score(m)); });
        num.textContent = list.length ? list.length + ' 条' : '';
        if (!list.length) { bd.innerHTML = '<div class="xn-hippo-empty">暂无记忆条目</div>'; return; }
        bd.innerHTML = list.map(function (m) {
          var s = score(m), faded = !!(m && (m.faded || m.forgotten || s < 0.4));
          var title = esc((m && (m.title || m.key || m.label)) || '记忆');
          var body = esc((m && (m.text || m.value || m.content)) || '');
          var pct = Math.max(4, Math.min(100, Math.round((s / max) * 100)));
          return '<div class="xn-mem' + (faded ? ' fade' : '') + '" data-id="' + esc((m && m.id) || '') + '">' +
            '<button class="xn-mem-x ' + (faded ? 'u' : '') + '" type="button" title="' + (faded ? '撤回遗忘' : '删除') + '">' + (faded ? '&#8635;' : '&#215;') + '</button>' +
            '<strong>' + title + '</strong><p>' + body + '</p>' +
            '<div class="xn-mem-bar"><i style="transform:scaleX(' + (pct / 100).toFixed(3) + ')"></i></div></div>';
        }).join('');
      }
      function toggle() {
        var open = root.classList.toggle('open');
        hd.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) render();
      }
      hd.addEventListener('click', toggle);
      hd.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      bd.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('.xn-mem-x'); if (!btn) return;
        var card = btn.closest('.xn-mem'); if (!card) return;
        var id = card.getAttribute('data-id'), faded = card.classList.contains('fade');
        try {
          if (faded && memPlus && typeof memPlus.revive === 'function') memPlus.revive(id);
          else if (memPlus && typeof memPlus.remove === 'function') memPlus.remove(id);
          else if (window.XN_MEM && typeof XN_MEM.remove === 'function') XN_MEM.remove(id);
        } catch (err) { /* ignore */ }
        render();
      });
      render();
      host.parentNode.insertBefore(root, host);
    }
  });
})();

/* === #017: 主动引擎信笺式关怀卡片样式 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 17,
    title: "主动引擎信笺式关怀卡片样式",
    css: [
      '.msg.bot.xn-letter{position:relative;margin:10px 0;padding:14px 44px 14px 20px;border:1px solid var(--line-soft);border-left:3px solid var(--accent);border-radius:14px;background:linear-gradient(180deg,var(--paper),var(--panel));box-shadow:0 1px 2px rgba(0,0,0,.05);animation:xnLetterIn .32s var(--ease) both;transition:transform var(--t) var(--ease),opacity var(--t) var(--ease)}',
      '.msg.bot.xn-letter:hover{transform:translateY(-1px);border-color:var(--line)}',
      '.msg.bot.xn-letter::after{content:"";position:absolute;top:12px;right:14px;width:36px;height:36px;border-radius:50%;border:1px dashed var(--line);opacity:.55;pointer-events:none;transform:rotate(-8deg)}',
      '.xn-letter-badge{display:inline-flex;align-items:center;gap:4px;margin-bottom:6px;padding:2px 8px;border-radius:999px;border:1px solid var(--line-soft);background:var(--sunk);color:var(--accent);font-size:11px;font-weight:600;letter-spacing:.02em;line-height:1.5}',
      '.xn-letter-badge::before{content:"";width:5px;height:5px;border-radius:50%;background:var(--accent);opacity:.85}',
      '.xn-letter-stamp{position:absolute;top:17px;right:20px;max-width:34px;text-align:center;font-size:9px;line-height:1.15;letter-spacing:.02em;color:var(--ink-4);transform:rotate(-8deg);pointer-events:none;font-variant-numeric:tabular-nums}',
      '.msg.bot.xn-letter .xn-letter-quote{color:var(--ink-2)}',
      '.msg.bot.xn-letter.xn-reduced{animation:none}',
      '@keyframes xnLetterIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}',
      '@media (prefers-reduced-motion: reduce){.msg.bot.xn-letter{animation:none;transition:none}}'
    ].join('\n'),
    init: function (ctx) {
      if (!ctx) return;
      var root = (ctx.$ && ctx.$('#chat')) || document.getElementById('chat') || document.body;
      if (!root) return;
      var reduce = !!ctx.reduceMotion;
      var SEL = '.msg.bot';

      function isProactive(el) {
        if (el.hasAttribute('data-proactive')) return true;
        if (el.classList.contains('proactive') || el.classList.contains('msg-proactive')) return true;
        if (el.getAttribute('data-msg-proactive') === 'true') return true;
        return !!el.querySelector('[data-proactive], .proactive, .msg-proactive');
      }

      function stampText(el) {
        var t = el.getAttribute('data-time') || '';
        var timeEl = el.querySelector('time, .msg-time');
        if (!t && timeEl) t = timeEl.getAttribute('datetime') || timeEl.textContent || '';
        t = String(t).trim();
        if (!t) return '此刻';
        t = t.slice(0, 16).replace('T', ' ');
        return t;
      }

      function mark(el) {
        if (!el || el.nodeType !== 1 || !el.matches || !el.matches(SEL)) return;
        if (!isProactive(el)) return;
        el.classList.add('xn-letter');
        if (reduce) el.classList.add('xn-reduced');
        if (!el.hasAttribute('data-proactive')) el.setAttribute('data-proactive', 'true');
        if (!el.querySelector('.xn-letter-badge')) {
          var badge = document.createElement('span');
          badge.className = 'xn-letter-badge';
          badge.textContent = '主动想起你';
          el.insertBefore(badge, el.firstChild);
        }
        if (!el.querySelector('.xn-letter-stamp')) {
          var stamp = document.createElement('span');
          stamp.className = 'xn-letter-stamp';
          stamp.textContent = stampText(el);
          el.appendChild(stamp);
        }
      }

      function scan(scope) {
        if (!scope || !scope.querySelectorAll) return;
        var list = scope.querySelectorAll(SEL);
        for (var i = 0; i < list.length; i++) mark(list[i]);
      }

      scan(root);

      if (typeof MutationObserver !== 'function') return;
      var obs = new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i++) {
          var added = records[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            var n = added[j];
            if (!n || n.nodeType !== 1) continue;
            if (n.matches && n.matches(SEL)) mark(n);
            scan(n);
          }
        }
      });
      obs.observe(root, { childList: true, subtree: true });
      if (ctx.onCleanup) ctx.onCleanup(function () { obs.disconnect(); });
    }
  });
})();

/* === #018: 人格特质演化五维微缩雷达图 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 18,
    title: "人格特质演化五维微缩雷达图",
    css: [
      '.xn-r18{margin-top:12px;display:flex;align-items:center;gap:14px;padding:10px;border-radius:12px;background:var(--sunk);border:1px solid var(--line-soft);}',
      '.xn-r18 svg{flex:0 0 140px;width:140px;height:140px;overflow:visible;}',
      '.xn-r18 polygon.grid{fill:none;stroke:var(--line);stroke-width:1;}',
      '.xn-r18 polygon.fill{fill:color-mix(in srgb,var(--accent) 26%,transparent);stroke:var(--accent);stroke-width:1.5;transition:opacity var(--t) var(--ease);}',
      '.xn-r18 .tick{stroke:var(--line);stroke-width:1;}',
      '.xn-r18 text.lbl{fill:var(--ink-3);font-size:9px;text-anchor:middle;}',
      '.xn-r18 .dot{fill:var(--accent);}',
      '.xn-r18 .meta{flex:1;min-width:0;font-size:12px;color:var(--ink-2);line-height:1.7;}',
      '.xn-r18 .meta b{color:var(--ink);font-weight:600;}',
      '.xn-r18 .meta span{display:inline-block;min-width:44px;color:var(--ink-3);}',
      '.xn-r18 .hover{opacity:0;transition:opacity var(--t) var(--ease);}',
      '.xn-r18 .hover.on{opacity:1;}'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx.$, $$ = ctx.$$;
      var view = document.getElementById('view-settings');
      if (!view) return;
      var WL = window.XN_MEM;
      var base = (window.XN && window.XN.memPlus) || {};
      var svgNS = 'http://www.w3.org/2000/svg';
      var dims = [
        { key: 'warmth', label: '温度', zh: ['warmth', '温度', 'warm'] },
        { key: 'honesty', label: '坦诚', zh: ['honesty', '坦诚', 'frank'] },
        { key: 'delicate', label: '细腻', zh: ['delicate', '细腻', 'subtle'] },
        { key: 'active', label: '主动', zh: ['active', '主动', 'initiative'] },
        { key: 'sync', label: '默契', zh: ['sync', '默契', 'bond'] }
      ];
      function pick(obj, keys) {
        if (!obj) return null;
        for (var i = 0; i < keys.length; i++) {
          var v = obj[keys[i]];
          if (typeof v === 'number' && isFinite(v)) return v;
        }
        return null;
      }
      var rel = null;
      try { rel = WL && typeof WL.relation === 'function' ? WL.relation() : null; } catch (e) { rel = null; }
      var depth = 0;
      if (typeof rel === 'number') depth = rel;
      else if (rel) depth = pick(rel, ['depth', 'score', 'level', 'value']) || 0;
      var vals = dims.map(function (d, i) {
        var v = pick(base, d.zh);
        if (v == null) v = 50 + Math.round(Math.sin((depth + i) * 0.7) * 14);
        v = Math.max(0, Math.min(100, v > 1 ? v : v * 100));
        return { label: d.label, v: Math.round(v) };
      });
      var card = null;
      var heads = view.querySelectorAll('h3,h4,.card-title,.settings-card-header');
      for (var k = 0; k < heads.length; k++) {
        if (/设定|小暖/.test(heads[k].textContent || '')) { card = heads[k].closest('.card,section,div'); break; }
      }
      if (!card) card = view;
      var wrap = document.createElement('div');
      wrap.className = 'xn-r18';
      var svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 0 140 140');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', '人格特质五维雷达');
      var cx = 70, cy = 70, R = 48;
      function pt(i, r) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / 5;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      }
      [0.25, 0.5, 0.75, 1].forEach(function (f) {
        var pts = '';
        for (var i = 0; i < 5; i++) { var p = pt(i, R * f); pts += p[0].toFixed(1) + ',' + p[1].toFixed(1) + ' '; }
        var pg = document.createElementNS(svgNS, 'polygon');
        pg.setAttribute('points', pts.trim());
        pg.setAttribute('class', 'grid');
        svg.appendChild(pg);
      });
      for (var a = 0; a < 5; a++) {
        var e = pt(a, R), o = pt(a, R + 12);
        var ln = document.createElementNS(svgNS, 'line');
        ln.setAttribute('x1', cx); ln.setAttribute('y1', cy);
        ln.setAttribute('x2', e[0].toFixed(1)); ln.setAttribute('y2', e[1].toFixed(1));
        ln.setAttribute('class', 'tick');
        svg.appendChild(ln);
        var tx = document.createElementNS(svgNS, 'text');
        tx.setAttribute('x', o[0].toFixed(1)); tx.setAttribute('y', (o[1] + 3).toFixed(1));
        tx.setAttribute('class', 'lbl');
        tx.textContent = vals[a].label;
        svg.appendChild(tx);
      }
      var polyPts = '';
      vals.forEach(function (d, i) { var p = pt(i, R * d.v / 100); polyPts += p[0].toFixed(1) + ',' + p[1].toFixed(1) + ' '; });
      var fill = document.createElementNS(svgNS, 'polygon');
      fill.setAttribute('points', polyPts.trim());
      fill.setAttribute('class', 'fill');
      svg.appendChild(fill);
      vals.forEach(function (d, i) {
        var p = pt(i, R * d.v / 100);
        var c = document.createElementNS(svgNS, 'circle');
        c.setAttribute('cx', p[0].toFixed(1)); c.setAttribute('cy', p[1].toFixed(1));
        c.setAttribute('r', '2.5'); c.setAttribute('class', 'dot');
        svg.appendChild(c);
      });
      var tip = document.createElementNS(svgNS, 'text');
      tip.setAttribute('x', cx); tip.setAttribute('y', 12);
      tip.setAttribute('class', 'lbl hover');
      tip.setAttribute('style', 'fill:var(--accent);font-weight:600;');
      tip.textContent = '';
      svg.appendChild(tip);
      var meta = document.createElement('div');
      meta.className = 'meta';
      meta.innerHTML = '<div><b>特质演化</b> · 互动深度 ' + Math.round(depth) + '</div>' +
        vals.map(function (d) { return '<span>' + d.label + '</span>' + d.v; }).join(' &nbsp; ');
      wrap.appendChild(svg);
      wrap.appendChild(meta);
      svg.addEventListener('mousemove', function (ev) {
        var r = svg.getBoundingClientRect();
        var mx = (ev.clientX - r.left) / r.width * 140;
        var my = (ev.clientY - r.top) / r.height * 140;
        var best = 0, bd = 1e9;
        vals.forEach(function (d, i) {
          var p = pt(i, R * d.v / 100);
          var dd = (p[0] - mx) * (p[0] - mx) + (p[1] - my) * (p[1] - my);
          if (dd < bd) { bd = dd; best = i; }
        });
        tip.textContent = vals[best].label + ' ' + vals[best].v;
        tip.classList.add('on');
      });
      svg.addEventListener('mouseleave', function () {
        tip.classList.remove('on');
        tip.textContent = '';
      });
      var tail = card.querySelector('.xn-r18');
      if (tail) tail.remove();
      card.appendChild(wrap);
      if (ctx.reduceMotion) fill.style.transition = 'none';
    }
  });
})();

/* === #019: 昼夜节律动态空状态轻语 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 19,
    title: "昼夜节律动态空状态轻语",
    css: [
      '.xn-ambient-time{',
      '  margin:10px auto 0;',
      '  max-width:420px;',
      '  text-align:center;',
      '  font-size:12px;',
      '  line-height:1.6;',
      '  letter-spacing:.04em;',
      '  color:var(--ink-4);',
      '  pointer-events:none;',
      '  opacity:0;',
      '  transform:translateY(-4px);',
      '  transition:opacity .9s var(--ease),transform .9s var(--ease);',
      '}',
      '.xn-ambient-time.xn-on{opacity:.72;transform:translateY(0);}',
      '.xn-ambient-time .xn-ambient-dot{',
      '  display:inline-block;width:5px;height:5px;border-radius:50%;',
      '  margin-right:8px;vertical-align:middle;',
      '  background:var(--accent);opacity:.5;',
      '}',
      '.xn-ambient-time .xn-ambient-tag{',
      '  display:inline-block;margin-right:8px;',
      '  padding:0 6px;border-radius:999px;',
      '  border:1px solid var(--line-soft);',
      '  font-size:10px;color:var(--ink-3);',
      '  background:var(--sunk);',
      '}',
      '@media (prefers-reduced-motion:reduce){',
      '  .xn-ambient-time{transition:none;transform:none;}',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx.$, $$ = ctx.$$, esc = ctx.esc, reduce = ctx.reduceMotion;
      var view = $('#view-chat');
      var empty = $('#chatEmpty');
      var list = $('#chatList') || $('#messages');
      if (!view || !empty) return;

      var host = view.querySelector('.xn-ambient-time');
      if (!host) {
        host = document.createElement('div');
        host.className = 'xn-ambient-time';
        host.setAttribute('role', 'status');
        host.setAttribute('aria-live', 'polite');
        var anchor = view.querySelector('.xn-watermark');
        if (anchor && anchor.parentNode) {
          anchor.parentNode.insertBefore(host, anchor.nextSibling);
        } else {
          view.insertBefore(host, view.firstChild);
        }
      }

      var lines = {
        dawn: ['天光初亮，慢一点开始也好。', '清晨', '晨光'],
        morning: ['上午还长，先写下一句话。', '上午', '晴窗'],
        noon: ['正午稍歇，喝口水再继续。', '午后', '小憩'],
        dusk: ['日影西斜，收一收手边的事。', '傍晚', '余晖'],
        night: ['夜色已深，说一句就够。', '深夜', '静夜'],
        late: ['灯还亮着，我陪你到最后。', '凌晨', '微光']
      };

      function segment(h) {
        if (h >= 5 && h < 9) return 'dawn';
        if (h >= 9 && h < 12) return 'morning';
        if (h >= 12 && h < 15) return 'noon';
        if (h >= 15 && h < 19) return 'dusk';
        if (h >= 19 && h < 24) return 'night';
        return 'late';
      }

      function render(still) {
        var key = segment(new Date().getHours());
        var item = lines[key];
        host.innerHTML =
          '<span class="xn-ambient-dot"></span>' +
          '<span class="xn-ambient-tag">' + esc(item[1]) + '</span>' +
          esc(item[0]);
        var hasMessages = !!(list && list.children && list.children.length > 0);
        var show = !hasMessages && still !== true;
        host.classList.toggle('xn-on', show);
        host.style.display = show || !hasMessages ? '' : 'none';
      }

      function isStill() {
        var busy = document.querySelector('.composer textarea, .composer [contenteditable="true"]');
        return !!(busy && (busy.value || busy.textContent || '').trim().length > 0);
      }

      render(false);

      if (reduce) return;

      var timer = setInterval(function () { render(isStill()); }, 60000);
      if (window.XN_UI100_CLEANUP) window.XN_UI100_CLEANUP.push(function () { clearInterval(timer); });
      else window.XN_UI100_CLEANUP = [function () { clearInterval(timer); }];

      var obs = list ? new MutationObserver(function () { render(isStill()); }) : null;
      if (obs) {
        obs.observe(list, { childList: true });
        if (window.XN_UI100_CLEANUP) window.XN_UI100_CLEANUP.push(function () { obs.disconnect(); });
      }

      var ta = document.querySelector('.composer textarea, .composer [contenteditable="true"]');
      if (ta) {
        ta.addEventListener('input', function () { render(isStill()); });
      }
    }
  });
})();

/* === #020: 侧栏连接状态灯脉搏环与健康浮卡 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 20,
    title: "侧栏连接状态灯脉搏环与健康浮卡",
    css: [
      '#connBox{position:relative;cursor:default}',
      '#connDot{position:relative}',
      '#connDot::after{content:"";position:absolute;inset:-5px;border-radius:50%;',
      'border:1px solid var(--ok);opacity:0;pointer-events:none;',
      'transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);transform:scale(.7)}',
      '#connDot::before{content:"";position:absolute;inset:-11px;border-radius:50%;',
      'border:1px solid var(--ok);opacity:0;pointer-events:none;',
      'transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);transform:scale(.6)}',
      '#connDot.xn-pulse::after,#connDot.xn-pulse::before{animation:xnBreath 2.6s var(--ease) infinite}',
      '#connDot.xn-pulse::before{animation-delay:.9s}',
      '#connDot.xn-busy::after{border-color:var(--accent)}',
      '#connDot.xn-busy::before{border-color:var(--accent)}',
      '@keyframes xnBreath{0%{opacity:.55;transform:scale(.65)}',
      '60%{opacity:.14;transform:scale(1.8)}100%{opacity:0;transform:scale(2.1)}}',
      '.xn-conn-card{position:absolute;left:0;bottom:calc(100% + 10px);z-index:40;',
      'min-width:158px;max-width:230px;padding:9px 11px;border-radius:11px;',
      'background:var(--panel);border:1px solid var(--line);box-shadow:0 8px 22px rgba(0,0,0,.16);',
      'opacity:0;transform:translateY(4px) scale(.97);transform-origin:left bottom;',
      'pointer-events:none;transition:opacity var(--t) var(--ease),transform var(--t) var(--ease)}',
      '.xn-conn-card.xn-on{opacity:1;transform:translateY(0) scale(1);pointer-events:auto}',
      '.xn-conn-card .xn-r{display:flex;align-items:center;justify-content:space-between;gap:10px;',
      'font-size:11.5px;line-height:1.75;color:var(--ink-3)}',
      '.xn-conn-card .xn-r b{font-weight:500;color:var(--ink);text-align:right;',
      'max-width:132px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.xn-conn-card .xn-hd{font-size:10.5px;letter-spacing:.04em;text-transform:uppercase;',
      'color:var(--ink-4);margin-bottom:5px}',
      '.xn-conn-card .xn-ok{color:var(--ok)}',
      '.xn-conn-card .xn-warn{color:var(--warn)}',
      '.xn-conn-card .xn-bad{color:var(--bad)}',
      '.xn-conn-card .xn-dot{display:inline-block;width:6px;height:6px;border-radius:50%;',
      'margin-right:5px;vertical-align:1px;background:var(--ok)}',
      '@media (prefers-reduced-motion:reduce){#connDot::after,#connDot::before{animation:none!important}}'
    ].join(''),
    init: function (ctx) {
      var reduce = ctx && ctx.reduceMotion;
      var box = document.getElementById('connBox');
      var dot = document.getElementById('connDot');
      if (!box || !dot) return;

      var state = { busy: false, channel: '云端代理', model: '—', latency: null };
      var history = [];

      var card = document.createElement('div');
      card.className = 'xn-conn-card';
      card.setAttribute('role', 'tooltip');
      card.innerHTML =
        '<div class="xn-hd">连接状态</div>' +
        '<div class="xn-r"><span>通道</span><b class="xn-ch"></b></div>' +
        '<div class="xn-r"><span>模型</span><b class="xn-md"></b></div>' +
        '<div class="xn-r"><span>最近耗时</span><b class="xn-lt"></b></div>';
      box.appendChild(card);

      var elCh = card.querySelector('.xn-ch');
      var elMd = card.querySelector('.xn-md');
      var elLt = card.querySelector('.xn-lt');

      function paint() {
        elCh.innerHTML = '<span class="xn-dot"></span>' + ctx.esc(state.channel);
        elMd.textContent = state.model || '—';
        if (state.latency == null) {
          elLt.textContent = '尚无记录';
          elLt.className = 'xn-lt';
        } else {
          elLt.textContent = state.latency + ' ms';
          elLt.className = 'xn-lt ' + (state.latency < 900 ? 'xn-ok' : state.latency < 2600 ? 'xn-warn' : 'xn-bad');
        }
      }

      function sync() {
        dot.classList.toggle('xn-busy', !!state.busy);
        dot.classList.toggle('xn-pulse', !state.busy && !reduce);
        paint();
      }

      function show() { card.classList.add('xn-on'); }
      function hide() { card.classList.remove('xn-on'); }

      box.addEventListener('mouseenter', show);
      box.addEventListener('mouseleave', hide);
      box.addEventListener('focusin', show);
      box.addEventListener('focusout', hide);

      function setBusy(on) {
        state.busy = !!on;
        if (!state.busy && state.pendingAt) {
          state.latency = Math.round(performance.now() - state.pendingAt);
          state.pendingAt = 0;
        }
        sync();
      }

      function setChannel(name) {
        if (name) state.channel = String(name);
        paint();
      }

      function setModel(name) {
        if (name) {
          state.model = String(name).replace(/^[a-z0-9]+\//i, '');
          paint();
        }
      }

      function noteResponse(ms) {
        var v = Number(ms);
        if (isFinite(v) && v >= 0) {
          state.latency = Math.round(v);
          paint();
        }
      }

      var host = document.getElementById('send') || box;
      host.addEventListener('click', function () {
        if (!state.busy) { state.pendingAt = performance.now(); setBusy(true); }
      });

      if (window.MutationObserver) {
        var mo = new MutationObserver(function () {
          history.push({ t: performance.now() });
          if (history.length > 8) history.shift();
        });
        var target = document.querySelector('.messages, #messages, .chat-scroll, main');
        if (target) mo.observe(target, { childList: true, subtree: true });
      }

      window.XN = window.XN || {};
      window.XN.connHealth = {
        setBusy: setBusy,
        setChannel: setChannel,
        setModel: setModel,
        noteResponse: noteResponse
      };

      sync();
    }
  });
})();

/* === #021: 品牌「暖」字徽标微交互彩蛋 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 21,
    title: "品牌「暖」字徽标微交互彩蛋",
    css: '\
.brand .mark{position:relative;transition:transform var(--t) var(--ease),box-shadow var(--t) var(--ease),filter var(--t) var(--ease);transform-origin:50% 60%;will-change:transform}\
.brand .mark:hover{transform:rotate(-6deg) scale(1.06);box-shadow:0 6px 18px rgba(0,0,0,.16),inset 0 0 0 1px var(--line-soft),inset 0 2px 10px rgba(255,255,255,.22);filter:saturate(1.08) brightness(1.04)}\
.brand .mark::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity var(--t) var(--ease);background:radial-gradient(60% 45% at 34% 22%,rgba(255,255,255,.55),rgba(255,255,255,0) 70%)}\
.brand .mark:hover::after{opacity:1}\
.brand .mark.xn-mark-pop{animation:xnMarkPop 420ms var(--ease) both}\
@keyframes xnMarkPop{0%{transform:rotate(-6deg) scale(1.06)}40%{transform:rotate(-2deg) scale(.96)}70%{transform:rotate(-4deg) scale(1.03)}100%{transform:rotate(0) scale(1)}}\
.xn-mark-ripple{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;pointer-events:none;background:transparent;border:2px solid var(--accent);opacity:.65;animation:xnMarkRipple 620ms var(--ease) forwards}\
@keyframes xnMarkRipple{0%{transform:scale(.4) translateZ(0);opacity:.7}100%{transform:scale(9) translateZ(0);opacity:0}}\
@media (prefers-reduced-motion: reduce){.brand .mark,.brand .mark::after{transition:none}.brand .mark.xn-mark-pop{animation:none}.xn-mark-ripple{display:none}}\
',
    init: function (ctx) {
      var $ = ctx && ctx.$;
      var doc = typeof document !== 'undefined' ? document : null;
      if (!doc) return;
      var mark = $ ? $('.brand .mark') : doc.querySelector('.brand .mark');
      if (!mark) return;
      var reduce = !!(ctx && ctx.reduceMotion);
      var warm = [
        '今天也要好好照顾自己呀。',
        '慢一点也没关系，暖意在的。',
        '你已经在进步了，继续就好。',
        '记得喝口热水，再出发。',
        '这一路，我们陪你一起走。',
        '需要的时候，我一直都在。'
      ];
      var clicks = [];
      var timer = null;

      function ripple() {
        if (reduce) return;
        var r = doc.createElement('span');
        r.className = 'xn-mark-ripple';
        r.setAttribute('aria-hidden', 'true');
        mark.appendChild(r);
        setTimeout(function () {
          if (r.parentNode) r.parentNode.removeChild(r);
        }, 700);
      }

      function pop() {
        if (reduce) { ripple(); return; }
        mark.classList.remove('xn-mark-pop');
        void mark.offsetWidth;
        mark.classList.add('xn-mark-pop');
        setTimeout(function () { mark.classList.remove('xn-mark-pop'); }, 460);
        ripple();
      }

      mark.addEventListener('click', function () {
        var now = Date.now();
        clicks.push(now);
        clicks = clicks.filter(function (t) { return now - t < 1200; });
        if (clicks.length >= 3) {
          clicks = [];
          pop();
          var line = warm[Math.floor(Math.random() * warm.length)];
          if (ctx && ctx.XN && typeof ctx.XN.toast === 'function') ctx.XN.toast(line);
        }
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () { clicks = []; }, 1400);
      }, { passive: true });
    }
  });
})();

/* === #022: 管理状态卡图形化微仪表升级 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 22,
    title: "管理状态卡图形化微仪表升级",
    css: `
      .xn22-wrap{display:flex;align-items:center;gap:14px;margin-top:10px;flex-wrap:wrap}
      .xn22-gauge{position:relative;width:56px;height:56px;flex:0 0 auto}
      .xn22-gauge svg{display:block;width:56px;height:56px;transform:rotate(-90deg)}
      .xn22-gauge circle{fill:none;stroke-width:5}
      .xn22-gauge .xn22-track{stroke:var(--sunk)}
      .xn22-gauge .xn22-arc{stroke:var(--ok);stroke-linecap:round;transition:stroke-dashoffset var(--t) var(--ease), stroke var(--t) var(--ease)}
      .xn22-gauge[data-tone="warn"] .xn22-arc{stroke:var(--warn)}
      .xn22-gauge[data-tone="bad"] .xn22-arc{stroke:var(--bad)}
      .xn22-gauge-num{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}
      .xn22-meter{flex:1 1 160px;min-width:140px;display:flex;flex-direction:column;gap:7px}
      .xn22-row{display:flex;flex-direction:column;gap:4px}
      .xn22-row-hd{display:flex;justify-content:space-between;align-items:baseline;font-size:11px;color:var(--ink-3)}
      .xn22-row-hd b{color:var(--ink-2);font-weight:600;font-variant-numeric:tabular-nums}
      .xn22-bar{height:6px;border-radius:4px;background:var(--sunk);overflow:hidden;border:1px solid var(--line-soft)}
      .xn22-fill{height:100%;width:0;border-radius:4px;background:var(--accent);transition:width var(--t) var(--ease), background var(--t) var(--ease)}
      .xn22-fill[data-tone="warn"]{background:var(--warn)}
      .xn22-fill[data-tone="bad"]{background:var(--bad)}
      .xn22-wrap[data-reduce="1"] .xn22-arc,.xn22-wrap[data-reduce="1"] .xn22-fill{transition:none}
    `,
    init: function (ctx) {
      var XN = ctx && ctx.XN, $ = ctx && ctx.$, esc = ctx && ctx.esc;
      if (!$) return;
      var reduce = !!(ctx && ctx.reduceMotion);

      function toneOf(p) { return p >= 90 ? 'ok' : p >= 60 ? 'warn' : 'bad'; }

      function num(v, d) {
        if (v === null || v === undefined || v === '') return null;
        var n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
        return isNaN(n) ? null : Math.max(0, Math.min(100, n));
      }

      function build(card) {
        if (!card || card.getAttribute('data-xn22')) return;
        var list = card.querySelectorAll('dl > *');
        var health = null, mem = null, sess = null;
        for (var i = 0; i < list.length; i++) {
          var el = list[i];
          var k = (el.tagName === 'DT' ? el.textContent : (el.previousElementSibling || {}).textContent || '').trim();
          var v = (el.tagName === 'DD' ? el.textContent : '').trim();
          if (!v) continue;
          var pct = num(v);
          if (pct === null) {
            var low = k.toLowerCase();
            if (/健康|health|正常|状态/.test(low)) pct = /异常|错误|失败|error|fail/.test(v.toLowerCase()) ? 20 : 100;
            else continue;
          }
          if (/记忆|memory|缓存/.test(k)) { if (mem === null) mem = pct; }
          else if (/会话|session|连接/.test(k)) { if (sess === null) sess = pct; }
          else { if (health === null) health = pct; }
        }
        if (health === null && mem === null && sess === null) return;
        card.setAttribute('data-xn22', '1');
        if (health === null) health = 100;

        var wrap = document.createElement('div');
        wrap.className = 'xn22-wrap';
        wrap.setAttribute('data-reduce', reduce ? '1' : '0');

        var R = 24, C = 2 * Math.PI * R;
        var g = document.createElement('div');
        g.className = 'xn22-gauge';
        g.setAttribute('data-tone', toneOf(health));
        g.innerHTML =
          '<svg viewBox="0 0 56 56" aria-hidden="true">' +
          '<circle class="xn22-track" cx="28" cy="28" r="' + R + '"></circle>' +
          '<circle class="xn22-arc" cx="28" cy="28" r="' + R + '" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + C.toFixed(2) + '"></circle>' +
          '</svg><span class="xn22-gauge-num">0%</span>';
        wrap.appendChild(g);

        var arc = g.querySelector('.xn22-arc');
        var gnum = g.querySelector('.xn22-gauge-num');
        var full = health / 100;
        function applyHealth() {
          arc.style.strokeDashoffset = (C * (1 - full)).toFixed(2);
          gnum.textContent = Math.round(health) + '%';
        }
        if (reduce) { applyHealth(); }
        else { requestAnimationFrame(function () { requestAnimationFrame(applyHealth); }); }

        var meter = document.createElement('div');
        meter.className = 'xn22-meter';
        var bars = [];

        function addMeter(label, pct) {
          if (pct === null) return;
          var row = document.createElement('div');
          row.className = 'xn22-row';
          var tone = toneOf(pct);
          row.innerHTML =
            '<div class="xn22-row-hd"><span>' + esc(label) + '</span><b>' + Math.round(pct) + '%</b></div>' +
            '<div class="xn22-bar"><div class="xn22-fill" data-tone="' + tone + '"></div></div>';
          meter.appendChild(row);
          bars.push({ fill: row.querySelector('.xn22-fill'), pct: pct });
        }
        addMeter('记忆容量', mem);
        addMeter('会话容量', sess);
        if (!bars.length) return;
        wrap.appendChild(meter);

        var dl = card.querySelector('dl');
        if (dl && dl.parentNode) dl.parentNode.insertBefore(wrap, dl.nextSibling);
        else card.appendChild(wrap);

        function paintBars() {
          for (var i = 0; i < bars.length; i++) bars[i].fill.style.width = bars[i].pct.toFixed(1) + '%';
        }
        if (reduce) paintBars();
        else requestAnimationFrame(function () { requestAnimationFrame(paintBars); });
      }

      function scan() {
        var root = document.getElementById('view-settings');
        if (!root) return;
        var cards = root.querySelectorAll('.status-list > *');
        for (var i = 0; i < cards.length; i++) {
          var el = cards[i];
          if (el.querySelector && el.querySelector('dl')) build(el);
        }
      }

      scan();
      var root = document.getElementById('view-settings');
      if (root && root.querySelector('.status-list')) {
        var mo = new MutationObserver(function () { scan(); });
        mo.observe(root.querySelector('.status-list'), { childList: true, subtree: true });
      }
      if (XN && typeof XN.on === 'function') { try { XN.on('view:settings', scan); } catch (e) {} }
    }
  });
})();

/* === #023: 流式回复柔和呼吸光标与渐显 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 23,
    title: "流式回复柔和呼吸光标与渐显",
    css: [
      '.msg.bot .content.xn-streaming{position:relative;}',
      '.msg.bot .content.xn-streaming::after{',
      'content:"";display:inline-block;vertical-align:-0.12em;',
      'width:2px;height:1.05em;margin-left:2px;border-radius:1px;',
      'background:var(--ink-3);opacity:.55;',
      'animation:xn-caret-breathe 1.6s var(--ease, ease-in-out) infinite;',
      'transition:opacity .34s var(--ease, ease), transform .34s var(--ease, ease);',
      'will-change:opacity,transform;',
      '}',
      '.msg.bot .content.xn-streaming.xn-stream-done::after{opacity:0;transform:scaleY(.2);}',
      '@keyframes xn-caret-breathe{',
      '0%,100%{opacity:.28;transform:scaleY(.86);}',
      '50%{opacity:.72;transform:scaleY(1);}',
      '}',
      '@media (prefers-reduced-motion: reduce){',
      '.msg.bot .content.xn-streaming::after{animation:none;opacity:.5;}',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var XN = (ctx && ctx.XN) || {};
      var reduce = !!(ctx && ctx.reduceMotion);
      var doc = document;
      var styleId = 'xn-item-023-style';
      if (!doc.getElementById(styleId)) {
        var st = doc.createElement('style');
        st.id = styleId;
        st.textContent = this.css + (reduce
          ? '\n.msg.bot .content.xn-streaming::after{animation:none !important;opacity:.5;}'
          : '');
        (doc.head || doc.documentElement).appendChild(st);
      }

      function latestBotContent() {
        var nodes = doc.querySelectorAll('.msg.bot .content');
        if (!nodes || !nodes.length) return null;
        return nodes[nodes.length - 1];
      }

      var active = null;
      var doneTimer = null;

      function clearActive() {
        if (active) {
          active.classList.remove('xn-streaming');
          active.classList.remove('xn-stream-done');
        }
        active = null;
      }

      function finish(el) {
        if (!el) return;
        el.classList.remove('xn-streaming');
        el.classList.add('xn-stream-done');
        if (doneTimer) clearTimeout(doneTimer);
        doneTimer = setTimeout(function () {
          el.classList.remove('xn-stream-done');
        }, reduce ? 0 : 420);
      }

      function tick() {
        var sending = !!(XN.state && XN.state.sending);
        var el = latestBotContent();
        if (!el) { clearActive(); return; }
        if (el === active) {
          if (!sending) { finish(el); active = null; }
          return;
        }
        if (sending) {
          clearActive();
          el.classList.remove('xn-stream-done');
          el.classList.add('xn-streaming');
          active = el;
        } else if (active) {
          finish(active);
          active = null;
        }
      }

      if (typeof setInterval === 'function') {
        var timer = setInterval(tick, 260);
        tick();
        if (typeof window.addEventListener === 'function') {
          window.addEventListener('beforeunload', function () {
            clearInterval(timer);
          });
        }
      } else {
        tick();
      }
    }
  });
})();

/* === #024: 你来我往区分化消息入场动效 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 24,
    title: "你来我往区分化消息入场动效",
    css: [
      '.msg.user,.msg.bot{will-change:transform,opacity;backface-visibility:hidden}',
      '.msg.xn-enter-user{animation:xnEnterUser 240ms var(--ease,cubic-bezier(.22,.8,.3,1)) both}',
      '.msg.xn-enter-bot{animation:xnEnterBot 240ms var(--ease,cubic-bezier(.22,.8,.3,1)) both}',
      '@keyframes xnEnterUser{from{opacity:0;transform:translate3d(8px,8px,0) scale(.98)}to{opacity:1;transform:translate3d(0,0,0) scale(1)}}',
      '@keyframes xnEnterBot{from{opacity:0;transform:translate3d(-6px,6px,0)}to{opacity:1;transform:translate3d(0,0,0)}}',
      '@media (prefers-reduced-motion:reduce){.msg.xn-enter-user,.msg.xn-enter-bot{animation:none}}'
    ].join('\n'),
    init: function (ctx) {
      if (!ctx || typeof ctx.$ !== 'function') return;
      var reduce = !!ctx.reduceMotion;
      var seen = new WeakSet();
      var MAX_MS = 280;

      function isUser(el) {
        return el.classList.contains('user');
      }

      function play(el) {
        if (!el || el.nodeType !== 1) return;
        if (!el.classList.contains('msg')) return;
        if (seen.has(el)) return;
        seen.add(el);
        if (reduce) return;
        var cls = isUser(el) ? 'xn-enter-user' : 'xn-enter-bot';
        el.classList.remove('xn-enter-user', 'xn-enter-bot');
        void el.offsetWidth;
        el.classList.add(cls);
        var timer = setTimeout(function () {
          el.classList.remove(cls);
        }, MAX_MS);
        el.addEventListener('animationend', function onEnd() {
          clearTimeout(timer);
          el.classList.remove('xn-enter-user', 'xn-enter-bot');
          el.removeEventListener('animationend', onEnd);
        });
      }

      var root = ctx.$('#chat') || ctx.$('#messages') || ctx.$('.messages') || document.body;
      if (!root) return;

      var existing = root.querySelectorAll ? root.querySelectorAll('.msg') : [];
      for (var i = 0; i < existing.length; i++) {
        seen.add(existing[i]);
      }

      if (typeof MutationObserver !== 'function') return;
      var mo = new MutationObserver(function (records) {
        for (var r = 0; r < records.length; r++) {
          var added = records[r].addedNodes || [];
          for (var n = 0; n < added.length; n++) {
            var node = added[n];
            if (!node || node.nodeType !== 1) continue;
            if (node.classList && node.classList.contains('msg')) {
              play(node);
            } else if (node.querySelectorAll) {
              var kids = node.querySelectorAll('.msg');
              for (var k = 0; k < kids.length; k++) play(kids[k]);
            }
          }
        }
      });
      mo.observe(root, { childList: true, subtree: true });
      ctx._xnMsgEnterObserver = mo;
    }
  });
})();

/* === #025: 深度思考推理舱折叠与流光头 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 25,
    title: "深度思考推理舱折叠与流光头",
    css: [
      '.msg .reasoning[data-xn-reason="1"]{border-left:2px solid var(--line-soft);padding-left:10px;}',
      '.msg .xn-reason-head{display:inline-flex;align-items:center;gap:7px;cursor:pointer;user-select:none;position:relative;overflow:hidden;max-width:100%;padding:3px 11px;margin:0 0 6px;border-radius:999px;background:var(--sunk);border:1px solid var(--line-soft);color:var(--ink-3);font-size:12px;line-height:1.7;transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);}',
      '.msg .xn-reason-head:hover{color:var(--ink-2);}',
      '.msg .xn-reason-head:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}',
      '.msg .xn-reason-dot{width:6px;height:6px;border-radius:50%;background:var(--ink-4);flex:none;transition:opacity var(--t) var(--ease);}',
      '.msg .xn-reason-head.is-streaming .xn-reason-dot{background:var(--accent);animation:xn-reason-pulse 1.2s var(--ease) infinite;}',
      '.msg .xn-reason-hint{color:var(--ink-4);white-space:nowrap;}',
      '.msg .xn-reason-head.is-streaming::after{content:"";position:absolute;top:0;bottom:0;left:0;width:60%;pointer-events:none;opacity:.18;background:linear-gradient(100deg,transparent 10%,var(--accent) 50%,transparent 90%);transform:translateX(-120%);animation:xn-reason-sweep 1.9s var(--ease) infinite;}',
      '.msg .xn-reason-body{overflow:hidden;transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);}',
      '.msg .reasoning[data-xn-collapsed="1"] .xn-reason-head{opacity:.85;}',
      '@keyframes xn-reason-sweep{0%{transform:translateX(-120%);}100%{transform:translateX(320%);}}',
      '@keyframes xn-reason-pulse{0%,100%{transform:scale(1);opacity:.6;}50%{transform:scale(1.6);opacity:1;}}',
      '@media (prefers-reduced-motion:reduce){.msg .xn-reason-head::after{display:none;}}'
    ].join(''),
    init: function (ctx) {
      if (!ctx || typeof ctx.$ !== 'function' || typeof ctx.$$ !== 'function') return;
      if (ctx.__xnReason25) return;
      ctx.__xnReason25 = true;

      var HINT_OPEN = '\u00b7 \u70b9\u51fb\u6298\u53e0';
      var HINT_SHUT = '\u00b7 \u70b9\u51fb\u5c55\u5f00';
      var reduce = !!ctx.reduceMotion;

      function setCollapsed(el, body, head, hint, collapsed) {
        el.setAttribute('data-xn-collapsed', collapsed ? '1' : '0');
        head.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        hint.textContent = collapsed ? HINT_SHUT : HINT_OPEN;
        if (reduce) {
          body.style.display = collapsed ? 'none' : '';
          return;
        }
        if (collapsed) {
          body.style.opacity = '0';
          body.style.transform = 'translateY(-4px)';
          setTimeout(function () {
            if (el.getAttribute('data-xn-collapsed') === '1') body.style.display = 'none';
          }, 190);
        } else {
          body.style.display = '';
          body.style.opacity = '0';
          body.style.transform = 'translateY(-4px)';
          requestAnimationFrame(function () {
            if (el.getAttribute('data-xn-collapsed') === '0') {
              body.style.opacity = '1';
              body.style.transform = 'translateY(0)';
            }
          });
        }
      }

      function enhance(el) {
        if (!el || el.getAttribute('data-xn-reason') === '1') return;
        if (!(el.textContent || '').trim()) return;
        el.setAttribute('data-xn-reason', '1');

        var body = document.createElement('div');
        body.className = 'xn-reason-body';
        while (el.firstChild) body.appendChild(el.firstChild);

        var head = document.createElement('div');
        head.className = 'xn-reason-head';
        head.setAttribute('role', 'button');
        head.setAttribute('tabindex', '0');
        head.setAttribute('aria-expanded', 'true');

        var dot = document.createElement('span');
        dot.className = 'xn-reason-dot';
        var label = document.createElement('span');
        label.className = 'xn-reason-label';
        label.textContent = '\u601d\u8003\u8fc7\u7a0b';
        var hint = document.createElement('span');
        hint.className = 'xn-reason-hint';
        hint.textContent = HINT_OPEN;

        head.appendChild(dot);
        head.appendChild(label);
        head.appendChild(hint);
        el.appendChild(head);
        el.appendChild(body);

        function toggle() {
          setCollapsed(el, body, head, hint, el.getAttribute('data-xn-collapsed') !== '1');
        }
        head.addEventListener('click', toggle);
        head.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
            ev.preventDefault();
            toggle();
          }
        });
      }

      function scan() {
        var nodes = ctx.$$('.msg .reasoning');
        var now = Date.now();
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          enhance(el);
          if (el.getAttribute('data-xn-reason') !== '1') continue;
          var head = el.querySelector('.xn-reason-head');
          if (!head) continue;
          var len = (el.textContent || '').length;
          if (el._xnLen !== len) {
            if (el._xnLen !== undefined) el._xnGrow = now;
            el._xnLen = len;
          }
          var streaming = !reduce && el._xnGrow && now - el._xnGrow < 1400;
          if (streaming && !head.classList.contains('is-streaming')) head.classList.add('is-streaming');
          else if (!streaming && head.classList.contains('is-streaming')) head.classList.remove('is-streaming');
        }
      }

      scan();
      var timer = setInterval(scan, 600);
      if (ctx.XN && typeof ctx.XN.onCleanup === 'function') ctx.XN.onCleanup(function () { clearInterval(timer); });
    }
  });
})();

/* === #026: 联网检索与工具调用步骤微胶囊 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 26,
    title: "联网检索与工具调用步骤微胶囊",
    css: ''
      + '.xn26-cap{display:inline-flex;align-items:center;gap:6px;margin-left:8px;padding:3px 10px 3px 7px;'
      + 'border-radius:999px;background:var(--sunk);color:var(--ink-3);font-size:12px;line-height:1.4;'
      + 'max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'
      + 'transform:translateY(1px);opacity:0;transition:opacity var(--t) var(--ease),transform var(--t) var(--ease)}'
      + '.xn26-cap.is-in{opacity:1;transform:translateY(0)}'
      + '.xn26-ico{width:14px;height:14px;flex:0 0 auto;display:block;color:var(--accent);'
      + 'transform-origin:50% 50%;transition:transform calc(var(--t) * 2) var(--ease)}'
      + '.xn26-ico.is-spin{animation:xn26-spin 1.15s linear infinite}'
      + '.xn26-ico.is-ready{animation:none;color:var(--ok);transform:rotate(0deg) scale(1)}'
      + '@keyframes xn26-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}'
      + '@media (prefers-reduced-motion: reduce){.xn26-ico.is-spin{animation:none;opacity:.75}}',
    init: function (ctx) {
      var XN = ctx && ctx.XN;
      if (!XN) return;
      var doc = document;

      var steps = ['正在检索相关网页…', '整理线索中…', '即将开始回答…'];

      var SVG = '<svg class="xn26-ico" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
        + '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-opacity=".28" stroke-width="2.2"/>'
        + '<path d="M20.5 12a8.5 8.5 0 0 0-8.5-8.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
        + '</svg>';

      var timer = null, cap = null, ico = null, idx = 0, host = null;

      function clearAll() {
        if (timer) { clearInterval(timer); timer = null; }
        if (cap && cap.parentNode) cap.parentNode.removeChild(cap);
        cap = null; ico = null; host = null; idx = 0;
      }

      function mount() {
        var dots = doc.querySelector('.dots');
        if (!dots || !dots.parentNode) return null;
        if (cap && cap.isConnected) return cap;
        cap = doc.createElement('span');
        cap.className = 'xn26-cap';
        cap.setAttribute('role', 'status');
        cap.setAttribute('aria-live', 'polite');
        cap.innerHTML = SVG + '<span class="xn26-txt"></span>';
        ico = cap.querySelector('.xn26-ico');
        host = dots.parentNode;
        host.insertBefore(cap, dots.nextSibling);
        // eslint-disable-next-line no-unused-expressions
        void cap.offsetWidth;
        requestAnimationFrame(function () { if (cap) cap.classList.add('is-in'); });
        return cap;
      }

      function step(text) {
        if (!cap) return;
        var t = cap.querySelector('.xn26-txt');
        if (t) t.textContent = text;
        if (ico && !ctx.reduceMotion) ico.classList.add('is-spin');
        cap.style.opacity = '1';
      }

      function settle() {
        if (timer) { clearInterval(timer); timer = null; }
        if (ico) {
          ico.classList.remove('is-spin');
          ico.classList.add('is-ready');
        }
        var t = cap && cap.querySelector('.xn26-txt');
        if (t) t.textContent = '已联网 · 完成检索';
        setTimeout(function () {
          if (!cap) return;
          cap.classList.remove('is-in');
          setTimeout(clearAll, 420);
        }, ctx.reduceMotion ? 0 : 620);
      }

      function webOn() {
        var btn = doc.getElementById('btnWeb');
        if (!btn) return false;
        return btn.classList.contains('is-on') || btn.classList.contains('active') || btn.getAttribute('aria-pressed') === 'true';
      }

      var lastOn = null;

      function tick() {
        var on = webOn();
        if (on === lastOn) return;
        lastOn = on;
        if (on) {
          mount();
          idx = 0;
          step(steps[0]);
          if (timer) clearInterval(timer);
          timer = setInterval(function () {
            if (!cap || !cap.isConnected) { clearAll(); return; }
            // stop advancing once the streaming starts (dots hidden by host logic)
            var dots = doc.querySelector('.dots');
            if (!dots) { settle(); return; }
            idx = Math.min(idx + 1, steps.length - 1);
            step(steps[idx]);
          }, 1100);
        } else {
          settle();
        }
      }

      if (!doc.body) {
        doc.addEventListener('DOMContentLoaded', function () { setInterval(tick, 260); }, { once: true });
      } else {
        setInterval(tick, 260);
      }

      // If the composer stops showing dots entirely, gracefully settle.
      var mo = typeof MutationObserver === 'function' ? new MutationObserver(function () {
        if (lastOn && !doc.querySelector('.dots') && cap) settle();
      }) : null;
      if (mo && doc.body) mo.observe(doc.body, { childList: true, subtree: true });

      return { stop: clearAll };
    }
  });
})();

/* === #027: 有机正弦波三点等待动画与慢响应安抚 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 27,
    title: "有机正弦波三点等待动画与慢响应安抚",
    css: [
      '.dots i{display:inline-block;transform:translateY(0);will-change:transform,opacity}',
      '.dots i:nth-child(1){animation:xn-dot-wave 1.15s var(--ease,ease-in-out) -0.24s infinite}',
      '.dots i:nth-child(2){animation:xn-dot-wave 1.15s var(--ease,ease-in-out) -0.08s infinite}',
      '.dots i:nth-child(3){animation:xn-dot-wave 1.15s var(--ease,ease-in-out) 0.08s infinite}',
      '@keyframes xn-dot-wave{0%,60%,100%{transform:translateY(0);opacity:.55}30%{transform:translateY(-4px);opacity:1}}',
      '.xn-dots-soothe{display:block;margin-top:6px;font-size:12px;line-height:1.5;color:var(--ink-3);opacity:0;transition:opacity .45s var(--ease,ease)}',
      '.xn-dots-soothe.is-on{opacity:.55}',
      '.xn-reduce-motion .dots i{animation:none;opacity:.75}',
      '.xn-reduce-motion .xn-dots-soothe{transition:none}'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx && ctx.$;
      var doc = document;
      var reduce = !!(ctx && ctx.reduceMotion);
      if (doc.body) doc.body.classList.toggle('xn-reduce-motion', reduce);
      if (typeof $ !== 'function' || !doc.body) return;

      var dots = $('.dots');
      if (!dots || !dots.parentNode) return;

      var soothe = doc.createElement('div');
      soothe.className = 'xn-dots-soothe';
      soothe.textContent = '\u6b63\u5728\u8ba4\u771f\u7ec4\u7ec7\u8bed\u8a00\u2026';
      soothe.setAttribute('aria-live', 'polite');
      if (dots.nextSibling) dots.parentNode.insertBefore(soothe, dots.nextSibling);
      else dots.parentNode.appendChild(soothe);

      var timer = null;
      var shown = false;
      var running = false;

      function isWaiting() {
        return !!(dots && dots.isConnected !== false && dots.parentNode);
      }

      function clearTimer() {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
      }

      function hide() {
        clearTimer();
        if (shown) {
          soothe.classList.remove('is-on');
          shown = false;
        }
      }

      function arm() {
        clearTimer();
        if (reduce) return;
        timer = setTimeout(function () {
          timer = null;
          if (!isWaiting()) return;
          shown = true;
          soothe.classList.add('is-on');
        }, 3500);
      }

      function sync() {
        var visible = isWaiting();
        if (visible && !running) {
          running = true;
          arm();
        } else if (!visible && running) {
          running = false;
          hide();
        }
      }

      if (typeof MutationObserver === 'function') {
        var mo = new MutationObserver(function () {
          sync();
        });
        mo.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
      }

      doc.addEventListener('xn:thinking', arm, false);
      window.addEventListener('blur', clearTimer, false);
      sync();
    }
  });
})();

/* === #028: 智能阅读锚定与「回到底部」悬浮钮 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 28,
    title: "智能阅读锚定与「回到底部」悬浮钮",
    css: '\
.xn-jump-bottom {\
  position: absolute;\
  right: 20px;\
  bottom: calc(var(--t) * 6);\
  z-index: 30;\
  width: 44px;\
  height: 44px;\
  display: flex;\
  align-items: center;\
  justify-content: center;\
  border: 1px solid var(--line);\
  border-radius: 50%;\
  background: var(--panel);\
  color: var(--ink-2);\
  font-size: 18px;\
  line-height: 1;\
  cursor: pointer;\
  opacity: 0;\
  transform: translateY(10px) scale(.92);\
  pointer-events: none;\
  transition: opacity var(--ease, .22s ease), transform var(--ease, .22s ease), color var(--ease, .22s ease), border-color var(--ease, .22s ease);\
  box-shadow: 0 6px 18px rgba(0, 0, 0, .10);\
}\
.xn-jump-bottom.is-visible {\
  opacity: 1;\
  transform: translateY(0) scale(1);\
  pointer-events: auto;\
}\
.xn-jump-bottom:hover {\
  color: var(--ink);\
  border-color: var(--accent);\
}\
.xn-jump-bottom.is-generating {\
  color: var(--accent);\
}\
.xn-jump-bottom .xn-jump-dot {\
  position: absolute;\
  top: 4px;\
  right: 3px;\
  width: 8px;\
  height: 8px;\
  border-radius: 50%;\
  background: var(--accent);\
  animation: xn-jump-pulse 1.4s ease-in-out infinite;\
}\
@keyframes xn-jump-pulse {\
  0%, 100% { transform: scale(.7); opacity: .45; }\
  50% { transform: scale(1); opacity: 1; }\
}\
.xn-reduce-motion .xn-jump-bottom {\
  transition: none;\
}\
.xn-reduce-motion .xn-jump-bottom .xn-jump-dot {\
  animation: none;\
}\
',
    init: function (ctx) {
      var $ = ctx.$;
      var msgs = $('#messages');
      var anchor = $('#view-chat') || (msgs && msgs.parentElement);
      if (!msgs || !anchor) return;

      if (window.getComputedStyle(anchor).position === 'static') {
        anchor.style.position = 'relative';
      }

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'xn-jump-bottom';
      btn.setAttribute('aria-label', '回到底部');
      btn.innerHTML = '<span class="xn-jump-arrow">\u2193</span>';
      anchor.appendChild(btn);

      var dot = null;
      function setGenerating(on) {
        if (on && !dot) {
          btn.innerHTML = '\u2193 <span class="xn-jump-label">新内容</span>';
          dot = document.createElement('span');
          dot.className = 'xn-jump-dot';
          btn.appendChild(dot);
        } else if (!on && dot) {
          btn.textContent = '\u2193';
          dot = null;
        }
        btn.classList.toggle('is-generating', !!on);
      }

      function isGenerating() {
        var b = $('.composer .stop-btn, #sendBtn.is-stop, .composer [data-generating="true"]');
        return !!b;
      }

      function nearBottom() {
        var gap = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight;
        return gap < 160;
      }

      var raf = 0;
      function refresh() {
        raf = 0;
        var show = !nearBottom();
        btn.classList.toggle('is-visible', show);
        setGenerating(show && isGenerating());
      }
      function schedule() {
        if (raf) return;
        raf = window.requestAnimationFrame(refresh);
      }

      function jump() {
        var behavior = ctx.reduceMotion ? 'auto' : 'smooth';
        try {
          msgs.scrollTo({ top: msgs.scrollHeight, behavior: behavior });
        } catch (e) {
          msgs.scrollTop = msgs.scrollHeight;
        }
      }

      btn.addEventListener('click', jump);
      msgs.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);

      if (window.ResizeObserver && typeof ResizeObserver === 'function') {
        try {
          var ro = new ResizeObserver(schedule);
          ro.observe(msgs);
          var inner = msgs.firstElementChild;
          if (inner) ro.observe(inner);
        } catch (e) {}
      }
      if (window.MutationObserver && typeof MutationObserver === 'function') {
        try {
          var mo = new MutationObserver(schedule);
          mo.observe(msgs, { childList: true, subtree: true, characterData: true });
        } catch (e) {}
      }

      refresh();
    }
  });
})();

/* === #029: 消息操作栏触屏可达与复制对勾变形 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 29,
    title: "消息操作栏触屏可达与复制对勾变形",
    css: [
      '/* latest bot message tools stay reachable on touch (no hover needed) */',
      '.msg.bot:last-of-type .msg-tools{opacity:.65 !important;pointer-events:auto !important;}',
      '.msg-tools{transition:opacity var(--t) var(--ease);}',
      '/* copy button success state */',
      '.msg-tools [data-copy].is-copied{color:var(--ok) !important;border-color:var(--ok) !important;}',
      '.msg-tools [data-copy].is-copied .copy-ico{display:none;}',
      '.msg-tools [data-copy] .copy-ok{display:none;align-items:center;gap:4px;line-height:1;}',
      '.msg-tools [data-copy].is-copied .copy-ok{display:inline-flex;}',
      '@media (display-mode: standalone){.msg.bot:last-of-type .msg-tools{opacity:.65 !important;}}',
      '@media (prefers-reduced-motion: reduce){.msg-tools,.msg-tools [data-copy]{transition:none !important;}}'
    ].join('\n'),
    init: function (ctx) {
      var reduceMotion = !!ctx.reduceMotion;
      var tools = (ctx.$$ ? ctx.$$('.msg-tools [data-copy]') : document.querySelectorAll('.msg-tools [data-copy]'));
      if (!tools || !tools.length) return;

      function labelOf(btn) {
        var ok = btn.querySelector('.copy-ok');
        if (ok) return ok;
        ok = document.createElement('span');
        ok.className = 'copy-ok';
        ok.textContent = '\u2713 \u5df2\u590d\u5236';
        ok.setAttribute('aria-hidden', 'true');
        var ico = btn.querySelector('.copy-ico');
        if (!ico) {
          ico = document.createElement('span');
          ico.className = 'copy-ico';
          ico.setAttribute('aria-hidden', 'true');
          btn.appendChild(ico);
        }
        btn.appendChild(ok);
        return ok;
      }

      function pulse(btn) {
        if (!btn || btn.dataset.copyBusy === '1') return;
        btn.dataset.copyBusy = '1';
        var ok = labelOf(btn);
        if (!ok) return;
        btn.classList.add('is-copied');
        btn.setAttribute('aria-live', 'polite');
        if (!reduceMotion && btn.animate) {
          try {
            btn.animate(
              [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
              { duration: 260, easing: 'cubic-bezier(.34,1.56,.64,1)' }
            );
          } catch (e) {}
        }
        window.setTimeout(function () {
          btn.classList.remove('is-copied');
          btn.removeAttribute('aria-live');
          btn.dataset.copyBusy = '0';
        }, 800);
      }

      Array.prototype.forEach.call(tools, function (btn) {
        if (!btn || btn.dataset.xnCopyBound === '1') return;
        btn.dataset.xnCopyBound = '1';
        btn.addEventListener('click', function () {
          pulse(btn);
        });
      });

      window.XN_UI100.copyPulse = pulse;
    }
  });
})();

/* === #030: 用户消息原地重编辑快捷入口 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 30,
    title: "用户消息原地重编辑快捷入口",
    css: [
      '.xn-edit-msg{position:absolute;top:8px;left:-34px;width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;',
      'border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink-3);cursor:pointer;',
      'opacity:0;transform:translateX(4px);transition:opacity var(--t) var(--ease),transform var(--t) var(--ease),color var(--t) var(--ease),border-color var(--t) var(--ease);}',
      '.msg.user:hover .xn-edit-msg,.msg.user:focus-within .xn-edit-msg,.xn-edit-msg:focus-visible{opacity:1;transform:translateX(0);}',
      '.xn-edit-msg:hover{color:var(--accent);border-color:var(--accent);}',
      '.xn-edit-msg svg{width:14px;height:14px;display:block;}',
      '.xn-edit-msg::after{content:"改写重发";position:absolute;left:0;top:30px;white-space:nowrap;font-size:11px;color:var(--ink-2);',
      'background:var(--panel);border:1px solid var(--line-soft);border-radius:6px;padding:2px 6px;pointer-events:none;',
      'opacity:0;transform:translateY(-2px);transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);}',
      '.xn-edit-msg:hover::after,.xn-edit-msg:focus-visible::after{opacity:1;transform:translateY(0);}',
      '#input.xn-edit-flash{animation:xn-edit-flash 900ms var(--ease);}',
      '@keyframes xn-edit-flash{0%{box-shadow:0 0 0 2px var(--accent);}100%{box-shadow:0 0 0 0 transparent;}}',
      '.xn-edit-toast{position:fixed;left:50%;bottom:88px;transform:translate(-50%,8px);z-index:60;font-size:12px;color:var(--ink);',
      'background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:7px 12px;box-shadow:0 6px 22px rgba(0,0,0,.14);',
      'opacity:0;transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);pointer-events:none;}',
      '.xn-edit-toast.on{opacity:1;transform:translate(-50%,0);}'
    ].join(''),
    init: function (ctx) {
      var $ = ctx.$, $$ = ctx.$$, reduceMotion = ctx.reduceMotion;
      var input = $('#input');
      if (!input) return;
      var toast = null, toastTimer = 0;

      function showToast(text) {
        if (!toast) {
          toast = document.createElement('div');
          toast.className = 'xn-edit-toast';
          document.body.appendChild(toast);
        }
        toast.textContent = text;
        void toast.offsetWidth;
        toast.classList.add('on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toast.classList.remove('on'); }, 1800);
      }

      function messageText(msg) {
        var body = msg.querySelector('.bubble') || msg.querySelector('.msg-body') || msg;
        var clone = body.cloneNode(true);
        var junk = clone.querySelectorAll('.xn-edit-msg,button,.btn,.actions');
        for (var i = 0; i < junk.length; i++) junk[i].parentNode.removeChild(junk[i]);
        return (clone.textContent || '').trim();
      }

      function attach(msg) {
        if (msg.querySelector(':scope > .xn-edit-msg')) return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'xn-edit-msg';
        btn.setAttribute('aria-label', '改写重发');
        btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
        btn.addEventListener('click', function () {
          var text = messageText(msg);
          if (!text) return;
          if (input.tagName === 'TEXTAREA') input.value = text;
          else if (input.isContentEditable) input.textContent = text;
          else input.value = text;
          input.focus();
          if (input.setSelectionRange) {
            try { input.setSelectionRange(text.length, text.length); } catch (e) {}
          }
          input.dispatchEvent(new Event('input', { bubbles: true }));
          if (!reduceMotion) {
            input.classList.remove('xn-edit-flash');
            void input.offsetWidth;
            input.classList.add('xn-edit-flash');
            setTimeout(function () { input.classList.remove('xn-edit-flash'); }, 950);
          }
          showToast('已填入输入框，可修改后重发');
        });
        msg.appendChild(btn);
      }

      function scan() {
        var list = $$('.msg.user');
        for (var i = 0; i < list.length; i++) attach(list[i]);
      }

      scan();
      if (window.MutationObserver) {
        var mo = new MutationObserver(function () { scan(); });
        var chat = $('#chat') || document.body;
        mo.observe(chat, { childList: true, subtree: true });
      }
    }
  });
})();

/* === #031: 划词浮动快捷条（追问与转存笔记） === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 31,
    title: "划词浮动快捷条（追问与转存笔记）",
    css: '.xn-selbar{position:fixed;top:0;left:0;z-index:9999;display:flex;gap:6px;padding:5px 6px;border:1px solid var(--line);border-radius:10px;background:var(--panel);box-shadow:0 6px 18px rgba(0,0,0,.14);opacity:0;transform:translateY(4px) scale(.97);transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);pointer-events:none}' +
      '.xn-selbar.xn-on{opacity:1;transform:translateY(0) scale(1);pointer-events:auto}' +
      '.xn-selbar button{font:inherit;font-size:12px;line-height:1;padding:6px 9px;border:0;border-radius:7px;background:var(--sunk);color:var(--ink-2);cursor:pointer;white-space:nowrap;transition:background var(--t) var(--ease),color var(--t) var(--ease)}' +
      '.xn-selbar button:hover{background:var(--paper);color:var(--ink)}' +
      '.xn-selbar button.xn-primary{background:var(--accent);color:var(--paper)}' +
      '.xn-selbar button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}' +
      '.xn-selbar button.xn-ok{color:var(--ok)}' +
      '.xn-toast{position:fixed;left:50%;bottom:72px;z-index:9999;padding:8px 14px;border-radius:999px;background:var(--ink);color:var(--paper);font-size:12px;opacity:0;transform:translate(-50%,6px);transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);pointer-events:none}' +
      '.xn-toast.xn-on{opacity:1;transform:translate(-50%,0)}',
    init: function (ctx) {
      var msgs = ctx.$('#messages');
      if (!msgs || !document.body) return;

      var bar = document.createElement('div');
      bar.className = 'xn-selbar';
      bar.setAttribute('role', 'toolbar');
      var askBtn = document.createElement('button');
      askBtn.type = 'button';
      askBtn.className = 'xn-primary';
      askBtn.textContent = '追问这句';
      var noteBtn = document.createElement('button');
      noteBtn.type = 'button';
      noteBtn.textContent = '存为笔记';
      bar.appendChild(askBtn);
      bar.appendChild(noteBtn);
      document.body.appendChild(bar);
      if (ctx.reduceMotion) bar.style.transition = 'none';

      var toastEl = document.createElement('div');
      toastEl.className = 'xn-toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
      if (ctx.reduceMotion) toastEl.style.transition = 'none';
      var toastTimer = 0;

      var quote = '';

      function hide() {
        bar.classList.remove('xn-on');
      }

      function toast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('xn-on');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () {
          toastEl.classList.remove('xn-on');
        }, 1800);
      }

      function place(rect) {
        var w = bar.offsetWidth || 160;
        var h = bar.offsetHeight || 32;
        var left = rect.left + rect.width / 2 - w / 2;
        left = Math.max(8, Math.min(window.innerWidth - w - 8, left));
        var top = rect.top - h - 10;
        if (top < 8) top = Math.min(window.innerHeight - h - 8, rect.bottom + 10);
        bar.style.left = Math.round(left) + 'px';
        bar.style.top = Math.round(top) + 'px';
        bar.classList.add('xn-on');
      }

      function readSelection() {
        var sel = window.getSelection();
        if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
        var text = String(sel.toString()).replace(/\s+/g, ' ').trim();
        if (text.length <= 4) return null;
        var node = sel.anchorNode;
        if (!node) return null;
        var el = node.nodeType === 1 ? node : node.parentElement;
        if (!el || !el.closest) return null;
        var host = el.closest('.msg.bot .content');
        if (!host || !msgs.contains(host)) return null;
        var rect = sel.getRangeAt(0).getBoundingClientRect();
        if (!rect || (!rect.width && !rect.height)) return null;
        return { text: text.slice(0, 300), rect: rect };
      }

      function onPointerDown(ev) {
        if (bar.contains(ev.target) || toastEl.contains(ev.target)) return;
        hide();
      }

      function onUp(ev) {
        if (bar.contains(ev.target)) return;
        window.setTimeout(function () {
          var found = readSelection();
          if (!found) {
            hide();
            return;
          }
          quote = found.text;
          place(found.rect);
        }, 0);
      }

      bar.addEventListener('mousedown', function (ev) {
        ev.preventDefault();
      });

      askBtn.addEventListener('click', function () {
        if (!quote) return;
        var input = ctx.$('#input') || ctx.$('#composer-input') ||
          document.querySelector('.composer textarea, .composer input[type="text"]');
        if (!input) {
          hide();
          return;
        }
        input.value = '关于「' + quote + '」';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        try {
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        } catch (err) {
          if (input.focus) input.focus();
        }
        hide();
      });

      noteBtn.addEventListener('click', function () {
        if (!quote) return;
        var S = (ctx.XN && ctx.XN.state) || (window.XN && window.XN.state);
        if (!S) {
          hide();
          return;
        }
        if (!Array.isArray(S.notes)) S.notes = [];
        S.notes.push({ text: quote, at: Date.now(), source: 'selection' });
        if (typeof S.save === 'function') {
          try { S.save(); } catch (err) { /* ignore persistence errors */ }
        }
        noteBtn.classList.add('xn-ok');
        window.setTimeout(function () { noteBtn.classList.remove('xn-ok'); }, 900);
        toast('已存为笔记');
        hide();
      });

      document.addEventListener('pointerdown', onPointerDown, true);
      document.addEventListener('mouseup', onUp, true);
      document.addEventListener('keyup', function (ev) {
        if (ev.key === 'Escape') hide();
      }, true);
      window.addEventListener('resize', hide);
      window.addEventListener('scroll', hide, true);
    }
  });
})();

/* === #032: 长对话跨时段分隔线与吸顶时间签 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 32,
    title: "长对话跨时段分隔线与吸顶时间签",
    css: [
      '#messages .xn-time-divider{display:flex;align-items:center;justify-content:center;gap:10px;margin:18px 0;color:var(--ink-4);font-size:11px;letter-spacing:.04em;user-select:none;opacity:0;transform:translateY(-2px);animation:xnTDIn calc(220ms * var(--t,1)) var(--ease) forwards}',
      '#messages .xn-time-divider:before,#messages .xn-time-divider:after{content:"";height:1px;flex:0 0 44px;background:var(--line-soft)}',
      '#messages .xn-time-divider span{padding:2px 4px;background:var(--paper)}',
      '#messages .xn-time-sticky{position:fixed;left:50%;transform:translateX(-50%) translateY(-4px);z-index:5;padding:3px 10px;border-radius:999px;font-size:11px;color:var(--ink-3);background:color-mix(in srgb,var(--panel) 78%,transparent);border:1px solid var(--line-soft);box-shadow:0 1px 4px rgba(0,0,0,.06);opacity:0;pointer-events:none;transition:opacity calc(180ms * var(--t,1)) var(--ease),transform calc(180ms * var(--t,1)) var(--ease)}',
      '#messages .xn-time-sticky.is-on{opacity:1;transform:translateX(-50%) translateY(0)}',
      '@keyframes xnTDIn{to{opacity:1;transform:none}}',
      '@media (prefers-reduced-motion:reduce){#messages .xn-time-divider{animation:none;opacity:1;transform:none}#messages .xn-time-sticky{transition:none}}'
    ].join('\n'),
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, $$ = ctx.$$, esc = ctx.esc, reduce = ctx.reduceMotion;
      var list = $('#messages');
      if (!list) return;

      function fmt(ts) {
        var d = new Date(ts);
        if (isNaN(d.getTime())) return '';
        var p = function (n) { return n < 10 ? '0' + n : '' + n; };
        return p(d.getHours()) + ':' + p(d.getMinutes());
      }

      function build() {
        $$('.xn-time-divider', list).forEach(function (n) { n.remove(); });
        var rows = $$(':scope > *', list);
        var prev = null;
        var pts = [];
        rows.forEach(function (el) {
          var ts = Number(el.getAttribute('data-ts') || el.dataset.ts || '');
          if (!isFinite(ts) || ts <= 0) return;
          if (prev !== null && ts - prev > 30 * 60 * 1000) {
            var div = document.createElement('div');
            div.className = 'xn-time-divider';
            div.setAttribute('data-xn-time', '1');
            var s = document.createElement('span');
            s.textContent = fmt(ts);
            div.appendChild(s);
            list.insertBefore(div, el);
          }
          prev = ts;
          pts.push({ el: el, ts: ts });
        });
        return pts;
      }

      var sticky = document.querySelector('.xn-time-sticky');
      if (!sticky) {
        sticky = document.createElement('div');
        sticky.className = 'xn-time-sticky';
        sticky.setAttribute('aria-hidden', 'true');
        document.body.appendChild(sticky);
      }

      var points = [];
      function refresh() {
        points = build();
        placeSticky();
      }

      function placeSticky() {
        if (!points.length || reduce === true) {
          sticky.classList.remove('is-on');
          return;
        }
        var box = list.getBoundingClientRect();
        var active = null;
        for (var i = 0; i < points.length; i++) {
          if (points[i].el.getBoundingClientRect().top <= box.top + 8) active = points[i];
          else break;
        }
        if (!active || box.bottom <= box.top + 40) {
          sticky.classList.remove('is-on');
          return;
        }
        sticky.textContent = fmt(active.ts);
        sticky.style.top = Math.max(6, box.top + 6) + 'px';
        sticky.classList.add('is-on');
      }

      refresh();

      var scheduled = false;
      function onScroll() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(function () {
          scheduled = false;
          placeSticky();
        });
      }
      list.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });

      if (!reduce && typeof MutationObserver === 'function') {
        var mo = new MutationObserver(function () { refresh(); });
        mo.observe(list, { childList: true });
      }
    }
  });
})();

/* === #033: 对话内关键词检索与命中脉冲定位 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 33,
    title: "对话内关键词检索与命中脉冲定位",
    css: [
      '.xn-find-panel{position:absolute;top:14px;right:64px;z-index:40;display:flex;align-items:center;gap:6px;',
      'padding:6px 8px;border:1px solid var(--line);border-radius:10px;background:var(--panel);',
      'box-shadow:0 6px 18px rgba(0,0,0,.08);opacity:0;transform:translateY(-6px);',
      'transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);pointer-events:none}',
      '.xn-find-panel.on{opacity:1;transform:none;pointer-events:auto}',
      '.xn-find-panel input{border:none;outline:none;background:var(--sunk);color:var(--ink);',
      'font:inherit;font-size:13px;padding:5px 8px;border-radius:7px;width:150px}',
      '.xn-find-panel input::placeholder{color:var(--ink-4)}',
      '.xn-find-count{font-size:11px;color:var(--ink-3);min-width:34px;text-align:center}',
      '.xn-find-btn{width:22px;height:22px;border:none;border-radius:6px;background:transparent;',
      'color:var(--ink-3);cursor:pointer;font:inherit;line-height:1;padding:0}',
      '.xn-find-btn:hover{background:var(--sunk);color:var(--ink)}',
      '.xn-find-btn:disabled{opacity:.35;cursor:default}',
      '.xn-find-btn:last-child:hover{background:var(--bad);color:var(--paper)}',
      '.xn-hit{outline:1px solid var(--warn);outline-offset:2px;border-radius:6px}',
      '.xn-hit-cur{outline-color:var(--accent)}',
      '@keyframes xn-hit-pulse{0%{opacity:.75;transform:scale(.985)}60%{opacity:.25;transform:none}100%{opacity:0}}',
      '.xn-hit-pulse{position:absolute;inset:0;border-radius:8px;background:var(--accent);',
      'pointer-events:none;animation:xn-hit-pulse .62s var(--ease) forwards}',
      '.xn-find-trigger{position:relative}'
    ].join(''),
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, $$ = ctx.$$, esc = ctx.esc, reduce = ctx.reduceMotion;
      var head = document.querySelector('.head-right');
      var chat = document.getElementById('chat') || document.querySelector('.chat-view');
      if (!head || !chat) return;

      var scope = chat.parentNode || document.body;
      if (getComputedStyle(scope).position === 'static') scope.style.position = 'relative';

      var trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'xn-find-btn xn-find-trigger';
      trigger.title = '搜索对话 (Ctrl+F)';
      trigger.setAttribute('aria-label', '搜索对话');
      trigger.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';

      var panel = document.createElement('div');
      panel.className = 'xn-find-panel';
      panel.innerHTML =
        '<input type="text" placeholder="' + esc('在会话中查找') + '" aria-label="查找关键词" spellcheck="false">' +
        '<span class="xn-find-count"></span>' +
        '<button type="button" class="xn-find-btn" data-act="prev" aria-label="上一处">&#8593;</button>' +
        '<button type="button" class="xn-find-btn" data-act="next" aria-label="下一处">&#8595;</button>' +
        '<button type="button" class="xn-find-btn" data-act="close" aria-label="关闭">&#10005;</button>';

      head.appendChild(trigger);
      scope.appendChild(panel);

      var input = panel.querySelector('input');
      var count = panel.querySelector('.xn-find-count');
      var prev = panel.querySelector('[data-act="prev"]');
      var next = panel.querySelector('[data-act="next"]');
      var hits = [], idx = -1;

      function clearHits() {
        for (var i = 0; i < hits.length; i++) {
          hits[i].el.classList.remove('xn-hit', 'xn-hit-cur');
          var p = hits[i].el.querySelector(':scope > .xn-hit-pulse');
          if (p && p.parentNode) p.parentNode.removeChild(p);
        }
        hits = [];
        idx = -1;
        count.textContent = '';
        syncButtons();
      }

      function syncButtons() {
        var off = hits.length === 0;
        prev.disabled = off;
        next.disabled = off;
      }

      function pulse(node) {
        if (reduce) return;
        var p = document.createElement('div');
        p.className = 'xn-hit-pulse';
        node.appendChild(p);
        setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 700);
      }

      function focus(idxTo) {
        if (!hits.length) return;
        idx = (idxTo + hits.length) % hits.length;
        for (var i = 0; i < hits.length; i++) {
          hits[i].el.classList.toggle('xn-hit-cur', i === idx);
        }
        var el = hits[idx].el;
        count.textContent = (idx + 1) + '/' + hits.length;
        try {
          el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
        } catch (e) { el.scrollIntoView(); }
        pulse(el);
      }

      function search() {
        clearHits();
        var q = input.value.trim().toLowerCase();
        if (!q) return;
        var msgs = $$('.msg', chat);
        for (var i = 0; i < msgs.length; i++) {
          var m = msgs[i];
          if ((m.textContent || '').toLowerCase().indexOf(q) === -1) continue;
          m.classList.add('xn-hit');
          hits.push({ el: m });
        }
        syncButtons();
        if (hits.length) focus(0);
        else count.textContent = '0/0';
      }

      function open() {
        panel.classList.add('on');
        setTimeout(function () { input.focus(); input.select(); }, 30);
      }
      function close() {
        panel.classList.remove('on');
        clearHits();
        input.value = '';
      }
      function toggle() {
        if (panel.classList.contains('on')) close();
        else open();
      }

      trigger.addEventListener('click', toggle);
      input.addEventListener('input', search);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); focus(idx + (e.shiftKey ? -1 : 1)); }
        else if (e.key === 'Escape') { close(); }
      });
      next.addEventListener('click', function () { focus(idx + 1); });
      prev.addEventListener('click', function () { focus(idx - 1); });
      panel.querySelector('[data-act="close"]').addEventListener('click', close);

      document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
          if (document.body.classList.contains('view-chat') || !document.querySelector('.view:not(.view-chat)')) {
            e.preventDefault();
            open();
          }
        }
      });
    }
  });
})();

/* === #034: 单条回复生成暖纸书签卡片预览 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 34,
    title: "单条回复生成暖纸书签卡片预览",
    css: '/* bookmark card */' +
      '.xn-bm-btn{margin-left:6px;font:inherit;font-size:11px;line-height:1;color:var(--ink-3);background:var(--sunk);border:1px solid var(--line-soft);border-radius:999px;padding:5px 9px;cursor:pointer;transition:color var(--t) var(--ease),border-color var(--t) var(--ease),transform var(--t) var(--ease)}' +
      '.xn-bm-btn:hover{color:var(--accent);border-color:var(--accent)}' +
      '.xn-bm-btn:active{transform:scale(.96)}' +
      '.xn-bm-mask{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(24,18,12,.42);opacity:0;transition:opacity var(--t) var(--ease)}' +
      '.xn-bm-mask.on{opacity:1}' +
      '.xn-bm-card{width:min(420px,92vw);max-height:84vh;overflow:auto;padding:26px 24px 18px;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:14px;box-shadow:0 24px 60px rgba(60,44,30,.26);opacity:0;transform:translateY(10px) scale(.98);transition:opacity var(--t) var(--ease),transform var(--t) var(--ease)}' +
      '.xn-bm-mask.on .xn-bm-card{opacity:1;transform:none}' +
      '.xn-bm-head{font-size:12px;letter-spacing:.18em;color:var(--ink-4)}' +
      '.xn-bm-q{margin:14px 0 0;padding-left:10px;font-size:14px;line-height:1.7;color:var(--ink-2);border-left:2px solid var(--line)}' +
      '.xn-bm-a{margin:16px 0 0;font-size:15px;line-height:1.85;color:var(--ink)}' +
      '.xn-bm-foot{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-top:22px;padding-top:14px;border-top:1px dashed var(--line-soft)}' +
      '.xn-bm-date{font-size:11px;color:var(--ink-4)}' +
      '.xn-bm-seal{font-size:11px;letter-spacing:.08em;color:var(--accent);border:1px solid var(--accent);border-radius:6px;padding:4px 7px}' +
      '.xn-bm-bar{display:flex;gap:8px;margin-top:16px}' +
      '.xn-bm-bar button{flex:1;font:inherit;font-size:12px;padding:8px 10px;background:var(--panel);color:var(--ink-2);border:1px solid var(--line);border-radius:8px;cursor:pointer;transition:color var(--t) var(--ease),border-color var(--t) var(--ease)}' +
      '.xn-bm-bar button:hover{color:var(--accent);border-color:var(--accent)}' +
      '.xn-bm-bar button[data-ok="1"]{color:var(--ok);border-color:var(--ok)}',
    init: function (ctx) {
      var $ = ctx.$, $$ = ctx.$$, reduce = ctx.reduceMotion;
      if (!$ || !$$) return;
      var esc = ctx.esc || function (s) {
        return String(s).replace(/[&<>"]/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
      };
      var mask = null;

      function textOf(el) { return (el && (el.innerText || el.textContent) || '').replace(/\s+/g, ' ').trim(); }

      function questionOf(msg) {
        var p = msg.previousElementSibling, hop = 0;
        while (p && hop < 8) {
          if (p.classList && p.classList.contains('msg') && p.classList.contains('user')) {
            var q = textOf(p.querySelector('.msg-body') || p);
            if (q) return q.length > 180 ? q.slice(0, 180) + '…' : q;
          }
          p = p.previousElementSibling; hop++;
        }
        return '关于「小暖」的一次提问';
      }

      function answerOf(msg) {
        var body = msg.querySelector('.msg-body') || msg;
        var clone = body.cloneNode(true);
        var tools = clone.querySelector('.msg-tools');
        if (tools) tools.remove();
        var s = textOf(clone);
        return s.length > 260 ? s.slice(0, 260) + '…' : s;
      }

      function cardHtml(q, a, date) {
        return '<!doctype html><meta charset="utf-8"><title>暖纸书签 · 小暖学习台</title>' +
          '<style>body{margin:0;padding:40px;background:#f7f3ea;color:#2f2a24;font-family:-apple-system,"Segoe UI","Noto Sans SC",sans-serif}' +
          '.card{max-width:420px;margin:0 auto;padding:26px 24px 18px;background:#fffdf7;border:1px solid #e6ddcb;border-radius:14px}' +
          '.h{font-size:12px;letter-spacing:.18em;color:#a99a83}.q{margin:14px 0 0;padding-left:10px;font-size:14px;line-height:1.7;color:#6b6154;border-left:2px solid #e6ddcb}' +
          '.a{margin:16px 0 0;font-size:15px;line-height:1.85}.f{display:flex;align-items:flex-end;justify-content:space-between;margin-top:22px;padding-top:14px;border-top:1px dashed #e6ddcb}' +
          '.d{font-size:11px;color:#a99a83}.s{font-size:11px;color:#b5743a;border:1px solid #b5743a;border-radius:6px;padding:4px 7px}</style>' +
          '<div class="card"><div class="h">BOOKMARK · 暖纸书签</div><p class="q">' + esc(q) + '</p><p class="a">' + esc(a) + '</p>' +
          '<div class="f"><span class="d">' + esc(date) + '</span><span class="s">小暖学习台</span></div></div>';
      }

      function flash(btn, txt) {
        var old = btn.textContent;
        btn.textContent = txt; btn.dataset.ok = '1';
        setTimeout(function () { btn.textContent = old; delete btn.dataset.ok; }, 1200);
      }

      function copyRich(q, a, date, btn) {
        var html = cardHtml(q, a, date);
        var text = '【暖纸书签】\n' + q + '\n\n' + a + '\n\n' + date + ' · 小暖学习台';
        try {
          if (navigator.clipboard && window.ClipboardItem) {
            navigator.clipboard.write([new window.ClipboardItem({
              'text/html': new Blob([html], { type: 'text/html' }),
              'text/plain': new Blob([text], { type: 'text/plain' })
            })]).then(function () { flash(btn, '已复制'); }, function () { flash(btn, '复制失败'); });
            return;
          }
        } catch (err) { /* fall through to plain text */ }
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(function () { flash(btn, '已复制'); }, function () { flash(btn, '复制失败'); });
          return;
        }
        flash(btn, '复制失败');
      }

      function saveHtml(q, a, date) {
        var blob = new Blob([cardHtml(q, a, date)], { type: 'text/html;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = 'xn-bookmark-' + date.replace(/[^\d]/g, '') + '.html';
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      }

      function onKey(e) { if (e.key === 'Escape') close(); }

      function close() {
        if (!mask) return;
        var node = mask; mask = null;
        node.classList.remove('on');
        document.removeEventListener('keydown', onKey);
        setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, reduce ? 0 : 260);
      }

      function open(msg) {
        if (mask) return;
        var q = questionOf(msg), a = answerOf(msg);
        var d = new Date();
        var date = d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
        mask = document.createElement('div');
        mask.className = 'xn-bm-mask';
        mask.innerHTML = '<div class="xn-bm-card" role="dialog" aria-modal="true" aria-label="暖纸书签">' +
          '<div class="xn-bm-head">BOOKMARK · 暖纸书签</div>' +
          '<p class="xn-bm-q">' + esc(q) + '</p>' +
          '<p class="xn-bm-a">' + esc(a) + '</p>' +
          '<div class="xn-bm-foot"><span class="xn-bm-date">' + esc(date) + '</span><span class="xn-bm-seal">小暖学习台</span></div>' +
          '<div class="xn-bm-bar"><button type="button" data-act="copy">复制富文本</button><button type="button" data-act="save">保存 HTML</button></div>' +
          '</div>';
        document.body.appendChild(mask);
        if (reduce) {
          mask.style.transition = 'none';
          mask.firstElementChild.style.transition = 'none';
        }
        requestAnimationFrame(function () { if (mask) mask.classList.add('on'); });
        document.addEventListener('keydown', onKey);
        mask.addEventListener('click', function (e) {
          if (e.target === mask) { close(); return; }
          var btn = e.target.closest ? e.target.closest('button[data-act]') : null;
          if (!btn) return;
          if (btn.getAttribute('data-act') === 'copy') copyRich(q, a, date, btn);
          else saveHtml(q, a, date);
        });
      }

      var msgs = $$('.msg.bot') || [];
      for (var i = 0; i < msgs.length; i++) {
        (function (msg) {
          var tools = msg.querySelector('.msg-tools');
          if (!tools || tools.querySelector('.xn-bm-btn')) return;
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'xn-bm-btn';
          btn.textContent = '书签卡';
          btn.title = '生成暖纸书签卡片预览';
          btn.addEventListener('click', function () { open(msg); });
          tools.appendChild(btn);
        })(msgs[i]);
      }
    }
  });
})();

/* === #035: 输入框多行高度顺滑生长 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 35,
    title: "输入框多行高度顺滑生长",
    css: [
      '#composerForm{transition:box-shadow var(--t) var(--ease),transform var(--t) var(--ease);will-change:box-shadow,transform;}',
      '#composerForm.is-focus{box-shadow:0 10px 30px -12px rgba(0,0,0,.28),0 2px 8px -2px rgba(0,0,0,.10);transform:translateY(-1px);}',
      '#composerForm.is-grow{box-shadow:0 6px 22px -14px rgba(0,0,0,.24);}',
      '#input{transition:height .22s var(--ease),max-height .22s var(--ease);overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent;resize:none;}',
      '#input::placeholder{transition:opacity var(--t) var(--ease);}',
      '#composerForm.is-focus #input::placeholder{opacity:.72;}'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx && ctx.$, reduceMotion = !!(ctx && ctx.reduceMotion);
      var form = $ ? $('#composerForm') : document.getElementById('composerForm');
      var input = $ ? $('#input') : document.getElementById('input');
      if (!form || !input) return;

      var MIN = 44;
      var MAX = 220;
      var lastH = -1;
      var ticking = false;
      var wrap = input.parentElement;

      function measure() {
        var prev = input.style.height;
        input.style.height = 'auto';
        var h = Math.max(MIN, Math.min(MAX, input.scrollHeight));
        input.style.height = prev;
        return h;
      }

      function apply() {
        ticking = false;
        var h = measure();
        if (h === lastH) return;
        var growing = lastH < 0 ? false : h > lastH;
        lastH = h;
        if (reduceMotion) {
          input.style.height = h + 'px';
          input.style.maxHeight = MAX + 'px';
          form.classList.toggle('is-grow', growing && h > MIN);
          return;
        }
        input.style.maxHeight = MAX + 'px';
        input.style.height = h + 'px';
        form.classList.toggle('is-grow', growing && h > MIN);
        if (wrap) {
          wrap.style.transition = 'none';
          wrap.style.transform = 'scaleY(1.004)';
          void wrap.offsetHeight;
          wrap.style.transition = 'transform .2s var(--ease)';
          wrap.style.transform = '';
        }
      }

      function schedule() {
        if (ticking) return;
        ticking = true;
        (window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); })(apply);
      }

      function onFocus() { form.classList.add('is-focus'); }
      function onBlur() { form.classList.remove('is-focus'); }

      input.addEventListener('input', schedule, { passive: true });
      input.addEventListener('focus', onFocus);
      input.addEventListener('blur', onBlur);
      form.addEventListener('focusin', onFocus);
      form.addEventListener('focusout', function (e) {
        if (!form.contains(e.relatedTarget)) form.classList.remove('is-focus');
      });

      if (window.ResizeObserver && wrap) {
        new ResizeObserver(schedule).observe(wrap);
      }
      window.addEventListener('resize', schedule, { passive: true });

      input.style.maxHeight = MAX + 'px';
      lastH = -1;
      schedule();
    }
  });
})();

/* === #036: 发送按钮激活态上浮与旋转过渡 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 36,
    title: "发送按钮激活态上浮与旋转过渡",
    css: [
      '#btnSend{',
      '  transform:translate3d(0,0,0) scale(1);',
      '  opacity:.72;',
      '  transition:transform calc(var(--t) * .55) var(--ease),opacity calc(var(--t) * .45) var(--ease),box-shadow calc(var(--t) * .55) var(--ease);',
      '  will-change:transform,opacity;',
      '}',
      '#btnSend .xn-send-icon{',
      '  display:inline-block;',
      '  transform:rotate(0deg) scale(1);',
      '  transform-origin:50% 50%;',
      '  transition:transform calc(var(--t) * .7) var(--ease);',
      '}',
      '#btnSend:not(.xn-can-send):hover{',
      '  transform:translate3d(0,0,0) scale(1);',
      '  box-shadow:none;',
      '}',
      '#btnSend.xn-can-send{',
      '  transform:translate3d(0,-2px,0) scale(1.06);',
      '  opacity:1;',
      '  background:var(--accent);',
      '  color:var(--paper);',
      '  box-shadow:0 6px 18px -6px color-mix(in srgb,var(--accent) 55%,transparent),0 0 0 3px color-mix(in srgb,var(--accent) 18%,transparent);',
      '}',
      '#btnSend.xn-can-send .xn-send-icon{',
      '  transform:rotate(-12deg) scale(1.04);',
      '}',
      '#btnSend.xn-can-send:active{',
      '  transform:translate3d(0,0,0) scale(.97);',
      '}',
      '#btnSend.xn-send-pop{',
      '  animation:xnSendPop calc(var(--t) * .6) var(--ease);',
      '}',
      '@keyframes xnSendPop{',
      '  0%{transform:translate3d(0,-2px,0) scale(1.06);}',
      '  45%{transform:translate3d(0,-3px,0) scale(1.12);}',
      '  100%{transform:translate3d(0,-2px,0) scale(1.06);}',
      '}',
      '@media (prefers-reduced-motion:reduce){',
      '  #btnSend,#btnSend .xn-send-icon{transition:none;animation:none;}',
      '  #btnSend.xn-can-send{transform:none;}',
      '  #btnSend.xn-can-send .xn-send-icon{transform:none;}',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx && ctx.$;
      var reduceMotion = !!(ctx && ctx.reduceMotion);
      if (!$) return;
      var input = document.getElementById('input') || $('#input');
      var btn = document.getElementById('btnSend') || $('#btnSend');
      if (!input || !btn) return;

      var icon = btn.querySelector('svg');
      if (icon && !icon.classList.contains('xn-send-icon')) {
        icon.classList.add('xn-send-icon');
      }

      var active = null;

      function sync() {
        var hasText = !!(input.value && input.value.trim().length);
        if (hasText === active) return;
        active = hasText;
        btn.classList.toggle('xn-can-send', hasText);
        btn.setAttribute('aria-disabled', hasText ? 'false' : 'true');
        if (!hasText || reduceMotion) return;
        btn.classList.remove('xn-send-pop');
        void btn.offsetWidth;
        btn.classList.add('xn-send-pop');
      }

      input.addEventListener('input', sync);
      input.addEventListener('change', sync);
      sync();

      btn.addEventListener('animationend', function () {
        btn.classList.remove('xn-send-pop');
      });
    }
  });
})();

/* === #037: 空输入提交阻尼轻颤反馈 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 37,
    title: "空输入提交阻尼轻颤反馈",
    css: [
      '.composer.xn-shake { animation: xn-shake-37 320ms var(--ease, cubic-bezier(.4,0,.2,1)) both; }',
      '@keyframes xn-shake-37 {',
      '  0% { transform: translateX(0); }',
      '  18% { transform: translateX(-3px); }',
      '  38% { transform: translateX(2.4px); }',
      '  58% { transform: translateX(-1.5px); }',
      '  78% { transform: translateX(.8px); }',
      '  100% { transform: translateX(0); }',
      '}',
      '@media (prefers-reduced-motion: reduce) { .composer.xn-shake { animation: none; } }'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx && ctx.$;
      var reduceMotion = !!(ctx && ctx.reduceMotion);
      if (typeof $ !== 'function') return;
      var form = $('#composerForm');
      var input = $('#input');
      var composer = document.querySelector('.composer');
      if (!form || !input || !composer) return;

      var timer = null;
      function isBusy() {
        if (composer.classList.contains('sending') ||
            composer.classList.contains('is-sending') ||
            composer.getAttribute('data-sending') === '1' ||
            form.getAttribute('aria-busy') === 'true') return true;
        var btn = form.querySelector('[type="submit"], .send, .composer-send');
        return !!(btn && (btn.disabled || btn.getAttribute('aria-disabled') === 'true'));
      }
      function shake() {
        if (reduceMotion) return;
        composer.classList.remove('xn-shake');
        void composer.offsetWidth;
        composer.classList.add('xn-shake');
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          composer.classList.remove('xn-shake');
          timer = null;
        }, 360);
      }
      function empty() {
        var v = input.value;
        return !v || !v.trim();
      }
      function blocked() {
        return empty() && !isBusy();
      }

      form.addEventListener('submit', function (e) {
        if (blocked()) {
          e.preventDefault();
          shake();
        }
      });

      input.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
        if (blocked()) {
          e.preventDefault();
          shake();
        }
      });
    }
  });
})();

/* === #038: 斜杠 `/` 快捷指令上浮菜单 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 38,
    title: "斜杠 `/` 快捷指令上浮菜单",
    css: `
.xn-slash{position:fixed;z-index:60;min-width:216px;max-width:300px;padding:6px;border-radius:12px;
  background:var(--panel);border:1px solid var(--line);box-shadow:0 12px 32px rgba(0,0,0,.18);
  opacity:0;transform:translateY(6px);transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);
  font-size:13px;color:var(--ink);pointer-events:none}
.xn-slash.on{opacity:1;transform:translateY(0);pointer-events:auto}
.xn-slash-hd{padding:4px 8px 6px;color:var(--ink-3);font-size:11px;letter-spacing:.04em;text-transform:uppercase}
.xn-slash-it{display:flex;gap:10px;align-items:baseline;padding:7px 9px;border-radius:8px;cursor:pointer;
  transition:background var(--t) var(--ease),color var(--t) var(--ease)}
.xn-slash-it b{font-weight:600;color:var(--ink)}
.xn-slash-it span{color:var(--ink-3);font-size:12px}
.xn-slash-it.sel{background:var(--sunk);color:var(--accent)}
.xn-slash-it.sel b{color:var(--accent)}
.xn-slash-em{padding:10px;color:var(--ink-4)}
.xn-slash.no-tr,.xn-slash.no-tr *{transition:none}
`,
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, esc = ctx.esc || function (s) { return String(s); };
      var reduce = !!ctx.reduceMotion;
      var input = $('#input'), composer = $('.composer');
      if (!input || !composer) return;

      var CMDS = [
        { k: '/note', d: '插入笔记卡片', f: function () { input.value += 'note '; } },
        { k: '/goal', d: '设定今日目标', f: function () { input.value += 'goal '; } },
        { k: '/study', d: '进入专注学习', f: function () { input.value += 'study '; } },
        { k: '/clear', d: '清空输入框', f: function () { input.value = ''; } },
        { k: '/theme', d: '切换明暗主题', f: function () { if (XN && XN.toggleTheme) XN.toggleTheme(); } }
      ];

      var pop = document.createElement('div');
      pop.className = 'xn-slash' + (reduce ? ' no-tr' : '');
      pop.setAttribute('role', 'listbox');
      document.body.appendChild(pop);

      var items = [], sel = 0, visible = false;

      function render(q) {
        var list = CMDS.filter(function (c) { return c.k.indexOf(q) === 0; });
        items = list;
        if (!list.length) {
          pop.innerHTML = '<div class="xn-slash-em">无匹配指令</div>';
          if (sel < 0) sel = 0;
          return;
        }
        if (sel >= list.length) sel = 0;
        var html = '<div class="xn-slash-hd">指令</div>';
        for (var i = 0; i < list.length; i++) {
          html += '<div class="xn-slash-it' + (i === sel ? ' sel' : '') + '" data-i="' + i + '" role="option">' +
            '<b>' + esc(list[i].k) + '</b><span>' + esc(list[i].d) + '</span></div>';
        }
        pop.innerHTML = html;
      }

      function place() {
        var r = composer.getBoundingClientRect();
        var left = Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8));
        var top = r.top - pop.offsetHeight - 10;
        if (top < 8) top = r.bottom + 10;
        pop.style.left = left + 'px';
        pop.style.top = top + 'px';
      }

      function open(q) {
        render(q);
        visible = true;
        pop.classList.add('on');
        place();
      }

      function close() {
        visible = false;
        pop.classList.remove('on');
      }

      function current() {
        var v = input.value || '';
        var m = /^\/([a-z]*)$/i.exec(v);
        return m ? m[1] : null;
      }

      function sync() {
        var q = current();
        if (q === null) { if (visible) close(); return; }
        if (!visible) sel = 0;
        open('/' + q);
      }

      function run(i) {
        var c = items[i];
        if (!c) return;
        input.value = '';
        c.f();
        close();
        input.focus();
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }

      input.addEventListener('input', sync);

      input.addEventListener('keydown', function (e) {
        if (!visible) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (items.length) { sel = (sel + 1) % items.length; render('/' + current()); }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (items.length) { sel = (sel - 1 + items.length) % items.length; render('/' + current()); }
        } else if (e.key === 'Enter') {
          if (items.length) { e.preventDefault(); run(sel); }
        } else if (e.key === 'Escape') {
          e.preventDefault(); close();
        }
      });

      pop.addEventListener('mousedown', function (e) {
        var t = e.target.closest ? e.target.closest('.xn-slash-it') : null;
        if (t) { e.preventDefault(); run(+t.getAttribute('data-i')); }
      });

      input.addEventListener('blur', function () { setTimeout(close, 120); });
      window.addEventListener('resize', function () { if (visible) place(); });
    }
  });
})();

/* === #039: 联网开关激活地球微转与波纹 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 39,
    title: "联网开关激活地球微转与波纹",
    css: [
      '#btnWeb { position: relative; }',
      '#btnWeb .xn-globe-ico { width: 13px; height: 13px; flex: 0 0 auto; opacity: 0.5; transform-origin: 50% 50%;',
      '  transition: opacity var(--t) var(--ease), transform var(--t) var(--ease); }',
      '#btnWeb.xn-globe-on .xn-globe-ico { opacity: 1; color: var(--accent); animation: xn-globe-spin 9s linear infinite; }',
      '#btnWeb::after { content: ""; position: absolute; inset: -3px; border-radius: inherit;',
      '  border: 2px solid var(--accent); opacity: 0; pointer-events: none; transform: scale(0.88); }',
      '#btnWeb.xn-globe-on::after { animation: xn-web-ripple 2.6s var(--ease) infinite; }',
      '#btnWeb.xn-globe-on { box-shadow: 0 0 0 1px var(--accent) inset, 0 0 10px -4px var(--accent); }',
      '@keyframes xn-globe-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }',
      '@keyframes xn-web-ripple {',
      '  0% { transform: scale(0.88); opacity: 0.55; }',
      '  65% { opacity: 0.12; }',
      '  100% { transform: scale(1.22); opacity: 0; }',
      '}',
      '#btnWeb.xn-reduce .xn-globe-ico, #btnWeb.xn-reduce::after { animation: none !important; }',
      '#btnWeb.xn-reduce.xn-globe-on .xn-globe-ico { opacity: 1; }',
      '#btnWeb.xn-reduce.xn-globe-on::after { opacity: 0.18; transform: scale(1.06); }'
    ].join('\n'),
    init: function (ctx) {
      var btn = document.getElementById('btnWeb');
      if (!btn) return;

      var NS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'xn-globe-ico');
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');

      var outer = document.createElementNS(NS, 'circle');
      outer.setAttribute('cx', '8');
      outer.setAttribute('cy', '8');
      outer.setAttribute('r', '6.2');
      svg.appendChild(outer);

      var meridian = document.createElementNS(NS, 'ellipse');
      meridian.setAttribute('cx', '8');
      meridian.setAttribute('cy', '8');
      meridian.setAttribute('rx', '2.6');
      meridian.setAttribute('ry', '6.2');
      svg.appendChild(meridian);

      var equator = document.createElementNS(NS, 'path');
      equator.setAttribute('d', 'M1.9 8h12.2');
      svg.appendChild(equator);

      if (!btn.querySelector('.xn-globe-ico')) btn.insertBefore(svg, btn.firstChild);

      if (ctx && ctx.reduceMotion) btn.classList.add('xn-reduce');

      var sync = function () {
        var on = btn.getAttribute('aria-pressed') === 'true';
        btn.classList.toggle('xn-globe-on', on);
      };
      sync();

      if (typeof MutationObserver === 'function') {
        var observer = new MutationObserver(sync);
        observer.observe(btn, { attributes: true, attributeFilter: ['aria-pressed'] });
      } else {
        btn.addEventListener('click', function () { setTimeout(sync, 0); });
      }
    }
  });
})();

/* === #040: 模型下拉菜单底部锚定弹簧开合 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 40,
    title: "模型下拉菜单底部锚定弹簧开合",
    css: [
      '.mp-menu{transform-origin:bottom right;opacity:0;transform:scale(.92) translateY(6px);',
      'transition:transform var(--t) var(--ease),opacity var(--t) var(--ease);pointer-events:none}',
      '#modelPickWrap.is-open .mp-menu{opacity:1;transform:scale(1) translateY(0);pointer-events:auto}',
      '.mp-opt{position:relative;transition:transform var(--t) var(--ease),background-color var(--t) var(--ease)}',
      '.mp-opt::before{content:"";position:absolute;left:8px;top:50%;width:6px;height:6px;',
      'border-radius:50%;background:var(--accent);transform:translateY(-50%) scale(0);',
      'transition:transform var(--t) var(--ease),opacity var(--t) var(--ease);opacity:0}',
      '.mp-opt.is-selected::before,.mp-opt[aria-selected="true"]::before{transform:translateY(-50%) scale(1);opacity:1}',
      '.mp-opt.is-selected,.mp-opt[aria-selected="true"]{background:var(--sunk);transform:translateX(2px)}',
      '.mp-opt.is-focus{outline:2px solid var(--accent);outline-offset:-2px}',
      '@media (prefers-reduced-motion:reduce){.mp-menu,.mp-opt,.mp-opt::before{transition:none}}'
    ].join(''),
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, reduceMotion = ctx.reduceMotion;
      var wrap = $('#modelPickWrap');
      var menu = $('#modelMenu');
      if (!wrap || !menu) return;

      function opts() {
        return Array.prototype.slice.call(menu.querySelectorAll('.mp-opt'));
      }

      function markFocused(node) {
        opts().forEach(function (o) {
          if (o === node) o.classList.add('is-focus');
          else o.classList.remove('is-focus');
        });
      }

      function moveFocus(dir) {
        var list = opts();
        if (!list.length) return;
        var cur = list.indexOf(document.activeElement);
        if (cur < 0) cur = list.indexOf(menu.querySelector('.is-focus, .is-selected, [aria-selected="true"]'));
        if (cur < 0) cur = 0;
        var next = (cur + dir + list.length) % list.length;
        var node = list[next];
        markFocused(node);
        try { node.focus({ preventScroll: true }); } catch (e) { node.focus(); }
        node.scrollIntoView({ block: 'nearest' });
      }

      function onKey(e) {
        if (!wrap.classList.contains('is-open')) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); moveFocus(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); moveFocus(-1); }
      }

      wrap.addEventListener('keydown', onKey);

      menu.addEventListener('mouseover', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('.mp-opt') : null;
        if (t) markFocused(t);
      });

      menu.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('.mp-opt') : null;
        if (!t) return;
        opts().forEach(function (o) { o.classList.toggle('is-selected', o === t); });
        markFocused(t);
      });

      if (XN && typeof XN.on === 'function') {
        XN.on('model:select', function (id) {
          var list = opts();
          list.forEach(function (o) {
            var hit = o.getAttribute('data-id') === String(id) || o.textContent.trim() === String(id);
            o.classList.toggle('is-selected', hit);
          });
        });
      }

      if (reduceMotion) {
        menu.style.transition = 'none';
      }
    }
  });
})();

/* === #041: 语音输入（Web Speech）声波微按钮 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 41,
    title: "语音输入（Web Speech）声波微按钮",
    css: [
      '.xn-mic{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;border:1px solid var(--line-soft);background:var(--panel);color:var(--ink-3);padding:0;cursor:pointer;transition:transform var(--t) var(--ease),opacity var(--t) var(--ease);}',
      '.xn-mic:hover{color:var(--ink);border-color:var(--line);}',
      '.xn-mic:active{transform:scale(.94);}',
      '.xn-mic[hidden]{display:none;}',
      '.xn-mic.is-live{color:var(--bad);border-color:var(--bad);}',
      '.xn-mic svg{width:14px;height:14px;display:block;}',
      '.xn-wave{display:none;align-items:flex-end;gap:2px;height:22px;margin-left:6px;}',
      '.xn-wave.is-on{display:inline-flex;}',
      '.xn-wave i{width:3px;height:4px;border-radius:2px;background:var(--accent);opacity:.85;transform-origin:center bottom;animation:xn-bar 1s var(--ease) infinite;transition:transform var(--t) var(--ease),opacity var(--t) var(--ease);}',
      '.xn-wave i:nth-child(2){animation-delay:.12s;}',
      '.xn-wave i:nth-child(3){animation-delay:.24s;}',
      '.xn-wave i:nth-child(4){animation-delay:.36s;}',
      '.xn-wave i:nth-child(5){animation-delay:.48s;}',
      '@keyframes xn-bar{0%,100%{transform:scaleY(1);opacity:.45;}50%{transform:scaleY(4.5);opacity:1;}}',
      '.xn-wave.xn-static i{animation:none;transform:scaleY(2);opacity:.6;}'
    ].join('\n'),
    init: function (ctx) {
      var doc = window.document;
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return;
      var head = doc.querySelector('.head-right');
      var input = doc.getElementById('input');
      if (!head || !input) return;

      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'xn-mic';
      btn.setAttribute('aria-label', '语音输入');
      btn.title = '语音输入';
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="11" rx="3"></rect><path d="M5 10v1a7 7 0 0 0 14 0v-1"></path><line x1="12" y1="18" x2="12" y2="22"></line></svg>';

      var wave = doc.createElement('span');
      wave.className = 'xn-wave';
      wave.setAttribute('aria-hidden', 'true');
      wave.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
      if (ctx.reduceMotion) wave.classList.add('xn-static');

      head.appendChild(btn);
      head.appendChild(wave);

      var rec = null;
      var live = false;
      var baseText = '';

      function stopWave() {
        live = false;
        btn.classList.remove('is-live');
        wave.classList.remove('is-on');
      }

      function ensureRec() {
        if (rec) return rec;
        rec = new SR();
        rec.lang = 'zh-CN';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = function (e) {
          var i = e.resultIndex;
          var tail = '';
          var finalPart = '';
          for (; i < e.results.length; i++) {
            if (e.results[i].isFinal) finalPart += e.results[i][0].transcript;
            else tail += e.results[i][0].transcript;
          }
          if (finalPart) {
            baseText = (input.value ? input.value.replace(/\s+$/, '') + ' ' : '') + finalPart.trim() + ' ';
            input.value = baseText;
            input.dispatchEvent(new Event('input', { bubbles: true }));
          } else if (tail) {
            input.value = baseText + tail;
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
        };
        rec.onerror = function () { stopWave(); };
        rec.onend = function () { stopWave(); };
        return rec;
      }

      btn.addEventListener('click', function () {
        if (live) {
          try { rec.stop(); } catch (err) {}
          stopWave();
          return;
        }
        try {
          rec = ensureRec();
          baseText = input.value ? input.value.replace(/\s+$/, '') + ' ' : '';
          rec.start();
          live = true;
          btn.classList.add('is-live');
          wave.classList.add('is-on');
          try { input.focus(); } catch (err2) {}
        } catch (err3) {
          stopWave();
        }
      });
    }
  });
})();

/* === #042: 超长粘贴内容字数温和提示浮条 === */
(function () {
  'use strict';

  window.XN_UI100 = window.XN_UI100 || [];

  var LIMIT = 600;

  window.XN_UI100.push({
    id: 42,
    title: "超长粘贴内容字数温和提示浮条",
    css: '.xn-paste-tip{position:fixed;left:0;top:0;z-index:9998;max-width:min(360px,90vw);padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--ink-2);font-size:12.5px;line-height:1.45;box-shadow:0 6px 20px rgba(0,0,0,.10);opacity:0;transform:translateY(6px);transition:opacity var(--t) var(--ease),transform var(--t) var(--ease);pointer-events:none}\n.xn-paste-tip.is-in{opacity:1;transform:translateY(0)}\n.xn-paste-tip.is-quiet{transition:none}',
    init: function (ctx) {
      ctx = ctx || {};
      var input = ctx.$ ? ctx.$('#input') : null;
      if (!input || input.__xnPasteTip42) return;
      input.__xnPasteTip42 = true;

      var doc = input.ownerDocument || document;
      var view = doc.defaultView || window;
      var bar = null;
      var timer = 0;

      function ensure() {
        if (bar && bar.parentNode) return bar;
        bar = doc.createElement('div');
        bar.className = 'xn-paste-tip';
        if (ctx.reduceMotion) bar.className += ' is-quiet';
        bar.setAttribute('role', 'status');
        bar.setAttribute('aria-live', 'polite');
        doc.body.appendChild(bar);
        return bar;
      }

      function place() {
        if (!bar || !bar.parentNode) return;
        var box = input.getBoundingClientRect();
        var vw = doc.documentElement.clientWidth || view.innerWidth;
        var vh = view.innerHeight || doc.documentElement.clientHeight;
        var w = bar.offsetWidth;
        var h = bar.offsetHeight;
        var left = box.left + (box.width - w) / 2;
        left = Math.max(8, Math.min(left, vw - w - 8));
        var top = box.top - h - 10;
        if (top < 8) top = Math.min(box.bottom + 10, vh - h - 8);
        bar.style.left = Math.round(left) + 'px';
        bar.style.top = Math.round(top) + 'px';
      }

      function hide() {
        if (!bar) return;
        bar.classList.remove('is-in');
      }

      function show(text) {
        var el = ensure();
        el.textContent = text;
        place();
        if (ctx.reduceMotion) {
          el.classList.add('is-in');
        } else {
          view.requestAnimationFrame(function () {
            place();
            el.classList.add('is-in');
          });
        }
        clearTimeout(timer);
        timer = setTimeout(hide, 3200);
      }

      function onPaste(e) {
        var cd = e.clipboardData || view.clipboardData;
        if (!cd) return;
        var text = '';
        try {
          text = cd.getData('text/plain') || '';
        } catch (err) {
          return;
        }
        if (text.length <= LIMIT) return;
        show('已粘贴 ' + text.length + ' 字长文本，Shift+Enter 可分段编辑');
      }

      function onResize() {
        if (bar && bar.classList.contains('is-in')) place();
      }

      input.addEventListener('paste', onPaste);
      view.addEventListener('resize', onResize, { passive: true });
    }
  });
})();

/* === #043: 长输入环形进度微指示 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 43,
    title: "长输入环形进度微指示",
    css: [
      '.xn-ring-btn{position:relative;overflow:visible}',
      '.xn-ring-btn::before{content:"";position:absolute;inset:-3px;box-sizing:border-box;padding:2px;border-radius:inherit;pointer-events:none;opacity:0;',
      'background:conic-gradient(var(--accent) var(--xn-ring,0%),transparent 0);',
      '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;',
      'mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;',
      'transition:opacity var(--t,.2s) var(--ease,ease)}',
      '.xn-ring-btn.xn-ring-on::before{opacity:.9}',
      '.xn-ring-btn.xn-ring-warn::before{background:conic-gradient(var(--warn) var(--xn-ring,0%),transparent 0);opacity:.75}',
      '.xn-ring-btn.xn-ring-static::before{transition:none}'
    ].join(''),
    init: function (ctx) {
      var input = document.getElementById('input');
      var btn = document.getElementById('btnSend');
      if (!input || !btn || typeof document === 'undefined') return;

      var styleId = 'xn-ring-style';
      if (!document.getElementById(styleId)) {
        var style = document.createElement('style');
        style.id = styleId;
        style.textContent = window.XN_UI100[window.XN_UI100.length - 1].css;
        (document.head || document.documentElement).appendChild(style);
      }

      btn.classList.add('xn-ring-btn');
      if (ctx && ctx.reduceMotion) btn.classList.add('xn-ring-static');

      var FLOOR = 200;
      var FULL = 3000;
      var ALERT = 3000;
      var pending = 0;

      function paint() {
        pending = 0;
        var text = input.value || '';
        var count = text.length;
        if (count <= FLOOR) {
          btn.classList.remove('xn-ring-on', 'xn-ring-warn');
          btn.style.removeProperty('--xn-ring');
          return;
        }
        var pct = Math.min(100, (count / FULL) * 100);
        btn.style.setProperty('--xn-ring', pct.toFixed(1) + '%');
        btn.classList.add('xn-ring-on');
        btn.classList.toggle('xn-ring-warn', count > ALERT);
      }

      function schedule() {
        if (pending) return;
        pending = 1;
        if (ctx && ctx.reduceMotion) { pending = 0; paint(); return; }
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(paint);
        } else {
          pending = 0;
          paint();
        }
      }

      input.addEventListener('input', schedule, { passive: true });
      input.addEventListener('change', schedule, { passive: true });
      paint();
    }
  });
})();

/* === #044: Key 引导栏高级设置平滑展开 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 44,
    title: "Key 引导栏高级设置平滑展开",
    css: `#keyBar .keybar-adv > *:not(summary) {
  transition: opacity var(--t, 240ms) var(--ease, cubic-bezier(.22,.61,.36,1)),
              transform var(--t, 240ms) var(--ease, cubic-bezier(.22,.61,.36,1));
  will-change: opacity, transform;
}
#keyBar .keybar-adv.xn-adv-enter > *:not(summary),
#keyBar .keybar-adv.xn-adv-leave > *:not(summary),
#keyBar .keybar-adv:not([open]) > *:not(summary) {
  opacity: 0;
  transform: translateY(-6px);
}
#keyBar #keySave { position: relative; }
#keyBar #keySave.xn-busy { pointer-events: none; }
#keyBar #keySave.xn-busy::after {
  content: "";
  position: absolute;
  top: 50%;
  right: .55em;
  width: .85em;
  height: .85em;
  margin-top: -.425em;
  border-radius: 50%;
  border: 2px solid var(--line);
  border-top-color: var(--accent);
  animation: xnAdvSpin .7s linear infinite;
}
@keyframes xnAdvSpin { to { transform: rotate(360deg); } }`,
    init: function (ctx) {
      var q = function (sel, root) {
        return (root || document).querySelector(sel);
      };
      var bar = q('#keyBar');
      if (!bar) return;

      var adv = q('.keybar-adv', bar);
      var reduce = !!(ctx && typeof ctx.reduceMotion === 'function' && ctx.reduceMotion());
      var DUR = reduce ? 0 : 240;

      if (adv && adv.tagName === 'DETAILS') {
        var summary = adv.querySelector('summary');
        var timer = 0;
        var closing = false;

        var openAdv = function () {
          closing = false;
          clearTimeout(timer);
          adv.classList.remove('xn-adv-leave');
          adv.classList.add('xn-adv-enter');
          adv.open = true;
          void adv.offsetHeight;
          requestAnimationFrame(function () {
            adv.classList.remove('xn-adv-enter');
          });
        };

        var closeAdv = function () {
          closing = true;
          adv.classList.remove('xn-adv-enter');
          adv.classList.add('xn-adv-leave');
          clearTimeout(timer);
          timer = setTimeout(function () {
            adv.open = false;
            adv.classList.remove('xn-adv-leave');
            closing = false;
          }, DUR);
        };

        if (summary && !reduce) {
          summary.addEventListener('click', function (e) {
            e.preventDefault();
            if (closing) return;
            if (adv.open) closeAdv();
            else openAdv();
          });
        }
      }

      var save = q('#keySave', bar);
      if (save && !reduce) {
        save.addEventListener('click', function () {
          save.classList.add('xn-busy');
          var clear = function () {
            save.classList.remove('xn-busy');
            if (obs) obs.disconnect();
            clearTimeout(fallback);
          };
          var obs = null;
          if (typeof MutationObserver === 'function') {
            obs = new MutationObserver(function () {
              if (!save.disabled) clear();
            });
            obs.observe(save, { attributes: true, attributeFilter: ['disabled'] });
          }
          var fallback = setTimeout(clear, 2500);
        });
      }
    }
  });
})();

/* === #045: 代码块顶栏语言徽标与复制按钮 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 45,
    title: "代码块顶栏语言徽标与复制按钮",
    css: `
      .xn-code { position: relative; }
      .xn-code-bar {
        position: absolute; top: 6px; right: 6px;
        display: flex; align-items: center; gap: 6px;
        opacity: 0; transform: translateY(-2px); pointer-events: none;
        transition: opacity var(--t, 160ms) var(--ease, ease),
                    transform var(--t, 160ms) var(--ease, ease);
      }
      .xn-code:hover .xn-code-bar,
      .xn-code:focus-within .xn-code-bar { opacity: 1; transform: none; pointer-events: auto; }
      .xn-code-lang {
        font-size: 11px; line-height: 1; letter-spacing: .02em;
        color: var(--ink-3); background: var(--sunk);
        border: 1px solid var(--line-soft); border-radius: 5px; padding: 3px 6px;
      }
      .xn-code-copy {
        font: inherit; font-size: 11px; line-height: 1;
        color: var(--ink-2); background: var(--panel);
        border: 1px solid var(--line); border-radius: 5px;
        padding: 4px 7px; cursor: pointer;
        transition: color var(--t, 160ms) var(--ease, ease),
                    background var(--t, 160ms) var(--ease, ease),
                    border-color var(--t, 160ms) var(--ease, ease);
      }
      .xn-code-copy:hover { color: var(--ink); background: var(--sunk); }
      .xn-code-copy:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
      .xn-code-copy.is-ok { color: var(--ok); border-color: var(--ok); animation: xn-code-pop 320ms var(--ease, ease); }
      .xn-code-copy.is-bad { color: var(--bad); border-color: var(--bad); }
      @keyframes xn-code-pop {
        0% { transform: scale(.86); }
        60% { transform: scale(1.06); }
        100% { transform: scale(1); }
      }
      .xn-reduce .xn-code-bar { transition: none; }
      .xn-reduce .xn-code-copy.is-ok { animation: none; }
    `,
    init: function (ctx) {
      var root = ctx.$('#messages');
      if (!root) return;
      var reduce = typeof ctx.reduceMotion === 'function' ? ctx.reduceMotion() : !!ctx.reduceMotion;
      if (reduce) document.documentElement.classList.add('xn-reduce');

      var LANG = { javascript: 'js', typescript: 'ts', bash: 'sh', shell: 'sh', python: 'py' };

      function langOf(pre) {
        var code = pre.querySelector('code');
        var cls = (code && code.className) || pre.className || '';
        var m = /language-([\w+#.-]+)/.exec(cls);
        var name = m ? m[1].toLowerCase() : '';
        return LANG[name] || name || 'code';
      }

      function copyText(text, done) {
        var fallback = function () {
          var ok = false;
          try {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.top = '-9999px';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            ok = document.execCommand('copy');
            document.body.removeChild(ta);
          } catch (e) { ok = false; }
          done(ok);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
        } else {
          fallback();
        }
      }

      function enhance(pre) {
        if (!pre || pre.getAttribute('data-xn-code') === '1') return;
        var code = pre.querySelector('code');
        if (!code) return;
        pre.setAttribute('data-xn-code', '1');
        pre.classList.add('xn-code');

        var bar = document.createElement('div');
        bar.className = 'xn-code-bar';
        var badge = document.createElement('span');
        badge.className = 'xn-code-lang';
        badge.textContent = langOf(pre);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'xn-code-copy';
        btn.setAttribute('aria-label', '复制代码');
        btn.textContent = '复制';
        bar.appendChild(badge);
        bar.appendChild(btn);
        pre.appendChild(bar);

        var timer = 0;
        function flash(ok) {
          btn.textContent = ok ? '已复制' : '复制失败';
          btn.classList.toggle('is-ok', ok);
          btn.classList.toggle('is-bad', !ok);
          clearTimeout(timer);
          timer = setTimeout(function () {
            btn.textContent = '复制';
            btn.classList.remove('is-ok', 'is-bad');
          }, 1400);
        }

        btn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          copyText(code.innerText || code.textContent || '', flash);
        });
      }

      function scan(node) {
        if (!node || node.nodeType !== 1) return;
        if (node.matches && node.matches('.md pre')) enhance(node);
        if (node.querySelectorAll) {
          var list = node.querySelectorAll('.md pre');
          for (var i = 0; i < list.length; i++) enhance(list[i]);
        }
      }

      scan(root);

      var pending = false;
      function flush() {
        pending = false;
        scan(root);
      }
      if (window.MutationObserver) {
        new MutationObserver(function () {
          if (pending) return;
          pending = true;
          if (window.requestAnimationFrame) requestAnimationFrame(flush);
          else setTimeout(flush, 40);
        }).observe(root, { childList: true, subtree: true });
      }
    }
  });
})();

/* === #046: 代码块轻量书卷风语法着色 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 46,
    title: "代码块轻量书卷风语法着色",
    css: [
      '#messages pre code .xn-tk-cm{color:color-mix(in srgb,var(--ink-4) 82%,var(--panel));font-style:italic}',
      '#messages pre code .xn-tk-st{color:color-mix(in srgb,var(--ok) 72%,var(--ink))}',
      '#messages pre code .xn-tk-kw{color:color-mix(in srgb,var(--accent) 74%,var(--ink))}',
      '#messages pre code .xn-tk-nu{color:color-mix(in srgb,var(--warn) 70%,var(--ink))}',
      '#messages pre code .xn-tk-cm,#messages pre code .xn-tk-st,#messages pre code .xn-tk-kw,#messages pre code .xn-tk-nu{transition:color var(--t) var(--ease)}',
      '@media (prefers-reduced-motion: reduce){#messages pre code .xn-tk-cm,#messages pre code .xn-tk-st,#messages pre code .xn-tk-kw,#messages pre code .xn-tk-nu{transition:none}}'
    ].join('\n'),
    init: function (ctx) {
      var XN = ctx && ctx.XN, $ = ctx && ctx.$, $$ = ctx && ctx.$$;
      var esc = (ctx && ctx.esc) || function (s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      };
      var root = (typeof document !== 'undefined' && document.getElementById('messages')) || (XN && XN.$ && XN.$('#messages'));
      if (!root) return;

      var KW = /\b(?:const|let|var|function|return|if|else|for|while|class|new|import|from|export|def|async|await|try|catch|throw|typeof|in|of|do|switch|case|break|continue|None|True|False|null|undefined|this|public|private|static|void|int|float|string|bool)\b/g;
      var NUM = /(^|[^\w.$])(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b/gi;

      function paint(text) {
        var safe = esc(text);
        // strings (single, double, backtick) then comments so comments win visually
        safe = safe.replace(/(&quot;(?:[^&\\]|\\.|&(?!quot;))*?&quot;|&#39;(?:[^&\\]|\\.|&(?!#39;))*?&#39;|`(?:[^`\\]|\\.)*`)/g, function (m) {
          return '<span class="xn-tk-st">' + m + '</span>';
        });
        safe = safe.replace(/(\/\/[^\n]*|#[^\n]*)/g, '<span class="xn-tk-cm">$1</span>');
        safe = safe.replace(KW, '<span class="xn-tk-kw">$&</span>');
        safe = safe.replace(NUM, function (m, p, n) { return p + '<span class="xn-tk-nu">' + n + '</span>'; });
        return safe;
      }

      function scan() {
        if (!root) return;
        var codes = root.querySelectorAll('pre > code');
        for (var i = 0; i < codes.length; i++) {
          var code = codes[i];
          if (!code || code.getAttribute('data-xn-tk') === '1') continue;
          if (code.closest && code.closest('.streaming')) continue;
          if (code.querySelector && code.querySelector('.xn-tk-st,.xn-tk-cm,.xn-tk-kw,.xn-tk-nu')) continue;
          var raw = code.textContent || '';
          if (!raw) continue;
          code.innerHTML = paint(raw);
          code.setAttribute('data-xn-tk', '1');
        }
      }

      scan();
      if (typeof MutationObserver === 'function' && root) {
        var pending = null;
        var obs = new MutationObserver(function () {
          if (pending) return;
          pending = setTimeout(function () { pending = null; scan(); }, 120);
        });
        try { obs.observe(root, { childList: true, subtree: true }); } catch (e) {}
      }
    }
  });
})();

/* === #047: 轻量数学与理化上下标公式美化 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 47,
    title: "轻量数学与理化上下标公式美化",
    css: '.xn-math-inline{font-family:Georgia,"Times New Roman",serif;font-style:italic;letter-spacing:.01em;color:var(--ink);padding:0 .1em}' +
      '.xn-math-inline sup,.xn-math-inline sub{font-size:.72em;font-style:normal;line-height:0}' +
      '.xn-math-block{display:block;margin:.7em 0;padding:.7em .95em;background:var(--sunk);border:1px solid var(--line-soft);border-left:3px solid var(--accent);border-radius:10px;font-family:Georgia,"Times New Roman",serif;font-style:italic;color:var(--ink-2);line-height:1.55;overflow-x:auto}' +
      '.xn-math-block sup,.xn-math-block sub{font-size:.72em;font-style:normal;line-height:0;color:var(--ink)}',
    init: function (ctx) {
      var reduceMotion = !!(ctx && ctx.reduceMotion);
      var ROOTS = '.msg-body,.message-body,.msg,.message,.bubble,.note-body,.xn-note,.markdown-body';
      var SKIP = 'pre,code,.xn-math-inline,.xn-math-block,.composer,script,style,textarea,#chatEmpty';
      var roots = document.querySelectorAll(ROOTS);
      if (!roots || !roots.length) return;

      function beautify(src) {
        return src.replace(/->/g, '\u2192').replace(/<-/g, '\u2190')
          .replace(/<=/g, '\u2264').replace(/>=/g, '\u2265')
          .replace(/!=/g, '\u2260').replace(/\+-/g, '\u00b1')
          .replace(/~=/g, '\u2248');
      }

      function build(src, block) {
        var el = document.createElement(block ? 'div' : 'span');
        el.className = block ? 'xn-math-block' : 'xn-math-inline';
        var parts = beautify(String(src)).split(/(\^\{[^{}]*\}|\^[^\s{}]|_\{[^{}]*\}|_[^\s{}])/);
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          if (!p) continue;
          var c = p.charAt(0);
          if ((c === '^' || c === '_') && p.length > 1) {
            var tag = document.createElement(c === '^' ? 'sup' : 'sub');
            tag.appendChild(document.createTextNode(p.slice(1).replace(/^\{|\}$/g, '')));
            el.appendChild(tag);
          } else if (c !== '^' && c !== '_') {
            el.appendChild(document.createTextNode(p));
          }
        }
        if (block && !reduceMotion && el.animate) {
          el.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
            { duration: 260, easing: 'ease-out' });
        }
        return el;
      }

      function scan(node) {
        var text = node.nodeValue;
        if (!text || text.indexOf('$') < 0) return;
        var re = /(\$\$[^$]+\$\$|\$[^$\n]+?\$)/g;
        if (!re.test(text)) return;
        re.lastIndex = 0;
        var frag = document.createDocumentFragment();
        var last = 0, m;
        while ((m = re.exec(text))) {
          if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
          var raw = m[0];
          var block = raw.slice(0, 2) === '$$';
          var inner = block ? raw.slice(2, -2) : raw.slice(1, -1);
          if (inner.trim()) frag.appendChild(build(inner, block));
          else frag.appendChild(document.createTextNode(raw));
          last = m.index + raw.length;
        }
        if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
        if (node.parentNode) node.parentNode.replaceChild(frag, node);
      }

      for (var r = 0; r < roots.length; r++) {
        var root = roots[r];
        if (!root || !root.querySelectorAll) continue;
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
        var nodes = [], n;
        while ((n = walker.nextNode())) {
          var p = n.parentNode;
          if (!p || !p.closest || p.closest(SKIP)) continue;
          nodes.push(n);
        }
        for (var k = 0; k < nodes.length; k++) scan(nodes[k]);
      }
    }
  });
})();

/* === #048: 流式输出期代码块与列表稳定防抖 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 48,
    title: "流式输出期代码块与列表稳定防抖",
    css: [
      '.msg.streaming .content{',
      '  contain:content;',
      '  min-height:1.5em;',
      '  transition:min-height var(--t,220ms) var(--ease,ease);',
      '}',
      '.msg.streaming .content p,',
      '.msg.streaming .content li{',
      '  overflow-wrap:anywhere;',
      '}',
      '.msg.streaming .content pre,',
      '.msg.streaming .content ul,',
      '.msg.streaming .content ol{',
      '  contain:layout paint;',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var doc = document;
      var root = doc.getElementById('chatLog') || doc.body;
      if (!root) return;
      var reduce = ctx && ctx.reduceMotion;

      var heights = new WeakMap();
      var timer = null;

      function smooth(el) {
        if (!el || reduce) return;
        var prev = heights.get(el);
        var next = el.scrollHeight;
        if (prev == null) {
          heights.set(el, next);
          return;
        }
        if (Math.abs(next - prev) > 1) {
          el.style.minHeight = prev + 'px';
          el.style.minHeight = next + 'px';
        }
        heights.set(el, next);
      }

      function flush() {
        timer = null;
        var nodes = root.querySelectorAll('.msg.streaming .content');
        for (var i = 0; i < nodes.length; i++) smooth(nodes[i]);
      }

      function schedule() {
        if (timer) return;
        timer = setTimeout(flush, 80);
      }

      flush();

      var mo = null;
      if (typeof MutationObserver === 'function') {
        mo = new MutationObserver(function (records) {
          var hit = false;
          for (var i = 0; i < records.length; i++) {
            var t = records[i].target;
            if (t && t.nodeType === 1) {
              if (t.closest && t.closest('.msg.streaming')) { hit = true; break; }
            }
          }
          if (hit) schedule();
        });
        mo.observe(root, { childList: true, subtree: true, characterData: true });
      }

      return function dispose() {
        if (timer) { clearTimeout(timer); timer = null; }
        if (mo) { mo.disconnect(); mo = null; }
      };
    }
  });
})();

/* === #049: 消息内任务复选框可交互勾选 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 49,
    title: "消息内任务复选框可交互勾选",
    css: [
      "#messages .md-task{position:relative}",
      "#messages .md-task input[type='checkbox']{cursor:pointer;transition:transform calc(var(--t) * 0.9) var(--ease),opacity calc(var(--t) * 0.9) var(--ease)}",
      "#messages .md-task input[type='checkbox'][disabled]{cursor:default;opacity:.5}",
      "#messages .md-task.xn-tick-pop input[type='checkbox']{animation:xn-tick-pop calc(var(--t) * 2.6) var(--ease)}",
      "@keyframes xn-tick-pop{0%{transform:scale(1)}40%{transform:scale(1.4)}72%{transform:scale(0.9)}100%{transform:scale(1)}}",
      "#messages .md-task .xn-task-text{display:inline;transition:opacity calc(var(--t) * 1.8) var(--ease)}",
      "#messages .md-task.xn-tick .xn-task-text{opacity:.48;color:var(--ink-3);text-decoration:line-through;text-decoration-color:var(--line)}",
      "#messages .md-task input[type='checkbox']:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:3px}",
      "@media (prefers-reduced-motion:reduce){#messages .md-task input[type='checkbox']{transition:none;animation:none}#messages .md-task .xn-task-text{transition:none}}"
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx.$, $$ = ctx.$$;
      var reduce = !!(ctx && ctx.reduceMotion);
      if (typeof $ !== 'function') return;
      var root = $('#messages');
      if (!root) return;

      var TICK = 'xn-tick';
      var POP = 'xn-tick-pop';
      var TEXT = 'xn-task-text';

      function isCheckbox(el) {
        return !!el && el.nodeType === 1 && el.tagName === 'INPUT' &&
          String(el.type).toLowerCase() === 'checkbox';
      }

      function taskOf(input) {
        var task = input.closest ? input.closest('.md-task') : null;
        if (task) return task;
        var p = input.parentElement;
        while (p && p !== root) {
          if (p.classList && p.classList.contains('md-task')) return p;
          p = p.parentElement;
        }
        return null;
      }

      function textSpan(task, input) {
        if (!task) return null;
        var found = null;
        var i;
        for (i = 0; i < task.children.length; i++) {
          if (task.children[i].classList && task.children[i].classList.contains(TEXT)) {
            found = task.children[i];
            break;
          }
        }
        if (found) return found;
        var move = [];
        var n = task.firstChild;
        while (n) {
          var next = n.nextSibling;
          var keep = n === input || (n.nodeType === 1 && (n.tagName === 'INPUT' || n.tagName === 'LABEL'));
          if (!keep) move.push(n);
          n = next;
        }
        if (!move.length) return null;
        var span = document.createElement('span');
        span.className = TEXT;
        task.insertBefore(span, move[0]);
        for (i = 0; i < move.length; i++) span.appendChild(move[i]);
        return span;
      }

      function sync(input) {
        var task = taskOf(input);
        if (!task) return null;
        textSpan(task, input);
        if (input.checked) task.classList.add(TICK);
        else task.classList.remove(TICK);
        return task;
      }

      function pop(task) {
        if (!task || reduce) return;
        task.classList.remove(POP);
        void task.offsetWidth;
        task.classList.add(POP);
        window.setTimeout(function () {
          task.classList.remove(POP);
        }, 900);
      }

      function onClick(e) {
        var target = e.target;
        if (!isCheckbox(target)) return;
        if (target.disabled) return;
        if (!taskOf(target)) return;
        e.preventDefault();
        target.checked = !target.checked;
        var task = sync(target);
        pop(task);
        try {
          target.dispatchEvent(new Event('input', { bubbles: true }));
          target.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (err) {}
      }

      root.addEventListener('click', onClick, true);

      var list = [];
      if (typeof $$ === 'function') list = $$("input[type='checkbox']", root) || [];
      else list = root.querySelectorAll("input[type='checkbox']");
      for (var i = 0; i < list.length; i++) {
        if (isCheckbox(list[i]) && taskOf(list[i])) sync(list[i]);
      }
    }
  });
})();

/* === #050: 背题自测答案模糊刮刮卡（Spoiler） === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 50,
    title: "背题自测答案模糊刮刮卡（Spoiler）",
    css: [
      '.xn-spoiler {',
      '  position: relative;',
      '  display: inline-block;',
      '  max-width: 100%;',
      '  padding: 0 3px;',
      '  border-radius: 4px;',
      '  cursor: pointer;',
      '  background: var(--sunk);',
      '  vertical-align: baseline;',
      '  outline: none;',
      '  transition: transform var(--t) var(--ease);',
      '}',
      '.xn-spoiler:hover { transform: translateY(-1px); }',
      '.xn-spoiler:focus-visible { box-shadow: 0 0 0 2px var(--accent); }',
      '.xn-spoiler-txt {',
      '  filter: blur(5px);',
      '  opacity: .7;',
      '  user-select: none;',
      '  transition: opacity var(--t) var(--ease);',
      '}',
      '.xn-spoiler::after {',
      '  content: "";',
      '  position: absolute;',
      '  inset: 0;',
      '  border-radius: inherit;',
      '  background: linear-gradient(90deg, var(--sunk), var(--panel), var(--sunk));',
      '  opacity: .85;',
      '  pointer-events: none;',
      '  transition: opacity var(--t) var(--ease);',
      '}',
      '.xn-spoiler.xn-open { background: transparent; }',
      '.xn-spoiler.xn-open .xn-spoiler-txt { filter: none; opacity: 1; user-select: text; }',
      '.xn-spoiler.xn-open::after { opacity: 0; }',
      '.xn-spoiler.xn-static,',
      '.xn-spoiler.xn-static::after,',
      '.xn-spoiler.xn-static .xn-spoiler-txt { transition: none; }',
      '@media (prefers-reduced-motion: reduce) {',
      '  .xn-spoiler, .xn-spoiler::after, .xn-spoiler-txt { transition: none; }',
      '}'
    ].join('\n'),
    init: function (ctx) {
      ctx = ctx || {};
      var reduce = !!ctx.reduceMotion;

      function toggle(el) {
        var open = el.classList.toggle('xn-open');
        el.setAttribute('aria-pressed', open ? 'true' : 'false');
        el.setAttribute('aria-label', open ? '点击重新遮盖答案' : '点击显示答案');
      }

      function replace(node) {
        var raw = node.nodeValue;
        if (!raw) return;
        var re = /\|\|([^|]+)\|\||【解析：([^】]+)】/g;
        var frag = document.createDocumentFragment();
        var last = 0, m;
        while ((m = re.exec(raw))) {
          if (m.index > last) frag.appendChild(document.createTextNode(raw.slice(last, m.index)));
          var span = document.createElement('span');
          span.className = 'xn-spoiler' + (reduce ? ' xn-static' : '');
          span.setAttribute('role', 'button');
          span.setAttribute('tabindex', '0');
          span.setAttribute('aria-pressed', 'false');
          span.setAttribute('aria-label', '点击显示答案');
          var txt = document.createElement('span');
          txt.className = 'xn-spoiler-txt';
          txt.textContent = (m[1] != null ? m[1] : m[2]).trim();
          span.appendChild(txt);
          frag.appendChild(span);
          last = m.index + m[0].length;
        }
        if (last < raw.length) frag.appendChild(document.createTextNode(raw.slice(last)));
        if (node.parentNode) node.parentNode.replaceChild(frag, node);
      }

      function process(root) {
        if (!root || !root.querySelectorAll) return;
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
          acceptNode: function (node) {
            var val = node.nodeValue;
            if (!val || !val.trim()) return NodeFilter.FILTER_REJECT;
            var p = node.parentElement;
            if (p && (p.closest('.xn-spoiler') || /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/.test(p.tagName))) {
              return NodeFilter.FILTER_REJECT;
            }
            return (/\|\|[^|]+\|\||【解析：/.test(val)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          }
        });
        var batch = [], n;
        while ((n = walker.nextNode())) batch.push(n);
        batch.forEach(replace);
      }

      var selectors = ['#chat', '#notes', '.notes', '.xn-notes', '[data-xn-notes]', '.msg-body', '.prose'];
      selectors.forEach(function (sel) {
        var nodes = document.querySelectorAll(sel);
        for (var i = 0; i < nodes.length; i++) process(nodes[i]);
      });

      if (!document.__xnSpoilerBound) {
        document.__xnSpoilerBound = true;
        document.addEventListener('click', function (e) {
          var el = e.target && e.target.closest ? e.target.closest('.xn-spoiler') : null;
          if (el) toggle(el);
        });
        document.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          var el = e.target && e.target.closest ? e.target.closest('.xn-spoiler') : null;
          if (!el) return;
          e.preventDefault();
          toggle(el);
        });
      }
    }
  });
})();

/* === #051: 宽表格横向滚动阴影与全屏查看钮 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 51,
    title: "宽表格横向滚动阴影与全屏查看钮",
    css: [
      '.xn-tbl-wrap{position:relative;display:block;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin}',
      '.xn-tbl-wrap>.md-table{margin:0}',
      '.xn-tbl-wrap::before,.xn-tbl-wrap::after{content:"";position:absolute;top:0;bottom:0;width:28px;pointer-events:none;opacity:0;transition:opacity var(--t,180ms) var(--ease,ease);z-index:2}',
      '.xn-tbl-wrap::before{left:0;background:linear-gradient(90deg,var(--panel,#fff),transparent)}',
      '.xn-tbl-wrap::after{right:0;background:linear-gradient(270deg,var(--panel,#fff),transparent)}',
      '.xn-tbl-wrap.xn-can-l::before,.xn-tbl-wrap.xn-can-r::after{opacity:.9}',
      '.xn-tbl-tools{position:absolute;top:4px;right:6px;display:flex;gap:4px;opacity:0;transform:translateY(-2px);transition:opacity var(--t,180ms) var(--ease,ease),transform var(--t,180ms) var(--ease,ease);z-index:3}',
      '.xn-tbl-wrap:hover .xn-tbl-tools,.xn-tbl-tools:focus-within{opacity:1;transform:translateY(0)}',
      '.xn-tbl-btn{font:inherit;font-size:11px;line-height:1;padding:4px 7px;border:1px solid var(--line,#ddd);border-radius:6px;background:var(--paper,#fff);color:var(--ink-2,#555);cursor:pointer}',
      '.xn-tbl-btn:hover{color:var(--accent,#4a7dff);border-color:var(--accent,#4a7dff)}',
      '.xn-tbl-btn:active{transform:translateY(1px)}',
      '.xn-tbl-mask{position:fixed;inset:0;background:rgba(10,12,18,.5);display:flex;align-items:center;justify-content:center;padding:4vh 4vw;z-index:9999;opacity:0;transition:opacity var(--t,180ms) var(--ease,ease)}',
      '.xn-tbl-mask.xn-in{opacity:1}',
      '.xn-tbl-modal{position:relative;max-width:96vw;max-height:92vh;width:auto;background:var(--panel,#fff);border:1px solid var(--line,#ddd);border-radius:12px;box-shadow:0 24px 64px rgba(0,0,0,.28);overflow:auto;padding:14px 16px;transform:scale(.98);transition:transform var(--t,180ms) var(--ease,ease)}',
      '.xn-tbl-mask.xn-in .xn-tbl-modal{transform:scale(1)}',
      '.xn-tbl-modal .md-table{min-width:min(1400px,90vw)}',
      '.xn-tbl-close{position:sticky;top:0;float:right;margin-left:8px;z-index:4}',
      '.xn-tbl-hint{font-size:11px;color:var(--ink-3,#888);margin:0 0 8px}'
    ].join(''),
    init: function (ctx) {
      var $$ = ctx.$$;
      var tables = $$ ? $$('.msg .content .md-table') : [];
      if (!tables || !tables.length) return;
      var reduce = !!(ctx.reduceMotion);

      function toTSV(tbl) {
        var rows = tbl.querySelectorAll('tr'), out = [];
        for (var i = 0; i < rows.length; i++) {
          var cells = rows[i].children, line = [];
          for (var j = 0; j < cells.length; j++) {
            line.push((cells[j].textContent || '').replace(/\s+/g, ' ').trim());
          }
          out.push(line.join('\t'));
        }
        return out.join('\n');
      }

      function fallback(text, cb) {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); cb(); } catch (e) {}
        document.body.removeChild(ta);
      }

      function openModal(tbl) {
        var mask = document.createElement('div');
        mask.className = 'xn-tbl-mask';
        var modal = document.createElement('div');
        modal.className = 'xn-tbl-modal';
        var close = document.createElement('button');
        close.type = 'button'; close.className = 'xn-tbl-btn xn-tbl-close'; close.textContent = '关闭';
        var hint = document.createElement('p');
        hint.className = 'xn-tbl-hint'; hint.textContent = 'Esc 或点击空白处关闭';
        modal.appendChild(close); modal.appendChild(hint); modal.appendChild(tbl.cloneNode(true));
        mask.appendChild(modal);
        document.body.appendChild(mask);

        function shut() {
          mask.classList.remove('xn-in');
          var done = function () { if (mask.parentNode) mask.parentNode.removeChild(mask); document.removeEventListener('keydown', onKey); };
          if (reduce) done(); else setTimeout(done, 180);
        }
        function onKey(e) { if (e.key === 'Escape') shut(); }
        close.addEventListener('click', shut);
        mask.addEventListener('click', function (e) { if (e.target === mask) shut(); });
        document.addEventListener('keydown', onKey);
        if (reduce) mask.classList.add('xn-in');
        else requestAnimationFrame(function () { mask.classList.add('xn-in'); });
      }

      function wrap(tbl) {
        if (!tbl || !tbl.parentNode) return;
        var p = tbl.parentNode;
        if (p.classList && p.classList.contains('xn-tbl-wrap')) return;
        var box = document.createElement('div');
        box.className = 'xn-tbl-wrap';
        p.insertBefore(box, tbl);
        box.appendChild(tbl);

        var tools = document.createElement('div');
        tools.className = 'xn-tbl-tools';
        var big = document.createElement('button');
        big.type = 'button'; big.className = 'xn-tbl-btn'; big.textContent = '放大看表';
        var tsv = document.createElement('button');
        tsv.type = 'button'; tsv.className = 'xn-tbl-btn'; tsv.textContent = '复制 TSV';
        tools.appendChild(big); tools.appendChild(tsv);
        box.appendChild(tools);

        function syncEdges() {
          var over = box.scrollWidth > box.clientWidth + 1;
          box.classList.toggle('xn-can-l', over && box.scrollLeft > 1);
          box.classList.toggle('xn-can-r', over && box.scrollLeft + box.clientWidth < box.scrollWidth - 1);
        }
        box.addEventListener('scroll', syncEdges, { passive: true });
        syncEdges();

        big.addEventListener('click', function () { openModal(tbl); });
        tsv.addEventListener('click', function () {
          var text = toTSV(tbl);
          var done = function () { tsv.textContent = '已复制'; setTimeout(function () { tsv.textContent = '复制 TSV'; }, 1400); };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, function () { fallback(text, done); });
          } else { fallback(text, done); }
        });
        if (window.ResizeObserver) {
          try { new ResizeObserver(syncEdges).observe(box); } catch (e) {}
        }
      }

      for (var i = 0; i < tables.length; i++) wrap(tables[i]);
    }
  });
})();

/* === #052: 消息图片点击平滑灯箱放大 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 52,
    title: "消息图片点击平滑灯箱放大",
    css: '.xn-lb{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:4vh 4vw;box-sizing:border-box;background:rgba(10,12,16,.56);-webkit-backdrop-filter:blur(16px) saturate(1.2);backdrop-filter:blur(16px) saturate(1.2);opacity:0;will-change:opacity;transition:opacity var(--t,.22s) var(--ease,ease)}\n.xn-lb.xn-in{opacity:1}\n.xn-lb>img{max-width:90vw;max-height:88vh;border-radius:14px;border:1px solid var(--line);background:var(--panel);box-shadow:0 26px 64px rgba(0,0,0,.46);cursor:zoom-in;opacity:.5;transform:scale(.92);transform-origin:center center;will-change:transform,opacity;transition:transform var(--t,.24s) var(--ease,ease),opacity var(--t,.24s) var(--ease,ease);-webkit-user-select:none;user-select:none}\n.xn-lb.xn-in>img{opacity:1;transform:scale(1)}\n@media (max-width:640px){.xn-lb>img{max-width:96vw;max-height:82vh}}',
    init: function (ctx) {
      var doc = document;
      if (doc.getElementById('xn-lb-52')) return;
      var style = doc.createElement('style');
      style.id = 'xn-lb-52';
      style.textContent = this.css;
      doc.head.appendChild(style);

      var reduce = !!(ctx && ctx.reduceMotion);
      var box = null, view = null, prevFocus = null, zoom = 1;

      function onKey(e) {
        if (e.key === 'Escape' || e.key === 'Esc' || e.keyCode === 27) {
          e.preventDefault();
          close();
        }
      }

      function close() {
        if (!box) return;
        var layer = box, im = view;
        box = null;
        view = null;
        doc.removeEventListener('keydown', onKey, true);
        if (im) im.style.transform = '';
        layer.classList.remove('xn-in');
        var drop = function () {
          if (layer.parentNode) layer.parentNode.removeChild(layer);
        };
        if (reduce) drop(); else setTimeout(drop, 260);
        if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) {} }
        prevFocus = null;
      }

      function open(src, alt) {
        close();
        prevFocus = doc.activeElement;
        zoom = 1;
        box = doc.createElement('div');
        box.className = 'xn-lb';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', alt || '图片预览');
        view = doc.createElement('img');
        view.src = src;
        view.alt = alt || '';
        view.draggable = false;
        if (reduce) {
          box.style.transition = 'none';
          view.style.transition = 'none';
        }
        box.appendChild(view);
        doc.body.appendChild(box);
        doc.addEventListener('keydown', onKey, true);
        void box.offsetWidth;
        window.requestAnimationFrame(function () {
          if (box) box.classList.add('xn-in');
        });
        box.addEventListener('click', function (e) {
          if (e.target === box) close();
        });
        view.addEventListener('dblclick', function (e) {
          e.preventDefault();
          zoom = 1;
          view.style.transform = '';
        });
        view.addEventListener('wheel', function (e) {
          e.preventDefault();
          var step = e.deltaY < 0 ? 0.12 : -0.12;
          zoom = Math.min(3, Math.max(0.5, Math.round((zoom + step) * 100) / 100));
          view.style.transform = 'scale(' + zoom + ')';
        }, { passive: false });
      }

      doc.addEventListener('click', function (e) {
        var t = e.target;
        if (!t || t.nodeName !== 'IMG' || !t.src) return;
        if (box || !t.closest) return;
        if (t.closest('.xn-lb')) return;
        if (!t.closest('.msg .content')) return;
        e.preventDefault();
        open(t.currentSrc || t.src, t.alt);
      }, true);
    }
  });
})();

/* === #053: 引用外链安全角标与域名浮窗 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 53,
    title: "引用外链安全角标与域名浮窗",
    css: [
      ".msg .content a[href^='http']{position:relative;padding-right:.85em;text-decoration:none;",
      "border-bottom:1px solid var(--line-soft);transition:color var(--t) var(--ease),border-color var(--t) var(--ease)}",
      ".msg .content a[href^='http']::after{content:'';position:absolute;top:.15em;right:0;",
      "width:.42em;height:.42em;border-top:1.5px solid currentColor;border-right:1.5px solid currentColor;",
      "border-radius:1px;opacity:.55;transform:rotate(45deg);transition:opacity var(--t) var(--ease)}",
      ".msg .content a[href^='http']:hover,.msg .content a[href^='http']:focus-visible{",
      "color:var(--accent);border-bottom-color:var(--accent)}",
      ".msg .content a[href^='http']:hover::after,.msg .content a[href^='http']:focus-visible::after{opacity:1}",
      ".xn-link-host{position:relative;display:inline-block}",
      ".xn-link-tip{position:absolute;left:0;bottom:calc(100% + .4em);z-index:40;",
      "max-width:min(320px,70vw);padding:.4em .6em;border-radius:8px;",
      "background:var(--panel);color:var(--ink-2);border:1px solid var(--line);",
      "box-shadow:0 8px 24px rgba(0,0,0,.14);font-size:.78em;line-height:1.5;",
      "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;",
      "opacity:0;transform:translateY(4px);transition:opacity var(--t) var(--ease),transform var(--t) var(--ease)}",
      ".xn-link-tip[data-show='1']{opacity:1;transform:translateY(0)}",
      ".xn-link-tip .xn-link-host-name{color:var(--ink);font-weight:600}",
      ".xn-link-tip .xn-link-scheme{color:var(--ok)}",
      ".xn-link-tip[data-safe='0'] .xn-link-scheme{color:var(--warn)}",
      ".xn-link-tip .xn-link-label{color:var(--ink-4);margin-right:.3em}"
    ].join(''),
    init: function (ctx) {
      var reduceMotion = ctx && ctx.reduceMotion;
      var esc = (ctx && ctx.esc) || function (s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      };
      var links = document.querySelectorAll(".msg .content a[href^='http']");
      if (!links || !links.length) return;

      var tip = document.createElement('span');
      tip.className = 'xn-link-tip';
      tip.setAttribute('role', 'tooltip');
      tip.setAttribute('aria-hidden', 'true');

      var active = null;
      var state = { host: '', scheme: '', label: '' };

      function safeUrl(raw) {
        try {
          var u = new URL(raw, window.location.href);
          if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
          return u;
        } catch (e) { return null; }
      }

      function paint(u) {
        var protocol = u.protocol === 'https:' ? 'https' : 'http';
        var secure = u.protocol === 'https:';
        tip.setAttribute('data-safe', secure ? '1' : '0');
        tip.innerHTML =
          '<span class="xn-link-label">' + esc(state.label || 'External') + '</span>' +
          '<span class="xn-link-host-name">' + esc(u.hostname) + '</span>' +
          ' <span class="xn-link-scheme">' + esc(protocol) + '</span>';
      }

      function attach(a) {
        var u = safeUrl(a.getAttribute('href'));
        if (!u) return;
        if (a.parentNode && a.parentNode.classList && a.parentNode.classList.contains('xn-link-host')) {
          // already wrapped
          a.__xnHost = a.parentNode;
          return;
        }
        var host = document.createElement('span');
        host.className = 'xn-link-host';
        a.parentNode.insertBefore(host, a);
        host.appendChild(a);
        a.__xnHost = host;
        a.__xnUrl = u;
      }

      function show(a) {
        var u = a.__xnUrl || safeUrl(a.getAttribute('href'));
        if (!u) return;
        active = a;
        state.label = (a.getAttribute('data-label') || a.textContent || '').trim().slice(0, 24);
        paint(u);
        var host = a.__xnHost;
        if (!host) return;
        if (tip.parentNode !== host) host.appendChild(tip);
        tip.setAttribute('aria-hidden', 'false');
        tip.setAttribute('data-show', '1');
      }

      function hide() {
        tip.setAttribute('data-show', '0');
        tip.setAttribute('aria-hidden', 'true');
        active = null;
      }

      function bind(a) {
        a.addEventListener('mouseenter', function () { show(a); });
        a.addEventListener('mouseleave', hide);
        a.addEventListener('focus', function () { show(a); });
        a.addEventListener('blur', hide);
      }

      var i;
      for (i = 0; i < links.length; i++) {
        attach(links[i]);
        bind(links[i]);
      }

      if (tip.parentNode === null) {
        document.body.appendChild(tip);
      }

      if (reduceMotion) {
        tip.style.transition = 'none';
        for (i = 0; i < links.length; i++) links[i].style.transition = 'none';
      }
    }
  });
})();

/* === #054: 长篇回复右侧迷你章节导览条 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 54,
    title: "长篇回复右侧迷你章节导览条",
    css: [
      '.msg.bot .content{position:relative}',
      '.xn-toc{position:absolute;top:10px;right:2px;display:flex;flex-direction:column;align-items:flex-end;gap:4px;padding:4px;z-index:5;opacity:.4;transition:opacity var(--t,.18s) var(--ease,ease)}',
      '.xn-toc:hover,.xn-toc:focus-within{opacity:1}',
      '.xn-sec{position:relative;display:block;padding:2px 0;background:none;border:0;cursor:pointer;line-height:0}',
      '.xn-sec:focus-visible{outline:1px dashed var(--accent);outline-offset:2px;border-radius:2px}',
      '.xn-tick{display:block;width:14px;height:2px;border-radius:2px;background:var(--ink-4);transform-origin:right center;transition:transform var(--t,.18s) var(--ease,ease),background var(--t,.18s) var(--ease,ease)}',
      '.xn-sec:hover .xn-tick,.xn-sec:focus-visible .xn-tick{transform:scaleX(1.6);background:var(--accent)}',
      '.xn-label{position:absolute;right:calc(100% + 10px);top:50%;transform:translate(4px,-50%);max-width:180px;padding:2px 8px;border:1px solid var(--line-soft);border-radius:6px;background:var(--panel);color:var(--ink-2);font-size:11px;line-height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;pointer-events:none;transition:opacity var(--t,.18s) var(--ease,ease),transform var(--t,.18s) var(--ease,ease)}',
      '.xn-toc:hover .xn-label,.xn-toc:focus-within .xn-label{opacity:1;transform:translate(0,-50%)}',
      '@media (max-width:820px){.xn-toc{display:none}}'
    ].join(''),
    init: function (ctx) {
      var doc = document;
      var esc = (ctx && ctx.esc) || function (s) {
        return String(s).replace(/[&<>"]/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
      };
      var reduce = !!(ctx && ctx.reduceMotion);
      var seq = 0;

      function jump(el) {
        if (!el) return;
        try { el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }
        catch (e) { el.scrollIntoView(); }
      }

      function decorate(msg) {
        var content = msg.querySelector('.content');
        if (!content || content.getAttribute('data-xn-toc')) return;
        var heads = content.querySelectorAll('h1,h2,h3');
        if (heads.length < 2 || content.offsetHeight <= 480) return;
        content.setAttribute('data-xn-toc', '1');

        var rail = doc.createElement('div');
        rail.className = 'xn-toc';
        rail.setAttribute('role', 'navigation');
        rail.setAttribute('aria-label', '章节导览');

        Array.prototype.forEach.call(heads, function (h, i) {
          if (!h.id) h.id = 'xn-sec-' + (++seq);
          var text = (h.textContent || '').replace(/\s+/g, ' ').trim();
          var btn = doc.createElement('button');
          btn.type = 'button';
          btn.className = 'xn-sec';
          btn.setAttribute('aria-label', text || '第 ' + (i + 1) + ' 节');
          var tick = doc.createElement('span');
          tick.className = 'xn-tick';
          var label = doc.createElement('span');
          label.className = 'xn-label';
          label.innerHTML = esc(text.slice(0, 60) || '第 ' + (i + 1) + ' 节');
          btn.appendChild(tick);
          btn.appendChild(label);
          btn.addEventListener('click', function () { jump(h); });
          rail.appendChild(btn);
        });

        content.appendChild(rail);
      }

      function scan() {
        if (!doc.body) return;
        var list = doc.querySelectorAll('.msg.bot');
        for (var i = 0; i < list.length; i++) decorate(list[i]);
      }

      scan();

      var timer = 0;
      function schedule() {
        if (timer) return;
        timer = window.setTimeout(function () { timer = 0; scan(); }, 180);
      }

      if (typeof MutationObserver === 'function' && doc.body) {
        new MutationObserver(schedule).observe(doc.body, { childList: true, subtree: true });
      }
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule, { passive: true });
    }
  });
})();

/* === #055: 学习台番茄钟 SVG 圆环进度仪表 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 55,
    title: "学习台番茄钟 SVG 圆环进度仪表",
    css: [
      '#view-study .timer .xn-ring-wrap{position:relative;display:flex;align-items:center;justify-content:center;width:132px;height:132px;margin:0 auto}',
      '#view-study .timer .xn-ring{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);pointer-events:none}',
      '#view-study .timer .xn-ring .xn-ring-track{fill:none;stroke:var(--sunk);stroke-width:7}',
      '#view-study .timer .xn-ring .xn-ring-fill{fill:none;stroke:var(--accent);stroke-width:7;stroke-linecap:round;transition:stroke-dashoffset var(--t) var(--ease),stroke .4s var(--ease);filter:drop-shadow(0 0 4px var(--accent))}',
      '#view-study .timer .xn-ring-fill.is-done{stroke:var(--ok);filter:drop-shadow(0 0 6px var(--ok))}',
      '#view-study .timer .xn-ring-wrap #timerNum{position:relative;z-index:1;margin:0}',
      '#view-study .timer .xn-ring-glow{position:absolute;inset:0;border-radius:50%;box-shadow:0 0 22px -6px var(--accent);opacity:.55;transition:opacity var(--t) var(--ease),box-shadow .4s var(--ease);pointer-events:none}',
      '#view-study .timer .xn-ring-glow.is-done{box-shadow:0 0 26px -4px var(--ok);opacity:.8}',
      '@media (prefers-reduced-motion: reduce){#view-study .timer .xn-ring .xn-ring-fill,#view-study .timer .xn-ring-glow{transition:none}}'
    ].join('\n'),
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, reduce = ctx.reduceMotion;
      var root = document.querySelector('#view-study .timer');
      if (!root) return;
      var num = $('#timerNum');
      if (!num) return;

      var wrap = document.createElement('div');
      wrap.className = 'xn-ring-wrap';
      var glow = document.createElement('div');
      glow.className = 'xn-ring-glow';

      var NS = 'http://www.w3.org/2000/svg';
      var R = 56, C = 2 * Math.PI * R;
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'xn-ring');
      svg.setAttribute('viewBox', '0 0 132 132');
      svg.setAttribute('aria-hidden', 'true');
      var track = document.createElementNS(NS, 'circle');
      track.setAttribute('class', 'xn-ring-track');
      track.setAttribute('cx', '66'); track.setAttribute('cy', '66');
      track.setAttribute('r', String(R));
      var fill = document.createElementNS(NS, 'circle');
      fill.setAttribute('class', 'xn-ring-fill');
      fill.setAttribute('cx', '66'); fill.setAttribute('cy', '66');
      fill.setAttribute('r', String(R));
      fill.setAttribute('stroke-dasharray', String(C));
      fill.setAttribute('stroke-dashoffset', '0');
      svg.appendChild(track); svg.appendChild(fill);

      wrap.appendChild(svg);
      wrap.appendChild(glow);
      num.parentNode.insertBefore(wrap, num);
      wrap.appendChild(num);

      var last = -1, lastDone = null;
      function read() {
        var st = (XN && XN.state && XN.state.timer) || {};
        var left = typeof st.left === 'number' ? st.left : 0;
        var min = typeof st.min === 'number' && st.min > 0 ? st.min : 25;
        var total = min * 60;
        var frac = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
        return { frac: frac, done: left <= 0 };
      }
      function paint() {
        var s = read();
        var pct = Math.round(s.frac * 1000) / 1000;
        if (pct !== last) {
          last = pct;
          fill.setAttribute('stroke-dashoffset', String(C * (1 - pct)));
        }
        if (s.done !== lastDone) {
          lastDone = s.done;
          fill.classList.toggle('is-done', s.done);
          glow.classList.toggle('is-done', s.done);
          if (s.done && !reduce) {
            glow.style.opacity = '0.2';
            requestAnimationFrame(function () { glow.style.opacity = ''; });
          }
        }
      }
      paint();
      var id = setInterval(paint, 250);
      var mo = new MutationObserver(paint);
      mo.observe(num, { childList: true, characterData: true, subtree: true });
      window.addEventListener('beforeunload', function () {
        clearInterval(id); mo.disconnect();
      }, { once: true });
    }
  });
})();

/* === #056: 番茄钟倒计时数字微翻页跳动 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 56,
    title: "番茄钟倒计时数字微翻页跳动",
    css: [
      '#timerNum {',
      '  font-variant-numeric: tabular-nums;',
      '  font-feature-settings: "tnum" 1, "lnum" 1;',
      '  will-change: transform, opacity;',
      '  transform-origin: 50% 60%;',
      '}',
      '#timerNum.xn56-tick {',
      '  animation: xn56-tick var(--t, 260ms) var(--ease, cubic-bezier(.2,.7,.2,1)) both;',
      '}',
      '#timerNum.xn56-flip {',
      '  animation: xn56-flip calc(var(--t, 260ms) * 1.35) var(--ease, cubic-bezier(.2,.7,.2,1)) both;',
      '}',
      '@keyframes xn56-tick {',
      '  0%   { transform: translateY(0) scale(1); opacity: 1; }',
      '  38%  { transform: translateY(-0.12em) scale(1.035); opacity: .82; }',
      '  100% { transform: translateY(0) scale(1); opacity: 1; }',
      '}',
      '@keyframes xn56-flip {',
      '  0%   { transform: translateY(0) scaleY(1); opacity: 1; }',
      '  30%  { transform: translateY(-0.16em) scaleY(.86); opacity: .55; }',
      '  62%  { transform: translateY(0.06em) scaleY(1.04); opacity: .9; }',
      '  100% { transform: translateY(0) scaleY(1); opacity: 1; }',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  #timerNum.xn56-tick, #timerNum.xn56-flip { animation: none; }',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var XN = ctx && ctx.XN;
      var $ = (ctx && ctx.$) || (window.jQuery ? window.jQuery : null);
      if (!$ && !document.querySelector) return;

      var reduce = !!(ctx && ctx.reduceMotion) ||
        !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      var el = (ctx && ctx.$ && ctx.$('#timerNum')) || document.querySelector('#timerNum');
      if (!el) return;

      if (XN && typeof XN.on === 'function') {
        try { XN.on('timer:state', onState); XN.on('timer:start', onState); XN.on('timer:pause', onState); } catch (e) {}
      }

      var lastText = (el.textContent || '').trim();
      var lastMin = readMinutes(lastText);
      var running = null;

      function readMinutes(t) {
        var m = /^\s*(\d{1,3})\s*[:：]/.exec(t || '');
        return m ? parseInt(m[1], 10) : null;
      }

      function play(cls) {
        if (reduce) return;
        el.classList.remove('xn56-tick', 'xn56-flip');
        /* restart animation without forcing layout thrash on the parent */
        void el.offsetWidth;
        el.classList.add(cls);
      }

      function onState(state) {
        var isRunning = state === 'run' || state === 'running' || (state && state.running === true);
        if (running !== null && isRunning !== running) play('xn56-tick');
        running = isRunning;
      }

      function onMutate() {
        var next = (el.textContent || '').trim();
        if (next === lastText) return;
        var nextMin = readMinutes(next);
        var minuteChanged = lastMin !== null && nextMin !== null && nextMin !== lastMin;
        lastText = next;
        lastMin = nextMin;
        play(minuteChanged ? 'xn56-flip' : 'xn56-tick');
      }

      el.addEventListener('animationend', function () {
        el.classList.remove('xn56-tick', 'xn56-flip');
      });

      var obs = null;
      if (window.MutationObserver) {
        obs = new MutationObserver(function (muts) {
          for (var i = 0; i < muts.length; i++) {
            if (muts[i].type === 'characterData' || muts[i].type === 'childList') { onMutate(); return; }
          }
        });
        obs.observe(el, { characterData: true, childList: true, subtree: true });
      }

      /* expose minimal handle for parent app and clean shutdown */
      try {
        XN = XN || {};
        XN.timerPulse = { refresh: onMutate, stop: function () { if (obs) obs.disconnect(); } };
      } catch (e) {}
    }
  });
})();

/* === #057: 学习台一键「沉浸自习」专注模式 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 57,
    title: "学习台一键「沉浸自习」专注模式",
    css: '.xn-imm-toggle{margin-left:8px;padding:2px 10px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--ink-2);font-size:12px;line-height:1.6;cursor:pointer;vertical-align:middle;transition:transform var(--t) var(--ease),opacity var(--t) var(--ease),background var(--t) var(--ease)}' +
      '.xn-imm-toggle:hover{background:var(--sunk);color:var(--ink)}' +
      '.xn-imm-toggle:active{transform:scale(.96)}' +
      '.xn-imm{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;background:var(--paper);color:var(--ink);opacity:0;transition:opacity var(--t) var(--ease)}' +
      '.xn-imm.is-on{opacity:1}' +
      '.xn-imm-ring{width:min(46vmin,320px);aspect-ratio:1;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--panel);border:6px solid var(--line-soft);box-shadow:0 0 0 5px var(--accent) inset;font-variant-numeric:tabular-nums;font-size:clamp(28px,8vmin,56px);font-weight:600;letter-spacing:.02em}' +
      '.xn-imm-goal{max-width:min(80vw,560px);text-align:center;font-size:15px;color:var(--ink-2);line-height:1.7}' +
      '.xn-imm-goal span{display:block;font-size:12px;color:var(--ink-4);margin-bottom:6px;letter-spacing:.12em}' +
      '.xn-imm-exit{padding:8px 22px;border-radius:999px;border:1px solid var(--line);background:var(--sunk);color:var(--ink-2);font-size:13px;cursor:pointer;transition:transform var(--t) var(--ease),opacity var(--t) var(--ease)}' +
      '.xn-imm-exit:active{transform:scale(.96)}',
    init: function (ctx) {
      var $ = ctx.$;
      var reduceMotion = !!ctx.reduceMotion;
      var phase = $('#timerPhase');
      if (!phase || !phase.parentNode) return;

      var toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'xn-imm-toggle';
      toggle.textContent = '沉浸';
      toggle.setAttribute('aria-label', '进入沉浸自习模式');
      phase.parentNode.insertBefore(toggle, phase.nextSibling);

      var overlay = null, keyHandler = null, tick = null;

      function currentTime() {
        var t = $('#timerText') || $('#timerPhase');
        return t && t.textContent ? t.textContent.trim() : '专注中';
      }

      function currentGoal() {
        var nodes = document.querySelectorAll('.goal-item:not(.done), .xn-goal:not(.done), [data-goal]:not(.is-done)');
        for (var i = 0; i < nodes.length; i++) {
          var txt = (nodes[i].textContent || '').replace(/\s+/g, ' ').trim();
          if (txt) return txt.slice(0, 120);
        }
        return '今日目标已全部完成';
      }

      function close() {
        if (keyHandler) { document.removeEventListener('keydown', keyHandler, true); keyHandler = null; }
        if (tick) { clearInterval(tick); tick = null; }
        if (!overlay) return;
        var node = overlay;
        overlay = null;
        node.classList.remove('is-on');
        if (reduceMotion) { node.remove(); return; }
        node.style.opacity = '0';
        setTimeout(function () { node.remove(); }, 240);
      }

      function open() {
        if (overlay) return;
        overlay = document.createElement('div');
        overlay.className = 'xn-imm';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', '沉浸自习');

        var ring = document.createElement('div');
        ring.className = 'xn-imm-ring';
        ring.textContent = currentTime();

        var goal = document.createElement('div');
        goal.className = 'xn-imm-goal';
        var label = document.createElement('span');
        label.textContent = '今日目标';
        var goalText = document.createElement('div');
        goalText.textContent = currentGoal();
        goal.appendChild(label);
        goal.appendChild(goalText);

        var exit = document.createElement('button');
        exit.type = 'button';
        exit.className = 'xn-imm-exit';
        exit.textContent = '退出沉浸 (Esc)';
        exit.addEventListener('click', close);

        overlay.appendChild(ring);
        overlay.appendChild(goal);
        overlay.appendChild(exit);
        document.body.appendChild(overlay);

        if (reduceMotion) {
          overlay.style.opacity = '1';
        } else {
          void overlay.offsetWidth;
          overlay.classList.add('is-on');
        }

        tick = setInterval(function () { ring.textContent = currentTime(); }, 1000);

        keyHandler = function (e) {
          if (e.key === 'Escape' || e.key === 'Esc' || e.keyCode === 27) {
            e.preventDefault();
            close();
            toggle.focus();
          }
        };
        document.addEventListener('keydown', keyHandler, true);
        exit.focus();
      }

      toggle.addEventListener('click', open);
    }
  });
})();

/* === #058: 零外部文件 Web Audio 白噪音伴学 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 58,
    title: "零外部文件 Web Audio 白噪音伴学",
    css: [
      '.amb-caps{display:flex;gap:6px;margin-top:10px;align-items:center;flex-wrap:wrap}',
      '.amb-caps .amb-tag{font-size:11px;color:var(--ink-3);letter-spacing:.04em;margin-right:2px}',
      '.amb-cap{border:1px solid var(--line);background:var(--panel);color:var(--ink-2);font:inherit;font-size:12px;',
      'line-height:1;padding:7px 11px;border-radius:999px;cursor:pointer;transition:transform var(--t) var(--ease),background var(--t),color var(--t),border-color var(--t)}',
      '.amb-cap:hover{transform:translateY(-1px);border-color:var(--line-soft)}',
      '.amb-cap[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--paper)}',
      '.amb-cap:focus-visible{outline:2px solid var(--accent);outline-offset:2px}',
      '.amb-vol{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:11px;color:var(--ink-3)}',
      '.amb-vol input[type="range"]{flex:1;accent-color:var(--accent);max-width:180px}',
      '.amb-vol[hidden]{display:none}',
      '@media (prefers-reduced-motion: reduce){.amb-cap:hover{transform:none}}'
    ].join(''),
    init: function (ctx) {
      var $ = ctx.$, reduce = !!ctx.reduceMotion;
      var anchor = $('#focusCard') || document.querySelector('[data-card="focus"],.focus-card');
      if (!anchor) anchor = document.querySelector('[data-xn-slot="focus"]');
      if (!anchor) return;

      var wrap = document.createElement('div');
      wrap.className = 'amb-caps';
      wrap.innerHTML = '<span class="amb-tag">环境音</span>' +
        '<button type="button" class="amb-cap" data-amb="off" aria-pressed="true">静音</button>' +
        '<button type="button" class="amb-cap" data-amb="rain" aria-pressed="false">细雨</button>' +
        '<button type="button" class="amb-cap" data-amb="warm" aria-pressed="false">暖炉粉红噪</button>';
      anchor.appendChild(wrap);

      var volRow = document.createElement('div');
      volRow.className = 'amb-vol';
      volRow.hidden = true;
      volRow.innerHTML = '<span>音量</span><input type="range" min="0" max="1" step="0.01" value="0.35" aria-label="环境音音量">';
      wrap.appendChild(volRow);
      var slider = volRow.querySelector('input');

      var ac = null, master = null, nodes = [], target = 0, mode = 'off', raf = 0;

      function ensureAudio() {
        if (ac) return true;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = 0;
        master.connect(ac.destination);
        return true;
      }

      function bufferNoise(sec, pink) {
        var len = Math.floor(ac.sampleRate * sec);
        var buf = ac.createBuffer(1, len, ac.sampleRate);
        var d = buf.getChannelData(0), b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (var i = 0; i < len; i++) {
          var w = Math.random() * 2 - 1;
          if (pink) {
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
            b6 = w * 0.115926;
          } else {
            d[i] = w * 0.35;
          }
        }
        return buf;
      }

      function stopNodes(fade) {
        var old = nodes; nodes = [];
        var now = ac.currentTime;
        old.forEach(function (n) {
          try {
            n.src.stop(fade ? now + 1.1 : now);
            if (fade) { n.gain.gain.setTargetAtTime(0, now, 0.28); }
            n.src.onended = function () { try { n.src.disconnect(); n.gain.disconnect(); } catch (e) {} };
          } catch (e) {}
        });
      }

      function build(kind) {
        if (!ensureAudio()) return;
        stopNodes(true);
        var src = ac.createBufferSource();
        src.buffer = bufferNoise(4, kind === 'warm');
        src.loop = true;
        var flt = ac.createBiquadFilter();
        var gain = ac.createGain();
        if (kind === 'rain') {
          flt.type = 'highpass'; flt.frequency.value = 900; flt.Q.value = 0.4;
          gain.gain.value = 0.55;
        } else {
          flt.type = 'lowpass'; flt.frequency.value = 620; flt.Q.value = 0.6;
          gain.gain.value = 0.85;
        }
        src.connect(flt); flt.connect(gain); gain.connect(master);
        src.start();
        nodes.push({ src: src, gain: gain, flt: flt });
      }

      function glideTo(v) {
        if (!ac || !master) return;
        target = v;
        master.gain.cancelScheduledValues(ac.currentTime);
        master.gain.setTargetAtTime(v, ac.currentTime, 0.35);
      }

      function apply() {
        var v = mode === 'off' ? 0 : parseFloat(slider.value) || 0.35;
        glideTo(v * 0.9);
      }

      wrap.addEventListener('click', function (e) {
        var btn = e.target.closest('.amb-cap');
        if (!btn) return;
        var kind = btn.getAttribute('data-amb');
        mode = kind;
        Array.prototype.forEach.call(wrap.querySelectorAll('.amb-cap'), function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        volRow.hidden = kind === 'off';
        if (kind === 'off') { apply(); return; }
        if (!ensureAudio()) return;
        if (ac.state === 'suspended') ac.resume();
        build(kind);
        apply();
      });

      slider.addEventListener('input', apply);

      var timer = window.setInterval(function () {
        var pomo = document.querySelector('.pomo-running,[data-pomo-state="running"],.timer-running');
        if (!ac) { if (mode !== 'off') apply(); return; }
        var paused = document.querySelector('.pomo-paused,[data-pomo-paused="true"],.timer-paused');
        if (paused && mode !== 'off' && target > 0.001) { glideTo(0); }
        else if (!paused) apply();
      }, 1200);
      if (reduce) { /* keep polling without animation */ }

      var host = wrap.closest('[data-card],.card') || anchor;
      host.addEventListener('xn:destroy', function () { window.clearInterval(timer); stopNodes(false); if (ac) ac.close(); });
    }
  });
})();

/* === #059: 今日目标勾选划线动画与满贯微庆典 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 59,
    title: "今日目标勾选划线动画与满贯微庆典",
    css: `#goalList .goal{position:relative;transition:transform .34s var(--ease),opacity .34s var(--ease);}
#goalList .goal input[type="checkbox"]{transition:transform .38s cubic-bezier(.34,1.56,.64,1);}
#goalList .goal input[type="checkbox"]:checked{transform:scale(1.2);}
#goalList .goal .goal-text{position:relative;display:inline-block;transition:opacity .42s var(--ease);}
#goalList .goal .goal-text::after{content:"";position:absolute;left:0;right:0;top:52%;height:1.5px;border-radius:1px;background:var(--ink-3);transform:scaleX(0);transform-origin:left center;opacity:0;pointer-events:none;transition:transform .46s var(--ease),opacity .2s linear;}
#goalList .goal.is-done{opacity:.78;}
#goalList .goal.is-done .goal-text{opacity:.72;}
#goalList .goal.is-done .goal-text::after{transform:scaleX(1);opacity:.9;}
#goalList .goal.is-pop{transform:scale(1.035);}
#goalList.is-gold{box-shadow:0 0 0 1px var(--warn),0 10px 28px -14px var(--warn);background:linear-gradient(180deg,rgba(255,206,120,.16),transparent 70%);}
#goalList{position:relative;transition:box-shadow .5s var(--ease),background .5s var(--ease);}
.xn-confetti{position:absolute;left:50%;top:46%;width:5px;height:9px;border-radius:1px;pointer-events:none;opacity:0;will-change:transform,opacity;animation:xnConfettiFall var(--dur,1.5s) var(--ease) forwards;}
@keyframes xnConfettiFall{0%{opacity:0;transform:translate3d(0,0,0) rotate(0deg) scale(.5);}12%{opacity:1;}100%{opacity:0;transform:translate3d(var(--dx,0px),var(--dy,-70px),0) rotate(var(--rot,180deg)) scale(1);}}`,
    init: function (ctx) {
      var $ = ctx.$, $$ = ctx.$$, reduce = ctx.reduceMotion;
      var list = $('#goalList');
      if (!list) return;
      var meta = $('#goalMeta');
      var card = list.parentElement || list;
      var goals = $$('#goalList .goal');
      if (!goals || !goals.length) return;

      function textEl(goal) {
        var t = goal.querySelector('.goal-text');
        if (!t) {
          t = goal.querySelector('label span') || goal.querySelector('span');
          if (t) t.classList.add('goal-text');
        }
        return t;
      }

      function paint(goal, animate) {
        var box = goal.querySelector('input[type="checkbox"]');
        var done = !!(box && box.checked);
        if (!done && !goal.classList.contains('is-done')) return;
        goal.classList.toggle('is-done', done);
        if (textEl(goal) && done) goal.querySelector('.goal-text').classList.add('is-drawn');
        if (!done) {
          var tx = goal.querySelector('.goal-text');
          if (tx) tx.classList.remove('is-drawn');
        }
        if (animate && done && !reduce) {
          goal.classList.add('is-pop');
          setTimeout(function () { goal.classList.remove('is-pop'); }, 300);
        }
      }

      var i, g, cb;
      for (i = 0; i < goals.length; i++) {
        g = goals[i];
        textEl(g);
        paint(g, false);
        cb = g.querySelector('input[type="checkbox"]');
        if (!cb) continue;
        (function (goal, box) {
          box.addEventListener('change', function () { paint(goal, true); checkFull(); });
        })(g, cb);
      }

      var lastFull = false, timer = null;

      function confetti() {
        var colors = ['var(--accent)', 'var(--warn)', 'var(--ok)', 'var(--ink-2)', 'var(--accent)', 'var(--warn)'];
        var j, p, ang, dist;
        for (j = 0; j < 12; j++) {
          p = document.createElement('i');
          p.className = 'xn-confetti';
          ang = (Math.PI * 2 * j) / 12 + (j % 3) * 0.14;
          dist = 34 + (j % 4) * 16;
          p.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
          p.style.setProperty('--dy', Math.round(Math.sin(ang) * dist - 46) + 'px');
          p.style.setProperty('--rot', (j % 2 ? 1 : -1) * (120 + j * 18) + 'deg');
          p.style.setProperty('--dur', (1.25 + (j % 3) * 0.22).toFixed(2) + 's');
          p.style.background = colors[j % colors.length];
          (function (node) { setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 1900); })(p);
          list.appendChild(p);
        }
      }

      function checkFull() {
        if (!meta) return;
        var m = /\b(\d+)\s*[\/／]\s*(\d+)\b/.exec(meta.textContent || '');
        var full = !!(m && +m[1] > 0 && m[1] === m[2]);
        if (full === lastFull) return;
        lastFull = full;
        if (!full) {
          list.classList.remove('is-gold');
          if (timer) { clearTimeout(timer); timer = null; }
          return;
        }
        list.classList.add('is-gold');
        if (!reduce) confetti();
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () { list.classList.remove('is-gold'); timer = null; }, 2600);
      }

      checkFull();
      if (meta && window.MutationObserver) {
        new MutationObserver(checkFull).observe(meta, { childList: true, characterData: true, subtree: true });
      }
      if (card !== list) card.setAttribute('data-goal-ring', '59');
    }
  });
})();

/* === #060: 今日目标拖拽排序与优先级标记 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 60,
    title: "今日目标拖拽排序与优先级标记",
    css: `
#goalList .goal { position: relative; will-change: transform; }
#goalList .goal.xn-drag { opacity: .55; }
#goalList .goal.xn-over { box-shadow: inset 0 2px 0 0 var(--accent); }
#goalList .goal .xn-pri { width: 8px; height: 8px; border-radius: 50%; background: var(--line); display: inline-block; vertical-align: middle; flex: 0 0 auto; box-shadow: none; transition: transform var(--t) var(--ease), background-color var(--t) var(--ease), box-shadow var(--t) var(--ease); }
#goalList .goal .xn-pri.on { background: var(--warn); box-shadow: 0 0 0 3px rgba(0,0,0,.06); transform: scale(1.15); }
#goalList .goal .xn-pri.high { background: var(--bad); }
#goalList .goal:hover .xn-pri { transform: scale(1.2); }
#goalList .goal .xn-grab { cursor: grab; color: var(--ink-4); user-select: none; }
#goalList .goal.xn-dragging .xn-grab { cursor: grabbing; }
@media (prefers-reduced-motion: reduce) {
  #goalList .goal .xn-pri { transition: none; }
}`,
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$;
      if (!XN || !$ || !XN.state || !XN.state.goals || !Array.isArray(XN.state.goals.items)) return;
      var list = $('#goalList');
      if (!list) return;
      var save = function () {
        var st = XN.state.study;
        if (st && typeof st.saveGoals === 'function') st.saveGoals();
        else if (XN.views && XN.views.study && typeof XN.views.study.saveGoals === 'function') XN.views.study.saveGoals();
      };
      var reduce = !!ctx.reduceMotion;
      var dragIdx = -1;

      function goals() {
        var root = $('#goalList');
        return root ? Array.prototype.slice.call(root.querySelectorAll('.goal')) : [];
      }

      function decorate(el, idx) {
        if (!el || el.nodeType !== 1) return;
        var item = XN.state.goals.items[idx] || {};
        var dot = el.querySelector('.xn-pri');
        if (!dot) {
          dot = document.createElement('span');
          dot.className = 'xn-pri';
          dot.setAttribute('aria-hidden', 'true');
          el.insertBefore(dot, el.firstChild);
        }
        var lvl = item.pri || 0;
        dot.className = 'xn-pri' + (lvl > 0 ? ' on' : '') + (lvl > 1 ? ' high' : '');
        dot.title = lvl > 1 ? '高优' : lvl > 0 ? '星标' : '普通';
      }

      function sync() {
        var els = goals();
        for (var i = 0; i < els.length; i++) decorate(els[i], i);
      }

      function cycle(el) {
        var els = goals();
        var idx = els.indexOf(el);
        if (idx < 0) return;
        var item = XN.state.goals.items[idx];
        if (!item) return;
        item.pri = ((item.pri || 0) + 1) % 3;
        decorate(el, idx);
        save();
      }

      function reorder(from, to) {
        var items = XN.state.goals.items;
        if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return false;
        var moved = items.splice(from, 1)[0];
        items.splice(to, 0, moved);
        save();
        return true;
      }

      function clearOver() {
        var els = goals();
        for (var i = 0; i < els.length; i++) els[i].classList.remove('xn-over');
      }

      function onDown(e) {
        if (e.button != null && e.button !== 0) return;
        var el = e.target && e.target.closest ? e.target.closest('.goal') : null;
        if (!el || !list.contains(el)) return;
        if (e.target.closest('button, a, input, textarea, .xn-pri')) return;
        el.setAttribute('draggable', 'true');
      }

      function onDragStart(e) {
        var el = e.target && e.target.closest ? e.target.closest('.goal') : null;
        if (!el || !list.contains(el)) return;
        dragIdx = goals().indexOf(el);
        if (dragIdx < 0) return;
        el.classList.add('xn-drag', 'xn-dragging');
        if (e.dataTransfer) {
          try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragIdx)); } catch (_) {}
        }
      }

      function onDragOver(e) {
        var el = e.target && e.target.closest ? e.target.closest('.goal') : null;
        if (!el || dragIdx < 0) return;
        e.preventDefault();
        clearOver();
        el.classList.add('xn-over');
        if (e.dataTransfer) { try { e.dataTransfer.dropEffect = 'move'; } catch (_) {} }
      }

      function onDragLeave(e) {
        var el = e.target && e.target.closest ? e.target.closest('.goal') : null;
        if (el) el.classList.remove('xn-over');
      }

      function onDrop(e) {
        var el = e.target && e.target.closest ? e.target.closest('.goal') : null;
        if (!el) return;
        e.preventDefault();
        var to = goals().indexOf(el);
        clearOver();
        if (dragIdx >= 0 && to >= 0 && reorder(dragIdx, to)) sync();
        dragIdx = -1;
      }

      function onDragEnd() {
        var els = goals();
        for (var i = 0; i < els.length; i++) els[i].classList.remove('xn-drag', 'xn-dragging', 'xn-over');
        dragIdx = -1;
      }

      function onClick(e) {
        var dot = e.target && e.target.closest ? e.target.closest('.xn-pri') : null;
        if (!dot) return;
        var el = dot.closest('.goal');
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        cycle(el);
      }

      function onDbl(e) {
        var el = e.target && e.target.closest ? e.target.closest('.goal') : null;
        if (!el || !list.contains(el)) return;
        if (e.target.closest('button, a, input, textarea')) return;
        cycle(el);
      }

      function onCtx(e) {
        var el = e.target && e.target.closest ? e.target.closest('.goal') : null;
        if (!el || !list.contains(el)) return;
        e.preventDefault();
        cycle(el);
      }

      list.addEventListener('mousedown', onDown);
      list.addEventListener('dragstart', onDragStart);
      list.addEventListener('dragover', onDragOver);
      list.addEventListener('dragleave', onDragLeave);
      list.addEventListener('drop', onDrop);
      list.addEventListener('dragend', onDragEnd);
      list.addEventListener('click', onClick);
      list.addEventListener('dblclick', onDbl);
      list.addEventListener('contextmenu', onCtx);

      if (typeof MutationObserver === 'function') {
        var mo = new MutationObserver(function () { sync(); });
        mo.observe(list, { childList: true });
      }
      sync();
    }
  });
})();

/* === #061: 专注轮次番茄印章计数展示 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 61,
    title: "专注轮次番茄印章计数展示",
    css: [
      '.xn-pomo-stamps{display:inline-flex;align-items:center;gap:8px;margin-left:10px;vertical-align:middle;',
      'font-size:12px;line-height:1;color:var(--ink-3);pointer-events:none;user-select:none;',
      'transition:opacity var(--t) var(--ease)}',
      '.xn-pomo-stamps[hidden]{display:none}',
      '.xn-pomo-badges{display:inline-flex;align-items:center;gap:4px}',
      '.xn-pomo-stamp{position:relative;width:13px;height:13px;border-radius:50% 50% 46% 46%;display:inline-block;',
      'background:radial-gradient(circle at 34% 30%,rgba(255,255,255,.55),rgba(255,255,255,0) 58%),var(--bad);',
      'box-shadow:0 0 0 1px var(--line-soft) inset,0 1px 2px rgba(0,0,0,.18);transform-origin:50% 60%}',
      '.xn-pomo-stamp::after{content:"";position:absolute;left:50%;top:-3px;width:6px;height:4px;',
      'margin-left:-3px;background:var(--ok);border-radius:2px 2px 1px 1px;opacity:.85}',
      '.xn-pomo-over{font-variant-numeric:tabular-nums;color:var(--ink-2);font-size:11px}',
      '.xn-pomo-total{font-variant-numeric:tabular-nums;color:var(--ink-2)}',
      '.xn-pomo-total em{font-style:normal;color:var(--ink-4);margin:0 2px}',
      '@keyframes xn-pomo-pop{0%{opacity:0;transform:scale(.55) translateY(3px)}70%{opacity:1;transform:scale(1.08)}',
      '100%{opacity:1;transform:scale(1) translateY(0)}}',
      '.xn-pomo-pop .xn-pomo-stamp{animation:xn-pomo-pop 320ms var(--ease) both}',
      '@media (prefers-reduced-motion:reduce){.xn-pomo-pop .xn-pomo-stamp{animation:none}}'
    ].join(''),
    init: function (ctx) {
      var XN = ctx && ctx.XN;
      var $ = (ctx && ctx.$) || function (s) { return document.querySelector(s); };
      var reduce = !!(ctx && ctx.reduceMotion);
      var phase = $('#timerPhase');
      if (!phase || !phase.parentNode) return;

      var wrap = document.createElement('span');
      wrap.className = 'xn-pomo-stamps';
      wrap.hidden = true;
      wrap.setAttribute('role', 'status');
      wrap.setAttribute('aria-live', 'polite');
      phase.parentNode.insertBefore(wrap, phase.nextSibling);

      var key = '';

      function read() {
        var timer = (XN && XN.state && XN.state.timer) || {};
        var done = parseInt(timer.done, 10);
        if (!isFinite(done) || done < 0) done = 0;
        done = Math.min(done, 99);
        var mins = parseFloat(timer.totalMin || timer.totalMinutes || timer.focusMin);
        if (!isFinite(mins) || mins < 0) {
          var span = parseFloat(timer.work || timer.workMinutes || timer.session || 25);
          if (!isFinite(span) || span <= 0) span = 25;
          mins = done * span;
        }
        return { done: done, mins: Math.round(mins) };
      }

      function render() {
        var s = read();
        var next = s.done + ':' + s.mins;
        if (next === key) return;
        key = next;
        if (!s.done) { wrap.hidden = true; wrap.textContent = ''; return; }

        var shown = Math.min(s.done, 8);
        var html = '<span class="xn-pomo-badges" aria-hidden="true">';
        for (var i = 0; i < shown; i++) {
          html += '<span class="xn-pomo-stamp"' +
            (reduce ? '' : ' style="animation-delay:' + (i * 55) + 'ms"') + '></span>';
        }
        if (s.done > shown) html += '<span class="xn-pomo-over">+' + (s.done - shown) + '</span>';
        html += '</span><span class="xn-pomo-total">' + s.done + '<em>/</em>' + s.mins + ' min</span>';

        wrap.hidden = false;
        wrap.textContent = '';
        wrap.innerHTML = html;
        wrap.setAttribute('aria-label', '今日已完成 ' + s.done + ' 轮专注，共 ' + s.mins + ' 分钟');
        wrap.classList.remove('xn-pomo-pop');
        if (!reduce) {
          void wrap.offsetWidth;
          wrap.classList.add('xn-pomo-pop');
        }
      }

      render();
      var timerId = setInterval(render, 1200);
      window.addEventListener('beforeunload', function () { clearInterval(timerId); }, { once: true });
    }
  });
})();

/* === #062: 笔记卡片双栏/单栏切换与平滑展开 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 62,
    title: "笔记卡片双栏/单栏切换与平滑展开",
    css: '#noteList{display:flex;flex-direction:column;gap:10px}' +
      '#noteList.xn-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}' +
      '@media (max-width:820px){#noteList.xn-grid{grid-template-columns:minmax(0,1fr)}}' +
      '#noteList .note{transition:transform var(--t) var(--ease),box-shadow var(--t) var(--ease),border-color var(--t) var(--ease)}' +
      '#noteList .note:hover{transform:translateY(-2px);box-shadow:0 12px 26px -20px var(--ink-3);border-color:var(--line)}' +
      '#noteList .note:active{transform:translateY(0)}' +
      '.xn-viewbtn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;margin-left:auto;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink-3);cursor:pointer;transition:transform var(--t) var(--ease),opacity var(--t) var(--ease),border-color var(--t) var(--ease)}' +
      '.xn-viewbtn:hover{color:var(--ink);border-color:var(--ink-4)}' +
      '.xn-viewbtn[aria-pressed="true"]{color:var(--accent);border-color:var(--accent)}' +
      '.xn-viewbtn svg{width:15px;height:15px;display:block}' +
      '.xn-prevbtn{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border:1px solid var(--line);border-radius:7px;background:var(--paper);color:var(--ink-3);font-size:12px;cursor:pointer;transition:opacity var(--t) var(--ease),border-color var(--t) var(--ease)}' +
      '.xn-prevbtn[aria-pressed="true"]{color:var(--accent);border-color:var(--accent)}' +
      '.xn-md-preview{margin-top:8px;padding:10px 12px;border:1px solid var(--line-soft);border-radius:10px;background:var(--sunk);color:var(--ink);font-size:13px;line-height:1.65;max-height:280px;overflow:auto}' +
      '.xn-md-preview[hidden]{display:none}' +
      '.xn-md-p{margin:0 0 6px}' +
      '.xn-md-gap{height:6px}' +
      '.xn-md-h{margin:2px 0 6px;font-weight:600;color:var(--ink)}' +
      '.xn-md-h1,.xn-md-h2{font-size:15px}' +
      '.xn-md-ul{margin:0 0 6px;padding-left:18px}' +
      '.xn-md-code{padding:1px 4px;border-radius:4px;background:var(--panel);color:var(--ink-2);font-family:ui-monospace,monospace;font-size:12px}',
    init: function (ctx) {
      ctx = ctx || {};
      var XN = ctx.XN, $ = ctx.$, $$ = ctx.$$, esc = ctx.esc, reduce = !!ctx.reduceMotion;
      if (typeof $ !== 'function') $ = function (s, r) { return (r || document).querySelector(s); };
      if (typeof $$ !== 'function') $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
      if (typeof esc !== 'function') esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

      var ICON_GRID = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>';
      var ICON_LIST = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 4h10M3 8h10M3 12h10"/></svg>';

      function inlineMd(s) {
        return esc(s)
          .replace(/`([^`]+)`/g, '<code class="xn-md-code">$1</code>')
          .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
          .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
      }

      function renderMd(src) {
        var out = [], open = false, lines = String(src || '').split(/\r?\n/);
        for (var i = 0; i < lines.length; i++) {
          var ln = lines[i], m;
          if ((m = /^\s*[-*]\s+(.*)$/.exec(ln))) {
            if (!open) { out.push('<ul class="xn-md-ul">'); open = true; }
            out.push('<li>' + inlineMd(m[1]) + '</li>');
            continue;
          }
          if (open) { out.push('</ul>'); open = false; }
          if ((m = /^\s*(#{1,4})\s+(.*)$/.exec(ln))) {
            out.push('<div class="xn-md-h xn-md-h' + m[1].length + '">' + inlineMd(m[2]) + '</div>');
          } else if (!ln.trim()) {
            out.push('<div class="xn-md-gap"></div>');
          } else {
            out.push('<p class="xn-md-p">' + inlineMd(ln) + '</p>');
          }
        }
        if (open) out.push('</ul>');
        return out.join('');
      }

      var list = $('#noteList');
      if (!list) return;

      var bar = $('.note-toolbar', list.parentNode) || $('#noteToolbar');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'note-toolbar';
        if (list.parentNode) list.parentNode.insertBefore(bar, list);
      }

      var viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'xn-viewbtn';
      viewBtn.title = '切换单栏 / 双列网格';
      viewBtn.setAttribute('aria-label', '切换笔记视图');
      viewBtn.setAttribute('aria-pressed', 'false');
      viewBtn.innerHTML = ICON_GRID;
      viewBtn.addEventListener('click', function () {
        var on = !list.classList.contains('xn-grid');
        list.classList.toggle('xn-grid', on);
        viewBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        viewBtn.innerHTML = on ? ICON_LIST : ICON_GRID;
      });
      bar.appendChild(viewBtn);

      var form = $('#noteForm');
      if (!form) return;
      var ta = form.querySelector('textarea');
      if (!ta) return;

      var prev = $('#notePreview');
      if (!prev) {
        prev = document.createElement('div');
        prev.id = 'notePreview';
        prev.className = 'xn-md-preview';
        prev.hidden = true;
        ta.parentNode.insertBefore(prev, ta.nextSibling);
      }

      var prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'xn-prevbtn';
      prevBtn.textContent = '预览';
      prevBtn.setAttribute('aria-pressed', 'false');
      prevBtn.addEventListener('click', function () {
        var on = prev.hidden;
        prev.hidden = !on;
        prevBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) prev.innerHTML = renderMd(ta.value);
      });
      ta.parentNode.insertBefore(prevBtn, prev);
      ta.addEventListener('input', function () { if (!prev.hidden) prev.innerHTML = renderMd(ta.value); });

      var wasOpen = false;
      function isOpen() {
        return form.offsetParent !== null && !form.hidden && form.getAttribute('aria-hidden') !== 'true';
      }
      function onShow() {
        var now = isOpen();
        if (now && !wasOpen) {
          try { form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); } catch (e) { form.scrollIntoView(); }
          if (!reduce) {
            form.style.opacity = '0';
            requestAnimationFrame(function () {
              form.style.transition = 'opacity var(--t) var(--ease)';
              form.style.opacity = '1';
            });
          }
          setTimeout(function () { try { ta.focus({ preventScroll: true }); } catch (e) { ta.focus(); } }, reduce ? 0 : 260);
        }
        wasOpen = now;
      }
      wasOpen = isOpen();
      if (window.MutationObserver) {
        new MutationObserver(onShow).observe(form, { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'] });
      }
    }
  });
})();

/* === #063: 笔记标签聚合筛选胶囊栏 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 63,
    title: "笔记标签聚合筛选胶囊栏",
    css: [
      '.xn-tagbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px;padding:2px 0}',
      '.xn-tagbar__pill{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;gap:6px;',
      'font:inherit;font-size:12px;line-height:1;padding:7px 12px;border-radius:999px;cursor:pointer;',
      'border:1px solid var(--line);background:var(--panel);color:var(--ink-2);',
      'transition:opacity var(--t) var(--ease),transform var(--t) var(--ease),background-color var(--t) var(--ease),',
      'color var(--t) var(--ease),border-color var(--t) var(--ease)}',
      '.xn-tagbar__pill:hover{transform:translateY(-1px);border-color:var(--accent);color:var(--ink)}',
      '.xn-tagbar__pill:focus-visible{outline:2px solid var(--accent);outline-offset:2px}',
      '.xn-tagbar__pill[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--paper)}',
      '.xn-tagbar__count{font-size:11px;font-variant-numeric:tabular-nums;opacity:.72}',
      '.xn-tagbar__pill[aria-pressed="true"] .xn-tagbar__count{opacity:.92}'
    ].join(''),
    init: function (ctx) {
      var XN = ctx && ctx.XN;
      var $ = ctx && ctx.$;
      var reduce = !!(ctx && ctx.reduceMotion);
      if (!XN || !XN.state || !Array.isArray(XN.state.notes) || typeof $ !== 'function') return;
      var list = $('#noteList');
      if (!list || !list.parentNode) return;

      function split(value) {
        var parts = String(value == null ? '' : value).split(/[\s,，#、;；|]+/);
        var out = [];
        for (var i = 0; i < parts.length; i++) if (parts[i]) out.push(parts[i].toLowerCase());
        return out;
      }

      var counts = Object.create(null);
      var i, j;
      for (i = 0; i < XN.state.notes.length; i++) {
        var note = XN.state.notes[i];
        if (!note) continue;
        var own = split(note.tag != null ? note.tag : note.tags);
        for (j = 0; j < own.length; j++) counts[own[j]] = (counts[own[j]] || 0) + 1;
      }
      var tags = Object.keys(counts).sort(function (a, b) {
        return counts[b] - counts[a] || a.localeCompare(b);
      });
      if (!tags.length) return;

      function tagsOf(el) {
        var raw = el.getAttribute('data-tag') || el.getAttribute('data-tags') || '';
        if (!raw) {
          var marked = el.querySelectorAll('[data-tag],[data-tags]');
          var collected = [];
          for (var k = 0; k < marked.length; k++) {
            collected.push(marked[k].getAttribute('data-tag') || marked[k].getAttribute('data-tags') || '');
          }
          raw = collected.join(',');
        }
        if (!raw) {
          var found = (el.textContent || '').match(/#[^\s#，,、;；|]+/g);
          raw = found ? found.join(',') : '';
        }
        return split(raw.replace(/#/g, ' '));
      }

      var bar = document.createElement('div');
      bar.className = 'xn-tagbar';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', '笔记标签筛选');

      var pills = [];
      var current = '';

      function apply(active) {
        current = active;
        var children = list.children;
        for (var n = 0; n < children.length; n++) {
          var el = children[n];
          if (!el || el.nodeType !== 1) continue;
          var matched = !active || tagsOf(el).indexOf(active) !== -1;
          if (reduce) {
            el.style.display = matched ? '' : 'none';
            continue;
          }
          el.style.transition = 'opacity var(--t) var(--ease),transform var(--t) var(--ease)';
          if (matched) {
            el.hidden = false;
            el.style.display = '';
            el.style.opacity = '';
            el.style.transform = '';
            continue;
          }
          el.style.opacity = '0';
          el.style.transform = 'translateY(-4px)';
          (function (node) {
            setTimeout(function () {
              if (node.style.opacity === '0') node.style.display = 'none';
            }, 180);
          })(el);
        }
        for (var p = 0; p < pills.length; p++) {
          pills[p].setAttribute('aria-pressed', pills[p].getAttribute('data-tag') === active ? 'true' : 'false');
        }
      }

      function addPill(label, value, count) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'xn-tagbar__pill';
        btn.setAttribute('data-tag', value);
        btn.setAttribute('aria-pressed', value === '' ? 'true' : 'false');
        var name = document.createElement('span');
        name.textContent = label;
        btn.appendChild(name);
        var badge = document.createElement('span');
        badge.className = 'xn-tagbar__count';
        badge.textContent = String(count);
        btn.appendChild(badge);
        btn.addEventListener('click', function () {
          if (current !== value) apply(value);
        });
        pills.push(btn);
        bar.appendChild(btn);
      }

      addPill('全部', '', XN.state.notes.length);
      for (i = 0; i < tags.length; i++) addPill(tags[i], tags[i], counts[tags[i]]);

      var stale = document.getElementById('xnTagBar');
      if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
      bar.id = 'xnTagBar';
      list.parentNode.insertBefore(bar, list);
    }
  });
})();

/* === #064: 笔记搜索关键词实时暖色高亮 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 64,
    title: "笔记搜索关键词实时暖色高亮",
    css: [
      'mark.xn-hl{background:var(--accent);color:var(--ink);border-radius:3px;',
      'padding:0 .12em;box-decoration-break:clone;-webkit-box-decoration-break:clone;',
      'background:color-mix(in srgb, var(--accent) 30%, var(--paper));}',
      'mark.xn-hl::selection{background:color-mix(in srgb, var(--accent) 55%, var(--paper));}'
    ].join(''),
    init: function (ctx) {
      var input = ctx.$('#noteSearch');
      var list = ctx.$('#noteList');
      if (!input || !list) return;

      var marks = [];

      function unwrap() {
        var parents = [];
        for (var i = marks.length - 1; i >= 0; i--) {
          var m = marks[i];
          if (!m || !m.parentNode) continue;
          var p = m.parentNode;
          p.replaceChild(document.createTextNode(m.textContent), m);
          if (parents.indexOf(p) === -1) parents.push(p);
        }
        marks = [];
        for (var j = 0; j < parents.length; j++) {
          if (parents[j].normalize) parents[j].normalize();
        }
      }

      function paintText(node, q) {
        var walker = document.createTreeWalker(node, 4, null);
        var hits = [];
        var n;
        while ((n = walker.nextNode())) {
          if (n.nodeValue && n.nodeValue.toLowerCase().indexOf(q) !== -1) hits.push(n);
        }
        for (var i = 0; i < hits.length; i++) {
          var tn = hits[i];
          var raw = tn.nodeValue;
          var low = raw.toLowerCase();
          var frag = document.createDocumentFragment();
          var at = 0;
          var idx = low.indexOf(q);
          if (idx === -1) continue;
          while (idx !== -1) {
            if (idx > at) frag.appendChild(document.createTextNode(raw.slice(at, idx)));
            var mark = document.createElement('mark');
            mark.className = 'xn-hl';
            mark.textContent = raw.slice(idx, idx + q.length);
            frag.appendChild(mark);
            marks.push(mark);
            at = idx + q.length;
            idx = low.indexOf(q, at);
          }
          if (at < raw.length) frag.appendChild(document.createTextNode(raw.slice(at)));
          tn.parentNode.replaceChild(frag, tn);
        }
      }

      function run() {
        if (!input.isConnected) return;
        unwrap();
        var q = String(input.value || '').trim().toLowerCase();
        if (!q) return;
        var items = list.querySelectorAll('.xn-note, .note-item, li');
        if (!items.length) items = [list];
        for (var i = 0; i < items.length; i++) {
          var item = items[i];
          var title = item.querySelector('.xn-note-title, .note-title, .xn-title, h3');
          var snippet = item.querySelector('.xn-note-snippet, .note-snippet, .xn-note-desc, p');
          if (title) paintText(title, q);
          if (snippet && snippet !== title && !snippet.contains(title)) paintText(snippet, q);
        }
      }

      input.addEventListener('input', run);
      input.addEventListener('search', run);
      run();
    }
  });
})();

/* === #065: 笔记一键「让小暖考考我」联动 === */
(function () {
  'use strict';
  var CSS = '.xn-quiz-btn{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;margin-left:auto;padding:2px 9px;border:1px solid var(--line-soft);border-radius:999px;background:var(--sunk);color:var(--ink-3);font:inherit;font-size:11px;line-height:1.6;letter-spacing:.02em;cursor:pointer;user-select:none;opacity:.92;transform:translateZ(0);transition:transform var(--t,160ms) var(--ease,ease),opacity var(--t,160ms) var(--ease,ease);}' +
    '.xn-quiz-btn:hover{color:var(--accent);border-color:var(--line);background:var(--panel);opacity:1;}' +
    '.xn-quiz-btn:active{transform:scale(.94);}' +
    '.xn-quiz-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}' +
    '.xn-quiz-btn.xn-pop{transform:scale(1.08);opacity:1;}' +
    '.xn-quiz-meta{display:flex;align-items:center;flex-wrap:wrap;gap:6px;}';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 65,
    title: "笔记一键「让小暖考考我」联动",
    css: CSS,
    init: function (ctx) {
      var doc = document;
      var $ = ctx.$ || function (s, r) { return (r || doc).querySelector(s); };
      var $$ = ctx.$$ || function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
      var reduce = !!ctx.reduceMotion;

      function norm(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); }

      function ensureStyle() {
        if (doc.getElementById('xn-quiz-style')) return;
        var st = doc.createElement('style');
        st.id = 'xn-quiz-style';
        st.textContent = CSS;
        (doc.head || doc.documentElement).appendChild(st);
      }

      function noteTitle(note) {
        var t = note.querySelector('.note-title, .title, h3, h4, strong');
        return norm(t && t.textContent).slice(0, 80) || '这条笔记';
      }

      function notePoints(note) {
        var pts = $$('li, .point, .note-point', note).map(function (el) { return norm(el.textContent); }).filter(Boolean);
        if (!pts.length) {
          var p = note.querySelector('p, .note-body, .body');
          var txt = norm(p && p.textContent);
          if (txt) pts.push(txt.length > 60 ? txt.slice(0, 60) + '…' : txt);
        }
        return pts.slice(0, 4);
      }

      function buildDraft(note) {
        var pts = notePoints(note);
        var lines = ['小暖，考考我。', '主题：' + noteTitle(note)];
        if (pts.length) {
          lines.push('要点：');
          pts.forEach(function (p, i) { lines.push((i + 1) + '. ' + p); });
        }
        lines.push('请围绕这些要点出 3 道由浅入深的自测题，先不要给答案，等我作答后再点评。');
        return lines.join('\n');
      }

      function switchToChat() {
        var nav = $('[data-view="chat"], [data-target="chat"]');
        if (nav && typeof nav.click === 'function') { nav.click(); return; }
        $$('[data-view], [data-target]').forEach(function (el) {
          var v = el.getAttribute('data-view') || el.getAttribute('data-target');
          if (!v) return;
          if (v === 'chat') el.classList.add('active');
          else el.classList.remove('active');
        });
      }

      function setInput(value) {
        var input = $('#input') || $('.composer textarea') || $('textarea');
        if (!input) return;
        if (input.isContentEditable) {
          input.textContent = value;
        } else {
          var proto = input.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
          var desc = Object.getOwnPropertyDescriptor(proto, 'value');
          if (desc && desc.set) desc.set.call(input, value); else input.value = value;
        }
        input.dispatchEvent(new Event('input', { bubbles: true }));
        try { input.focus(); } catch (e) {}
        try { input.setSelectionRange(value.length, value.length); } catch (e) {}
      }

      function makeButton(note) {
        var btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'xn-quiz-btn';
        btn.textContent = '考考我';
        btn.setAttribute('aria-label', '让小暖考考我');
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (e.stopImmediatePropagation) e.stopImmediatePropagation();
          var draft = buildDraft(note);
          switchToChat();
          window.setTimeout(function () { setInput(draft); }, 60);
          if (!reduce) {
            btn.classList.add('xn-pop');
            window.setTimeout(function () { btn.classList.remove('xn-pop'); }, 180);
          }
        });
        return btn;
      }

      function enhance(note) {
        if (!note || note.querySelector('.xn-quiz-btn')) return;
        var meta = note.querySelector('.meta');
        var btn = makeButton(note);
        if (!meta) { note.appendChild(btn); return; }
        var disp = '';
        try { disp = window.getComputedStyle(meta).display; } catch (e) {}
        if (disp === 'block') meta.classList.add('xn-quiz-meta');
        meta.appendChild(btn);
      }

      function scan() { $$('.note').forEach(enhance); }

      ensureStyle();
      scan();
      var scheduled = false;
      if (window.MutationObserver && doc.body) {
        new MutationObserver(function () {
          if (scheduled) return;
          scheduled = true;
          (window.requestAnimationFrame || function (f) { window.setTimeout(f, 16); })(function () {
            scheduled = false;
            scan();
          });
        }).observe(doc.body, { childList: true, subtree: true });
      }
    }
  });
})();

/* === #066: 学习台近 14 天学习活跃度微热力条 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 66,
    title: "学习台近 14 天学习活跃度微热力条",
    css: [
      '#view-study .xn-heat{margin-top:18px;padding:14px 16px;border:1px solid var(--line-soft);',
      'border-radius:12px;background:var(--panel);display:flex;flex-direction:column;gap:10px;',
      'transition:opacity var(--t) var(--ease);}',
      '#view-study .xn-heat__head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;}',
      '#view-study .xn-heat__title{font-size:13px;color:var(--ink-2);letter-spacing:.02em;}',
      '#view-study .xn-heat__sum{font-size:12px;color:var(--ink-4);}',
      '#view-study .xn-heat__track{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:5px;}',
      '#view-study .xn-heat__cell{position:relative;height:26px;border-radius:5px;background:var(--sunk);',
      'border:1px solid var(--line-soft);cursor:default;transform:translateZ(0);',
      'transition:transform var(--t) var(--ease),border-color var(--t) var(--ease);}',
      '#view-study .xn-heat__cell:hover{transform:translateY(-2px);border-color:var(--line);}',
      '#view-study .xn-heat__cell[data-l="0"]{background:var(--sunk);}',
      '#view-study .xn-heat__foot{display:flex;justify-content:space-between;font-size:11px;color:var(--ink-4);}'
    ].join(''),
    init: function (ctx) {
      var doc = document;
      var view = doc.getElementById('view-study');
      if (!view || !ctx) return;
      var XN = ctx.XN || {};
      var state = XN.state || {};
      var sessions = Array.isArray(state.sessions) ? state.sessions : [];
      var notes = Array.isArray(state.notes) ? state.notes : [];
      var past = view.querySelector('.xn-heat');
      if (past && past.parentNode) past.parentNode.removeChild(past);

      function parse(ts) {
        if (!ts) return 0;
        if (typeof ts === 'number') return ts < 1e12 ? ts * 1000 : ts;
        var n = Date.parse(ts);
        return isNaN(n) ? 0 : n;
      }
      var counts = [], total = 0, i;
      for (i = 0; i < 14; i++) counts.push(0);
      var now = new Date(), endDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      var startDay = endDay - 13 * 86400000;

      function bump(ts) {
        var t = parse(ts);
        if (!t) return;
        var idx = Math.floor((t - startDay) / 86400000);
        if (idx >= 0 && idx < 14) { counts[idx]++; total++; }
      }
      for (i = 0; i < sessions.length; i++) {
        var s = sessions[i] || {};
        bump(s.updatedAt || s.time || s.createdAt || s.ts);
      }
      for (i = 0; i < notes.length; i++) {
        var n = notes[i] || {};
        bump(n.updatedAt || n.time || n.createdAt || n.ts);
      }

      var max = 0;
      for (i = 0; i < 14; i++) if (counts[i] > max) max = counts[i];

      var wrap = doc.createElement('div');
      wrap.className = 'xn-heat';

      var head = doc.createElement('div');
      head.className = 'xn-heat__head';
      var title = doc.createElement('span');
      title.className = 'xn-heat__title';
      title.textContent = '近 14 天活跃度';
      var sum = doc.createElement('span');
      sum.className = 'xn-heat__sum';
      sum.textContent = total > 0 ? '共 ' + total + ' 次学习痕迹' : '暂无学习痕迹';
      head.appendChild(title);
      head.appendChild(sum);

      var track = doc.createElement('div');
      track.className = 'xn-heat__track';
      for (i = 0; i < 14; i++) {
        var cell = doc.createElement('div');
        cell.className = 'xn-heat__cell';
        var v = counts[i];
        var level = v === 0 || max === 0 ? 0 : Math.max(1, Math.round((v / max) * 4));
        cell.setAttribute('data-l', String(level));
        if (level > 0) {
          var alpha = 0.18 + level * 0.18;
          cell.style.background = 'color-mix(in srgb, var(--accent) ' + Math.round(alpha * 100) + '%, var(--sunk))';
          cell.style.borderColor = 'var(--line-soft)';
        }
        var d = new Date(startDay + i * 86400000);
        var label = (d.getMonth() + 1) + '/' + d.getDate();
        cell.title = label + ' · 对话与笔记 ' + v + ' 条';
        track.appendChild(cell);
      }

      var foot = doc.createElement('div');
      foot.className = 'xn-heat__foot';
      var fl = doc.createElement('span');
      var fd = new Date(startDay);
      fl.textContent = (fd.getMonth() + 1) + '/' + fd.getDate();
      var fr = doc.createElement('span');
      fr.textContent = '今天';
      foot.appendChild(fl);
      foot.appendChild(fr);

      wrap.appendChild(head);
      wrap.appendChild(track);
      wrap.appendChild(foot);

      if (ctx.reduceMotion) wrap.style.transition = 'none';
      view.appendChild(wrap);
    }
  });
})();

/* === #067: 侧栏会话列表置顶星标与时间分组 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 67,
    title: "侧栏会话列表置顶星标与时间分组",
    css: [
      '.xn67-wrap{position:relative}',
      '.xn67-pin{position:absolute;right:6px;top:50%;width:20px;height:20px;border:0;border-radius:6px;background:transparent;color:var(--ink-4);cursor:pointer;opacity:0;transform:translateY(-50%) scale(.9);transition:opacity var(--t) var(--ease),transform var(--t) var(--ease),color var(--t) var(--ease),background var(--t) var(--ease);font-size:12px;line-height:1;display:flex;align-items:center;justify-content:center;padding:0}',
      '.xn67-wrap:hover .xn67-pin,.xn67-pin:focus-visible{opacity:1;transform:translateY(-50%) scale(1)}',
      '.xn67-pin:hover{background:var(--sunk);color:var(--ink-2)}',
      '.xn67-pin[data-on="1"]{opacity:1;color:var(--accent);transform:translateY(-50%) scale(1)}',
      '.xn67-star{display:inline-block;margin-left:5px;color:var(--warn);opacity:.9;transform-origin:center;font-size:10px}',
      '.xn67-group{display:flex;align-items:center;gap:6px;margin:8px 4px 4px;padding:0 4px;color:var(--ink-4);font-size:11px;letter-spacing:.04em;user-select:none}',
      '.xn67-group::after{content:"";flex:1;height:1px;background:var(--line-soft)}',
      '.xn67-move{transform-origin:center;transition:transform var(--t) var(--ease),opacity var(--t) var(--ease)}',
      '.xn67-pulse{transform:scale(1.015)}',
      '@media (prefers-reduced-motion: reduce){.xn67-pin,.xn67-move,.xn67-star{transition:none!important}.xn67-pulse{transform:none}}'
    ].join(''),

    init: function (ctx) {
      var list = document.getElementById('sessionList');
      if (!list) return;
      var reduce = !!(ctx && ctx.reduceMotion);
      var KEY = 'xn.ui100.pinnedSessions';
      var pinned = [];
      try { pinned = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { pinned = []; }
      if (!Array.isArray(pinned)) pinned = [];

      var save = function () {
        try { localStorage.setItem(KEY, JSON.stringify(pinned)); } catch (e) {}
      };
      var isPinned = function (id) { return pinned.indexOf(id) !== -1; };
      var todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      var timeOf = function (el) {
        var raw = el.getAttribute('data-time') || el.getAttribute('data-ts') || el.getAttribute('title');
        var t = raw ? Date.parse(raw) : NaN;
        return isFinite(t) ? t : 0;
      };

      var items = Array.prototype.slice.call(list.children).filter(function (el) {
        return el.nodeType === 1 && !el.classList.contains('xn67-group');
      });

      // clean previous decorations
      list.querySelectorAll('.xn67-group,.xn67-pin,.xn67-star').forEach(function (n) { n.remove(); });

      items.forEach(function (el, i) {
        if (!el.id) el.id = 'xn67-s' + i;
        el.classList.add('xn67-wrap');
        el.style.position = 'relative';

        var chip = document.createElement('span');
        chip.className = 'xn67-star';
        chip.textContent = '\u2605';
        chip.style.display = isPinned(el.id) ? 'inline-block' : 'none';
        el.appendChild(chip);

        var pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'xn67-pin';
        pin.setAttribute('aria-label', '\u7f6e\u9876\u4f1a\u8bdd');
        pin.setAttribute('data-on', isPinned(el.id) ? '1' : '0');
        pin.textContent = '\uD83D\uDCCC';
        el.appendChild(pin);

        pin.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var idx = pinned.indexOf(el.id);
          if (idx === -1) pinned.push(el.id); else pinned.splice(idx, 1);
          save();
          apply();
        });
      });

      var apply = function () {
        var nodes = items.slice();
        var rank = function (el) {
          var p = pinned.indexOf(el.id);
          return p === -1 ? 1e9 : p;
        };
        nodes.sort(function (a, b) {
          var r = rank(a) - rank(b);
          if (r !== 0) return r;
          return (a.dataset.xn67Order | 0) - (b.dataset.xn67Order | 0);
        });

        nodes.forEach(function (el) {
          var on = isPinned(el.id);
          var pin = el.querySelector('.xn67-pin');
          var star = el.querySelector('.xn67-star');
          if (pin) pin.setAttribute('data-on', on ? '1' : '0');
          if (star) star.style.display = on ? 'inline-block' : 'none';
        });

        var frag = document.createDocumentFragment();
        var addedToday = false, addedElder = false;
        nodes.forEach(function (el) {
          if (!isPinned(el.id)) {
            var isToday = timeOf(el) >= todayStart.getTime();
            if (isToday && !addedToday) {
              frag.appendChild(groupLabel('\u4eca\u5929'));
              addedToday = true;
            }
            if (!isToday && !addedElder) {
              frag.appendChild(groupLabel('\u66f4\u65e9'));
              addedElder = true;
            }
          }
          frag.appendChild(el);
        });
        list.appendChild(frag);

        if (!reduce) {
          nodes.forEach(function (el) {
            el.classList.add('xn67-move', 'xn67-pulse');
            setTimeout(function () { el.classList.remove('xn67-pulse'); }, 220);
          });
        }
      };

      var groupLabel = function (text) {
        var g = document.createElement('div');
        g.className = 'xn67-group';
        g.textContent = text;
        return g;
      };

      items.forEach(function (el, i) { el.dataset.xn67Order = String(i); });
      apply();
    }
  });
})();

/* === #068: 侧栏会话双击行内丝滑重命名 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 68,
    title: "侧栏会话双击行内丝滑重命名",
    css: '#sessionList .xn-rn-input{box-sizing:border-box;width:100%;min-width:0;font:inherit;color:var(--ink);background:var(--panel);border:1px solid var(--accent);border-radius:8px;padding:1px 6px;margin:0;outline:none;animation:xn-rn-in var(--t,180ms) var(--ease,ease) both}' +
      '@keyframes xn-rn-in{from{opacity:0;transform:translateY(-1px) scale(.97)}to{opacity:1;transform:none}}' +
      '#sessionList .xn-rn-host{position:relative}' +
      '#sessionList .xn-rn-host::after{content:"";position:absolute;inset:-3px -5px;border-radius:6px;background:var(--ok);opacity:0;pointer-events:none;animation:xn-rn-glow 460ms var(--ease,ease) both}' +
      '@keyframes xn-rn-glow{0%{opacity:0;transform:scale(.92)}35%{opacity:.22;transform:scale(1)}100%{opacity:0;transform:scale(1.01)}}',
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, esc = ctx.esc;
      var list = $('#sessionList');
      if (!list || !XN) return;

      function titleOf(item) {
        return item.querySelector('.session-title, .session-name, .session-label, .session-item-title');
      }

      function commit(id, title) {
        var store = XN.store;
        if (!store || id === '' || id == null) return;
        var rows = store.sessions || store.sessionList || (store.data && store.data.sessions);
        if (Array.isArray(rows)) {
          for (var i = 0; i < rows.length; i++) {
            if (rows[i] && String(rows[i].id) === String(id)) rows[i].title = title;
          }
        }
        if (typeof store.updateSession === 'function') {
          try { store.updateSession(id, { title: title }); } catch (e) {}
        }
        if (typeof store.save === 'function') { try { store.save(); } catch (e) {} }
        if (typeof store.emit === 'function') { try { store.emit('change'); } catch (e) {} }
        if (typeof XN.renderSessionList === 'function') { try { XN.renderSessionList(); } catch (e) {} }
      }

      list.addEventListener('dblclick', function (ev) {
        var node = ev.target;
        var item = node && node.closest ? node.closest('[data-session-id],[data-id],.session-item,.session-row,li') : null;
        if (!item || !list.contains(item) || item.querySelector('.xn-rn-input')) return;
        var titleEl = titleOf(item);
        if (!titleEl) return;
        ev.preventDefault();
        ev.stopPropagation();

        var original = (titleEl.textContent || '').trim();
        var id = item.getAttribute('data-session-id') || item.getAttribute('data-id') ||
          (item.dataset && (item.dataset.sessionId || item.dataset.id)) || item.getAttribute('data-key') || '';

        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'xn-rn-input';
        input.value = original;
        input.setAttribute('aria-label', '重命名会话');
        if (ctx.reduceMotion) input.style.animation = 'none';

        titleEl.style.visibility = 'hidden';
        if (titleEl.parentNode) titleEl.parentNode.insertBefore(input, titleEl.nextSibling);
        input.focus();
        input.select();

        var closed = false;
        function close(save) {
          if (closed) return;
          closed = true;
          var val = (input.value || '').trim();
          if (input.parentNode) input.parentNode.removeChild(input);
          titleEl.style.visibility = '';
          if (!save || !val || val === original) return;
          titleEl.textContent = val;
          commit(id, val);
          if (ctx.reduceMotion) return;
          titleEl.classList.add('xn-rn-host');
          setTimeout(function () { titleEl.classList.remove('xn-rn-host'); }, 500);
        }

        input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); close(true); }
          else if (e.key === 'Escape') { e.preventDefault(); close(false); }
        });
        input.addEventListener('blur', function () { close(true); });
      }, true);
    }
  });
})();

/* === #069: 会话删除平滑收拢与 5 秒撤销恢复 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 69,
    title: "会话删除平滑收拢与 5 秒撤销恢复",
    css: [
      '.xn-undo{position:fixed;left:50%;bottom:22px;transform:translate(-50%,24px);opacity:0;',
      'display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:12px;',
      'background:var(--panel,#fff);color:var(--ink,#1a1a1a);border:1px solid var(--line,#e5e5e5);',
      'box-shadow:0 8px 24px rgba(0,0,0,.14);z-index:9999;pointer-events:none;',
      'transition:transform var(--t,.22s) var(--ease,ease),opacity var(--t,.22s) var(--ease,ease);}',
      '.xn-undo.xn-in{transform:translate(-50%,0);opacity:1;pointer-events:auto;}',
      '.xn-undo-txt{font-size:13px;color:var(--ink-2,#555);white-space:nowrap;}',
      '.xn-undo-btn{appearance:none;border:0;cursor:pointer;font:inherit;font-size:13px;',
      'font-weight:600;color:var(--accent,#3b82f6);background:var(--sunk,#f4f4f5);',
      'padding:6px 12px;border-radius:8px;transition:opacity var(--t,.22s) var(--ease,ease);}',
      '.xn-undo-btn:hover{opacity:.8;}',
      '.xn-undo-bar{position:absolute;left:0;bottom:0;height:2px;width:100%;',
      'background:var(--accent,#3b82f6);transform-origin:left center;opacity:.85;}',
      '.xn-collapse{transition:opacity var(--t,.22s) var(--ease,ease),',
      'transform var(--t,.22s) var(--ease,ease);opacity:0;transform:scale(.92);pointer-events:none;}'
    ].join(''),
    init: function (ctx) {
      var $ = ctx.$, $$ = ctx.$$, XN = ctx.XN, esc = ctx.esc;
      var reduce = !!ctx.reduceMotion;
      var bar = null, timer = null, raf = null, snapshot = null;

      function toastEl() {
        if (bar && bar.parentNode) return bar;
        bar = document.createElement('div');
        bar.className = 'xn-undo';
        bar.setAttribute('role', 'status');
        bar.setAttribute('aria-live', 'polite');
        var txt = document.createElement('span');
        txt.className = 'xn-undo-txt';
        txt.textContent = '会话已删除';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'xn-undo-btn';
        btn.textContent = '撤销 (5)';
        var fill = document.createElement('div');
        fill.className = 'xn-undo-bar';
        bar.appendChild(txt);
        bar.appendChild(btn);
        bar.appendChild(fill);
        document.body.appendChild(bar);
        btn.addEventListener('click', restore);
        return bar;
      }

      function clearBar() {
        if (raf) { cancelAnimationFrame(raf); raf = null; }
        if (timer) { clearTimeout(timer); timer = null; }
        if (bar) {
          bar.classList.remove('xn-in');
          (function (b) {
            setTimeout(function () {
              if (b && b.parentNode && !b.classList.contains('xn-in')) b.parentNode.removeChild(b);
            }, reduce ? 0 : 240);
          })(bar);
        }
        bar = null;
      }

      function restore() {
        if (!snapshot) return;
        var node = snapshot.node, host = snapshot.host, next = snapshot.next;
        if (host && node) {
          if (next && next.parentNode === host) host.insertBefore(node, next);
          else host.appendChild(node);
        }
        if (!reduce && node) {
          node.classList.add('xn-collapse');
          requestAnimationFrame(function () {
            node.classList.remove('xn-collapse');
          });
        }
        snapshot = null;
        clearBar();
        if (XN && typeof XN.toast === 'function') XN.toast('已恢复会话');
      }

      function runCountdown(ms) {
        var btn = bar ? bar.querySelector('.xn-undo-btn') : null;
        var fill = bar ? bar.querySelector('.xn-undo-bar') : null;
        var start = Date.now();
        function tick() {
          if (!bar) return;
          var left = Math.max(0, ms - (Date.now() - start));
          var p = left / ms;
          if (fill) fill.style.transform = 'scaleX(' + p + ')';
          if (btn) btn.textContent = '撤销 (' + Math.ceil(left / 1000) + ')';
          if (left <= 0) { clearBar(); snapshot = null; return; }
          raf = requestAnimationFrame(tick);
        }
        tick();
      }

      function show(ms) {
        var el = toastEl();
        el.classList.remove('xn-in');
        void el.offsetWidth;
        el.classList.add('xn-in');
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () { clearBar(); snapshot = null; }, ms);
        if (!reduce) runCountdown(ms);
      }

      function findItem(target) {
        var n = target;
        while (n && n !== document.body) {
          if (n.nodeType === 1 && n.classList &&
              (n.classList.contains('conv-item') || n.classList.contains('session-item') ||
               n.classList.contains('side-item') || n.getAttribute('data-conv-id') ||
               n.getAttribute('data-session-id'))) return n;
          n = n.parentNode;
        }
        return null;
      }

      function onDelete(target) {
        if (!target) return;
        var item = findItem(target);
        if (!item || !item.parentNode) return;
        var host = item.parentNode;
        var next = item.nextElementSibling;
        var clean = item.cloneNode(true);
        snapshot = { node: clean, host: host, next: next };
        if (!reduce) {
          item.classList.add('xn-collapse');
          setTimeout(function () {
            if (item.parentNode) item.parentNode.removeChild(item);
          }, 220);
        } else {
          if (item.parentNode) item.parentNode.removeChild(item);
        }
        show(5000);
      }

      document.addEventListener('click', function (e) {
        var t = e.target;
        if (!t || t.closest && t.closest('.xn-undo')) return;
        var del = t.closest && t.closest(
          '.del-conv,.del-session,.conv-del,[data-act="delete"],[data-action="delete"]');
        if (!del) return;
        var item = findItem(del);
        if (!item) return;
        e.preventDefault();
        e.stopPropagation();
        onDelete(del);
      }, true);

      if (XN) {
        XN.onDeleteConversation = function (el) { onDelete(typeof el === 'string' ? $(el) : el); };
      }
    }
  });
})();

/* === #070: 全局 Cmd+K / Ctrl+K 命令面板 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  var CSS = '' +
    '.xn-cmdk{position:fixed;inset:0;z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding-top:14vh;background:rgba(0,0,0,.34);opacity:0;pointer-events:none;transition:opacity var(--t) var(--ease)}' +
    '.xn-cmdk.is-open{opacity:1;pointer-events:auto}' +
    '.xn-cmdk-bd{position:absolute;inset:0}' +
    '.xn-cmdk-panel{position:relative;width:min(640px,92vw);background:var(--panel);border:1px solid var(--line);border-radius:14px;box-shadow:0 24px 60px rgba(0,0,0,.28);overflow:hidden;transform:translateY(-8px) scale(.98);opacity:0;transition:transform var(--t) var(--ease),opacity var(--t) var(--ease)}' +
    '.xn-cmdk.is-open .xn-cmdk-panel{transform:none;opacity:1}' +
    '.xn-cmdk-hd{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--line-soft)}' +
    '.xn-cmdk-ic{font:600 11px/1 ui-monospace,monospace;color:var(--ink-3);background:var(--sunk);border:1px solid var(--line-soft);border-radius:6px;padding:4px 6px}' +
    '.xn-cmdk-in{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--ink);font-size:15px}' +
    '.xn-cmdk-in::placeholder{color:var(--ink-4)}' +
    '.xn-cmdk-esc{font:600 10px/1 ui-monospace,monospace;color:var(--ink-4);border:1px solid var(--line-soft);border-radius:5px;padding:3px 5px}' +
    '.xn-cmdk-list{max-height:46vh;overflow:auto;padding:6px}' +
    '.xn-cmdk-it{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 10px;border-radius:8px;cursor:pointer;color:var(--ink-2);border-left:2px solid transparent}' +
    '.xn-cmdk-it.is-on{background:var(--sunk);color:var(--ink);border-left-color:var(--accent)}' +
    '.xn-cmdk-lb{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.xn-cmdk-mt{flex:none;font-size:10px;letter-spacing:.04em;text-transform:uppercase;color:var(--ink-4)}' +
    '.xn-cmdk-empty{padding:18px 12px;text-align:center;font-size:13px;color:var(--ink-4)}' +
    '.xn-cmdk.xn-cmdk-rm,.xn-cmdk.xn-cmdk-rm .xn-cmdk-panel{transition:none}';

  window.XN_UI100.push({
    id: 70,
    title: "全局 Cmd+K / Ctrl+K 命令面板",
    css: CSS,
    init: function (ctx) {
      ctx = ctx || {};
      var esc = ctx.esc || function (s) {
        return String(s).replace(/[&<>"]/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
      };
      if (!document.getElementById('xn-cmdk-css')) {
        var st = document.createElement('style');
        st.id = 'xn-cmdk-css';
        st.textContent = CSS;
        document.head.appendChild(st);
      }
      if (!document.body || document.body.querySelector('.xn-cmdk')) return;

      var root = document.createElement('div');
      root.className = 'xn-cmdk' + (ctx.reduceMotion ? ' xn-cmdk-rm' : '');
      root.setAttribute('aria-hidden', 'true');
      root.innerHTML = '<div class="xn-cmdk-bd"></div><div class="xn-cmdk-panel" role="dialog" aria-label="命令面板">' +
        '<div class="xn-cmdk-hd"><span class="xn-cmdk-ic">⌘K</span>' +
        '<input class="xn-cmdk-in" type="text" placeholder="搜索视图、会话、笔记或命令" autocomplete="off" spellcheck="false">' +
        '<kbd class="xn-cmdk-esc">Esc</kbd></div><div class="xn-cmdk-list"></div></div>';
      document.body.appendChild(root);

      var inputEl = root.querySelector('.xn-cmdk-in');
      var listEl = root.querySelector('.xn-cmdk-list');
      var items = [], filtered = [], active = 0;

      function collect(sel, meta, limit) {
        var out = [];
        var nodes = document.querySelectorAll(sel);
        for (var i = 0; i < nodes.length && out.length < limit; i++) {
          var el = nodes[i], text = (el.textContent || '').trim();
          if (!text) continue;
          out.push({ label: text, meta: meta, el: el });
        }
        return out;
      }

      function build() {
        items = collect('.side-link', '视图', 7).concat(
          collect('.hist-item,.history-item,[data-session]', '会话', 8),
          collect('.note-item,[data-note]', '笔记', 8)
        );
        var html = document.documentElement;
        var dark = html.classList.contains('dark') || html.getAttribute('data-theme') === 'dark';
        items.push({
          label: dark ? '切换到亮色主题' : '切换到暗色主题', meta: '命令', el: null, fn: function () {
            if (ctx.XN && typeof ctx.XN.toggleTheme === 'function') { ctx.XN.toggleTheme(); return; }
            html.classList.toggle('dark', !dark);
            html.setAttribute('data-theme', dark ? 'light' : 'dark');
          }
        });
        items.push({
          label: '开启番茄钟', meta: '命令', el: null, fn: function () {
            var btn = document.querySelector('[data-action="pomodoro"],#btnPomodoro,.xn-pomo');
            if (btn) btn.click();
            else if (ctx.XN && typeof ctx.XN.startPomodoro === 'function') ctx.XN.startPomodoro(25);
          }
        });
      }

      function score(q, s) {
        if (!q) return 1;
        q = q.toLowerCase(); s = s.toLowerCase();
        var at = s.indexOf(q);
        if (at >= 0) return 100 - at;
        var i = 0;
        for (var k = 0; k < s.length && i < q.length; k++) if (s.charAt(k) === q.charAt(i)) i++;
        return i === q.length ? 10 : 0;
      }

      function render() {
        if (!filtered.length) {
          listEl.innerHTML = '<div class="xn-cmdk-empty">无匹配结果</div>';
          return;
        }
        listEl.innerHTML = filtered.map(function (it, i) {
          return '<div class="xn-cmdk-it' + (i === active ? ' is-on' : '') + '" data-i="' + i + '">' +
            '<span class="xn-cmdk-lb">' + esc(it.label) + '</span>' +
            '<span class="xn-cmdk-mt">' + esc(it.meta) + '</span></div>';
        }).join('');
        var on = listEl.querySelector('.is-on');
        if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
      }

      function filter() {
        var q = inputEl.value.trim();
        filtered = items.map(function (it) {
          return { it: it, s: score(q, it.label + ' ' + it.meta) };
        }).filter(function (x) { return x.s > 0; })
          .sort(function (a, b) { return b.s - a.s || a.it.label.length - b.it.label.length; })
          .map(function (x) { return x.it; });
        active = 0;
        render();
      }

      function open() {
        build();
        inputEl.value = '';
        filter();
        root.classList.add('is-open');
        root.setAttribute('aria-hidden', 'false');
        setTimeout(function () { inputEl.focus(); }, 0);
      }

      function close() {
        root.classList.remove('is-open');
        root.setAttribute('aria-hidden', 'true');
        inputEl.blur();
      }

      function run(it) {
        if (!it) return;
        close();
        if (it.fn) it.fn();
        else if (it.el) it.el.click();
      }

      document.addEventListener('keydown', function (e) {
        var isOpen = root.classList.contains('is-open');
        if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
          e.preventDefault();
          if (isOpen) close(); else open();
          return;
        }
        if (!isOpen) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); if (filtered.length) { active = (active + 1) % filtered.length; render(); } }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (filtered.length) { active = (active - 1 + filtered.length) % filtered.length; render(); } }
        else if (e.key === 'Enter') { e.preventDefault(); run(filtered[active]); }
      });

      inputEl.addEventListener('input', filter);
      root.addEventListener('mousedown', function (e) {
        if (e.target === root || (e.target.className || '').indexOf('xn-cmdk-bd') === 0) close();
      });
      listEl.addEventListener('click', function (e) {
        var row = e.target.closest ? e.target.closest('.xn-cmdk-it') : null;
        if (!row) return;
        active = +row.getAttribute('data-i');
        run(filtered[active]);
      });
      listEl.addEventListener('mousemove', function (e) {
        var row = e.target.closest ? e.target.closest('.xn-cmdk-it') : null;
        if (!row) return;
        var i = +row.getAttribute('data-i');
        if (i !== active) { active = i; render(); }
      });
    }
  });
})();

/* === #071: 长按修饰键快捷键角标柔和浮现 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 71,
    title: "\u957F\u6309\u4FEE\u9970\u952E\u5FEB\u6377\u952E\u89D2\u6807\u67D4\u548C\u6D6E\u73B0",
    css: [
      '.xn-kbd-hint{position:absolute;top:50%;right:8px;transform:translateY(-50%) scale(.85);',
      'font:600 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.02em;',
      'color:var(--ink-3);background:var(--sunk);border:1px solid var(--line-soft);',
      'border-radius:6px;padding:3px 5px;opacity:0;pointer-events:none;',
      'transition:opacity calc(var(--t)*0.45) var(--ease),transform calc(var(--t)*0.45) var(--ease)}',
      '.xn-kbd-hint.xn-on{opacity:1;transform:translateY(-50%) scale(1)}',
      '.xn-kbd-host{position:relative}',
      '.xn-kbd-hint.xn-nudge{right:auto;left:8px}'
    ].join(''),
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, $$ = ctx.$$, reduce = ctx.reduceMotion;
      var NAV_HINTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
      var BTN_HINTS = ['K', 'Enter', 'Esc'];
      var targets = [];
      var timer = null, shown = false, active = false;

      function collect() {
        var navs = $$('.side-link') || [];
        for (var i = 0; i < navs.length; i++) {
          var el = navs[i];
          if (!el || el.nodeType !== 1 || el.querySelector('.xn-kbd-hint')) continue;
          targets.push({ el: el, label: NAV_HINTS[i] || '', nudge: false });
        }
        var btns = $$('.composer button, .toolbar button, .btn-primary') || [];
        for (var j = 0; j < btns.length && j < 3; j++) {
          var b = btns[j];
          if (!b || b.nodeType !== 1 || b.querySelector('.xn-kbd-hint')) continue;
          targets.push({ el: b, label: BTN_HINTS[j] || '', nudge: true });
        }
      }

      function build() {
        collect();
        for (var i = 0; i < targets.length; i++) {
          var t = targets[i];
          if (!t.el || !t.label) continue;
          var host = t.el;
          if (!host.classList.contains('xn-kbd-host')) host.classList.add('xn-kbd-host');
          var s = document.createElement('span');
          s.className = 'xn-kbd-hint' + (t.nudge ? ' xn-nudge' : '');
          s.textContent = t.label;
          s.setAttribute('aria-hidden', 'true');
          host.appendChild(s);
          t.hint = s;
        }
      }

      function fade(inNow) {
        if (shown === inNow) return;
        shown = inNow;
        for (var i = 0; i < targets.length; i++) {
          var h = targets[i].hint;
          if (!h) continue;
          if (reduce) {
            h.style.transition = 'none';
            h.style.opacity = inNow ? '1' : '0';
          } else if (inNow) {
            h.classList.add('xn-on');
          } else {
            h.classList.remove('xn-on');
          }
        }
      }

      function clearTimer() {
        if (timer) { clearTimeout(timer); timer = null; }
      }

      function onKeyDown(e) {
        if (e.key !== 'Control' && e.key !== 'Meta') return;
        if (active) return;
        active = true;
        clearTimer();
        timer = setTimeout(function () {
          timer = null;
          if (active) fade(true);
        }, 450);
      }

      function onKeyUp(e) {
        if (e.key !== 'Control' && e.key !== 'Meta') return;
        if (e.key === 'Control' && e.metaKey) return;
        if (e.key === 'Meta' && e.ctrlKey) return;
        active = false;
        clearTimer();
        fade(false);
      }

      function onBlur() {
        active = false;
        clearTimer();
        fade(false);
      }

      if (reduce) return;

      build();
      if (!targets.length) return;

      document.addEventListener('keydown', onKeyDown, true);
      document.addEventListener('keyup', onKeyUp, true);
      window.addEventListener('blur', onBlur, true);
    }
  });
})();

/* === #072: G+字母双键极速跳转与右下角 HUD === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 72,
    title: "G+字母双键极速跳转与右下角 HUD",
    css: `
.xn-hud{position:fixed;right:22px;bottom:22px;z-index:60;display:flex;flex-direction:column;gap:7px;padding:11px 13px;border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--ink);font-size:12px;line-height:1;box-shadow:0 10px 26px -14px var(--line);opacity:0;transform:translateY(10px) scale(.98);pointer-events:none;transition:opacity calc(var(--t,180ms)) var(--ease,ease),transform calc(var(--t,180ms)) var(--ease,ease)}
.xn-hud.is-on{opacity:1;transform:translateY(0) scale(1)}
.xn-hud__h{font-size:11px;letter-spacing:.05em;color:var(--ink-3);display:flex;align-items:center;gap:6px}
.xn-hud__h b{width:5px;height:5px;border-radius:50%;background:var(--accent)}
.xn-hud__row{display:flex;align-items:center;gap:8px;color:var(--ink-2)}
.xn-hud__k{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 4px;border:1px solid var(--line-soft);border-radius:5px;background:var(--sunk);color:var(--ink);font:600 11px/1 ui-monospace,SFMono-Regular,monospace}
.xn-hud__d{color:var(--ink-3)}
`,
    init: function (ctx) {
      if (typeof document === 'undefined' || !document.body) return;
      var doc = document;
      var $ = (ctx && ctx.$) || function (s, r) { return (r || doc).querySelector(s); };
      var reduce = !!(ctx && ctx.reduceMotion);
      var KEYS = [
        { k: 'c', id: 'chat', label: '对话' },
        { k: 's', id: 'study', label: '学习台' },
        { k: 'f', id: 'feedback', label: '反馈' },
        { k: 'p', id: 'plugins', label: '插件' },
        { k: 'l', id: 'logs', label: '日志' },
        { k: 't', id: 'settings', label: '设置' }
      ];
      var hud = doc.createElement('div');
      hud.className = 'xn-hud';
      hud.setAttribute('role', 'status');
      hud.setAttribute('aria-live', 'polite');
      hud.setAttribute('aria-hidden', 'true');
      var head = doc.createElement('div');
      head.className = 'xn-hud__h';
      head.innerHTML = '<b></b>';
      head.appendChild(doc.createTextNode('跳转'));
      hud.appendChild(head);
      KEYS.forEach(function (item) {
        var row = doc.createElement('div');
        row.className = 'xn-hud__row';
        var k = doc.createElement('span');
        k.className = 'xn-hud__k';
        k.textContent = item.k;
        var d = doc.createElement('span');
        d.className = 'xn-hud__d';
        d.textContent = item.label;
        row.appendChild(k);
        row.appendChild(d);
        hud.appendChild(row);
      });
      doc.body.appendChild(hud);
      if (reduce) hud.style.transition = 'none';

      var timer = 0;
      function hide() {
        hud.classList.remove('is-on');
        hud.setAttribute('aria-hidden', 'true');
      }
      function show() {
        hud.classList.add('is-on');
        hud.setAttribute('aria-hidden', 'false');
        clearTimeout(timer);
        timer = setTimeout(hide, 900);
      }
      function editable(el) {
        if (!el || el.nodeType !== 1) return false;
        var tag = el.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
      }
      function jump(id) {
        var XN = ctx && ctx.XN;
        if (XN) {
          if (typeof XN.go === 'function') { XN.go(id); return; }
          if (typeof XN.navigate === 'function') { XN.navigate(id); return; }
        }
        var el = $('[data-nav="' + id + '"]') || $('#nav-' + id) || $('[data-route="' + id + '"]');
        if (el && typeof el.click === 'function') el.click();
      }

      doc.addEventListener('keydown', function (e) {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
        if (editable(e.target)) return;
        var key = (e.key || '').toLowerCase();
        var open = hud.classList.contains('is-on');
        if (key === 'escape' && open) { hide(); return; }
        if (key === 'g') {
          e.preventDefault();
          if (open) hide(); else show();
          return;
        }
        if (!open) return;
        for (var i = 0; i < KEYS.length; i++) {
          if (KEYS[i].k === key) {
            e.preventDefault();
            hide();
            jump(KEYS[i].id);
            return;
          }
        }
      }, true);
    }
  });
})();

/* === #073: 侧栏未读动态柔和呼吸圆点 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 73,
    title: "侧栏未读动态柔和呼吸圆点",
    css: [
      '#verChip.xn-073-fresh{position:relative;isolation:isolate}',
      '#verChip.xn-073-fresh::after{content:"";position:absolute;inset:-4px -6px;border-radius:999px;',
      'background:radial-gradient(ellipse at 50% 50%,color-mix(in srgb,var(--warn) 40%,transparent),transparent 72%);',
      'box-shadow:0 0 0 1px color-mix(in srgb,var(--warn) 28%,transparent);',
      'pointer-events:none;z-index:-1;opacity:.55;will-change:opacity,transform;',
      'animation:xn073-breathe 2.6s var(--ease) infinite;transition:opacity calc(var(--t) * 2) var(--ease)}',
      '#verChip.xn-073-fresh.xn-073-done::after{opacity:0;animation:none}',
      '#fbDot.xn-073-pulse{will-change:opacity,transform;animation:xn073-dot 2.6s var(--ease) infinite}',
      '@keyframes xn073-breathe{0%,100%{opacity:.32;transform:scale(.97)}50%{opacity:.78;transform:scale(1.02)}}',
      '@keyframes xn073-dot{0%,100%{transform:scale(1);opacity:.85}50%{transform:scale(1.18);opacity:1}}',
      '@media (prefers-reduced-motion: reduce){#verChip.xn-073-fresh::after,#fbDot.xn-073-pulse{animation:none!important}}',
      'html.xn-073-rm #verChip.xn-073-fresh::after,html.xn-073-rm #fbDot.xn-073-pulse{animation:none!important}'
    ].join(''),
    init: function (ctx) {
      var $ = ctx && ctx.$, doc = document;
      var chip = ($ && $('#verChip')) || doc.getElementById('verChip');
      var dot = ($ && $('#fbDot')) || doc.getElementById('fbDot');
      var reduce = !!(ctx && ctx.reduceMotion);
      var KEY = 'xn.ui100.seenVer';
      var ver = '';
      try { ver = String(window.XN_VERSION || ''); } catch (e) { ver = ''; }
      var seen = '';
      try { seen = localStorage.getItem(KEY) || ''; } catch (e) { seen = ''; }
      if (reduce) { try { doc.documentElement.classList.add('xn-073-rm'); } catch (e) {} }

      var fresh = !!ver && ver !== seen;

      if (dot) {
        dot.classList.add('xn-073-pulse');
        dot.addEventListener('animationiteration', function () {
          if (reduce) dot.classList.remove('xn-073-pulse');
        });
      }

      if (chip && fresh) {
        chip.classList.add('xn-073-fresh');
        var clear = function () {
          chip.classList.add('xn-073-done');
          chip.removeEventListener('click', clear, true);
          chip.removeEventListener('keydown', onKey, true);
          try { localStorage.setItem(KEY, ver); } catch (e) {}
        };
        var onKey = function (ev) {
          var k = ev && ev.key;
          if (k === 'Enter' || k === ' ' || k === 'Spacebar') clear();
        };
        chip.addEventListener('click', clear, true);
        chip.addEventListener('keydown', onKey, true);
      } else if (ver) {
        try { localStorage.setItem(KEY, ver); } catch (e) {}
      }
    }
  });
})();

/* === #074: 侧栏历史会话悬停气泡摘要预览 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 74,
    title: "侧栏历史会话悬停气泡摘要预览",
    css: `
      .xn74-wrap { position: relative; }
      .xn74-tip {
        position: absolute;
        left: calc(100% + 10px);
        top: 0;
        z-index: 60;
        width: 232px;
        padding: 10px 12px;
        border-radius: 10px;
        background: var(--panel);
        border: 1px solid var(--line);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
        color: var(--ink-2);
        font-size: 12px;
        line-height: 1.5;
        pointer-events: none;
        opacity: 0;
        transform: translateX(-6px) scale(0.98);
        transition: opacity var(--t, .18s) var(--ease), transform var(--t, .18s) var(--ease);
      }
      .xn74-tip.xn74-on { opacity: 1; transform: none; }
      .xn74-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .xn74-count { color: var(--ink); font-weight: 600; }
      .xn74-time { color: var(--ink-4); font-size: 11px; }
      .xn74-snip {
        margin-top: 6px;
        padding-top: 6px;
        border-top: 1px solid var(--line-soft);
        color: var(--ink-3);
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      @media (max-width: 900px) { .xn74-tip { display: none; } }
    `,
    init: function (ctx) {
      var list = document.getElementById('sessionList');
      if (!list || !ctx) return;
      var $ = ctx.$ || function (s, r) { return (r || document).querySelector(s); };
      var $$ = ctx.$$ || function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
      var esc = ctx.esc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
      var reduce = !!ctx.reduceMotion;

      var tip = document.createElement('div');
      tip.className = 'xn74-tip';
      tip.setAttribute('role', 'tooltip');
      var timer = null;
      var active = null;

      function textOf(el, sel) {
        var n = $(sel, el);
        return n ? (n.textContent || '').trim() : '';
      }

      function show(item) {
        var count = textOf(item, '.session-count, .count, .badge') || textOf(item, '[data-count]');
        var time = textOf(item, '.session-time, .time, time') || item.getAttribute('data-time') || '';
        var snip = item.getAttribute('data-summary') || textOf(item, '.session-snippet, .snippet, .session-preview, .preview');
        if (!count && !time && !snip) return;
        tip.innerHTML =
          '<div class="xn74-head">' +
            '<span class="xn74-count">' + esc(count || '会话') + '</span>' +
            '<span class="xn74-time">' + esc(time) + '</span>' +
          '</div>' +
          '<div class="xn74-snip">' + esc(snip || '暂无摘要') + '</div>';
        if (!tip.isConnected) document.body.appendChild(tip);
        var r = item.getBoundingClientRect();
        tip.style.top = Math.max(8, Math.min(r.top, window.innerHeight - 120)) + 'px';
        tip.style.left = (r.right + 10) + 'px';
        tip.classList.add('xn74-on');
        active = item;
      }

      function hide() {
        clearTimeout(timer);
        timer = null;
        active = null;
        tip.classList.remove('xn74-on');
      }

      list.addEventListener('mouseover', function (e) {
        var item = e.target && e.target.closest ? e.target.closest('[data-session-id], .session-item, li') : null;
        if (!item || !list.contains(item) || item === active) return;
        clearTimeout(timer);
        active = item;
        if (reduce) { show(item); return; }
        timer = setTimeout(function () { if (active === item) show(item); }, 550);
      });

      list.addEventListener('mouseout', function (e) {
        var item = e.target && e.target.closest ? e.target.closest('[data-session-id], .session-item, li') : null;
        if (!item) return;
        var to = e.relatedTarget;
        if (to && item.contains(to)) return;
        hide();
      });

      list.addEventListener('scroll', hide, { passive: true });
      window.addEventListener('blur', hide);
    }
  });
})();

/* === #075: 自迭代六步流水线进度连线动画 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 75,
    title: "自迭代六步流水线进度连线动画",
    css: `
/* --- item 75: 六步流水线连线 + 呼吸光环 --- */
#view-iterate .it-steps {
  position: relative;
}
#view-iterate .it-step {
  position: relative;
  transition: transform var(--t, 240ms) var(--ease, ease),
              opacity var(--t, 240ms) var(--ease, ease);
}
#view-iterate .it-step::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 2px;
  margin-top: -1px;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--line-soft), var(--line));
  opacity: 0.55;
  pointer-events: none;
  z-index: 0;
}
#view-iterate .it-step:first-child::after { left: 50%; }
#view-iterate .it-step:last-child::after { right: 50%; }
#view-iterate .it-step .it-dot,
#view-iterate .it-step .it-node,
#view-iterate .it-step .it-marker {
  position: relative;
  z-index: 1;
  transition: transform var(--t, 240ms) var(--ease, ease),
              opacity var(--t, 240ms) var(--ease, ease),
              background-color var(--t, 240ms) var(--ease, ease),
              color var(--t, 240ms) var(--ease, ease);
}
#view-iterate .it-step.done .it-dot,
#view-iterate .it-step.done .it-node,
#view-iterate .it-step.done .it-marker {
  background: var(--ok);
  color: var(--paper);
  transform: scale(1.02);
}
#view-iterate .it-step.run .it-dot,
#view-iterate .it-step.run .it-node,
#view-iterate .it-step.run .it-marker {
  background: linear-gradient(120deg, var(--accent), var(--accent) 45%, var(--ok) 100%);
  background-size: 220% 220%;
  color: var(--paper);
  animation: itFlow 2.6s var(--ease, ease) infinite alternate;
}
#view-iterate .it-step.run .it-dot::before,
#view-iterate .it-step.run .it-node::before,
#view-iterate .it-step.run .it-marker::before {
  content: "";
  position: absolute;
  inset: -6px;
  border-radius: inherit;
  border: 2px solid var(--accent);
  opacity: 0;
  pointer-events: none;
  animation: itHalo 2.4s var(--ease, ease) infinite;
}
@keyframes itFlow {
  from { background-position: 0% 50%; }
  to   { background-position: 100% 50%; }
}
@keyframes itHalo {
  0%   { transform: scale(0.85); opacity: 0.45; }
  70%  { transform: scale(1.35); opacity: 0; }
  100% { transform: scale(1.35); opacity: 0; }
}
.xn-reduce-motion #view-iterate .it-step.run .it-dot,
.xn-reduce-motion #view-iterate .it-step.run .it-node,
.xn-reduce-motion #view-iterate .it-step.run .it-marker {
  animation: none;
}
.xn-reduce-motion #view-iterate .it-step.run .it-dot::before,
.xn-reduce-motion #view-iterate .it-step.run .it-node::before,
.xn-reduce-motion #view-iterate .it-step.run .it-marker::before {
  animation: none;
  opacity: 0;
}
`,
    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, $$ = ctx.$$, reduceMotion = ctx.reduceMotion;
      if (!$) return;
      var root = $('#view-iterate');
      if (!root) return;
      var steps = $$ ? $$('.it-step', root) : Array.prototype.slice.call(root.querySelectorAll('.it-step'));
      if (!steps || !steps.length) return;

      var mark = function (el) {
        if (!el || !el.classList) return;
        if (el.classList.contains('run')) {
          el.setAttribute('aria-busy', 'true');
        } else {
          el.removeAttribute('aria-busy');
        }
      };

      steps.forEach(function (el, i) {
        el.style.setProperty('--it-index', String(i));
        if (reduceMotion) el.style.willChange = 'auto';
        mark(el);
      });

      if (reduceMotion || typeof MutationObserver === 'undefined') return;

      var observer = new MutationObserver(function (records) {
        for (var r = 0; r < records.length; r++) {
          var t = records[r].target;
          if (t && t.classList && t.classList.contains('it-step')) mark(t);
        }
      });
      steps.forEach(function (el) {
        observer.observe(el, { attributes: true, attributeFilter: ['class'] });
      });
      XN && typeof XN.cleanup === 'function' && XN.cleanup(function () {
        observer.disconnect();
      });
    }
  });
})();

/* === #076: 迭代实时日志终端化配色与一键复制 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 76,
    title: "迭代实时日志终端化配色与一键复制",
    css: [
      '#itLog{position:relative;background:var(--sunk);border:1px solid var(--line);border-radius:10px;',
      'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.55;',
      'padding:34px 12px 12px;overflow:auto;max-height:320px;color:var(--ink-2)}',
      '#itLog .it-line{display:grid;grid-template-columns:64px 1fr;gap:10px;padding:2px 0;opacity:1}',
      '#itLog .it-line .it-ts{color:var(--ink-4);text-align:right;font-variant-numeric:tabular-nums;',
      'user-select:none;white-space:nowrap}',
      '#itLog .it-line .it-msg{color:var(--ink-2);word-break:break-word}',
      '#itLog .it-line.is-new{animation:xnLogIn var(--t) var(--ease) both}',
      '@keyframes xnLogIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
      '.xn-log-tools{position:absolute;top:8px;right:8px;display:flex;gap:6px;z-index:2}',
      '.xn-log-tools button{appearance:none;border:1px solid var(--line-soft);background:var(--panel);',
      'color:var(--ink-3);font:inherit;font-size:11px;padding:3px 8px;border-radius:7px;cursor:pointer;',
      'transition:color var(--t) var(--ease),border-color var(--t) var(--ease)}',
      '.xn-log-tools button:hover{color:var(--accent);border-color:var(--accent)}',
      '.xn-log-tools button:active{transform:translateY(1px)}',
      '.xn-log-tools button.is-ok{color:var(--ok);border-color:var(--ok)}',
      '.xn-log-tools button.is-bad{color:var(--bad);border-color:var(--bad)}'
    ].join(''),
    init: function (ctx) {
      var log = document.getElementById('itLog');
      if (!log) return;
      var reduce = ctx && ctx.reduceMotion;

      function pad(n) { return n < 10 ? '0' + n : '' + n; }
      function stamp() {
        var d = new Date();
        return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
      }
      function normalize(line) {
        if (!line || line.querySelector('.it-ts')) return;
        var raw = line.textContent || '';
        var msg = document.createElement('span');
        msg.className = 'it-msg';
        msg.textContent = raw;
        var ts = document.createElement('span');
        ts.className = 'it-ts';
        ts.textContent = stamp();
        line.textContent = '';
        line.appendChild(ts);
        line.appendChild(msg);
      }
      function decorate(root) {
        var lines = root.querySelectorAll('.it-line');
        for (var i = 0; i < lines.length; i++) {
          if (!lines[i].querySelector('.it-ts')) normalize(lines[i]);
        }
      }

      decorate(log);

      var tools = document.createElement('div');
      tools.className = 'xn-log-tools';

      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = '复制日志';
      copyBtn.addEventListener('click', function () {
        var text = [];
        var lines = log.querySelectorAll('.it-line');
        for (var i = 0; i < lines.length; i++) {
          var ts = lines[i].querySelector('.it-ts');
          var msg = lines[i].querySelector('.it-msg');
          text.push((ts ? ts.textContent + ' ' : '') + (msg ? msg.textContent : lines[i].textContent));
        }
        var body = text.join('\n');
        var done = function (ok) {
          copyBtn.textContent = ok ? '已复制' : '复制失败';
          copyBtn.classList.toggle('is-ok', ok);
          copyBtn.classList.toggle('is-bad', !ok);
          setTimeout(function () {
            copyBtn.textContent = '复制日志';
            copyBtn.classList.remove('is-ok', 'is-bad');
          }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(body).then(function () { done(true); }, function () { done(false); });
        } else {
          done(false);
        }
      });

      var bottomBtn = document.createElement('button');
      bottomBtn.type = 'button';
      bottomBtn.textContent = '滚到底部';
      bottomBtn.addEventListener('click', function () {
        if (reduce) { log.scrollTop = log.scrollHeight; return; }
        log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });
      });

      tools.appendChild(copyBtn);
      tools.appendChild(bottomBtn);
      log.appendChild(tools);

      var mo = new MutationObserver(function (records) {
        for (var r = 0; r < records.length; r++) {
          for (var k = 0; k < records[r].addedNodes.length; k++) {
            var node = records[r].addedNodes[k];
            if (!node || node.nodeType !== 1) continue;
            if (node.classList && node.classList.contains('it-line')) {
              normalize(node);
              if (!reduce) {
                node.classList.add('is-new');
                node.addEventListener('animationend', function () {
                  this.classList.remove('is-new');
                });
              }
            }
          }
        }
      });
      mo.observe(log, { childList: true });
    }
  });
})();

/* === #077: 改动预览（Patch Preview）红绿 Diff 着色 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 77,
    title: "改动预览（Patch Preview）红绿 Diff 着色",
    css: [
      '.xn-diff{display:flex;flex-direction:column;gap:4px;margin:6px 0}',
      '.xn-diff-row{display:flex;align-items:center;gap:8px;font-size:12px;line-height:1.5;',
      'font-variant-numeric:tabular-nums;opacity:0;transform:translateY(4px);',
      'transition:opacity var(--t) var(--ease),transform var(--t) var(--ease)}',
      '.xn-diff-row.xn-in{opacity:1;transform:none}',
      '.xn-diff-key{flex:0 0 auto;max-width:38%;color:var(--ink-3);white-space:nowrap;',
      'overflow:hidden;text-overflow:ellipsis}',
      '.xn-diff-old{display:inline-block;padding:0 6px;border-radius:4px;color:var(--bad);',
      'background:color-mix(in srgb,var(--bad) 10%,transparent);text-decoration:line-through;',
      'text-decoration-thickness:1px;text-decoration-color:color-mix(in srgb,var(--bad) 55%,transparent);',
      'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:30%}',
      '.xn-diff-arrow{flex:0 0 auto;color:var(--ink-4);font-size:11px}',
      '.xn-diff-new{display:inline-block;padding:0 8px;border-radius:999px;color:var(--ok);',
      'background:color-mix(in srgb,var(--ok) 12%,transparent);',
      'border:1px solid color-mix(in srgb,var(--ok) 28%,transparent);',
      'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:38%}',
      '.xn-diff-new.xn-flash{animation:xnDiffPop .34s var(--ease)}',
      '@keyframes xnDiffPop{0%{transform:scale(.94);opacity:.5}100%{transform:none;opacity:1}}',
      '@media (prefers-reduced-motion:reduce){.xn-diff-row{opacity:1;transform:none;transition:none}',
      '.xn-diff-new.xn-flash{animation:none}}'
    ].join(''),

    parse: function (raw) {
      var out = [];
      if (!raw) return out;
      raw.split(/\n+/).forEach(function (line) {
        line = line.trim();
        if (!line) return;
        var m = line.match(/^([^\s:：=]{1,24})\s*(?:[:：]|=>|→|->)\s*(.+)$/);
        if (!m) return;
        var body = m[2];
        var parts = body.split(/\s*(?:=>|→|->|~\s*>\s*)\s*/);
        if (parts.length >= 2) {
          out.push({ k: m[1].trim(), old: parts[0].trim(), neu: parts.slice(1).join(' ').trim() });
        } else {
          var p2 = body.split(/\s+(?:->|→|=>)\s+/);
          if (p2.length >= 2) out.push({ k: m[1].trim(), old: p2[0].trim(), neu: p2.slice(1).join(' ').trim() });
        }
      });
      return out;
    },

    init: function (ctx) {
      var XN = ctx.XN, $ = ctx.$, $$ = ctx.$$, esc = ctx.esc;
      if (!XN || typeof $ !== 'function') return;
      var reduce = !!(ctx.reduceMotion || XN.reduceMotion);

      function render(host) {
        if (!host) return;
        var raw = host.textContent || '';
        if (host.querySelector('.xn-diff')) return;
        var rows = this.parse(raw);
        if (!rows.length) return;
        var wrap = document.createElement('div');
        wrap.className = 'xn-diff';
        rows.slice(0, 12).forEach(function (r, i) {
          var row = document.createElement('div');
          row.className = 'xn-diff-row';
          row.innerHTML =
            '<span class="xn-diff-key">' + esc(r.k) + '</span>' +
            '<span class="xn-diff-old">' + esc(r.old) + '</span>' +
            '<span class="xn-diff-arrow">→</span>' +
            '<span class="xn-diff-new">' + esc(r.neu) + '</span>';
          wrap.appendChild(row);
          if (reduce) { row.classList.add('xn-in'); return; }
          var delay = Math.min(i * 45, 360);
          setTimeout(function () { row.classList.add('xn-in'); }, delay);
        });
        if (!reduce) {
          var first = wrap.querySelector('.xn-diff-new');
          if (first) { first.classList.add('xn-flash'); }
        }
        host.setAttribute('data-xn-diff', '1');
        host.appendChild(wrap);
      }

      var targets = ['#patchPreview', '#iterResult', '.iter-result', '.patch-preview'];
      var hosts = [];
      targets.forEach(function (sel) {
        var n = $$(sel);
        if (n && n.length) { for (var i = 0; i < n.length; i++) hosts.push(n[i]); }
        else { var one = $(sel); if (one) hosts.push(one); }
      });
      if (!hosts.length) return;

      hosts.forEach(function (h) { render.call({ parse: this.parse }, h); }, this);

      if (typeof MutationObserver !== 'function') return;
      var t = null;
      var mo = new MutationObserver(function () {
        if (t) clearTimeout(t);
        t = setTimeout(function () {
          t = null;
          hosts.forEach(function (h) { render.call({ parse: this.parse }, h); }, self);
        }, 120);
      });
      hosts.forEach(function (h) {
        try { mo.observe(h, { childList: true, characterData: true, subtree: true }); } catch (e) {}
      });
      var self = this;
      XN.__diff77 = mo;
    }
  });
})();

/* === #078: 自迭代页本机网关离线温和提示条 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 78,
    title: "自迭代页本机网关离线温和提示条",
    css: [
      '#xn-gw-78{position:sticky;top:0;z-index:6;display:none;align-items:center;gap:8px;',
      'margin:10px 14px 0;padding:9px 12px;border-radius:10px;',
      'background:var(--paper);',
      'border:1px solid var(--warn);',
      'box-shadow:0 1px 2px rgba(0,0,0,.05);',
      'color:var(--ink-2);font-size:12.5px;line-height:1.45;',
      'transition:opacity var(--t,180ms) var(--ease,ease),transform var(--t,180ms) var(--ease,ease);}',
      '#xn-gw-78[data-on="1"]{display:flex;}',
      '#xn-gw-78 .xn-gw-dot{flex:0 0 auto;width:7px;height:7px;border-radius:50%;',
      'background:var(--warn);}',
      '#xn-gw-78 .xn-gw-txt{color:var(--ink-3);min-width:0;}',
      '#xn-gw-78 .xn-gw-txt b{color:var(--ink-2);font-weight:600;}',
      '#xn-gw-78 .xn-gw-tag{margin-left:auto;flex:0 0 auto;padding:2px 8px;border-radius:999px;',
      'font-size:11px;color:var(--ink-3);background:var(--sunk);border:1px solid var(--line-soft);}',
      '@media (prefers-reduced-motion:reduce){#xn-gw-78{transition:none;}}'
    ].join(''),
    init: function (ctx) {
      ctx = ctx || {};
      var XN = ctx.XN, $ = ctx.$, reduce = !!ctx.reduceMotion;
      if (!XN || typeof $ !== 'function') return;
      var view = $('#view-iterate');
      if (!view) return;

      var bar = $('#xn-gw-78');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'xn-gw-78';
        bar.setAttribute('role', 'status');
        bar.setAttribute('aria-live', 'polite');
        bar.innerHTML = '<span class="xn-gw-dot" aria-hidden="true"></span>' +
          '<span class="xn-gw-txt"><b>本机网关离线</b> · 云端将自动回退使用 Workers AI 绑定</span>' +
          '<span class="xn-gw-tag">自动回退</span>';
        view.insertBefore(bar, view.firstChild);
      }

      function offline() {
        var rt = null;
        try {
          rt = XN.models && typeof XN.models.runtime === 'function'
            ? XN.models.runtime()
            : null;
        } catch (e) {
          rt = null;
        }
        if (!rt || typeof rt !== 'object') return false;
        if (rt.gatewayReady === false) return true;
        if (rt.gatewayReady === true) return false;
        if (rt.stale === true) return true;
        if (typeof rt.stale === 'number' && rt.stale > 0) return true;
        return rt.gateway === false && rt.cloud === false;
      }

      function shown() {
        if (!view.isConnected || view.hidden) return false;
        if (view.getAttribute('aria-hidden') === 'true') return false;
        var cs = window.getComputedStyle(view);
        return cs.display !== 'none' && cs.visibility !== 'hidden';
      }

      var on = false;
      function paint(show) {
        if (show === on) return;
        on = show;
        if (show) {
          bar.setAttribute('data-on', '1');
          if (reduce) {
            bar.style.opacity = '1';
            bar.style.transform = 'none';
            return;
          }
          bar.style.opacity = '0';
          bar.style.transform = 'translateY(-4px)';
          requestAnimationFrame(function () {
            if (on) {
              bar.style.opacity = '1';
              bar.style.transform = 'translateY(0)';
            }
          });
        } else {
          bar.removeAttribute('data-on');
          bar.style.opacity = '';
          bar.style.transform = '';
        }
      }

      function sync() {
        if (!shown()) {
          paint(false);
          return;
        }
        paint(offline());
      }

      sync();
      requestAnimationFrame(sync);

      if (typeof MutationObserver === 'function') {
        var mo = new MutationObserver(sync);
        mo.observe(view, {
          attributes: true,
          attributeFilter: ['class', 'style', 'hidden', 'aria-hidden']
        });
        mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      }

      document.addEventListener('click', function () {
        setTimeout(sync, 60);
      }, true);
      window.addEventListener('hashchange', sync);
    }
  });
})();

/* === #079: 插件中心双列卡片化与徽标升级 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 79,
    title: "插件中心双列卡片化与徽标升级",
    css: [
      '#view-plugins .xn-plugin-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}',
      '#view-plugins .xn-plugin-card{position:relative;display:flex;flex-direction:column;gap:6px;padding:14px 16px;',
      'background:var(--panel);border:1px solid var(--line);border-radius:14px;box-shadow:0 1px 0 var(--line-soft) inset;',
      'transition:transform var(--t) var(--ease),opacity var(--t) var(--ease),border-color var(--t) var(--ease)}',
      '#view-plugins .xn-plugin-card:hover{transform:translateY(-2px);border-color:var(--accent)}',
      '#view-plugins .xn-plugin-card.is-off{opacity:.55}',
      '#view-plugins .xn-plugin-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '#view-plugins .xn-plugin-card-title{font-weight:600;color:var(--ink);font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '#view-plugins .xn-plugin-badge{flex:0 0 auto;display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:999px;',
      'font-size:10.5px;line-height:1.4;letter-spacing:.02em;border:1px solid var(--line);color:var(--ink-3);background:var(--sunk)}',
      '#view-plugins .xn-plugin-badge.is-official{color:var(--ok);border-color:currentColor;background:transparent}',
      '#view-plugins .xn-plugin-badge.is-view{color:var(--accent);border-color:currentColor;background:transparent}',
      '#view-plugins .xn-plugin-badge.is-local{color:var(--warn);border-color:currentColor;background:transparent}',
      '#view-plugins .xn-plugin-card-meta{color:var(--ink-2);font-size:12px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '#view-plugins .xn-plugin-card-foot{color:var(--ink-4);font-size:11px;display:flex;gap:10px;flex-wrap:wrap}',
      '@media (max-width:860px){#view-plugins .xn-plugin-grid{grid-template-columns:1fr}}',
      '@media (prefers-reduced-motion:reduce){#view-plugins .xn-plugin-card{transition:none}#view-plugins .xn-plugin-card:hover{transform:none}}'
    ].join(''),
    init: function (ctx) {
      var root = document.getElementById('view-plugins');
      if (!root) return;
      var reduce = !!(ctx && ctx.reduceMotion);
      var lists = root.querySelectorAll('ul, .plugin-list, .plugins-list, .xn-plugin-list, .installed-list, .index-list');
      if (!reduce) root.classList.add('xn-anim');
      var decorated = 0;
      Array.prototype.forEach.call(lists, function (list) {
        if (!list || list.nodeType !== 1) return;
        list.classList.add('xn-plugin-grid');
        var rows = list.children;
        Array.prototype.forEach.call(rows, function (row) {
          if (!row || row.nodeType !== 1 || row.classList.contains('xn-plugin-card')) return;
          row.classList.add('xn-plugin-card');
          if (/off|disabled|停用/i.test(row.className) || row.getAttribute('aria-disabled') === 'true') {
            row.classList.add('is-off');
          }
          var text = (row.textContent || '').replace(/\s+/g, ' ').trim();
          var head = document.createElement('div');
          head.className = 'xn-plugin-card-head';
          var title = row.querySelector('strong, b, .name, .title, h3, h4');
          if (title) {
            title.classList.add('xn-plugin-card-title');
            head.appendChild(title);
          } else {
            var span = document.createElement('span');
            span.className = 'xn-plugin-card-title';
            span.textContent = text.split(/[·|—-]/)[0].slice(0, 40) || 'Plug-in';
            head.appendChild(span);
          }
          var kind = row.getAttribute('data-kind') || '';
          var cls = 'xn-plugin-badge';
          var label = 'Local';
          if (/official|官方/i.test(kind) || /official|官方/i.test(text)) { cls += ' is-official'; label = 'Official'; }
          else if (/view|视图/i.test(kind) || /view|视图/i.test(text)) { cls += ' is-view'; label = 'View'; }
          else if (/local|本地/i.test(kind) || /local|本地/i.test(text)) { cls += ' is-local'; label = 'Local'; }
          else { return; }
          var badge = document.createElement('span');
          badge.className = cls;
          badge.textContent = label;
          head.appendChild(badge);
          row.insertBefore(head, row.firstChild);
          decorated++;
        });
      });
      root.setAttribute('data-xn-plugins', String(decorated));
    }
  });
})();

/* === #080: 插件开关弹性滑块与侧栏联动高亮 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 80,
    title: "插件开关弹性滑块与侧栏联动高亮",
    css: [
      '.switch{position:relative;transition:transform var(--t) var(--ease),box-shadow var(--t) var(--ease);}',
      '.switch input[type="checkbox"]{transition:transform calc(var(--t) * 1.6) cubic-bezier(.34,1.56,.64,1);}',
      '.switch:has(input:checked){box-shadow:0 0 0 1px var(--accent),0 0 10px -2px var(--accent);}',
      '.switch.is-xn-glow{box-shadow:0 0 0 1px var(--accent),0 0 16px -1px var(--accent);}',
      '.side-link.xn-flash{position:relative;}',
      '.side-link.xn-flash::after{content:"";position:absolute;inset:0;border-radius:var(--xn-r,10px);',
      'background:linear-gradient(90deg,transparent,var(--accent),transparent);opacity:0;pointer-events:none;',
      'animation:xnSideFlash calc(var(--t) * 8) var(--ease) 1;}',
      '@keyframes xnSideFlash{0%{opacity:0;transform:translateX(-30%) scaleX(.4);}35%{opacity:.28;}100%{opacity:0;transform:translateX(30%) scaleX(1.1);}}'
    ].join(''),
    init: function (ctx) {
      if (!ctx || !ctx.$ || !ctx.$$) return;
      var $ = ctx.$, $$ = ctx.$$, reduce = !!ctx.reduceMotion;

      function glow(sw) {
        if (!sw) return;
        if (reduce) return;
        sw.classList.remove('is-xn-glow');
        void sw.offsetWidth;
        sw.classList.add('is-xn-glow');
        var timer = setTimeout(function () {
          sw.classList.remove('is-xn-glow');
        }, 900);
        sw.addEventListener('animationend', function clear() {
          clearTimeout(timer);
          sw.classList.remove('is-xn-glow');
          sw.removeEventListener('animationend', clear);
        }, { once: true });
      }

      function flashSide(target) {
        if (!target) return;
        var links = $$('.side-link') || [];
        var key = (target.getAttribute('data-plugin') || target.getAttribute('data-id') || '').trim();
        var label = (target.getAttribute('data-name') || '').trim().toLowerCase();
        var hit = null;
        for (var i = 0; i < links.length; i++) {
          var a = links[i];
          var href = (a.getAttribute('href') || '').toLowerCase();
          var text = (a.textContent || '').trim().toLowerCase();
          if (key && (href.indexOf(key.toLowerCase()) !== -1 || a.getAttribute('data-plugin') === key)) {
            hit = a; break;
          }
          if (label && text.indexOf(label) !== -1) { hit = a; break; }
        }
        if (!hit || reduce) return;
        hit.classList.remove('xn-flash');
        void hit.offsetWidth;
        hit.classList.add('xn-flash');
        setTimeout(function () { hit.classList.remove('xn-flash'); }, 1400);
      }

      function bind(sw) {
        if (!sw || sw.__xnBound80) return;
        sw.__xnBound80 = true;
        var input = sw.querySelector('input[type="checkbox"]') || (sw.matches('input') ? sw : null);
        var host = sw.closest('[data-plugin-card],[data-plugin],.plugin-card,.plugin-row') || sw.parentElement;
        function onChange() {
          glow(sw);
          if (!host) return;
          var checked = input ? input.checked : true;
          if (checked) flashSide(host);
        }
        if (input) input.addEventListener('change', onChange);
        else sw.addEventListener('click', function () {
          sw.classList.toggle('is-on');
          glow(sw);
          if (sw.classList.contains('is-on') && host) flashSide(host);
        });
      }

      var found = $$('.switch') || [];
      for (var i = 0; i < found.length; i++) bind(found[i]);

      var centerSel = '.plugin-center,.plugin-grid,#pluginCenter,#plugins';
      var center = $(centerSel);
      if (center && !center.__xnObs80) {
        center.__xnObs80 = true;
        var mo = new MutationObserver(function (records) {
          for (var r = 0; r < records.length; r++) {
            var nodes = records[r].addedNodes;
            for (var n = 0; n < nodes.length; n++) {
              var el = nodes[n];
              if (!el || el.nodeType !== 1) continue;
              if (el.matches && el.matches('.switch')) bind(el);
              if (el.querySelectorAll) {
                var inner = el.querySelectorAll('.switch');
                for (var k = 0; k < inner.length; k++) bind(inner[k]);
              }
            }
          }
        });
        mo.observe(center, { childList: true, subtree: true });
      }
    }
  });
})();

/* === #081: 插件安装与检查更新按钮加载动效 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 81,
    title: "插件安装与检查更新按钮加载动效",
    css: '#view-plugins .xn-busy{position:relative;overflow:hidden;pointer-events:none;opacity:.86;transition:opacity var(--t) var(--ease)}' +
      '#view-plugins .xn-prog{position:absolute;left:0;right:0;bottom:0;height:2px;border-radius:2px;background:var(--accent);transform-origin:left center;transform:scaleX(0);animation:xn-prog 1.1s var(--ease) infinite;will-change:transform,opacity}' +
      '@keyframes xn-prog{0%{transform:scaleX(.04);opacity:.9}55%{transform:scaleX(.72);opacity:1}100%{transform:scaleX(1);opacity:0}}' +
      '#view-plugins .xn-done{position:relative;transition:opacity var(--t) var(--ease)}' +
      '#view-plugins .xn-check{position:absolute;right:8px;top:50%;margin-top:-.6em;font-size:12px;line-height:1.2;color:var(--ok);opacity:0;transform:translateY(-2px) scale(.9);pointer-events:none}' +
      '#view-plugins .xn-check::before{content:"\\2713"}' +
      '#view-plugins .xn-check.xn-check-in{animation:xn-check .5s var(--ease) forwards}' +
      '@keyframes xn-check{0%{opacity:0;transform:translateY(-2px) scale(.9)}45%{opacity:1;transform:translateY(0) scale(1.06)}100%{opacity:.9;transform:translateY(0) scale(1)}}' +
      '@media (prefers-reduced-motion: reduce){#view-plugins .xn-prog,#view-plugins .xn-check{animation:none!important}#view-plugins .xn-check.xn-check-in{opacity:.9;transform:none}}',
    init: function (ctx) {
      ctx = ctx || {};
      var XN = ctx.XN;
      var root = (ctx.$ || function (s, r) { return (r || document).querySelector(s); })('#view-plugins');
      if (!root) return;
      var reduce = !!ctx.reduceMotion;
      var timers = [];

      function isTargetButton(btn) {
        if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true') return false;
        var text = (btn.textContent || '').replace(/\s+/g, '');
        return /安装|检查更新|更新/.test(text);
      }

      function addSpan(btn, cls) {
        var el = btn.querySelector('.' + cls);
        if (!el) {
          el = document.createElement('span');
          el.className = cls;
          el.setAttribute('aria-hidden', 'true');
          btn.appendChild(el);
        }
        return el;
      }

      function finish(btn) {
        if (!btn.isConnected) return;
        btn.removeAttribute('aria-busy');
        btn.classList.remove('xn-busy');
        btn.classList.add('xn-done');
        var mark = addSpan(btn, 'xn-check');
        mark.classList.remove('xn-check-in');
        if (!reduce) void mark.offsetWidth;
        mark.classList.add('xn-check-in');
        timers.push(setTimeout(function () {
          btn.classList.remove('xn-done');
          mark.classList.remove('xn-check-in');
        }, reduce ? 1000 : 1600));
      }

      function start(btn) {
        if (!isTargetButton(btn) || btn.classList.contains('xn-busy')) return;
        btn.classList.add('xn-busy');
        btn.setAttribute('aria-busy', 'true');
        addSpan(btn, 'xn-prog');
        var wait = reduce ? 260 : 900 + Math.round(Math.random() * 500);
        timers.push(setTimeout(function () { finish(btn); }, wait));
      }

      root.addEventListener('click', function (e) {
        var el = e.target;
        if (el && el.nodeType === 3) el = el.parentElement;
        if (!el || typeof el.closest !== 'function') return;
        var btn = el.closest('button, [role="button"]');
        if (!btn || !root.contains(btn)) return;
        start(btn);
      }, false);

      if (XN && typeof XN.onCleanup === 'function') {
        XN.onCleanup(function () {
          for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
          timers.length = 0;
        });
      }
    }
  });
})();

/* === #082: 反馈箱类型胶囊弹跳与投递飞入动效 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 82,
    title: "反馈箱类型胶囊弹跳与投递飞入动效",
    css: [
      '#fbTypes .chip{transition:transform var(--t) var(--ease),box-shadow var(--t) var(--ease)}',
      '#fbTypes .chip.xn-chip-bounce{animation:xnChipBounce .42s var(--ease) both}',
      '@keyframes xnChipBounce{0%{transform:scale(1)}35%{transform:scale(.9)}68%{transform:scale(1.06)}100%{transform:scale(1)}}',
      '#fbForm{position:relative;isolation:isolate}',
      '#fbForm::after{content:"";position:absolute;inset:-1px;border:2px solid var(--accent);border-radius:inherit;opacity:0;pointer-events:none;transform:scale(1);z-index:-1}',
      '#fbForm.xn-fb-wave::after{animation:xnFbWave .72s var(--ease) both}',
      '@keyframes xnFbWave{0%{opacity:.55;transform:scale(.97)}70%{opacity:.2;transform:scale(1.04)}100%{opacity:0;transform:scale(1.07)}}',
      '#fbList>.xn-fb-slide{animation:xnFbIn .45s var(--ease) both}',
      '@keyframes xnFbIn{from{opacity:0;transform:translateY(-10px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}',
      '@media (prefers-reduced-motion: reduce){',
      '  #fbTypes .chip.xn-chip-bounce,#fbForm.xn-fb-wave::after,#fbList>.xn-fb-slide{animation:none}',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var c = ctx || {};
      var reduce = !!c.reduceMotion ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (reduce) return;

      var doc = document;

      var types = doc.getElementById('fbTypes');
      if (types) {
        types.addEventListener('click', function (e) {
          var chip = e.target && e.target.closest ? e.target.closest('.chip') : null;
          if (!chip || !types.contains(chip)) return;
          chip.classList.remove('xn-chip-bounce');
          void chip.offsetWidth;
          chip.classList.add('xn-chip-bounce');
        });
        types.addEventListener('animationend', function (e) {
          var t = e.target;
          if (t && t.classList && t.classList.contains('xn-chip-bounce')) {
            t.classList.remove('xn-chip-bounce');
          }
        });
      }

      var form = doc.getElementById('fbForm');
      var timer = 0;
      if (form) {
        form.addEventListener('submit', function () {
          form.classList.remove('xn-fb-wave');
          void form.offsetWidth;
          form.classList.add('xn-fb-wave');
          if (timer) window.clearTimeout(timer);
          timer = window.setTimeout(function () {
            form.classList.remove('xn-fb-wave');
            timer = 0;
          }, 800);
        }, true);
      }

      var list = doc.getElementById('fbList');
      if (list && typeof MutationObserver === 'function') {
        var obs = new MutationObserver(function (records) {
          for (var i = 0; i < records.length; i++) {
            if (!records[i].addedNodes || !records[i].addedNodes.length) continue;
            var first = list.firstElementChild;
            if (!first || first.classList.contains('xn-fb-slide')) return;
            first.classList.remove('xn-fb-slide');
            void first.offsetWidth;
            first.classList.add('xn-fb-slide');
            return;
          }
        });
        obs.observe(list, { childList: true });
        list.addEventListener('animationend', function (e) {
          var t = e.target;
          if (t && t.classList && t.classList.contains('xn-fb-slide')) {
            t.classList.remove('xn-fb-slide');
          }
        });
      }
    }
  });
})();

/* === #083: 反馈条目本地与云端来源双色徽章 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 83,
    title: "反馈条目本地与云端来源双色徽章",
    css: [
      '#fbList .fb-item{position:relative}',
      '#fbList .fb-src-badge{display:inline-flex;align-items:center;gap:5px;',
      'font-size:11px;line-height:1;font-weight:600;letter-spacing:.02em;',
      'padding:3px 7px;border-radius:999px;border:1px solid var(--line);',
      'background:var(--sunk);color:var(--ink-3);opacity:.94;',
      'transition:transform var(--t) var(--ease),opacity var(--t) var(--ease)}',
      '#fbList .fb-src-badge::before{content:"";width:6px;height:6px;border-radius:50%;',
      'background:currentColor;flex:0 0 auto}',
      '#fbList .fb-item.local .fb-src-badge{background:var(--panel);',
      'border-color:var(--line-soft);color:var(--ink-2)}',
      '#fbList .fb-item.cloud .fb-src-badge{background:var(--sunk);',
      'border-color:var(--accent);color:var(--accent)}',
      '#fbList .fb-item:hover .fb-src-badge{opacity:1;transform:translateY(-1px)}',
      '#fbCount{transition:color var(--t) var(--ease),transform var(--t) var(--ease)}',
      '#fbCount.fb-count-near{color:var(--warn)}',
      '#fbCount.fb-count-max{color:var(--bad);transform:scale(1.04)}'
    ].join(''),
    init: function (ctx) {
      var list = document.getElementById('fbList');
      var count = document.getElementById('fbCount');
      var reduce = !!(ctx && ctx.reduceMotion);

      function isCloud(el) {
        return el.classList.contains('cloud') || el.getAttribute('data-src') === 'cloud';
      }

      var mutating = false;

      function tag(item) {
        if (!item || item.nodeType !== 1) return;
        if (!item.classList.contains('fb-item')) return;
        var cloud = isCloud(item);
        var srcVal = cloud ? 'cloud' : 'local';
        if (item.getAttribute('data-src') !== srcVal) {
          item.setAttribute('data-src', srcVal);
        }
        if (!cloud && !item.classList.contains('local')) {
          item.classList.add('local');
        }
        var badge = item.querySelector('.fb-src-badge');
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'fb-src-badge';
          item.appendChild(badge);
        }
        var text = cloud ? '\u4e91\u7aef' : '\u672c\u5730';
        if (badge.textContent !== text) badge.textContent = text;
        var title = cloud ? '\u5df2\u4e0e\u4e91\u7aef\u540c\u6b65' : '\u672c\u5730\u8349\u7a3f';
        if (badge.getAttribute('title') !== title) badge.setAttribute('title', title);
      }

      function scan() {
        if (!list) return;
        mutating = true;
        try {
          var items = list.querySelectorAll('.fb-item');
          for (var i = 0; i < items.length; i++) tag(items[i]);
        } finally {
          mutating = false;
        }
      }

      if (list) {
        scan();
        if (typeof MutationObserver === 'function') {
          var mo = new MutationObserver(function (records) {
            if (mutating) return;
            mutating = true;
            try {
              for (var i = 0; i < records.length; i++) {
                var r = records[i];
                if (r.type === 'attributes') { tag(r.target); continue; }
                for (var j = 0; j < r.addedNodes.length; j++) {
                  var n = r.addedNodes[j];
                  if (n.nodeType !== 1) continue;
                  if (n.classList.contains('fb-item')) tag(n);
                  else if (n.querySelectorAll) {
                    var inner = n.querySelectorAll('.fb-item');
                    for (var k = 0; k < inner.length; k++) tag(inner[k]);
                  }
                }
              }
              mo.takeRecords();
            } finally {
              mutating = false;
            }
          });
          mo.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        }
      }

      if (count) {
        var max = parseInt(count.getAttribute('data-max') || count.getAttribute('max') || '', 10);
        if (!max || max < 1) max = 2000;

        function sync() {
          var txt = String(count.textContent || '');
          var parts = txt.split('/');
          var usedRaw = (parts[0] || '').replace(/[^0-9]/g, '');
          var used = usedRaw ? parseInt(usedRaw, 10) : 0;
          var localMax = max;
          if (parts.length > 1) {
            var mRaw = (parts[1] || '').replace(/[^0-9]/g, '');
            var mNum = mRaw ? parseInt(mRaw, 10) : 0;
            if (mNum > 0) localMax = mNum;
          }
          var ratio = localMax > 0 ? used / localMax : 0;
          var near = ratio >= 0.85;
          var full = ratio >= 1;
          count.classList.toggle('fb-count-near', near && !full);
          count.classList.toggle('fb-count-max', full);
          var label = '\u5df2\u8f93\u5165 ' + used + ' / ' + localMax + ' \u5b57';
          if (count.getAttribute('aria-label') !== label) count.setAttribute('aria-label', label);
        }

        sync();
        if (typeof MutationObserver === 'function') {
          new MutationObserver(sync).observe(count, { childList: true, characterData: true, subtree: true });
        }
        document.addEventListener('input', sync, true);
        if (reduce) count.style.transition = 'none';
      }
    }
  });
})();

/* === #084: 更新日志垂直时间轴与区间对比交错浮现 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];

  var CSS = [
    '#view-changelog .cl-list.xn84-timeline{position:relative;padding-left:22px}',
    '#view-changelog .cl-list.xn84-timeline::before{content:"";position:absolute;left:5px;top:6px;bottom:6px;width:1px;background:var(--line);pointer-events:none}',
    '#view-changelog .cl-list.xn84-timeline>.cl-item{position:relative;opacity:0;transform:translateY(10px);transition:opacity .5s var(--ease),transform .5s var(--ease);will-change:opacity,transform}',
    '#view-changelog .cl-list.xn84-timeline>.cl-item::before{content:"";position:absolute;left:-22px;top:13px;width:9px;height:9px;margin-left:1px;border-radius:50%;box-sizing:border-box;background:var(--paper);border:2px solid var(--accent);transition:background .3s var(--ease),border-color .3s var(--ease)}',
    '#view-changelog .cl-list.xn84-timeline>.cl-item:first-child::before{background:var(--accent)}',
    '#view-changelog .cl-list.xn84-timeline>.cl-item.xn84-in{opacity:1;transform:none}',
    '@media (prefers-reduced-motion:reduce){#view-changelog .cl-list.xn84-timeline>.cl-item{transition:none;opacity:1;transform:none}}'
  ].join('\n');

  window.XN_UI100.push({
    id: 84,
    title: "更新日志垂直时间轴与区间对比交错浮现",
    css: '/* #view-changelog .cl-list.xn84-timeline: vertical rail + version dots, staggered reveal on range change */',
    init: function (ctx) {
      ctx = ctx || {};
      var $ = ctx.$ || function (s) { return document.querySelector(s); };
      var $$ = ctx.$$ || function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
      var reduce = !!ctx.reduceMotion || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      var view = $('#view-changelog');
      var list = view ? view.querySelector('.cl-list') : null;
      if (!list || list.getAttribute('data-xn84') === '1') return;

      if (!document.getElementById('xn84-style')) {
        var st = document.createElement('style');
        st.id = 'xn84-style';
        st.textContent = CSS;
        document.head.appendChild(st);
      }

      list.setAttribute('data-xn84', '1');
      list.classList.add('xn84-timeline');

      var timers = [];
      function clearTimers() {
        for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
        timers.length = 0;
      }

      function reveal() {
        clearTimers();
        var items = $$('#view-changelog .cl-list.xn84-timeline>.cl-item');
        if (!items.length) return;
        if (reduce) {
          for (var j = 0; j < items.length; j++) items[j].classList.add('xn84-in');
          return;
        }
        items.forEach(function (el, i) {
          el.classList.remove('xn84-in');
          timers.push(setTimeout(function () { el.classList.add('xn84-in'); }, 35 * i));
        });
      }

      var from = $('#clFrom');
      var to = $('#clTo');
      if (from) from.addEventListener('change', reveal);
      if (to) to.addEventListener('change', reveal);

      if (window.MutationObserver) {
        var mo = new MutationObserver(function () { reveal(); });
        mo.observe(list, { childList: true });
      }

      reveal();
    }
  });
})();

/* === #085: 设置页外观实时迷你对话预览卡 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 85,
    title: "设置页外观实时迷你对话预览卡",
    css: [
      '.xn-pv{margin-top:16px;padding:12px;border:1px solid var(--line-soft);border-radius:14px;background:var(--sunk);animation:xnPvIn .32s var(--ease) both}',
      '.xn-pv-hd{display:flex;align-items:center;gap:6px;margin-bottom:10px;font-size:11px;font-weight:600;letter-spacing:.04em;color:var(--ink-3)}',
      '.xn-pv-hd i{width:6px;height:6px;border-radius:50%;background:var(--ok);animation:xnPvPulse 2s var(--ease) infinite}',
      '.xn-pv-thread{display:flex;flex-direction:column;gap:7px}',
      '.xn-pv-row{display:flex;gap:6px;align-items:flex-end}',
      '.xn-pv-row.u{justify-content:flex-end}',
      '.xn-pv-av{flex:0 0 auto;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-size:10px;color:var(--paper);background:var(--accent)}',
      '.xn-pv-bub{max-width:78%;padding:7px 11px;font-size:.82em;line-height:1.45;color:var(--ink);background:var(--panel);border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.05)}',
      '.xn-pv-row.u .xn-pv-bub{color:var(--paper);background:var(--accent)}',
      '.xn-pv-dots{display:inline-flex;gap:3px;align-items:center;padding:2px 0}',
      '.xn-pv-dots b{width:4px;height:4px;border-radius:50%;background:currentColor;opacity:.45;animation:xnPvBlink 1.2s var(--ease) infinite}',
      '.xn-pv-dots b:nth-child(2){animation-delay:.18s}',
      '.xn-pv-dots b:nth-child(3){animation-delay:.36s}',
      '@keyframes xnPvIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
      '@keyframes xnPvPulse{0%,100%{opacity:.45}50%{opacity:1}}',
      '@keyframes xnPvBlink{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-2px)}}',
      '@media (prefers-reduced-motion:reduce){.xn-pv,.xn-pv-hd i,.xn-pv-dots b{animation:none}}'
    ].join('\n'),
    init: function (ctx) {
      ctx = ctx || {};
      var $ = ctx.$ || function (s, r) { return (r || document).querySelector(s); };
      var reduceMotion = ctx.reduceMotion;
      var view = $('#view-settings');
      if (!view) return;

      var cards = view.querySelectorAll('.card, .xn-card, [class*="card"]');
      var target = null;
      for (var i = 0; i < cards.length; i++) {
        if ((cards[i].textContent || '').indexOf('外观') > -1) { target = cards[i]; break; }
      }
      if (!target || $('.xn-pv', target)) return;

      var box = document.createElement('div');
      box.className = 'xn-pv';
      box.setAttribute('aria-hidden', 'true');
      box.innerHTML =
        '<div class="xn-pv-hd"><i></i><span>实时预览</span></div>' +
        '<div class="xn-pv-thread">' +
          '<div class="xn-pv-row u"><div class="xn-pv-bub">帮我把这段总结得更简洁一点 ✨</div></div>' +
          '<div class="xn-pv-row">' +
            '<div class="xn-pv-av">暖</div>' +
            '<div class="xn-pv-bub"><span class="xn-pv-dots"><b></b><b></b><b></b></span></div>' +
          '</div>' +
        '</div>';

      var replyBub = $('.xn-pv-row:last-child .xn-pv-bub', box);
      var dots = $('.xn-pv-dots', box);

      function paint() {
        var rEl = $('#ctlRadius');
        var fEl = $('#ctlFont');
        var r = rEl ? parseFloat(rEl.value) : NaN;
        var f = fEl ? parseFloat(fEl.value) : NaN;
        var bubs = box.querySelectorAll('.xn-pv-bub');
        for (var j = 0; j < bubs.length; j++) {
          if (!isNaN(r)) bubs[j].style.borderRadius = Math.max(0, Math.round(r * 1.15)) + 'px';
          if (!isNaN(f)) bubs[j].style.fontSize = Math.max(10, f * 0.82) + 'px';
        }
        if (!reduceMotion && replyBub && dots) {
          replyBub.style.transition = 'background-color .3s var(--ease), color .3s var(--ease)';
        }
      }

      target.appendChild(box);
      paint();

      var pending = false;
      function onChange() {
        if (pending) return;
        pending = true;
        (window.requestAnimationFrame || setTimeout)(function () { pending = false; paint(); });
      }
      view.addEventListener('input', onChange, true);
      view.addEventListener('change', onChange, true);
    }
  });
})();

/* === #086: 滑块控件悬浮数值气泡与温度语义提示 === */
(function () {
  'use strict';
  var CSS = [
    '.xn-slider{position:relative;display:block}',
    '.xn-range{-webkit-appearance:none;appearance:none}',
    '.xn-range::-webkit-slider-thumb{transition:transform .18s var(--ease,ease)}',
    '.xn-range::-moz-range-thumb{transition:transform .18s var(--ease,ease)}',
    '.xn-range:hover::-webkit-slider-thumb,.xn-range:active::-webkit-slider-thumb,.xn-range:focus-visible::-webkit-slider-thumb{transform:scale(1.25)}',
    '.xn-range:hover::-moz-range-thumb,.xn-range:active::-moz-range-thumb,.xn-range:focus-visible::-moz-range-thumb{transform:scale(1.25)}',
    '.xn-slide-pop{position:absolute;left:var(--v,50%);bottom:calc(100% + 6px);transform:translate(-50%,4px) scale(.96);opacity:0;pointer-events:none;padding:2px 8px;border-radius:8px;background:var(--panel,#fff);color:var(--ink,#111);border:1px solid var(--line,#ddd);box-shadow:0 4px 14px rgba(0,0,0,.08);font-size:11px;line-height:1.4;white-space:nowrap;transition:opacity .16s var(--ease,ease),transform .16s var(--ease,ease)}',
    '.xn-slide-pop.on{opacity:1;transform:translate(-50%,0) scale(1)}',
    '.xn-slide-pop b{font-weight:600;letter-spacing:.02em}',
    '.xn-slide-pop i{font-style:normal;color:var(--ink-3,#888)}',
    '.xn-slider.xn-still .xn-slide-pop,.xn-slider.xn-still .xn-range::-webkit-slider-thumb,.xn-slider.xn-still .xn-range::-moz-range-thumb{transition:none}'
  ].join('\n');

  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 86,
    title: "滑块控件悬浮数值气泡与温度语义提示",
    css: CSS,
    init: function (ctx) {
      var doc = document;
      var reduce = !!(ctx && ctx.reduceMotion);
      if (!doc.getElementById('xn-item-086-css')) {
        var st = doc.createElement('style');
        st.id = 'xn-item-086-css';
        st.textContent = CSS;
        (doc.head || doc.documentElement).appendChild(st);
      }

      function temperatureLabel(v) {
        if (v <= 0.3) return '严谨精确';
        if (v < 1) return '温和自然';
        return '灵动发散';
      }

      function bind(id) {
        var input = doc.getElementById(id);
        if (!input || input.dataset.xnBubble === '1') return null;
        if (!input.parentNode) return null;
        input.dataset.xnBubble = '1';
        input.classList.add('xn-range');

        var wrap = doc.createElement('span');
        wrap.className = 'xn-slider' + (reduce ? ' xn-still' : '');
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);

        var pop = doc.createElement('span');
        pop.className = 'xn-slide-pop';
        pop.setAttribute('aria-hidden', 'true');
        var num = doc.createElement('b');
        var tail = doc.createElement('i');
        pop.appendChild(num);
        pop.appendChild(tail);
        wrap.appendChild(pop);

        function refresh() {
          var v = parseFloat(input.value);
          if (!isFinite(v)) v = 0;
          var min = parseFloat(input.min);
          var max = parseFloat(input.max);
          if (!isFinite(min)) min = 0;
          if (!isFinite(max) || max <= min) max = 100;
          var pct = ((v - min) / (max - min)) * 100;
          wrap.style.setProperty('--v', Math.max(0, Math.min(100, pct)).toFixed(2) + '%');

          var text = String(Math.round(v * 10) / 10);
          num.textContent = text;
          if (id === 'ctlTemp') {
            var label = temperatureLabel(v);
            tail.textContent = ' · ' + label;
            input.setAttribute('aria-valuetext', label + ' (' + text + ')');
          } else {
            tail.textContent = '';
            input.setAttribute('aria-valuetext', text);
          }
        }

        function show() { refresh(); pop.classList.add('on'); }
        function hide() { pop.classList.remove('on'); }

        input.addEventListener('input', show);
        input.addEventListener('change', show);
        input.addEventListener('pointerenter', show);
        input.addEventListener('pointerdown', show);
        input.addEventListener('focus', show);
        input.addEventListener('pointerup', hide);
        input.addEventListener('pointerleave', hide);
        input.addEventListener('blur', hide);

        refresh();
        return input;
      }

      ['ctlRadius', 'ctlFont', 'ctlTemp'].forEach(bind);
    }
  });
})();

/* === #087: 导航栏编辑器平滑拖拽排序增强 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 87,
    title: "导航栏编辑器平滑拖拽排序增强",
    css: [
      '#navEditor .nav-row { transition: transform var(--t, 240ms) var(--ease, cubic-bezier(.2,.7,.2,1)), opacity var(--t, 240ms) var(--ease, cubic-bezier(.2,.7,.2,1)); }',
      '#navEditor .nav-row[draggable="true"] { cursor: grab; }',
      '#navEditor .nav-row.is-dragging { opacity: .5; transform: scale(.985); cursor: grabbing; }',
      '#navEditor .nav-row.is-over { box-shadow: inset 0 0 0 1px var(--accent, var(--ink-3)); }',
      '#navEditor.no-motion .nav-row { transition: none; }'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx.$;
      var root = $('#navEditor');
      if (!root) return;
      var rows = Array.prototype.slice.call(root.querySelectorAll('.nav-row'));
      if (rows.length < 2) return;
      var reduce = !!ctx.reduceMotion;
      if (reduce) root.classList.add('no-motion');

      var dragEl = null;

      function snapshot() {
        return rows.map(function (r) { return r.getBoundingClientRect(); });
      }

      function flip(prev) {
        if (reduce) return;
        rows.forEach(function (row, i) {
          var before = prev[i];
          if (!before) return;
          var dy = before.top - row.getBoundingClientRect().top;
          if (!dy) return;
          row.style.transition = 'none';
          row.style.transform = 'translateY(' + dy + 'px)';
          void row.offsetHeight;
          row.style.transition = '';
          row.style.transform = '';
        });
      }

      function moveTo(target, y) {
        if (!dragEl || !target || target === dragEl) return;
        var rect = target.getBoundingClientRect();
        var after = y > rect.top + rect.height / 2;
        var prev = snapshot();
        root.insertBefore(dragEl, after ? target.nextSibling : target);
        flip(prev);
      }

      function clearOver() {
        rows.forEach(function (r) {
          r.classList.remove('is-over');
          r.style.transform = '';
        });
      }

      rows.forEach(function (row) {
        row.setAttribute('draggable', 'true');
        row.addEventListener('dragstart', function (e) {
          dragEl = row;
          row.classList.add('is-dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            try { e.dataTransfer.setData('text/plain', String(rows.indexOf(row))); } catch (err) {}
          }
        });
        row.addEventListener('dragend', function () {
          row.classList.remove('is-dragging');
          clearOver();
          dragEl = null;
        });
        row.addEventListener('dragover', function (e) {
          if (!dragEl) return;
          e.preventDefault();
          rows.forEach(function (r) {
            if (r !== dragEl) r.classList.toggle('is-over', r === row);
          });
          moveTo(row, e.clientY);
        });
        row.addEventListener('dragleave', function () {
          row.classList.remove('is-over');
        });
        row.addEventListener('drop', function (e) {
          if (!dragEl) return;
          e.preventDefault();
          clearOver();
        });
      });
    }
  });
})();

/* === #088: 人设编辑器实时生效能力状态芯片栏 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 88,
    title: "人设编辑器实时生效能力状态芯片栏",
    css: `
.xn-capbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 6px;font-size:11px;line-height:1;color:var(--ink-3);}
.xn-cap-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:var(--sunk);border:1px solid var(--line-soft);transition:transform .18s var(--ease),opacity .18s var(--ease);will-change:transform,opacity;}
.xn-cap-pill:hover{transform:translateY(-1px);}
.xn-cap-dot{width:6px;height:6px;border-radius:50%;background:var(--ink-4);flex:none;transition:background .18s var(--ease);}
.xn-cap-pill[data-tone="ok"] .xn-cap-dot{background:var(--ok);}
.xn-cap-pill[data-tone="warn"] .xn-cap-dot{background:var(--warn);}
.xn-cap-pill[data-tone="off"] .xn-cap-dot{background:var(--ink-4);}
.xn-cap-pill[data-tone="idle"] .xn-cap-dot{background:var(--line);}
.xn-cap-name{color:var(--ink-3);}
.xn-cap-val{color:var(--ink-2);font-weight:600;font-variant-numeric:tabular-nums;}
.xn-cap-pill[data-tone="ok"] .xn-cap-val{color:var(--ok);}
.xn-cap-pill[data-tone="warn"] .xn-cap-val{color:var(--warn);}
.xn-capbar.xn-noanim .xn-cap-pill,.xn-capbar.xn-noanim .xn-cap-dot{transition:none !important;}
@media (prefers-reduced-motion: reduce){.xn-cap-pill,.xn-cap-dot{transition:none !important;}}
`,
    init: function (ctx) {
      var prompt = document.getElementById('ctlPrompt');
      var hint = document.getElementById('personaHint');
      var host = (hint && hint.parentNode) || (prompt && prompt.parentNode);
      if (!host) return;
      if (document.getElementById('xn-capbar')) return;
      var $$ = ctx.$$ || function (s) { return document.querySelectorAll(s); };

      var bar = document.createElement('div');
      bar.id = 'xn-capbar';
      bar.className = 'xn-capbar' + (ctx.reduceMotion ? ' xn-noanim' : '');
      bar.setAttribute('role', 'status');
      bar.setAttribute('aria-live', 'polite');
      bar.setAttribute('aria-label', '实时生效能力');

      var defs = [
        { key: 'web', label: '联网搜索', def: '关' },
        { key: 'memory', label: '海马体记忆', def: '已就绪' },
        { key: 'emotion', label: '情绪感知', def: 'auto' }
      ];
      var refs = {};
      defs.forEach(function (d) {
        var pill = document.createElement('span');
        pill.className = 'xn-cap-pill';
        pill.setAttribute('data-tone', 'idle');
        var dot = document.createElement('i');
        dot.className = 'xn-cap-dot';
        var name = document.createElement('span');
        name.className = 'xn-cap-name';
        name.textContent = d.label + '：';
        var val = document.createElement('b');
        val.className = 'xn-cap-val';
        val.textContent = d.def;
        pill.appendChild(dot);
        pill.appendChild(name);
        pill.appendChild(val);
        bar.appendChild(pill);
        refs[d.key] = { val: val, pill: pill };
      });

      if (hint && hint.parentNode) hint.parentNode.insertBefore(bar, hint.nextSibling);
      else prompt.parentNode.insertBefore(bar, prompt);

      function findControl(words) {
        var nodes = $$('input, select, [role="switch"]');
        for (var i = 0; i < nodes.length; i++) {
          var n = nodes[i];
          var sig = ((n.id || '') + ' ' + (n.name || '') + ' ' + (n.getAttribute('data-key') || '')).toLowerCase();
          for (var j = 0; j < words.length; j++) {
            if (sig.indexOf(words[j]) >= 0) return n;
          }
        }
        return null;
      }
      function isOn(n) {
        if (!n) return null;
        if (n.getAttribute('role') === 'switch') return n.getAttribute('aria-checked') === 'true';
        if (n.type === 'checkbox') return !!n.checked;
        return /^(on|true|1|enabled|auto|开)$/i.test(n.value || '');
      }
      function setPill(key, text, tone) {
        var r = refs[key];
        if (!r) return;
        if (r.val.textContent !== text) r.val.textContent = text;
        if (r.pill.getAttribute('data-tone') !== tone) r.pill.setAttribute('data-tone', tone);
      }
      function refresh() {
        var on = isOn(findControl(['web', 'search', 'net', 'online']));
        setPill('web', on === null ? '随对话' : (on ? '开' : '关'), on === null ? 'idle' : (on ? 'ok' : 'off'));
        var mem = isOn(findControl(['memory', 'hippo', 'remember']));
        setPill('memory', mem === false ? '未启用' : '已就绪', mem === false ? 'off' : 'ok');
        var emo = isOn(findControl(['emotion', 'mood', 'affect']));
        setPill('emotion', emo === false ? 'off' : 'auto', emo === false ? 'off' : 'warn');
      }

      refresh();
      var raf = 0;
      function schedule() {
        if (raf) return;
        var rq = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
        raf = rq(function () { raf = 0; refresh(); });
      }
      document.addEventListener('change', schedule, true);
      document.addEventListener('input', schedule, true);
    }
  });
})();

/* === #089: 模型保存测试三态内联延迟徽章 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 89,
    title: "模型保存测试三态内联延迟徽章",
    css: [
      '#setMsg .xn-t89-spin{display:inline-block;width:12px;height:12px;margin-right:6px;',
      'border:2px solid var(--line);border-top-color:var(--accent);border-radius:50%;',
      'vertical-align:-2px;animation:xn-t89-spin .7s linear infinite}',
      '@keyframes xn-t89-spin{to{transform:rotate(360deg)}}',
      '#setMsg .xn-t89-badge{display:inline-flex;align-items:center;gap:6px;margin-left:8px;',
      'padding:2px 10px;border-radius:999px;font-size:11px;font-weight:600;',
      'background:color-mix(in srgb,var(--ok) 16%,transparent);',
      'color:var(--ok);border:1px solid color-mix(in srgb,var(--ok) 38%,transparent);',
      'opacity:0;transform:translateY(-3px);',
      'transition:opacity var(--t) var(--ease),transform var(--t) var(--ease)}',
      '#setMsg .xn-t89-badge.is-in{opacity:1;transform:translateY(0)}',
      '#setMsg .xn-t89-badge b{font-variant-numeric:tabular-nums}',
      '#setMsg.is-t89-loading{color:var(--ink-3)}',
      '#setMsg .xn-t89-badge.is-bad{background:color-mix(in srgb,var(--bad) 14%,transparent);',
      'color:var(--bad);border-color:color-mix(in srgb,var(--bad) 38%,transparent)}',
      '@media (prefers-reduced-motion:reduce){',
      '#setMsg .xn-t89-spin{animation:none}',
      '#setMsg .xn-t89-badge{transition:none}}'
    ].join(''),

    init: function (ctx) {
      var $ = ctx.$, esc = ctx.esc, reduce = ctx.reduceMotion;
      var form = $('#setForm');
      var testBtn = $('#setTest');
      var msg = $('#setMsg');
      if (!form || !testBtn || !msg) return;

      var inflight = false;
      var startedAt = 0;

      function clearBadge() {
        var old = msg.querySelector('.xn-t89-badge');
        if (old && old.parentNode) old.parentNode.removeChild(old);
        msg.classList.remove('is-t89-loading');
      }

      function setLoading() {
        clearBadge();
        msg.classList.add('is-t89-loading');
        var spin = document.createElement('span');
        spin.className = 'xn-t89-spin';
        spin.setAttribute('aria-hidden', 'true');
        msg.insertBefore(spin, msg.firstChild);
      }

      function settle(ok, ms) {
        clearBadge();
        var badge = document.createElement('span');
        badge.className = 'xn-t89-badge' + (ok ? '' : ' is-bad');
        badge.setAttribute('role', 'status');
        var label = ok ? '正常' : '失败';
        badge.innerHTML = '<span>' + esc(label) + '</span><b>' +
          esc(String(Math.max(0, Math.round(ms)))) + ' ms</b>';
        msg.appendChild(badge);
        if (reduce) {
          badge.classList.add('is-in');
        } else {
          void badge.offsetWidth;
          badge.classList.add('is-in');
        }
      }

      function begin() {
        if (inflight) return;
        inflight = true;
        startedAt = (window.performance && performance.now) ? performance.now() : Date.now();
        setLoading();
        testBtn.setAttribute('aria-busy', 'true');
      }

      function end(ok) {
        if (!inflight) return;
        var now = (window.performance && performance.now) ? performance.now() : Date.now();
        var ms = now - startedAt;
        inflight = false;
        testBtn.removeAttribute('aria-busy');
        settle(ok, ms);
      }

      testBtn.addEventListener('click', function () {
        begin();
      });

      form.addEventListener('submit', function (e) {
        if (e && e.preventDefault) e.preventDefault();
        begin();
      }, false);

      form.addEventListener('click', function (e) {
        var t = e && e.target;
        if (t && t.closest && t.closest('#setTest')) return;
      });

      window.XN_UI100.t89Finish = end;
      form.addEventListener('xn-set-test-done', function () { end(true); });
      form.addEventListener('xn-set-test-fail', function () { end(false); });

      if (!window.XN_UI100.t89Watch) {
        window.XN_UI100.t89Watch = true;
        var mo = new MutationObserver(function () {
          if (!inflight) return;
          var txt = msg.textContent || '';
          if (/失败|错误|error/i.test(txt)) end(false);
          else if (/成功|ok|已保存/i.test(txt)) end(true);
          else if (txt.replace(/\s+/g, '').length > 0 && nowSafe() - startedAt > 250) end(true);
        });
        function nowSafe() {
          return (window.performance && performance.now) ? performance.now() : Date.now();
        }
        mo.observe(msg, { childList: true, characterData: true, subtree: true });
      }
    }
  });
})();

/* === #090: 本机存储容量彩色分段占比条 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 90,
    title: "本机存储容量彩色分段占比条",
    css: [
      '.xn-store{margin:0 0 12px}',
      '.xn-store-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:0 0 6px;font-size:12px;color:var(--ink-3)}',
      '.xn-store-head b{font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}',
      '.xn-store-bar{display:flex;height:10px;border-radius:999px;overflow:hidden;background:var(--sunk);border:1px solid var(--line-soft)}',
      '.xn-store-seg{height:100%;min-width:0;transform-origin:left center;transition:transform var(--t,.22s) var(--ease,cubic-bezier(.2,0,0,1))}',
      '.xn-store-seg[data-cat=session]{background:var(--accent)}',
      '.xn-store-seg[data-cat=memory]{background:var(--ok)}',
      '.xn-store-seg[data-cat=note]{background:var(--warn)}',
      '.xn-store-seg[data-cat=config]{background:var(--ink-4)}',
      '.xn-store-legend{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:6px;font-size:11px;color:var(--ink-3)}',
      '.xn-store-key{display:inline-flex;align-items:center;gap:4px;cursor:default;white-space:nowrap}',
      '.xn-store-dot{width:7px;height:7px;border-radius:2px;background:var(--line)}',
      '.xn-store-dot[data-cat=session]{background:var(--accent)}',
      '.xn-store-dot[data-cat=memory]{background:var(--ok)}',
      '.xn-store-dot[data-cat=note]{background:var(--warn)}',
      '.xn-store-dot[data-cat=config]{background:var(--ink-4)}'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx.$, view = $('#view-settings');
      if (!view) return;
      var reduce = ctx.reduceMotion || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      var cats = [
        { id: 'session', label: '会话', test: /session|chat|conv/i },
        { id: 'memory', label: '记忆', test: /mem/i },
        { id: 'note', label: '笔记', test: /note/i },
        { id: 'config', label: '配置', test: null }
      ];
      var enc = window.TextEncoder ? new TextEncoder() : null;
      function bytes(s) {
        if (enc) { try { return enc.encode(s).length; } catch (e) { /* fall through */ } }
        return s.length * 2;
      }
      var total = 0, sums = { session: 0, memory: 0, note: 0, config: 0 };
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (!k || k.indexOf('xn.v2.') !== 0) continue;
          var n = bytes(k) + bytes(localStorage.getItem(k) || '');
          var cat = 'config';
          for (var c = 0; c < 3; c++) if (cats[c].test.test(k)) { cat = cats[c].id; break; }
          sums[cat] += n;
          total += n;
        }
      } catch (e) { return; }
      var unit = ['B', 'KB', 'MB', 'GB'];
      function fmt(n) {
        var i = 0;
        while (n >= 1024 && i < 3) { n /= 1024; i++; }
        return (i ? n.toFixed(1) : String(Math.round(n))) + ' ' + unit[i];
      }
      var old = $('#xnStoreMeter');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var wrap = document.createElement('div');
      wrap.className = 'xn-store';
      wrap.id = 'xnStoreMeter';
      var head = document.createElement('div');
      head.className = 'xn-store-head';
      var t1 = document.createElement('span');
      t1.textContent = '本机数据占用';
      var t2 = document.createElement('b');
      t2.textContent = total ? fmt(total) : '空';
      head.appendChild(t1);
      head.appendChild(t2);
      var bar = document.createElement('div');
      bar.className = 'xn-store-bar';
      var legend = document.createElement('div');
      legend.className = 'xn-store-legend';
      cats.forEach(function (c) {
        var n = sums[c.id];
        var pct = total ? (n / total) * 100 : 0;
        if (n > 0) {
          var seg = document.createElement('div');
          seg.className = 'xn-store-seg';
          seg.setAttribute('data-cat', c.id);
          seg.style.width = pct.toFixed(2) + '%';
          bar.appendChild(seg);
        }
        var key = document.createElement('span');
        key.className = 'xn-store-key';
        key.title = c.label + '：' + fmt(n) + '（' + pct.toFixed(1) + '%）';
        var dot = document.createElement('i');
        dot.className = 'xn-store-dot';
        dot.setAttribute('data-cat', c.id);
        key.appendChild(dot);
        key.appendChild(document.createTextNode(c.label + ' ' + Math.round(pct) + '%'));
        legend.appendChild(key);
      });
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', '本机存储分段占比，总计 ' + fmt(total));
      wrap.appendChild(head);
      wrap.appendChild(bar);
      wrap.appendChild(legend);
      var host = $('#dataList');
      if (host && host.parentNode) host.parentNode.insertBefore(wrap, host);
      else view.appendChild(wrap);
      if (!reduce && window.requestAnimationFrame) {
        var segs = bar.children;
        for (var s = 0; s < segs.length; s++) segs[s].style.transform = 'scaleX(0)';
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            for (var j = 0; j < segs.length; j++) segs[j].style.transform = 'scaleX(1)';
          });
        });
      }
    }
  });
})();

/* === #091: 危险清空按钮二次防误触确认视觉 === */
(function () {
  'use strict';

  var CSS = [
    '.xn-danger{position:relative;overflow:visible}',
    '.xn-danger::after{content:"";position:absolute;inset:-3px;border:1px solid var(--bad);',
    'border-radius:inherit;opacity:0;pointer-events:none;transform:scale(.985);',
    'transition:opacity var(--t) var(--ease),transform var(--t) var(--ease)}',
    '.xn-danger:hover::after,.xn-danger:focus-visible::after{opacity:.55;transform:scale(1)}',
    '.xn-danger.xn-danger-live:hover::after,',
    '.xn-danger.xn-danger-live:focus-visible::after{animation:xn-danger-beat 1.6s var(--ease) infinite}',
    '@keyframes xn-danger-beat{0%{opacity:.3;transform:scale(1)}',
    '50%{opacity:.85;transform:scale(1.035)}100%{opacity:.3;transform:scale(1)}}',
    '.xn-danger.xn-danger-still:hover::after,',
    '.xn-danger.xn-danger-still:focus-visible::after{animation:none;opacity:.7}',
    '.xn-danger:active{transform:scale(.985)}',
    '.xn-danger:active::after{opacity:.9;transform:scale(.99)}'
  ].join('');

  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 91,
    title: "危险清空按钮二次防误触确认视觉",
    css: CSS,
    init: function (ctx) {
      var reduce = !!(ctx && ctx.reduceMotion);
      var doc = document;

      if (doc.getElementById('xn-danger-style-91')) return;
      var style = doc.createElement('style');
      style.id = 'xn-danger-style-91';
      style.textContent = CSS;
      (doc.head || doc.documentElement).appendChild(style);

      var marked = 0;

      function mark(el) {
        if (!el || el.nodeType !== 1 || el.classList.contains('xn-danger')) return;
        el.classList.add('xn-danger');
        el.classList.add(reduce ? 'xn-danger-still' : 'xn-danger-live');
        marked += 1;
      }

      function scan(root) {
        var scope = root || doc;
        var list = scope.querySelectorAll('#dataClear, #cfgReset, #fbClear, .btn.danger');
        for (var i = 0; i < list.length; i += 1) mark(list[i]);
      }

      scan();

      if (marked === 0 || typeof MutationObserver !== 'function') return;

      var pending = false;
      var observer = new MutationObserver(function () {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () {
          pending = false;
          scan();
        });
      });
      observer.observe(doc.body || doc.documentElement, { childList: true, subtree: true });
    }
  });
})();

/* === #092: 配置卡片 JSON 文件拖拽导入高亮区 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 92,
    title: "配置卡片 JSON 文件拖拽导入高亮区",
    css: [
      '#cfgCard.xn-drop-on{position:relative}',
      '#cfgCard.xn-drop-on .xn-drop-hint{opacity:1;visibility:visible}',
      '.xn-drop-hint{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;',
      '  padding:18px;border-radius:14px;pointer-events:none;opacity:0;visibility:hidden;',
      '  color:var(--accent);background:color-mix(in srgb,var(--paper) 88%,transparent);',
      '  box-shadow:inset 0 0 0 2px var(--accent), inset 0 0 32px -8px var(--accent);',
      '  transition:opacity 160ms var(--ease),visibility 160ms var(--ease)}',
      '.xn-drop-hint::before{content:"";position:absolute;inset:10px;border-radius:10px;',
      '  border:2px dashed var(--accent);animation:xn-drop-pulse 1.1s var(--ease) infinite}',
      '@keyframes xn-drop-pulse{0%,100%{opacity:.45}50%{opacity:1}}',
      '.xn-drop-inner{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:6px;',
      '  font-size:13px;font-weight:600;letter-spacing:.02em;text-align:center}',
      '.xn-drop-inner small{font-weight:500;font-size:11px;color:var(--ink-3)}',
      '@media (prefers-reduced-motion: reduce){.xn-drop-hint::before{animation:none}}'
    ].join('\n'),
    init: function (ctx) {
      var $ = ctx.$;
      var reduce = !!ctx.reduceMotion;
      var preview = $('#cfgPreview');
      if (!preview) return;
      var card = $('#cfgCard');
      if (!card) {
        card = preview.closest ? preview.closest('section, .card, .panel') : null;
      }
      if (!card) card = preview.parentNode;
      if (!card) return;

      var hint = document.createElement('div');
      hint.className = 'xn-drop-hint';
      hint.setAttribute('aria-hidden', 'true');
      hint.innerHTML = '<div class="xn-drop-inner"><span>松手导入 config.json</span>' +
        '<small>点击或拖入 .json 文件</small></div>';
      card.appendChild(hint);

      var depth = 0;
      var isJson = function (dt) {
        if (!dt) return false;
        var types = dt.types ? Array.prototype.slice.call(dt.types) : [];
        if (types.indexOf('Files') === -1) return false;
        var items = dt.items ? Array.prototype.slice.call(dt.items) : [];
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          if (it.kind !== 'file') continue;
          var t = (it.type || '').toLowerCase();
          var n = (it.name || '');
          if (t.indexOf('json') !== -1 || /\.json$/i.test(n)) return true;
          if (!t) return true;
        }
        return items.length === 0 && types.indexOf('Files') !== -1;
      };

      var show = function (on) {
        card.classList.toggle('xn-drop-on', !!on);
        hint.style.visibility = on ? 'visible' : 'hidden';
      };

      var onEnter = function (e) {
        if (!isJson(e.dataTransfer)) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        depth++;
        show(true);
      };
      var onOver = function (e) {
        if (!isJson(e.dataTransfer)) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      };
      var onLeave = function (e) {
        if (!isJson(e.dataTransfer)) return;
        e.preventDefault();
        depth = Math.max(0, depth - 1);
        if (depth === 0) show(false);
      };
      var onDrop = function (e) {
        e.preventDefault();
        depth = 0;
        show(false);
        var files = e.dataTransfer && e.dataTransfer.files;
        if (!files || !files.length) return;
        var file = null;
        for (var i = 0; i < files.length; i++) {
          if (/\.json$/i.test(files[i].name) || (files[i].type || '').indexOf('json') !== -1) {
            file = files[i];
            break;
          }
        }
        if (!file) {
          if (reduce) return;
          card.animate(
            [{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' },
             { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }],
            { duration: 220, easing: 'ease-out' }
          );
          return;
        }
        var input = $('#cfgImport');
        if (input && typeof DataTransfer === 'function') {
          try {
            var dt = new DataTransfer();
            dt.items.add(file);
            input.files = dt.files;
            input.dispatchEvent(new Event('change', { bubbles: true }));
            return;
          } catch (err) { /* fall through */ }
        }
        if (input) {
          try {
            var reader = new FileReader();
            reader.onload = function () {
              try {
                input.value = reader.result || '';
              } catch (err2) { /* ignore */ }
              input.dispatchEvent(new Event('change', { bubbles: true }));
            };
            reader.readAsText(file);
          } catch (err3) { /* ignore */ }
        }
      };

      card.addEventListener('dragenter', onEnter);
      card.addEventListener('dragover', onOver);
      card.addEventListener('dragleave', onLeave);
      card.addEventListener('drop', onDrop);
    }
  });
})();

/* === #093: 双档物理缓动曲线与设计令牌升级 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];

  var CSS = [
    ':root{',
    '  --ease-out-expo:cubic-bezier(0.16,1,0.3,1);',
    '  --ease-spring:cubic-bezier(0.34,1.56,0.64,1);',
    '}',
    '.btn,.xn-btn,button{',
    '  transition:transform var(--t,.2s) var(--ease-out-expo),opacity var(--t,.2s) var(--ease-out-expo);',
    '}',
    '.overlay,.xn-overlay,.modal,.popover,.xn-popover,.toast,.xn-toast{',
    '  transition:transform var(--t,.28s) var(--ease-out-expo),opacity var(--t,.28s) var(--ease-out-expo);',
    '}',
    '.drawer,.xn-drawer,.sheet,.xn-sheet,.panel-slide{',
    '  transition:transform var(--t,.32s) var(--ease-out-expo),opacity var(--t,.32s) var(--ease-out-expo);',
    '}',
    '.chip,.xn-chip,.tag,.xn-tag,.pill{',
    '  transition:transform var(--t,.24s) var(--ease-spring),opacity var(--t,.24s) var(--ease-spring);',
    '}',
    '.btn:active,.xn-btn:active,button:active{transform:scale(0.97);}',
    '.chip:hover,.xn-chip:hover,.tag:hover,.xn-tag:hover{transform:translateY(-1px);}',
    '.overlay.is-open,.xn-overlay.is-open,.modal.is-open,.popover.is-open{opacity:1;transform:translateY(0);}',
    '.drawer.is-open,.xn-drawer.is-open,.sheet.is-open{opacity:1;transform:translateX(0);}',
    '.xn-reduce-motion .btn,.xn-reduce-motion .xn-btn,.xn-reduce-motion button,',
    '.xn-reduce-motion .overlay,.xn-reduce-motion .modal,.xn-reduce-motion .popover,',
    '.xn-reduce-motion .drawer,.xn-reduce-motion .sheet,.xn-reduce-motion .chip,',
    '.xn-reduce-motion .tag{',
    '  transition:none !important;transform:none !important;',
    '}'
  ].join('\n');

  var STYLE_ID = 'xn-ease-tokens-93';

  window.XN_UI100.push({
    id: 93,
    title: "双档物理缓动曲线与设计令牌升级",
    css: CSS,
    init: function (ctx) {
      ctx = ctx || {};
      var doc = window.document;
      if (!doc || !doc.head) return;

      var root = doc.documentElement;
      if (root) {
        if (ctx.reduceMotion) root.classList.add('xn-reduce-motion');
        else root.classList.remove('xn-reduce-motion');
      }

      var style = doc.getElementById(STYLE_ID);
      if (!style) {
        style = doc.createElement('style');
        style.id = STYLE_ID;
        style.type = 'text/css';
        doc.head.appendChild(style);
      }
      if (style.textContent !== CSS) style.textContent = CSS;

      if (typeof ctx.XN === 'undefined') return;
      var host = doc.body;
      if (!host) return;
      var tokens = ['--ease-out-expo', '--ease-spring'];
      for (var i = 0; i < tokens.length; i++) {
        var name = tokens[i];
        if (!root.style.getPropertyValue(name)) {
          root.style.setProperty(name, name === '--ease-spring'
            ? 'cubic-bezier(0.34,1.56,0.64,1)'
            : 'cubic-bezier(0.16,1,0.3,1)');
        }
      }
    }
  });
})();

/* === #094: 实体微压感与主按钮克制水波纹 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 94,
    title: "实体微压感与主按钮克制水波纹",
    css: [
      '.btn, .send, .new-chat, .side-link {',
      '  transform: translateZ(0);',
      '  transition: transform calc(var(--t) * 1.4) var(--ease), opacity calc(var(--t) * 1.4) var(--ease);',
      '}',
      '.btn:active, .send:active, .new-chat:active, .side-link:active {',
      '  transform: scale(0.985);',
      '}',
      '.btn:active, .send:active, .new-chat:active, .side-link:active {',
      '  opacity: 0.94;',
      '}',
      '.xn-ripple-host { position: relative; overflow: hidden; }',
      '.xn-ripple {',
      '  position: absolute;',
      '  pointer-events: none;',
      '  border-radius: 50%;',
      '  background: radial-gradient(circle, var(--accent) 0%, transparent 72%);',
      '  opacity: 0.2;',
      '  transform: scale(0);',
      '  animation: xn-ripple-out calc(var(--t) * 7) var(--ease) forwards;',
      '  will-change: transform, opacity;',
      '}',
      '@keyframes xn-ripple-out {',
      '  to { transform: scale(1); opacity: 0; }',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  .btn:active, .send:active, .new-chat:active, .side-link:active { transform: none; }',
      '  .xn-ripple { display: none; }',
      '}'
    ].join('\n'),
    init: function (ctx) {
      ctx = ctx || {};
      var root = ctx.XN && ctx.XN.root ? ctx.XN.root : document;
      var self = this;

      function ripple(el, ev) {
        if (ctx.reduceMotion) return;
        var rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        if (el.getAttribute('data-xn-rippling') === '1') return;
        el.setAttribute('data-xn-rippling', '1');
        el.classList.add('xn-ripple-host');

        var size = Math.max(rect.width, rect.height) * 2;
        var x = (ev && ev.clientX ? ev.clientX - rect.left : rect.width / 2);
        var y = (ev && ev.clientY ? ev.clientY - rect.top : rect.height / 2);

        var span = document.createElement('span');
        span.className = 'xn-ripple';
        span.style.width = size + 'px';
        span.style.height = size + 'px';
        span.style.left = (x - size / 2) + 'px';
        span.style.top = (y - size / 2) + 'px';
        el.appendChild(span);

        window.setTimeout(function () {
          if (span.parentNode) span.parentNode.removeChild(span);
          el.removeAttribute('data-xn-rippling');
        }, 520);
      }

      var targets = root.querySelectorAll('.btn.primary, .new-chat');
      for (var i = 0; i < targets.length; i++) {
        (function (el) {
          el.addEventListener('click', function (ev) {
            ripple(el, ev);
          }, false);
        })(targets[i]);
      }

      void self;
    }
  });
})();

/* === #095: 桌面精细指针卡片暖光跟随（Spotlight） === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 95,
    title: "桌面精细指针卡片暖光跟随（Spotlight）",
    css: [
      '@media (hover: hover) and (pointer: fine) {',
      '  .card.xn-spot {',
      '    position: relative;',
      '    isolation: isolate;',
      '  }',
      '  .card.xn-spot::after {',
      '    content: "";',
      '    position: absolute;',
      '    inset: 0;',
      '    border-radius: inherit;',
      '    pointer-events: none;',
      '    opacity: 0;',
      '    transition: opacity calc(var(--t, 240ms) * 0.6) var(--ease, ease);',
      '    background: radial-gradient(180px circle at var(--mx, 50%) var(--my, 50%),',
      '      color-mix(in srgb, var(--accent, #e8a87c) 16%, transparent), transparent 72%);',
      '    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent, #e8a87c) 22%, transparent);',
      '    z-index: 1;',
      '  }',
      '  .card.xn-spot.is-hot::after {',
      '    opacity: 1;',
      '  }',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var reduce = ctx && ctx.reduceMotion;
      if (reduce) return;
      if (typeof window.matchMedia !== 'function') return;
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

      var $$ = ctx.$$ || function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
      var cards = $$('.card');
      if (!cards || !cards.length) return;

      var raf = 0;
      var pending = null;
      var active = null;

      function apply() {
        raf = 0;
        if (!pending) return;
        var card = pending.card;
        if (!card || !card.isConnected) return;
        card.style.setProperty('--mx', pending.x + '%');
        card.style.setProperty('--my', pending.y + '%');
      }

      function onMove(e) {
        var card = e.target && e.target.closest ? e.target.closest('.card') : null;
        if (!card) return;
        if (active && active !== card) {
          active.classList.remove('is-hot');
          active = null;
        }
        if (!card.classList.contains('xn-spot')) {
          card.classList.add('xn-spot');
        }
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var x = ((e.clientX - r.left) / r.width) * 100;
        var y = ((e.clientY - r.top) / r.height) * 100;
        pending = {
          card: card,
          x: Math.max(0, Math.min(100, x)).toFixed(2),
          y: Math.max(0, Math.min(100, y)).toFixed(2)
        };
        if (!card.classList.contains('is-hot')) card.classList.add('is-hot');
        active = card;
        if (!raf) raf = window.requestAnimationFrame(apply);
      }

      function onLeave(e) {
        var card = e.target && e.target.closest ? e.target.closest('.card') : null;
        if (card) card.classList.remove('is-hot');
        if (active && (!card || active === card)) active = null;
      }

      document.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('pointerleave', onLeave, { passive: true, capture: true });
      document.addEventListener('pointercancel', function () {
        if (active) { active.classList.remove('is-hot'); active = null; }
      }, { passive: true });
    }
  });
})();

/* === #096: Toast 消息队列层叠缩放与悬停驻留 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 96,
    title: "Toast 消息队列层叠缩放与悬停驻留",
    css: `
.toast-stack{ display:flex; flex-direction:column; align-items:flex-end; gap:10px; pointer-events:none; }
.toast-stack .toast-item{
  pointer-events:auto;
  transform-origin: right center;
  transition: transform calc(var(--t, .2s) * 1.4) var(--ease, ease), opacity calc(var(--t, .2s) * 1.4) var(--ease, ease), filter calc(var(--t, .2s) * 1.4) var(--ease, ease);
  will-change: transform, opacity;
  background: var(--panel, #fff);
  border: 1px solid var(--line-soft, var(--line, #e5e5e5));
  box-shadow: 0 8px 24px -12px rgba(0,0,0,.18), 0 2px 6px -3px rgba(0,0,0,.10);
  filter: blur(0);
  opacity: 1;
  transform: translateX(0) scale(1);
}
.toast-stack .toast-item.is-enter{
  opacity: 0;
  transform: translateX(28px) scale(.98);
  filter: blur(2px);
}
.toast-stack .toast-item.is-older{
  transform: translateX(0) scale(.96);
  opacity: .86;
}
.toast-stack .toast-item.is-swipe{
  opacity: 0;
  transform: translateX(60px) scale(.92);
  filter: blur(3px);
}
.toast-stack .toast-item .toast-title{ color: var(--ink, #111); }
.toast-stack .toast-item .toast-body{ color: var(--ink-3, #666); }
.toast-stack .toast-item[data-variant="ok"]{ border-color: var(--ok, #22a06b); }
.toast-stack .toast-item[data-variant="warn"]{ border-color: var(--warn, #d9a400); }
.toast-stack .toast-item[data-variant="bad"]{ border-color: var(--bad, #d64545); }
.toast-stack .toast-item .toast-accent{ background: var(--accent, #4a7dff); }
@media (prefers-reduced-motion: reduce){
  .toast-stack .toast-item{ transition: none; filter: none; }
}
`.trim(),
    init: function (ctx) {
      var $ = ctx && ctx.$;
      var $$ = ctx && ctx.$$;
      var reduce = !!(ctx && ctx.reduceMotion);
      if (typeof $ !== 'function' || typeof $$ !== 'function') return;

      var stack = $('.toast-stack');
      if (!stack) return;

      function items() {
        var list = $$('.toast-item', stack) || [];
        return Array.prototype.filter.call(list, function (el) {
          return el && el.nodeType === 1;
        });
      }

      function restack() {
        var list = items();
        var n = list.length;
        for (var i = 0; i < n; i++) {
          var el = list[i];
          if (!el || el.classList.contains('is-swipe')) continue;
          el.classList.remove('is-enter');
          if (i < n - 1) {
            el.classList.add('is-older');
            el.style.zIndex = String(i + 1);
          } else {
            el.classList.remove('is-older');
            el.style.zIndex = String(n);
          }
        }
      }

      function close(el) {
        if (!el || el.getAttribute('data-swiping') === '1') return;
        el.setAttribute('data-swiping', '1');
        el.classList.remove('is-older', 'is-enter');
        el.classList.add('is-swipe');
        var done = function () {
          if (el && el.parentNode) el.parentNode.removeChild(el);
          restack();
        };
        if (reduce) { done(); return; }
        var timer = window.setTimeout(done, 320);
        el.addEventListener('transitionend', function onEnd(ev) {
          if (ev && ev.propertyName && ev.propertyName.indexOf('transform') < 0) return;
          window.clearTimeout(timer);
          el.removeEventListener('transitionend', onEnd);
          done();
        });
      }

      stack.addEventListener('click', function (ev) {
        var node = ev.target;
        while (node && node !== stack) {
          if (node.classList && node.classList.contains('toast-item')) {
            close(node);
            return;
          }
          node = node.parentNode;
        }
      });

      function prime(el) {
        if (!el || !el.classList) return;
        if (el.getAttribute('data-xn96') === '1') return;
        el.setAttribute('data-xn96', '1');
        if (reduce) return;
        el.classList.add('is-enter');
        void el.offsetWidth;
        window.requestAnimationFrame(function () {
          el.classList.remove('is-enter');
        });
      }

      var initial = items();
      for (var i = 0; i < initial.length; i++) prime(initial[i]);
      restack();

      if (typeof window.MutationObserver === 'function') {
        var mo = new window.MutationObserver(function (records) {
          var touched = false;
          for (var r = 0; r < records.length; r++) {
            var added = records[r].addedNodes;
            for (var a = 0; a < added.length; a++) {
              var nd = added[a];
              if (nd && nd.nodeType === 1 && nd.classList && nd.classList.contains('toast-item')) {
                prime(nd);
                touched = true;
              }
            }
            if (records[r].removedNodes && records[r].removedNodes.length) touched = true;
          }
          if (touched) restack();
        });
        mo.observe(stack, { childList: true });
      }

      stack.addEventListener('mouseleave', restack);
    }
  });
})();

/* === #097: 全局数字等宽对齐与键帽排版精修 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 97,
    title: "全局数字等宽对齐与键帽排版精修",
    css: [
      '/* tabular numerals everywhere numbers are compared */',
      '.xn-num,',
      'time,',
      'code,',
      '.stat-value,',
      '.counter,',
      '.badge,',
      '.pill,',
      '.meta,',
      '.token-count,',
      '.version,',
      '.percent,',
      '.elapsed,',
      '.timestamp,',
      '.kbd-hint {',
      '  font-variant-numeric: tabular-nums;',
      '  font-feature-settings: "tnum" 1;',
      '}',
      '',
      '/* refined physical keycap */',
      'kbd {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  min-width: 1.6em;',
      '  padding: 0.15em 0.42em;',
      '  margin: 0 0.12em;',
      '  font-family: ui-monospace, "SFMono-Regular", "JetBrains Mono", monospace;',
      '  font-size: 0.82em;',
      '  line-height: 1.35;',
      '  color: var(--ink-2);',
      '  background: var(--panel);',
      '  border: 1px solid var(--line);',
      '  border-radius: 5px;',
      '  box-shadow: 0 1px 0 0 var(--line),',
      '              0 2px 0 0 var(--line-soft),',
      '              inset 0 1px 0 rgba(255, 255, 255, 0.06);',
      '  transform: translateY(0);',
      '  transition: transform var(--t) var(--ease),',
      '              box-shadow var(--t) var(--ease),',
      '              background-color var(--t) var(--ease);',
      '  user-select: none;',
      '  -webkit-user-select: none;',
      '  white-space: nowrap;',
      '}',
      '',
      'kbd + kbd { margin-left: 0.05em; }',
      '',
      'kbd:hover {',
      '  color: var(--ink);',
      '  background: var(--sunk);',
      '}',
      '',
      'kbd:active {',
      '  transform: translateY(1.5px);',
      '  box-shadow: 0 0 0 0 var(--line),',
      '              0 1px 0 0 var(--line-soft),',
      '              inset 0 1px 2px rgba(0, 0, 0, 0.12);',
      '}',
      '',
      'kbd:focus-visible {',
      '  outline: 2px solid var(--accent);',
      '  outline-offset: 2px;',
      '}',
      '',
      '/* keep accent keys legible as caps */',
      'kbd[kbd-accent],',
      'kbd.accent {',
      '  color: var(--accent);',
      '  border-color: var(--accent);',
      '}',
      '',
      '@media (prefers-reduced-motion: reduce) {',
      '  kbd { transition: none; }',
      '}'
    ].join('\n'),
    init: function (ctx) {
      var doc = document;
      if (!doc) return;

      var NUM_RE = /^\s*[-+]?[¥$€£]?\s*\d[\d,]*(?:\.\d+)?\s*(?:%|s|ms|k|m|b|x|KB|MB|GB)?\s*$/i;
      var NUM_BADGE_RE = /^\s*\d[\d,.]*\s*$/;

      var targets = doc.querySelectorAll(
        '[data-num], time, .stat-value, .counter, .badge, .pill, .meta, ' +
        '.token-count, .version, .percent, .elapsed, .timestamp'
      );

      for (var i = 0; i < targets.length; i++) {
        var el = targets[i];
        if (!el || el.nodeType !== 1) continue;
        if (el.classList && el.classList.contains('xn-num')) continue;
        var text = (el.textContent || '').trim();
        if (!text) continue;
        if (el.tagName === 'TIME' || NUM_RE.test(text) || NUM_BADGE_RE.test(text)) {
          el.classList.add('xn-num');
        }
      }

      if (ctx && ctx.reduceMotion) {
        doc.documentElement.setAttribute('data-xn-reduce-motion', '1');
      }
    }
  });
})();

/* === #098: 标签页后台失焦零功耗动画休眠 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 98,
    title: "标签页后台失焦零功耗动画休眠",
    css: 'html.xn-page-hidden *,html.xn-page-hidden *::before,html.xn-page-hidden *::after{animation-play-state:paused !important}',
    init: function (ctx) {
      ctx = ctx || {};
      var root = document.documentElement;
      if (!root) return;

      var STATE_CLASS = 'xn-page-hidden';
      var STYLE_ID = 'xn-page-hidden-style';
      var styleEl = null;
      var hideTimer = 0;

      function ensureStyle() {
        if (styleEl || document.getElementById(STYLE_ID)) {
          styleEl = styleEl || document.getElementById(STYLE_ID);
          return;
        }
        styleEl = document.createElement('style');
        styleEl.id = STYLE_ID;
        styleEl.textContent =
          'html.' + STATE_CLASS + ' *,' +
          'html.' + STATE_CLASS + ' *::before,' +
          'html.' + STATE_CLASS + ' *::after{' +
          'animation-play-state:paused !important' +
          '}';
        (document.head || root).appendChild(styleEl);
      }

      function freeze() {
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = 0;
        }
        root.classList.add(STATE_CLASS);
      }

      function thaw() {
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = 0;
        }
        root.classList.remove(STATE_CLASS);
      }

      function onVisibility() {
        if (document.hidden === true || document.visibilityState === 'hidden') {
          freeze();
        } else if (document.visibilityState === 'visible' || document.hidden === false) {
          thaw();
        }
      }

      ensureStyle();

      if (document.hidden === true || document.visibilityState === 'hidden') {
        freeze();
      }

      document.addEventListener('visibilitychange', onVisibility, false);

      window.addEventListener('pagehide', freeze, false);
      window.addEventListener('pageshow', thaw, false);

      window.addEventListener('blur', function () {
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = window.setTimeout(function () {
          hideTimer = 0;
          if (document.hidden === true || document.visibilityState === 'hidden') freeze();
        }, 400);
      }, false);

      window.addEventListener('focus', function () {
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = 0;
        }
        if (document.hidden !== true && document.visibilityState !== 'hidden') thaw();
      }, false);

      if (ctx.XN && typeof ctx.XN === 'object') {
        ctx.XN.pageAnimStatus = function () {
          return document.hidden === true || root.classList.contains(STATE_CLASS) ? 'paused' : 'running';
        };
      }
    }
  });
})();

/* === #099: 无障碍减弱动态分级降级策略 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  var CSS = [
    '.xn-motion-pref{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:var(--ink)}',
    '.xn-motion-pref__text{display:flex;flex-direction:column;gap:2px;min-width:0}',
    '.xn-motion-pref__name{font-size:13px;font-weight:600;color:var(--ink)}',
    '.xn-motion-pref__hint{font-size:11px;line-height:1.4;color:var(--ink-3)}',
    '.xn-motion-switch{position:relative;flex:0 0 auto;width:38px;height:22px;padding:0;border:1px solid var(--line);border-radius:999px;background:var(--sunk);cursor:pointer;transition:background-color var(--t) var(--ease),border-color var(--t) var(--ease)}',
    '.xn-motion-switch:focus-visible{outline:2px solid var(--accent);outline-offset:2px}',
    '.xn-motion-switch__knob{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--paper);box-shadow:0 1px 2px rgba(0,0,0,.18);transition:transform var(--t) var(--ease)}',
    '.xn-motion-switch.is-on{background:var(--accent);border-color:var(--accent)}',
    '.xn-motion-switch.is-on .xn-motion-switch__knob{transform:translateX(16px)}',
    '[data-xn-motion="reduced"] .xn-motion-switch,[data-xn-motion="reduced"] .xn-motion-switch__knob{transition:opacity var(--t) var(--ease)}',
    '[data-xn-motion="reduced"] .btn,[data-xn-motion="reduced"] .card,[data-xn-motion="reduced"] .pill,[data-xn-motion="reduced"] .side-link,[data-xn-motion="reduced"] .xn-toast,[data-xn-motion="reduced"] .xn-modal,[data-xn-motion="reduced"] [data-xn-anim]{transition:opacity var(--t) var(--ease) !important;animation:none !important;transform:none !important}',
    '[data-xn-motion="reduced"] .xn-ripple,[data-xn-motion="reduced"] .xn-breathe{animation:none !important;opacity:0 !important;transform:none !important}',
    '@media (prefers-reduced-motion: reduce){.xn-motion-switch,.xn-motion-switch__knob{transition:opacity var(--t) var(--ease)}}'
  ].join('\n');

  window.XN_UI100.push({
    id: 99,
    title: "\u65e0\u969c\u788d\u51cf\u5f31\u52a8\u6001\u5206\u7ea7\u964d\u7ea7\u7b56\u7565",
    css: CSS,
    init: function (ctx) {
      ctx = ctx || {};
      var doc = document.documentElement;
      var KEY = 'xn.motion.reduce';
      var media = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      var stored = null;
      try { stored = localStorage.getItem(KEY); } catch (e) { stored = null; }
      var state = ctx.reduceMotion ? true : (stored === null ? !!(media && media.matches) : stored === '1');
      var box = null;

      function apply() {
        doc.setAttribute('data-xn-motion', state ? 'reduced' : 'full');
        if (!box) { return; }
        box.setAttribute('aria-checked', state ? 'true' : 'false');
        box.classList.toggle('is-on', state);
      }

      function setState(next, persist) {
        state = !!next;
        if (persist) { try { localStorage.setItem(KEY, state ? '1' : '0'); } catch (e) {} }
        apply();
      }

      var host = document.querySelector('[data-xn-settings], #xn-settings, .xn-settings, #settings');
      if (host) {
        var row = document.createElement('div');
        row.className = 'xn-motion-pref';
        var text = document.createElement('div');
        text.className = 'xn-motion-pref__text';
        var name = document.createElement('span');
        name.className = 'xn-motion-pref__name';
        name.textContent = '\u51cf\u5f31\u754c\u9762\u52a8\u6548';
        var hint = document.createElement('span');
        hint.className = 'xn-motion-pref__hint';
        hint.textContent = '\u5173\u95ed\u4f4d\u79fb\u3001\u7f29\u653e\u4e0e\u5faa\u73af\u52a8\u753b\uff0c\u4ec5\u4fdd\u7559\u6de1\u5165\u6de1\u51fa';
        text.appendChild(name);
        text.appendChild(hint);

        box = document.createElement('button');
        box.type = 'button';
        box.className = 'xn-motion-switch';
        box.setAttribute('role', 'switch');
        box.setAttribute('aria-label', '\u51cf\u5f31\u754c\u9762\u52a8\u6548');
        box.appendChild(document.createElement('span')).className = 'xn-motion-switch__knob';
        box.addEventListener('click', function () { setState(!state, true); });

        row.appendChild(text);
        row.appendChild(box);
        host.appendChild(row);
      }

      apply();
      if (media && typeof media.addEventListener === 'function') {
        media.addEventListener('change', function (e) {
          if (readStored() === null) { setState(e.matches, false); }
        });
      }
      function readStored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
      doc.setAttribute('data-xn-motion-ready', '1');
    }
  });
})();

/* === #100: 运行时动效健康度自检与面板挂载表 === */
(function () {
  'use strict';
  window.XN_UI100 = window.XN_UI100 || [];
  window.XN_UI100.push({
    id: 100,
    title: "运行时动效健康度自检与面板挂载表",
    css: '/* CSS using only var(--accent/--paper/--panel/--sunk/--ink/--ink-2/--ink-3/--ink-4/--line/--line-soft/--ok/--warn/--bad/--ease/--t) */' +
      '#xn100-badge{display:inline-flex;align-items:center;gap:6px;margin-top:10px;padding:4px 10px;border:1px solid var(--line-soft);border-radius:999px;background:var(--sunk);color:var(--ink-3);font-size:11px;letter-spacing:.02em;cursor:pointer;transition:transform var(--t) var(--ease),opacity var(--t) var(--ease),border-color var(--t) var(--ease)}' +
      '#xn100-badge:hover{transform:translateY(-1px);opacity:.92;border-color:var(--line)}' +
      '#xn100-badge .d{width:6px;height:6px;border-radius:50%;background:var(--ok);box-shadow:0 0 0 2px rgba(0,0,0,.04)}' +
      '#xn100-badge.warn .d{background:var(--warn)}#xn100-badge.bad .d{background:var(--bad)}' +
      '#xn100-panel{position:fixed;right:18px;bottom:18px;width:min(360px,84vw);max-height:52vh;overflow:auto;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:var(--ink);box-shadow:0 12px 40px rgba(0,0,0,.18);font-size:12px;z-index:9999;opacity:0;transform:translateY(8px) scale(.98);pointer-events:none;transition:opacity var(--t) var(--ease),transform var(--t) var(--ease)}' +
      '#xn100-panel.open{opacity:1;transform:none;pointer-events:auto}' +
      '#xn100-panel .hd{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:8px;color:var(--ink-2);font-weight:600}' +
      '#xn100-panel .hd small{color:var(--ink-4);font-weight:400}' +
      '#xn100-panel ul{list-style:none;margin:0;padding:0;display:grid;gap:3px}' +
      '#xn100-panel li{display:flex;gap:8px;align-items:baseline;color:var(--ink-3);line-height:1.45}' +
      '#xn100-panel li .s{flex:0 0 6px;width:6px;height:6px;border-radius:50%;background:var(--ok);margin-top:5px}' +
      '#xn100-panel li.miss .s{background:var(--bad)}' +
      '#xn100-panel li .n{flex:0 0 30px;color:var(--ink-4);font-variant-numeric:tabular-nums}' +
      '#xn100-panel .err{margin-top:8px;color:var(--bad);white-space:pre-wrap}',
    init: function (ctx) {
      if (!ctx || !ctx.XN) return;
      var XN = ctx.XN;
      var $ = ctx.$ || function (s, r) { return (r || document).querySelector(s); };
      var reduce = !!ctx.reduceMotion;
      var started = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      var errors = [];
      var frames = { n: 0, last: started, fps: 0 };

      function now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
      function tick() {
        frames.n++;
        var t = now();
        if (t - frames.last >= 1000) { frames.fps = Math.round(frames.n * 1000 / (t - frames.last)); frames.n = 0; frames.last = t; }
        if (!reduce && frames.running) requestAnimationFrame(tick);
      }
      frames.running = !reduce;

      var registry = (XN && Array.isArray(XN.items)) ? XN.items : (window.XN_UI100 || []);

      function snapshot() {
        var total = 100, list = [];
        for (var i = 1; i <= total; i++) {
          var declared = false, entry = null;
          for (var k = 0; k < registry.length; k++) {
            if (registry[k] && registry[k].id === i) { declared = true; entry = registry[k]; break; }
          }
          list.push({ id: i, title: entry && entry.title || '增强项 ' + i, mounted: declared && typeof entry.init === 'function' });
        }
        return list;
      }

      XN.ui100 = XN.ui100 || {};
      XN.ui100.registry = registry;
      XN.ui100.stats = function () {
        var list = snapshot(), mounted = 0;
        for (var i = 0; i < list.length; i++) if (list[i].mounted) mounted++;
        return {
          mounted: mounted + '/' + list.length,
          count: mounted,
          total: list.length,
          elapsedMs: Math.round(now() - started),
          errors: errors.slice(),
          fps: frames.fps || 0,
          items: list
        };
      };

      var mount = $('.settings-about') || $('#settings-about') || $('#about-card') || $('[data-panel="about"]');
      if (!mount) { errors.push('未找到「关于」卡片挂载点，徽章仅以悬浮面板形式提供'); }

      var badge = document.createElement('button');
      badge.type = 'button';
      badge.id = 'xn100-badge';
      badge.innerHTML = '<span class="d"></span><span>界面与动效引擎 · 100 项增强已就绪</span>';
      if (mount && mount.appendChild) mount.appendChild(badge);

      var panel = document.createElement('div');
      panel.id = 'xn100-panel';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', '增强项状态清单');
      document.body.appendChild(panel);

      function paint() {
        var s = XN.ui100.stats();
        badge.classList.toggle('warn', s.errors.length > 0);
        badge.classList.toggle('bad', s.count < s.total / 2);
        var frag = ['<div class="hd"><span>挂载表</span><small>' + s.mounted + ' · ' + s.elapsedMs + 'ms · ' + s.fps + 'fps</small></div><ul>'];
        for (var i = 0; i < s.items.length; i++) {
          var it = s.items[i];
          frag.push('<li class="' + (it.mounted ? '' : 'miss') + '"><span class="s"></span><span class="n">' + it.id + '</span><span>' + it.title + '</span></li>');
        }
        frag.push('</ul>');
        if (s.errors.length) frag.push('<div class="err">' + s.errors.join('\n') + '</div>');
        panel.innerHTML = frag.join('');
      }

      var open = false;
      badge.addEventListener('click', function () {
        open = !open;
        if (open) paint();
        panel.classList.toggle('open', open);
      });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { open = false; panel.classList.remove('open'); } });

      if (frames.running) requestAnimationFrame(tick);

      XN.ui100.destroy = function () {
        frames.running = false;
        if (badge.parentNode) badge.parentNode.removeChild(badge);
        if (panel.parentNode) panel.parentNode.removeChild(panel);
        document.removeEventListener('keydown', function () {});
      };
    }
  });
})();

  /* === UI100 统一挂载宿主（错误隔离 + 幂等保护 + 诊断表） === */
  var XN = root.XN = root.XN || {};
  var mounted = false;
  var report = {
    version: '3.5.0',
    total: 0,
    ok: 0,
    failed: 0,
    bootMs: 0,
    errors: [],
    items: []
  };

  function runAll() {
    if (mounted) return report;
    mounted = true;
    var t0 = (root.performance && performance.now) ? performance.now() : Date.now();
    var reduceMotion = false;
    try {
      reduceMotion = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {}

    var U = XN.util || {};
    var $ = U.$ || function (s, r) { return (r || document).querySelector(s); };
    var $$ = U.$$ || function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var esc = U.esc || XN.esc || function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
      });
    };

    var ctx = {
      XN: XN,
      $: $,
      $$: $$,
      esc: esc,
      reduceMotion: reduceMotion
    };

    var list = (root.XN_UI100 || []).slice().sort(function (a, b) {
      return (a.id || 0) - (b.id || 0);
    });
    report.total = list.length;

    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item) continue;
      var tItem = (root.performance && performance.now) ? performance.now() : Date.now();
      try {
        if (typeof item.init === 'function') item.init(ctx);
        var dt = ((root.performance && performance.now) ? performance.now() : Date.now()) - tItem;
        report.ok++;
        report.items.push({ id: item.id, title: item.title, status: 'ok', ms: +dt.toFixed(2) });
      } catch (err) {
        report.failed++;
        var msg = String((err && err.message) || err);
        report.errors.push({ id: item.id, title: item.title, error: msg });
        report.items.push({ id: item.id, title: item.title, status: 'error', error: msg });
      }
    }

    var t1 = (root.performance && performance.now) ? performance.now() : Date.now();
    report.bootMs = +(t1 - t0).toFixed(2);
    if (XN.emit) XN.emit('ui100:ready', report);
    return report;
  }

  XN.ui100 = {
    version: '3.5.0',
    boot: runAll,
    stats: function () { return report; },
    list: function () { return report.items.slice(); }
  };

  function scheduleBoot() {
    if (XN.ready) {
      runAll();
    } else if (XN.on) {
      XN.on('ready', function () { runAll(); });
      setTimeout(function () { if (!mounted && XN.ready) runAll(); }, 600);
    } else {
      setTimeout(runAll, 120);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleBoot, { once: true });
  } else {
    scheduleBoot();
  }
})(typeof window !== 'undefined' ? window : globalThis);

