/* ============================================================
   reveal.js — 滚动揭示 / 顶栏状态 / 阅读进度 / 光标 / 磁性
   所有效果在无 JS 或减少动态时都能安全降级。
   ============================================================ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ── 1. 滚动揭示 ─────────────────────────────────── */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

  reveals.forEach(function (el) {
    var parent = el.parentElement;
    if (!parent) return;
    var sibs = Array.prototype.filter.call(parent.children, function (n) {
      return n.classList && n.classList.contains('reveal');
    });
    var idx = sibs.indexOf(el);
    if (idx > 0) el.style.setProperty('--d', Math.min(idx, 6));
  });

  if (reduce) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });

    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* 章节标题的线 */
  var heads = document.querySelectorAll('.sec-head');
  if ('IntersectionObserver' in window && !reduce) {
    var hio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          hio.unobserve(e.target);
        }
      });
    }, { threshold: 0.2 });
    Array.prototype.forEach.call(heads, function (h) { hio.observe(h); });
  }

  /* ── 2. 顶栏 / 进度 / 导航高亮 ───────────────────── */
  var topbar = document.getElementById('topbar');
  var progress = document.getElementById('progress');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('[data-nav]'));
  var sections = navLinks.map(function (a) {
    return document.getElementById(a.getAttribute('data-nav'));
  }).filter(Boolean);

  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var y = window.pageYOffset || document.documentElement.scrollTop;

      if (topbar) topbar.classList.toggle('is-scrolled', y > 24);

      if (progress) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        progress.style.width = (p * 100).toFixed(2) + '%';
      }

      /* 轨道视差 */
      var orbit = document.querySelector('.orbit');
      if (orbit && !reduce && window.innerWidth > 960) {
        orbit.style.transform = 'translateY(calc(-50% + ' + (y * 0.06).toFixed(1) + 'px))';
      }

      ticking = false;
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 当前章节 */
  if ('IntersectionObserver' in window && sections.length) {
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.id;
        navLinks.forEach(function (a) {
          a.classList.toggle('is-active', a.getAttribute('data-nav') === id);
        });
      });
    }, { rootMargin: '-45% 0px -48% 0px', threshold: 0 });

    sections.forEach(function (s) { sio.observe(s); });
  }

  /* ── 3. 移动端导航 ───────────────────────────────── */
  var toggle = document.getElementById('nav-toggle');
  var nav = document.querySelector('.nav');

  function closeNav() {
    if (!nav || !toggle) return;
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', '打开导航');
  }

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
    });

    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeNav();
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 960) closeNav();
    });
  }

  /* ── 4. 自定义光标 ───────────────────────────────── */
  var dot = document.getElementById('cursor-dot');
  var ring = document.getElementById('cursor-ring');

  if (dot && ring && finePointer && !reduce) {
    var mx = window.innerWidth / 2, my = window.innerHeight / 2;
    var rx = mx, ry = my;
    var shown = false;

    window.addEventListener('pointermove', function (e) {
      mx = e.clientX;
      my = e.clientY;
      dot.style.transform = 'translate(' + mx + 'px,' + my + 'px)';

      if (!shown) {
        shown = true;
        document.body.classList.add('has-cursor');
        rx = mx; ry = my;
      }

      var t = e.target;
      var hot = t && t.closest && t.closest('a, button, input, textarea, .chip, .tab, [data-magnetic]');
      document.body.classList.toggle('cursor-hot', !!hot);
    }, { passive: true });

    (function loop() {
      rx += (mx - rx) * 0.16;
      ry += (my - ry) * 0.16;
      ring.style.transform = 'translate(' + rx.toFixed(2) + 'px,' + ry.toFixed(2) + 'px)';
      window.requestAnimationFrame(loop);
    })();

    document.addEventListener('mouseleave', function () {
      document.body.classList.remove('has-cursor');
      shown = false;
    });
  }

  /* ── 5. 磁性按钮 ─────────────────────────────────── */
  if (finePointer && !reduce) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-magnetic]'), function (el) {
      var raf2 = null;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * 0.16;
        var y = (e.clientY - r.top - r.height / 2) * 0.24;
        if (raf2) window.cancelAnimationFrame(raf2);
        raf2 = window.requestAnimationFrame(function () {
          el.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)';
        });
      });
      el.addEventListener('pointerleave', function () {
        if (raf2) window.cancelAnimationFrame(raf2);
        el.style.transform = '';
      });
    });

    /* 卡片聚光 */
    Array.prototype.forEach.call(document.querySelectorAll('[data-spotlight]'), function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
      });
    });
  }

  /* ── 6. 提示气泡 ─────────────────────────────────── */
  var toastEl = null;
  var toastTimer = null;

  window.showToast = function (msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('is-on');
    }, 2600);
  };
})();
