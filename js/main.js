/* ============================================================
   main.js — 启动编排 / 首屏愿望打字机 / 与编译台的衔接
   ============================================================ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 1. 幕布收场 ─────────────────────────────────── */
  function liftCurtain() {
    var curtain = document.getElementById('curtain');
    if (!curtain) return;

    if (reduce) {
      if (curtain.parentNode) curtain.parentNode.removeChild(curtain);
      return;
    }

    curtain.classList.add('is-lifted');
    window.setTimeout(function () {
      if (curtain.parentNode) curtain.parentNode.removeChild(curtain);
    }, 1200);
  }

  if (document.readyState === 'complete') {
    window.setTimeout(liftCurtain, 520);
  } else {
    window.addEventListener('load', function () {
      window.setTimeout(liftCurtain, 520);
    });
  }

  /* ── 2. 首屏愿望打字机 ───────────────────────────── */
  var lineEl = document.getElementById('wishline-code');
  var lineBtn = document.getElementById('wishline');

  var WISHES = [
    '把下载文件夹按类型整理好，重复的挑出来',
    '给新产品做一个落地页，中文文案，移动端优先',
    '做一个能看销售数据的仪表盘，要简洁，深色',
    '写一份季度复盘报告，要有结论和数据支撑'
  ];

  var wi = 0;
  var ci = 0;
  var deleting = false;
  var typeTimer = null;

  function typeStep() {
    if (!lineEl) return;

    var text = WISHES[wi];

    if (!deleting) {
      ci++;
      lineEl.textContent = text.slice(0, ci);
      if (ci === text.length) {
        deleting = true;
        typeTimer = window.setTimeout(typeStep, 2400);
        return;
      }
      typeTimer = window.setTimeout(typeStep, 68 + Math.random() * 60);
    } else {
      ci -= 2;
      if (ci <= 0) {
        ci = 0;
        deleting = false;
        wi = (wi + 1) % WISHES.length;
        lineEl.textContent = '';
        typeTimer = window.setTimeout(typeStep, 420);
        return;
      }
      lineEl.textContent = text.slice(0, ci);
      typeTimer = window.setTimeout(typeStep, 26);
    }
  }

  if (lineEl) {
    if (reduce) {
      lineEl.textContent = WISHES[0];
    } else {
      typeTimer = window.setTimeout(typeStep, 1600);
    }
  }

  /* 点击首屏愿望 → 送入编译台 */
  if (lineBtn) {
    lineBtn.addEventListener('click', function () {
      var text = (lineEl && lineEl.textContent) ? lineEl.textContent.trim() : '';
      if (!text) text = WISHES[0];

      window.clearTimeout(typeTimer);

      var lab = document.getElementById('lab');
      if (window.WishLab) window.WishLab.setWish(text);

      if (lab) {
        lab.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }

      if (window.showToast) window.showToast('愿望已送入编译台');

      window.setTimeout(function () {
        if (window.WishLab) window.WishLab.compile(text);
      }, reduce ? 60 : 760);
    });
  }

  /* ── 3. 锚点滚动（兼容不支持 smooth 的环境） ─────── */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href');
    if (!id || id === '#') return;
    var target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (history.replaceState) history.replaceState(null, '', id);
  });

  /* 「开始许愿」类入口：滚动到位后把光标交给输入框 */
  Array.prototype.forEach.call(document.querySelectorAll('[data-wish-cta]'), function (cta) {
    cta.addEventListener('click', function () {
      var input = document.getElementById('wish-input');
      if (!input) return;
      window.setTimeout(function () {
        input.focus({ preventScroll: true });
      }, reduce ? 60 : 760);
    });
  });

  /* ── 4. 首屏加载后允许滚动揭示 ───────────────────── */
  document.body.classList.add('is-ready');
})();
