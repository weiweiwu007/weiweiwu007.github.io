(function () {
  'use strict';

  var SITE = window.C2S_SITE || { grids: [] };
  var THEME_KEY = 'c2s-theme';

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function stored() { try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } }
  function store(v) { try { localStorage.setItem(THEME_KEY, v); } catch (e) {} }
  if (stored() === 'dark') document.body.classList.add('dark-mode');
  document.documentElement.classList.remove('dark-mode-pending');
  var toggle = document.getElementById('theme-toggle');
  if (toggle) toggle.addEventListener('click', function () {
    document.body.classList.toggle('dark-mode');
    store(document.body.classList.contains('dark-mode') ? 'dark' : 'light');
    window.dispatchEvent(new Event('c2s-theme'));
  });

  var nav = document.querySelector('.nav-top');
  window.addEventListener('scroll', function () {
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 100);
  });
  document.querySelectorAll('.nav-link, .scroll-arrow').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) !== '#') return;
      e.preventDefault();
      var t = document.getElementById(href.slice(1));
      if (t) t.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // The top bar marks the section being read: the last one whose top has passed a line a third of the way down.
  var spy = [];
  document.querySelectorAll('.nav-link').forEach(function (a) {
    a.setAttribute('data-t', a.textContent);                 // lets the style sheet reserve the bold width
    var href = a.getAttribute('href'), t = href && href.charAt(0) === '#' ? document.getElementById(href.slice(1)) : null;
    if (t && !a.classList.contains('nav-home')) spy.push({ a: a, t: t });
  });
  var spyOn = null;
  function spyNow() {
    var line = window.innerHeight * 0.34, on = null;
    spy.forEach(function (s) { if (s.t.getBoundingClientRect().top <= line) on = s; });
    if (spy.length && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) on = spy[spy.length - 1];
    if (on === spyOn) return; spyOn = on;
    spy.forEach(function (s) { s.a.classList.toggle('active', s === on); if (s === on) s.a.setAttribute('aria-current', 'true'); else s.a.removeAttribute('aria-current'); });
  }
  window.addEventListener('scroll', spyNow, { passive: true }); window.addEventListener('resize', spyNow); window.addEventListener('load', spyNow); spyNow();

  var hasIO = 'IntersectionObserver' in window;
  var teaserIO = hasIO ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) en.target.play().catch(function () {});
      else en.target.pause();
    });
  }, { threshold: 0.2 }) : null;
  document.querySelectorAll('.tz-cell video').forEach(function (v) {
    if (teaserIO) teaserIO.observe(v); else v.play().catch(function () {});
  });

  function whenReady(v) {
    return new Promise(function (resolve) {
      if (v.readyState >= 3 || v.error) { resolve(); return; }
      var done = function () { v.removeEventListener('canplay', done); v.removeEventListener('error', done); resolve(); };
      v.addEventListener('canplay', done);
      v.addEventListener('error', done);
      if (v.preload !== 'auto') { v.preload = 'auto'; v.load(); }
    });
  }
  function playRow(row, fromStart) {
    row.videos.forEach(function (v) {
      if (v.error) return;
      if (fromStart) { try { v.currentTime = 0; } catch (e) {} }
      v.play().catch(function () {});
    });
  }
  function showRow(row) {
    row.visible = true;
    if (row.started) { if (!row.userPaused) playRow(row, false); return; }
    if (row.starting) return;
    row.starting = true;
    Promise.all(row.videos.map(whenReady)).then(function () {
      row.started = true;
      if (row.visible && !row.userPaused) playRow(row, true);
    });
  }
  function hideRow(row) {
    row.visible = false;
    row.videos.forEach(function (v) { v.pause(); });
  }
  var rowIO = hasIO ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) showRow(en.target._row); else hideRow(en.target._row);
    });
  }, { rootMargin: '200px 0px' }) : null;

  function buildGrid(root, g) {
    var isVideo = g.kind === 'video';

    if (g.title) root.appendChild(el('h4', 'qgrid-title', esc(g.title)));

    var wrap = el('div', 'qgrid-wrap');
    var grid = el('div', 'qgrid');
    if (isVideo) grid.classList.add('is-video');
    grid.style.setProperty('--cols', g.methods.length);
    grid.style.setProperty('--ar', g.aspect);
    wrap.appendChild(grid);
    root.appendChild(wrap);

    g.methods.forEach(function (m) {
      grid.appendChild(el('div', 'qgrid-head' + (m.ours ? ' ours' : ''), esc(m.label)));
    });

    var slides = [];
    g.items.forEach(function (item) {
      var row = { videos: [] };
      var els = [];
      var firstCell = null;
      g.methods.forEach(function (m, k) {
        var cell = el('div', 'qcell');
        var tag = '<span class="qspeedup' + (m.ours ? ' ours' : '') + '">' + esc(m.speedup) + '</span>';
        var src = g.dir + '/' + m.key + '/' + item.id + '.' + g.ext;
        var media;
        if (isVideo) {
          media = document.createElement('video');
          var each = g.loop === 'each';
          media.muted = true; media.playsInline = true; media.loop = each; media.preload = 'none';
          if (k === 0 && !each) media.addEventListener('ended', function () { if (row.onEnd) row.onEnd(); else playRow(row, true); });
          row.videos.push(media);
        } else {
          media = document.createElement('img');
          media.loading = 'lazy'; media.decoding = 'async';
          media.alt = m.label;
        }
        var tries = 0;
        media.addEventListener('error', function () {
          if (tries < 2) {
            tries++;
            setTimeout(function () {
              media.src = src;
              if (isVideo) {
                media.load();
                media.addEventListener('canplay', function again() {
                  media.removeEventListener('canplay', again);
                  if (row.visible && !row.userPaused) media.play().catch(function () {});
                });
              }
            }, 500 * tries);
            return;
          }
          cell.classList.add('unavailable');
          cell.innerHTML = tag + '<span class="qnote">Not available in this browser</span>';
        });
        media.src = src;
        cell.appendChild(media);
        cell.insertAdjacentHTML('beforeend', tag);
        if (isVideo) cell.addEventListener('click', function () {
          row.userPaused = !row.userPaused;
          if (row.userPaused) row.videos.forEach(function (v) { v.pause(); });
          else playRow(row, false);
        });
        if (!firstCell) firstCell = cell;
        grid.appendChild(cell);
        els.push(cell);
      });
      els.push(grid.appendChild(el('div', 'qgap')));

      if (isVideo) {
        firstCell._row = row;
        if (rowIO) rowIO.observe(firstCell); else showRow(row);
      }
      slides.push({ els: els, row: row });
    });

    if (isVideo && g.items.length > 1) {
      var cur = 0;
      var count = el('div', 'qcar-count');
      var show = function (i) {
        cur = (i + slides.length) % slides.length;
        slides.forEach(function (sl, k) {
          var on = k === cur;
          sl.els.forEach(function (e) { e.style.display = on ? '' : 'none'; });
          if (!on) { sl.row.userPaused = false; hideRow(sl.row); }
          else sl.row.videos.forEach(function (v) { try { v.currentTime = 0; } catch (e) {} });
        });
        if (!rowIO) showRow(slides[cur].row);
        count.textContent = (cur + 1) + ' / ' + slides.length;
      };
      var mk = function (cls, label, sym, d) {
        var b = el('button', 'qcar-btn ' + cls, sym);
        b.type = 'button'; b.setAttribute('aria-label', label);
        b.addEventListener('click', function () { show(cur + d); });
        return b;
      };
      var car = el('div', 'qcar');
      root.insertBefore(car, wrap);
      car.appendChild(mk('prev', 'Previous example', '&#8249;', -1));
      car.appendChild(wrap);
      car.appendChild(mk('next', 'Next example', '&#8250;', 1));
      root.appendChild(count);
      slides.forEach(function (sl, k) { sl.row.onEnd = function () { if (k === cur) show(cur + 1); }; });
      show(0);
    }
  }

  function buildImageSet(root, grids) {
    var st = { g: 0, item: grids.map(function () { return 0; }), big: null };
    var tabs = el('div', 'iset-tabs');
    var body = el('div', 'iset-body');
    root.classList.add('iset');

    var refLists = [];
    if (grids.some(function (g) { return g.refs && g.refs.length; })) {
      var refs = el('div', 'iset-refs');
      grids.forEach(function (g) {
        var ul = el('ul', 'grid-notes', (g.refs || []).map(function (r) { return '<li>' + r + '</li>'; }).join(''));
        refLists.push(ul);
        refs.appendChild(ul);
      });
      root.classList.add('has-refs');
      root.appendChild(refs);
    }
    root.appendChild(tabs);
    root.appendChild(body);

    var tabBtns = [];
    var box = null;
    grids.forEach(function (g, k) {
      if (g.group && (k === 0 || grids[k - 1].group !== g.group)) {
        box = el('span', 'iset-set', '');
        tabs.appendChild(box);
        box.appendChild(el('span', 'iset-group', esc(g.group)));
      }
      var b = el('button', 'iset-tab', esc(g.tab || g.title));
      tabBtns.push(b);
      b.type = 'button';
      b.addEventListener('click', function () { st.g = k; st.big = null; render(); });
      (box || tabs).appendChild(b);
    });

    function render() {
      var g = grids[st.g];
      var n = g.items.length;
      var idx = n ? ((st.item[st.g] % n) + n) % n : 0;
      var item = n ? g.items[idx] : null;
      var big = item ? st.big : null;
      tabBtns.forEach(function (b, k) { b.classList.toggle('on', k === st.g); });
      refLists.forEach(function (u, k) { u.classList.toggle('on', k === st.g); u.setAttribute('aria-hidden', k === st.g ? 'false' : 'true'); });
      body.style.minHeight = body.offsetHeight + 'px';
      body.innerHTML = '';

      var step = function (d) { st.item[st.g] = idx + d; render(); };
      var mk = function (cls, label, sym, d) {
        var b = el('button', 'qcar-btn ' + cls, sym);
        b.type = 'button'; b.setAttribute('aria-label', label);
        if (n < 2) b.style.visibility = 'hidden';
        b.addEventListener('click', function () { step(d); });
        return b;
      };
      var car = el('div', 'qcar');
      var wrap = el('div', 'qgrid-wrap');
      var grid = el('div', 'qgrid' + (big != null ? ' is-big' : ''));
      grid.style.setProperty('--cols', g.methods.length);
      grid.style.setProperty('--ar', g.aspect);
      wrap.appendChild(grid);
      car.appendChild(mk('prev', 'Previous example', '&#8249;', -1));
      car.appendChild(wrap);
      car.appendChild(mk('next', 'Next example', '&#8250;', 1));
      body.appendChild(car);

      var src = function (m) { return g.dir + '/' + m.key + '/' + item.id + '.' + g.ext; };
      var speedupTag = function (m) { return '<span class="qspeedup' + (m.ours ? ' ours' : '') + '">' + esc(m.speedup) + '</span>'; };

      g.methods.forEach(function (m, k) {
        var h = el('div', 'qgrid-head' + (m.ours ? ' ours' : '') + (big === k ? ' on' : ''), esc(m.label));
        if (item) {
          h.classList.add('pick');
          h.addEventListener('click', function () { st.big = k; render(); });
        }
        grid.appendChild(h);
      });

      if (big == null) {
        g.methods.forEach(function (m, k) {
          var cell = el('div', 'qcell');
          var img = document.createElement('img');
          img.decoding = 'async';
          img.alt = m.label;
          img.addEventListener('error', function () {
            cell.classList.add('unavailable');
            cell.innerHTML = speedupTag(m) + '<span class="qnote">Not available in this browser</span>';
          });
          img.src = src(m);
          cell.appendChild(img);
          cell.insertAdjacentHTML('beforeend', speedupTag(m));
          cell.classList.add('pick');
          cell.addEventListener('click', function () { st.big = k; render(); });
          grid.appendChild(cell);
        });
      } else {
        var frame = el('div', 'iset-big');
        g.methods.forEach(function (m, k) {
          var layer = el('div', 'iset-layer' + (k === big ? ' on' : ''));
          var img = document.createElement('img');
          img.alt = m.label;
          img.src = src(m);
          layer.appendChild(img);
          layer.insertAdjacentHTML('beforeend',
            '<span class="qspeedup' + (m.ours ? ' ours' : '') + '">' + esc(m.label) + ' · ' + esc(m.speedup) + '</span>');
          frame.appendChild(layer);
        });
        frame.title = 'Back to all methods';
        frame.addEventListener('click', function () { st.big = null; render(); });
        grid.appendChild(frame);
      }

      var foot = el('div', 'iset-foot');
      foot.appendChild(el('span', 'iset-count', n ? (idx + 1) + ' / ' + n : ''));
      foot.appendChild(el('span', 'iset-hint', !item ? '' : big == null
        ? 'Click an image to enlarge it.'
        : 'Click a method name to switch; click the image to go back.'));
      body.appendChild(foot);
      body.style.minHeight = '';

      if (big != null) {
        var r = root.getBoundingClientRect();
        if (r.top < 64 || r.bottom > window.innerHeight) window.scrollBy(0, r.top - 64);
      }
    }
    render();
  }


  var revealEls = document.querySelectorAll('.reveal');
  if (hasIO) {
    var revIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('revealed'); revIO.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    revealEls.forEach(function (e) { revIO.observe(e); });
  } else {
    revealEls.forEach(function (e) { e.classList.add('revealed'); });
  }

  var heroTitle = document.getElementById('hero-title');
  function runTitle() {
    if (!heroTitle) return;
    heroTitle.classList.remove('go');
    void heroTitle.offsetWidth;
    heroTitle.classList.add('go');
  }
  if (heroTitle) {
    heroTitle.addEventListener('click', runTitle);
  }

  document.querySelectorAll('.tb-car').forEach(function (car) {
    var panes = car.querySelectorAll('.tb-pane'), tabs = car.querySelectorAll('.tb-tab'), grps = car.querySelectorAll('.tb-grp'), at = 0;
    var prev = car.querySelector('.tb-prev'), next = car.querySelector('.tb-next');
    function members(g) { var m = []; panes.forEach(function (p, i) { if (p.dataset.g === g) m.push(i); }); return m; }
    function show(n) {
      at = n;
      var g = panes[at].dataset.g, m = members(g), k = m.indexOf(at);
      panes.forEach(function (p, i) { p.classList.toggle('on', i === at); });
      tabs.forEach(function (t, i) { t.classList.toggle('on', i === at); t.hidden = t.dataset.g !== g; });
      grps.forEach(function (b) { b.classList.toggle('on', b.dataset.g === g); });
      prev.disabled = k === 0;                 // no wrap-around: the ends stop, and a single table stops both
      next.disabled = k === m.length - 1;
    }
    function step(d) { var m = members(panes[at].dataset.g), k = m.indexOf(at) + d; if (k >= 0 && k < m.length) show(m[k]); }
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    tabs.forEach(function (t, i) { t.addEventListener('click', function () { show(i); }); });
    grps.forEach(function (b) { b.addEventListener('click', function () { show(members(b.dataset.g)[0]); }); });
    show(0);
  });

  var byKey = {};
  SITE.grids.forEach(function (g) { byKey[g.key] = g; });
  document.querySelectorAll('[data-imgset]').forEach(function (root) {
    var gs = root.dataset.imgset.split(/\s+/).map(function (k) { return byKey[k]; }).filter(Boolean);
    if (gs.length) buildImageSet(root, gs);
  });
  document.querySelectorAll('[data-grid]').forEach(function (root) {
    var g = byKey[root.dataset.grid];
    if (g) buildGrid(root, g);
  });
})();
