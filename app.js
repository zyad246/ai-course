/* BSCS 3380 — AI course site
   Plain JS: theme + font size, chapter loading, slide grouping, search, deep links. */
(function () {
  'use strict';

  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/\d/g, function (d) { return AR_DIGITS[+d]; }); }

  var CHAPTERS = [
    { n: 7,  ar: 'الوكلاء المنطقيون',        en: 'Logical Agents',                slides: 70, lab: null },
    { n: 8,  ar: 'المنطق ذو الرتبة الأولى',  en: 'First-Order Logic',             slides: 27, lab: 'لاب ٦' },
    { n: 19, ar: 'التعلّم من الأمثلة',        en: 'Learning from Examples',        slides: 33, lab: null },
    { n: 20, ar: 'تعلّم النماذج الاحتمالية', en: 'Learning Probabilistic Models',  slides: 47, lab: null },
    { n: 27, ar: 'أخلاقيات الذكاء الاصطناعي', en: 'Ethics of AI',                  slides: 15, lab: null }
  ];

  var root = document.documentElement;
  var main = document.querySelector('[data-lesson]');
  var remeasure = function () {};

  var ICON_MOON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 14.6A8.6 8.6 0 0 1 9.4 4 8.6 8.6 0 1 0 20 14.6Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  var ICON_SUN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.6v2.1M12 19.3v2.1M2.6 12h2.1M19.3 12h2.1M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

  /* ---------------------------------------------------------------- theme */

  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    var dark = t === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.innerHTML = dark ? ICON_SUN : ICON_MOON;
      b.setAttribute('aria-pressed', dark ? 'true' : 'false');
      b.setAttribute('title', dark ? 'الوضع النهاري' : 'الوضع الليلي');
    });
  }

  function stored(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function store(key, v) { try { localStorage.setItem(key, v); } catch (e) {} }

  var savedTheme = stored('ai-theme');
  var sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : (sysDark ? 'dark' : 'light'));

  document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      store('ai-theme', next);
    });
  });

  /* ------------------------------------------------------------ font size */

  var SIZES = [16, 17, 18, 20, 22];
  var fi = parseInt(stored('ai-font'), 10);
  if (!(fi >= 0 && fi < SIZES.length)) fi = 0;

  function applyFont() {
    root.style.setProperty('--fs', SIZES[fi] + 'px');
    document.querySelectorAll('[data-font]').forEach(function (b) {
      var dir = +b.getAttribute('data-font');
      b.disabled = (dir < 0 && fi === 0) || (dir > 0 && fi === SIZES.length - 1);
    });
  }
  applyFont();

  document.querySelectorAll('[data-font]').forEach(function (b) {
    b.addEventListener('click', function () {
      fi = Math.min(SIZES.length - 1, Math.max(0, fi + (+b.getAttribute('data-font'))));
      store('ai-font', String(fi));
      applyFont();
      remeasure();
    });
  });

  /* --------------------------------------------------------------- helpers */

  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  var STRIP = /[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/;

  /* Normalise Arabic + Latin for matching, keeping a map back to raw indices. */
  function normWithMap(str) {
    var out = '', map = [];
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (STRIP.test(ch)) continue;
      var c = ch;
      if (c === 'أ' || c === 'إ' || c === 'آ' || c === 'ٱ') c = 'ا';
      else if (c === 'ى') c = 'ي';
      else if (c === 'ة') c = 'ه';
      c = c.toLowerCase();
      for (var k = 0; k < c.length; k++) { out += c[k]; map.push(i); }
    }
    return { text: out, map: map };
  }
  function norm(str) { return normWithMap(str).text; }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function headingOf(nodes) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.nodeType === 1 && /^H[1-4]$/.test(n.tagName)) return clean(n.textContent);
    }
    return '';
  }

  /* Split a lesson <section> into slides at each .slide-ref element. */
  function splitSlides(container) {
    var kids = Array.prototype.slice.call(container.childNodes);
    var slides = [], cur = null;
    kids.forEach(function (node) {
      var isRef = node.nodeType === 1 && node.classList && node.classList.contains('slide-ref');
      if (isRef) {
        cur = { ref: clean(node.textContent), nodes: [node] };
        slides.push(cur);
      } else if (cur) {
        cur.nodes.push(node);
      }
    });
    slides.forEach(function (s) {
      s.heading = headingOf(s.nodes);
      s.body = clean(s.nodes.filter(function (n) {
        if (n.nodeType !== 1) return true;
        if (n.classList && n.classList.contains('slide-ref')) return false;
        return !/^H[1-4]$/.test(n.tagName);
      }).map(function (n) { return n.textContent || ''; }).join(' '));
    });
    return slides;
  }

  /* ---------------------------------------------------------------- search */

  var searchWrap = document.querySelector('[data-search]');
  var searchInput = document.querySelector('[data-search-input]');
  var searchResults = document.querySelector('[data-search-results]');
  var searchStatus = document.querySelector('[data-search-status]');
  var index = null, indexPromise = null, lastQuery = '';

  function buildIndex() {
    var jobs = CHAPTERS.map(function (c) {
      return fetch('ch' + c.n + '.html', { cache: 'no-cache' }).then(function (r) { return r.text(); }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var sec = doc.querySelector('section.lesson');
        if (!sec) return [];
        return splitSlides(sec).map(function (s, i) {
          var nm = normWithMap(s.body);
          return {
            ch: c.n, chAr: c.ar, i: i + 1, ref: s.ref,
            heading: s.heading, raw: s.body, ntext: nm.text, map: nm.map
          };
        });
      }).catch(function () { return []; });
    });
    return Promise.all(jobs).then(function (all) {
      index = all.reduce(function (a, b) { return a.concat(b); }, []);
      return index;
    });
  }

  function ensureIndex() {
    if (index) return Promise.resolve(index);
    if (!indexPromise) indexPromise = buildIndex();
    return indexPromise;
  }

  function runSearch(q) {
    var nq = norm(q).trim();
    if (!nq) return [];
    var terms = nq.split(/\s+/).filter(Boolean);
    var hits = [];
    index.forEach(function (s) {
      var nh = norm(s.heading), score = 0, ok = true;
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i];
        var inHead = nh.indexOf(t) !== -1;
        var inText = s.ntext.indexOf(t) !== -1;
        if (!inHead && !inText) { ok = false; break; }
        score += inHead ? 3 : 1;
      }
      if (ok) hits.push({ s: s, score: score });
    });
    hits.sort(function (a, b) {
      return b.score - a.score || a.s.ch - b.s.ch || a.s.i - b.s.i;
    });
    return hits.slice(0, 80).map(function (h) { return h.s; });
  }

  function snippetFor(s, q) {
    var nq = norm(q).trim().split(/\s+/)[0] || '';
    var at = nq ? s.ntext.indexOf(nq) : -1;
    var rawAt = at >= 0 ? s.map[at] : 0;
    var start = Math.max(0, rawAt - 70);
    var slice = s.raw.slice(start, start + 220);
    if (start > 0) slice = '…' + slice;
    if (start + 220 < s.raw.length) slice += '…';
    var html = escapeHtml(slice);
    var terms = norm(q).trim().split(/\s+/).filter(Boolean);
    terms.forEach(function (t) {
      if (t.length < 2) return;
      var re = new RegExp(escapeHtml(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      html = html.replace(re, function (m) { return '<mark>' + m + '</mark>'; });
    });
    return html;
  }

  function renderResults(list, q) {
    searchResults.innerHTML = '';
    if (!q.trim()) { searchStatus.textContent = ''; return; }
    searchStatus.textContent = list.length
      ? ar(list.length) + ' نتيجة'
      : 'مفيش نتيجة للكلمة دي';
    var frag = document.createDocumentFragment();
    list.forEach(function (s) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = 'lesson.html?ch=' + s.ch + '&s=' + s.i + '&q=' + encodeURIComponent(q.trim());
      a.innerHTML =
        '<span class="r-top"><span class="r-ch">شابتر ' + ar(s.ch) + '</span>' +
        '<span>' + escapeHtml(s.ref) + '</span></span>' +
        '<span class="r-h">' + (escapeHtml(s.heading) || 'سلايد ' + ar(s.i)) + '</span>' +
        '<span class="r-s">' + snippetFor(s, q) + '</span>';
      a.addEventListener('click', function (ev) {
        var current = main && main.getAttribute('data-ch');
        if (current && +current === s.ch) {
          ev.preventDefault();
          closeSearch();
          jumpTo(s.i, q.trim());
        }
      });
      li.appendChild(a);
      frag.appendChild(li);
    });
    searchResults.appendChild(frag);
  }

  var debounceTimer = null;
  function onQuery() {
    var q = searchInput.value;
    lastQuery = q;
    clearTimeout(debounceTimer);
    if (!q.trim()) { renderResults([], ''); return; }
    if (!index) { searchStatus.textContent = 'بيدوّر…'; }
    debounceTimer = setTimeout(function () {
      ensureIndex().then(function () {
        if (searchInput.value !== q) return;
        renderResults(runSearch(q), q);
      });
    }, 140);
  }

  function openSearch() {
    if (!searchWrap) return;
    searchWrap.hidden = false;
    if (searchInput) { searchInput.focus(); searchInput.select(); }
    ensureIndex();
  }
  function closeSearch() {
    if (!searchWrap) return;
    searchWrap.hidden = true;
  }

  document.querySelectorAll('[data-search-open]').forEach(function (b) {
    b.addEventListener('click', openSearch);
  });
  var closeBtn = document.querySelector('[data-search-close]');
  if (closeBtn) closeBtn.addEventListener('click', closeSearch);
  if (searchWrap) {
    searchWrap.addEventListener('click', function (e) { if (e.target === searchWrap) closeSearch(); });
  }
  if (searchInput) searchInput.addEventListener('input', onQuery);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSearch();
    if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) &&
        !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) {
      e.preventDefault();
      openSearch();
    }
  });

  /* ------------------------------------------------------------ highlight */

  function highlightSlide(el, term) {
    var terms = norm(term).trim().split(/\s+/).filter(function (t) { return t.length > 1; });
    if (!terms.length) return;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) {
      if (n.parentNode && n.parentNode.tagName === 'MARK') continue;
      if (n.nodeValue && n.nodeValue.trim()) nodes.push(n);
    }
    var marks = 0;
    nodes.forEach(function (node) {
      if (marks > 30) return;
      var nm = normWithMap(node.nodeValue);
      var ranges = [];
      terms.forEach(function (t) {
        var from = 0, at;
        while ((at = nm.text.indexOf(t, from)) !== -1) {
          ranges.push([nm.map[at], nm.map[Math.min(at + t.length - 1, nm.map.length - 1)] + 1]);
          from = at + t.length;
        }
      });
      if (!ranges.length) return;
      ranges.sort(function (a, b) { return a[0] - b[0]; });
      var merged = [];
      ranges.forEach(function (r) {
        var last = merged[merged.length - 1];
        if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
        else merged.push(r.slice());
      });
      var text = node.nodeValue;
      var frag = document.createDocumentFragment(), pos = 0;
      merged.forEach(function (r) {
        if (r[0] > pos) frag.appendChild(document.createTextNode(text.slice(pos, r[0])));
        var m = document.createElement('mark');
        m.className = 'hit';
        m.textContent = text.slice(r[0], r[1]);
        frag.appendChild(m);
        pos = r[1];
        marks++;
      });
      if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  function barOffset() {
    var bar = document.querySelector('.bar');
    return (bar ? bar.getBoundingClientRect().height : 0) + 8;
  }

  function scrollHardTo(el) {
    var y = el.getBoundingClientRect().top + window.pageYOffset - barOffset();
    try { window.scrollTo({ top: Math.max(0, y), behavior: 'instant' }); }
    catch (e) { window.scrollTo(0, Math.max(0, y)); }
  }

  function jumpTo(n, term) {
    var el = document.getElementById('s' + n);
    if (!el) return;
    scrollHardTo(el);
    /* re-assert once layout (fonts, tables) has settled */
    requestAnimationFrame(function () { scrollHardTo(el); });
    setTimeout(function () { scrollHardTo(el); }, 260);
    el.classList.add('flash');
    setTimeout(function () { el.classList.remove('flash'); }, 2400);
    if (term) highlightSlide(el, term);
  }

  /* ------------------------------------------------------------ lesson page */

  function initLesson() {
    var params = new URLSearchParams(location.search);
    var ch = parseInt(params.get('ch'), 10);
    var cfg = CHAPTERS.filter(function (c) { return c.n === ch; })[0];
    if (!cfg) { location.replace('index.html'); return; }

    main.setAttribute('data-ch', String(ch));
    document.title = cfg.ar + ' — ' + cfg.en + ' | BSCS 3380';

    document.querySelectorAll('.chips a').forEach(function (a) {
      if (+a.getAttribute('data-ch') === ch) a.setAttribute('aria-current', 'page');
    });

    var posEl = document.querySelector('[data-pos]');

    fetch('ch' + ch + '.html', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.text();
    }).then(function (html) {
      var tmp = document.createElement('div');
      tmp.innerHTML = html;
      var sec = tmp.querySelector('section.lesson');
      if (!sec) throw new Error('no lesson section');

      var out = document.createElement('section');
      Array.prototype.forEach.call(sec.attributes, function (a) { out.setAttribute(a.name, a.value); });

      var kids = Array.prototype.slice.call(sec.childNodes);
      var intro = [], cur = null, n = 0;
      kids.forEach(function (node) {
        var isRef = node.nodeType === 1 && node.classList && node.classList.contains('slide-ref');
        if (isRef) {
          n++;
          var art = document.createElement('article');
          art.className = 'slide';
          art.id = 's' + n;
          art.setAttribute('data-n', String(n));
          art.appendChild(node);
          out.appendChild(art);
          cur = art;
        } else if (cur) {
          cur.appendChild(node);
        } else {
          intro.push(node);
        }
      });

      var introText = clean(intro.map(function (n2) { return n2.textContent || ''; }).join(' '));
      if (introText) {
        var box = document.createElement('div');
        box.className = 'intro';
        intro.forEach(function (n2) { box.appendChild(n2); });
        out.insertBefore(box, out.firstChild);
      }

      out.querySelectorAll('table').forEach(function (t) {
        /* a first row of <th> cells becomes a real <thead> so it can stick while scrolling */
        if (!t.querySelector('thead')) {
          var first = t.querySelector('tr');
          if (first && first.children.length && Array.prototype.every.call(first.children, function (c) { return c.tagName === 'TH'; })) {
            var thead = document.createElement('thead');
            t.insertBefore(thead, t.firstChild);   /* thead must sit directly under <table> */
            thead.appendChild(first);              /* moves the row out of its tbody */
          }
        }
        if (t.parentNode.classList && t.parentNode.classList.contains('tbl-scroll')) return;
        var w = document.createElement('div');
        w.className = 'tbl-scroll';
        t.parentNode.insertBefore(w, t);
        w.appendChild(t);
      });

      /* a table wider than the phone: say so, so the sideways swipe is discoverable */
      remeasure = function () {
        out.querySelectorAll('.tbl-scroll').forEach(function (w) {
          var wide = w.scrollWidth > w.clientWidth + 4;
          w.classList.toggle('is-wide', wide);
          var next = w.nextElementSibling;
          var hasHint = next && next.classList && next.classList.contains('tbl-hint');
          if (wide && !hasHint) {
            var hint = document.createElement('p');
            hint.className = 'tbl-hint';
            hint.textContent = 'الجدول أوسع من الشاشة — اسحبه أفقيًا';
            w.parentNode.insertBefore(hint, w.nextSibling);
          } else if (!wide && hasHint) {
            next.remove();
          }
        });
      };
      remeasure();
      requestAnimationFrame(remeasure);
      window.addEventListener('load', remeasure);
      window.addEventListener('resize', remeasure);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);

      main.replaceChildren(out);
      function setPos(k) { if (posEl) posEl.textContent = ar(k) + ' من ' + ar(n); }
      setPos(1);

      if ('IntersectionObserver' in window && posEl) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) {
            if (e.isIntersecting) setPos(+e.target.getAttribute('data-n'));
          });
        }, { rootMargin: '-45% 0px -50% 0px' });
        out.querySelectorAll('.slide').forEach(function (s) { io.observe(s); });
      }

      var s = parseInt(params.get('s'), 10) || parseInt((location.hash || '').replace('#s', ''), 10);
      var q = params.get('q') || '';
      if (s) setTimeout(function () { jumpTo(s, q); }, 60);

      if (q && searchInput) searchInput.value = q;
    }).catch(function (err) {
      if (window.console) console.error('lesson failed:', err && err.stack || err);
      main.innerHTML = '<p class="loading">تعذّر تحميل الشابتر. جرّب تحديث الصفحة.</p>';
    });
  }

  /* ---------------------------------------------------------------- printing */

  var opened = [];
  window.addEventListener('beforeprint', function () {
    opened = [];
    document.querySelectorAll('details').forEach(function (d) {
      if (!d.open) { opened.push(d); d.open = true; }
    });
  });
  window.addEventListener('afterprint', function () {
    opened.forEach(function (d) { d.open = false; });
    opened = [];
  });

  if (main) initLesson();
})();
