/* ============================================================
   craft.js — 四步流水线的滚动激活
   用一条居中的判定带决定当前步骤，进度条同步推进。
   ============================================================ */
(function () {
  'use strict';

  var steps = Array.prototype.slice.call(document.querySelectorAll('.step'));
  if (!steps.length) return;

  var bar = document.getElementById('craft-bar');
  var count = document.getElementById('craft-count');
  var total = steps.length;
  var active = 0;

  function activate(n) {
    if (n === active) return;
    active = n;

    steps.forEach(function (s) {
      s.classList.toggle('is-active', Number(s.getAttribute('data-step')) === n);
    });

    if (bar) bar.style.width = ((n / total) * 100).toFixed(1) + '%';
    if (count) count.textContent = (n < 10 ? '0' + n : n) + ' / 0' + total;
  }

  activate(1);

  if (!('IntersectionObserver' in window)) return;

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      activate(Number(entry.target.getAttribute('data-step')) || 1);
    });
  }, { rootMargin: '-42% 0px -42% 0px', threshold: 0 });

  steps.forEach(function (s) { io.observe(s); });
})();
