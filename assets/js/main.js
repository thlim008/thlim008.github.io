// 임규현 포트폴리오 — 스크롤 등장 효과, 숫자 카운트, 메뉴 강조
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  // 1) 스크롤하면 요소가 아래에서 떠오르며 나타납니다.
  var REVEAL = '.section__head, .skill, .timeline > li, .index a, .project__head, .project__lead, .shots > *, .diagram, .project__grid > section, .project__link, .more, .two > section, .contact__in > *, .stats li';
  var items = Array.prototype.slice.call(document.querySelectorAll(REVEAL));

  function countUp(el, delay) {
    var to = parseFloat(el.getAttribute('data-count'));
    var from = parseFloat(el.getAttribute('data-from') || '0');
    if (isNaN(to)) return;
    var dur = reduce ? 800 : 1500, start = null;
    el.textContent = String(Math.round(from));
    function tick(t) {
      if (start === null) start = t;
      var p = Math.min((t - start) / dur, 1);
      var e = 1 - Math.pow(1 - p, 4);
      el.textContent = String(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(tick);
    }
    setTimeout(function () { requestAnimationFrame(tick); }, delay);
  }

  function show(el, i) {
    el.style.setProperty('--i', i);
    el.classList.add('in');
    Array.prototype.forEach.call(el.querySelectorAll('[data-count]'), function (n) { countUp(n, i * 90 + 150); });
    setTimeout(function () {
      el.classList.add('done');
      el.style.removeProperty('--i');
    }, 950 + i * 90);
  }

  if (!hasIO) {
    items.forEach(function (el) { el.classList.add('in', 'done'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      var vis = entries.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
      vis.sort(function (a, b) { return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1; });
      vis.forEach(function (el, i) {
        io.unobserve(el);
        show(el, Math.min(i, 6));
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    items.forEach(function (el) { io.observe(el); });
  }

  // 2) 맨 위 진행 막대와 메뉴 배경
  var nav = document.querySelector('.nav');
  var bar = document.querySelector('.progress');
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY || root.scrollTop;
    var max = root.scrollHeight - window.innerHeight;
    if (bar) bar.style.setProperty('--p', max > 0 ? Math.min(y / max, 1).toFixed(4) : 0);
    if (nav) nav.classList.toggle('scrolled', y > 24);
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // 3) 지금 보고 있는 섹션의 메뉴 강조
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav__links a'));
  if (hasIO && links.length) {
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute('aria-current'); });
        var a = map[e.target.id];
        if (a) a.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) spy.observe(el);
    });
    var top = document.getElementById('top');
    if (top) spy.observe(top);
  }

  // 4) 역량 카드 위에서 마우스를 따라오는 은은한 빛
  if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
    Array.prototype.forEach.call(document.querySelectorAll('.skill'), function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }
})();
