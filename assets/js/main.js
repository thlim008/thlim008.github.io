// 임규현 포트폴리오 — 스크롤 등장, 줄 단위 제목, 숫자 카운트, 메뉴, 맨 위로 버튼
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var slice = Array.prototype.slice;

  // 0) PDF로 저장할 때(주소 뒤 ?pdf=1) 또는 인쇄할 때: 접힌 내용을 펴고 등장 효과 없이 전부 보이게
  var pdf = /[?&]pdf=1/.test(location.search);
  function flat() {
    root.classList.add('pdf');
    slice.call(document.querySelectorAll('details')).forEach(function (d) { d.open = true; });
    slice.call(document.images).forEach(function (im) { im.loading = 'eager'; });
    slice.call(document.querySelectorAll('.case')).forEach(function (c) {
      var no = c.querySelector('.case__no'), name = c.querySelector('.case__title');
      var label = (no ? no.textContent + ' — ' : '') + (name ? name.textContent : '');
      var body = c.querySelector('.case__cols'), more = c.querySelector('.more');
      if (body) body.setAttribute('data-title', label);
      if (more) more.setAttribute('data-title', label + ' · ' + (more.getAttribute('data-sub') || '성과 · 협업 · 배경'));
    });
    slice.call(document.querySelectorAll('body [class]')).forEach(function (el) { el.classList.add('in'); });
  }
  if (pdf) { flat(); hasIO = false; }
  window.addEventListener('beforeprint', flat);
  window.addEventListener('afterprint', function () { if (!pdf) root.classList.remove('pdf'); });

  // 1) 스크롤하면 떠오르는 요소들
  var REVEAL = '.hero__meta, .ov__me, .ov__col, .head__note, .case__head, .case__media, .case__lead, .case__cols > section, .more, .tbl, .contact__kicker, .contact__mail, .contact__grid > li, .lines';
  var items = slice.call(document.querySelectorAll(REVEAL));

  function countUp(el, delay) {
    var to = parseFloat(el.getAttribute('data-count'));
    var from = parseFloat(el.getAttribute('data-from') || '0');
    if (isNaN(to)) return;
    var dur = reduce ? 900 : 1900, start = null;
    el.textContent = String(Math.round(from));
    function tick(t) {
      if (start === null) start = t;
      var p = Math.min((t - start) / dur, 1);
      var e = 1 - Math.pow(1 - p, 5);
      el.textContent = String(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(tick);
    }
    setTimeout(function () { requestAnimationFrame(tick); }, delay);
    // 화면이 가려져 애니메이션이 멈춰도 최종 숫자는 반드시 표시
    setTimeout(function () { el.textContent = String(Math.round(to)); }, delay + dur + 400);
  }

  function show(el, i) {
    el.style.setProperty('--i', i);
    el.classList.add('in');
    slice.call(el.querySelectorAll('[data-count]')).forEach(function (n) { countUp(n, i * 100 + 200); });
    setTimeout(function () { el.style.removeProperty('--i'); }, 700 + i * 50);
  }

  // 첫 화면에 걸친 요소는 효과 없이 처음부터 보이게 (빈 화면 방지)
  if (!pdf) {
    root.classList.add('instant');
    var vh = window.innerHeight || root.clientHeight;
    items.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) el.classList.add('in');
    });
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.remove('instant'); }); });
  }
  window.__pfReady = true;

  if (!hasIO) {
    items.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      var vis = entries.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
      vis.sort(function (a, b) { return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1; });
      vis = vis.filter(function (el) { return !el.classList.contains('in'); });
      vis.forEach(function (el, i) { show(el, Math.min(i, 5)); });
    }, { rootMargin: '0px 0px 12% 0px', threshold: 0 });
    // 위로 올라가서 화면 아래로 완전히 벗어난 요소는 다시 숨겨, 내려올 때마다 등장 효과가 나오게
    var reset = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting && e.boundingClientRect.top > 0) e.target.classList.remove('in');
      });
    });
    items.forEach(function (el) { io.observe(el); reset.observe(el); });
  }

  // 2) 메뉴: 내려갈 땐 숨기고 올라올 땐 보이기
  var nav = document.querySelector('.nav');
  var totop = document.querySelector('.totop');
  var lastY = window.scrollY || 0;
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY || root.scrollTop;
    if (nav) {
      nav.classList.toggle('scrolled', y > 40);
      if (y > 320 && y > lastY + 4) nav.classList.add('hide');
      else if (y < lastY - 4 || y <= 320) nav.classList.remove('hide');
    }
    if (totop) totop.classList.toggle('show', y > window.innerHeight * 0.6);
    lastY = y;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  // 3) 지금 보고 있는 섹션의 메뉴 표시
  var links = slice.call(document.querySelectorAll('.nav__links a[href^="#"]'));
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
    ['top', 'numbers'].concat(Object.keys(map)).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) spy.observe(el);
    });
  }

  // 4) 메뉴로 이동할 때는 메뉴가 가리지 않게 숨김 상태 유지
  links.forEach(function (a) {
    a.addEventListener('click', function () { if (nav) nav.classList.add('hide'); });
  });
})();
