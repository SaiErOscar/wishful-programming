/* ============================================================
   sky.js — 贯穿全页的星点网格
   粒子缓慢漂移，近邻连线，指针经过时产生薄荷色的牵引。
   纯 canvas，无依赖；尊重 prefers-reduced-motion。
   ============================================================ */
(function () {
  'use strict';

  var canvas = document.getElementById('sky');
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var w = 0, h = 0, dpr = 1;
  var particles = [];
  var mouse = { x: -9999, y: -9999, active: false };
  var raf = null;
  var running = false;

  function rand(a, b) { return a + Math.random() * (b - a); }

  function init() {
    var count = Math.min(100, Math.max(34, Math.round((w * h) / 21000)));
    particles = [];
    for (var i = 0; i < count; i++) {
      particles.push({
        x: rand(0, w),
        y: rand(0, h),
        vx: rand(-0.17, 0.17),
        vy: rand(-0.17, 0.17),
        r: rand(0.6, 1.7),
        a: rand(0.16, 0.55),
        tw: rand(0, Math.PI * 2),
        tws: rand(0.004, 0.013),
        gold: Math.random() > 0.42
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    init();
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);

    var i, j, p, q, dx, dy, d2, d, alpha;

    for (i = 0; i < particles.length; i++) {
      p = particles[i];
      for (j = i + 1; j < particles.length; j++) {
        q = particles[j];
        dx = p.x - q.x;
        dy = p.y - q.y;
        d2 = dx * dx + dy * dy;
        if (d2 < 16900) { /* 130px */
          alpha = (1 - Math.sqrt(d2) / 130) * 0.15;
          ctx.strokeStyle = 'rgba(217,174,114,' + alpha.toFixed(3) + ')';
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }

      if (mouse.active) {
        dx = p.x - mouse.x;
        dy = p.y - mouse.y;
        d = Math.sqrt(dx * dx + dy * dy);
        if (d < 190) {
          alpha = (1 - d / 190) * 0.2;
          ctx.strokeStyle = 'rgba(134,224,192,' + alpha.toFixed(3) + ')';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }
    }

    for (i = 0; i < particles.length; i++) {
      p = particles[i];
      p.tw += p.tws;
      var tw = 0.68 + Math.sin(p.tw) * 0.32;
      var rgb = p.gold ? '217,174,114' : '242,236,223';
      ctx.fillStyle = 'rgba(' + rgb + ',' + (p.a * tw).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 6.2832);
      ctx.fill();
    }
  }

  function step() {
    if (!running) return;

    if (!reduce) {
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (mouse.active) {
          var dx = p.x - mouse.x;
          var dy = p.y - mouse.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 120 && d > 0.1) {
            var f = (1 - d / 120) * 0.32;
            p.x += (dx / d) * f;
            p.y += (dy / d) * f;
          }
        }

        if (p.x < -24) p.x = w + 24;
        if (p.x > w + 24) p.x = -24;
        if (p.y < -24) p.y = h + 24;
        if (p.y > h + 24) p.y = -24;
      }
    }

    draw();

    if (!reduce) raf = window.requestAnimationFrame(step);
    else running = false;
  }

  function start() {
    if (running || reduce) return;
    running = true;
    raf = window.requestAnimationFrame(step);
  }

  function stop() {
    running = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = null;
  }

  var rt = null;
  window.addEventListener('resize', function () {
    window.clearTimeout(rt);
    rt = window.setTimeout(function () { resize(); start(); }, 180);
  });

  window.addEventListener('pointermove', function (e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  }, { passive: true });

  window.addEventListener('pointerleave', function () { mouse.active = false; });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else start();
  });

  resize();
  start();
})();
