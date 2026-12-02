/* Vojtěch Dvořák — vojtechdvorak.cz
   Vanilla JS, bez knihoven. Každý modul běží samostatně, chyba jednoho nerozbije zbytek. */
(function () {
  'use strict';

  var d = document;
  var w = window;
  var root = d.documentElement;
  root.classList.add('js-ok');
  if (!root.getAttribute('lang')) root.setAttribute('lang', 'cs');
  setTimeout(function () { root.classList.add('is-ready'); }, 2600);

  var reduce = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = w.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var PREVIEW = !d.querySelector('[data-form][data-live]') && !/(^|\.)vojtechdvorak\.cz$/i.test(location.hostname);

  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function safe(fn) { try { fn(); } catch (e) { if (w.console) console.warn('[vd]', e); } }

  function makeLoop(fn) {
    var on = false, id = 0, last = 0;
    function frame(now) {
      if (!on) return;
      var dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
      last = now;
      fn(now, dt);
      id = requestAnimationFrame(frame);
    }
    return {
      start: function () { if (on) return; on = true; last = 0; id = requestAnimationFrame(frame); },
      stop: function () { on = false; cancelAnimationFrame(id); }
    };
  }

  /* ---------- scroll + resize bus ---------- */
  var S = { y: w.scrollY, vel: 0, vh: w.innerHeight, docH: root.scrollHeight };
  var scrollSubs = [], resizeSubs = [], ticking = false;
  function tick() {
    ticking = false;
    var y = w.scrollY;
    S.vel = y - S.y;
    S.y = y;
    for (var i = 0; i < scrollSubs.length; i++) scrollSubs[i](S);
  }
  w.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }, { passive: true });
  var rT;
  w.addEventListener('resize', function () {
    clearTimeout(rT);
    rT = setTimeout(function () {
      S.vh = w.innerHeight; S.docH = root.scrollHeight;
      resizeSubs.forEach(function (fn) { fn(); });
      layout();
      tick();
    }, 120);
  });

  /* Polohy prvků se měří jen při změně rozvržení (ne při každém scrollu = žádné záseky). */
  var geoEls = [], layoutSubs = [];
  function geo(el) { var g = { el: el, top: 0, h: 0 }; geoEls.push(g); return g; }
  function layout() {
    var y = w.scrollY;
    geoEls.forEach(function (g) { var r = g.el.getBoundingClientRect(); g.top = r.top + y; g.h = r.height; });
    layoutSubs.forEach(function (fn) { fn(); });
  }
  w.addEventListener('load', function () { S.docH = root.scrollHeight; layout(); tick(); });
  if ('ResizeObserver' in w) {
    var roT;
    new ResizeObserver(function () {
      clearTimeout(roT);
      roT = setTimeout(function () { S.docH = root.scrollHeight; layout(); tick(); }, 160);
    }).observe(d.body);
  }

  /* ---------- split helpers ---------- */
  function splitWords(el, cls, inner) {
    var tokens = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/([ \t\n\r]+)/);
          var frag = d.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^[ \t\n\r]+$/.test(p)) { frag.appendChild(d.createTextNode(' ')); return; }
            var s = d.createElement('span');
            s.className = cls;
            if (inner) { var i = d.createElement('span'); i.textContent = p; s.appendChild(i); }
            else s.textContent = p;
            frag.appendChild(s);
            tokens.push(s);
          });
          child.parentNode.replaceChild(frag, child);
        } else if (child.nodeType === 1) {
          if (child.classList.contains('ichip')) tokens.push(child);
          else if (child.tagName !== 'BR' && child.tagName !== 'svg') walk(child);
        }
      });
    })(el);
    return tokens;
  }
  function splitChars(el, start) {
    var text = el.textContent;
    el.textContent = '';
    var chars = [];
    Array.from(text).forEach(function (ch, i) {
      var s = d.createElement('span');
      s.className = 'char';
      s.textContent = ch;
      s.style.setProperty('--ci', (start || 0) + i);
      el.appendChild(s);
      chars.push(s);
    });
    return chars;
  }
  function gradientChars(line, chars) {
    var lw = line.getBoundingClientRect().width;
    var lx = line.getBoundingClientRect().left;
    chars.forEach(function (c) {
      var r = c.getBoundingClientRect();
      c.style.backgroundSize = lw + 'px 100%';
      c.style.backgroundPosition = (lx - r.left) + 'px 0';
    });
  }

  /* ---------- 1. hero entrance ---------- */
  var hero = $('.hero');
  var heroVisible = true;
  safe(function () {
    var title = $('.hero__title');
    if (!title) { root.classList.add('is-ready'); return; }
    var n = 0, gradLines = [];
    $$('.line__inner', title).forEach(function (el) {
      var chars = splitChars(el, n);
      el.classList.add('is-split');
      n += chars.length;
      if (el.closest('.line--accent')) gradLines.push([el, chars]);
    });
    $$('.chip', hero).forEach(function (c, i) { c.style.setProperty('--ki', i); });
    var fonts = d.fonts && d.fonts.ready ? Promise.race([d.fonts.ready, wait(1000)]) : Promise.resolve();
    fonts.then(function () {
      gradLines.forEach(function (g) { gradientChars(g[0], g[1]); });
      resizeSubs.push(function () { gradLines.forEach(function (g) { gradientChars(g[0], g[1]); }); });
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        root.classList.add('is-ready');
        startHeroCounters();
      }); });
    });
    if ('IntersectionObserver' in w && hero) {
      new IntersectionObserver(function (es) { heroVisible = es[0].isIntersecting; if (heroVisible && !reduce) timecode.start(); else timecode.stop(); }, { threshold: 0 }).observe(hero);
    }
  });

  /* ---------- 2. timecode chip ---------- */
  var tcEl = $('[data-timecode]');
  var tcStart = performance.now(), tcLast = -1;
  var timecode = makeLoop(function (now) {
    if (!tcEl) return;
    var f = Math.floor((now - tcStart) / 40);
    if (f === tcLast) return;
    tcLast = f;
    var s = Math.floor(f / 25);
    tcEl.textContent = pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60) + ':' + pad(f % 25);
  });
  if (tcEl && !reduce) timecode.start();

  /* ---------- 3. liquid gradient (WebGL) ---------- */
  safe(function () {
    var canvas = $('[data-liquid]');
    if (!canvas) return;
    var gl = null;
    try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl) { hero.classList.add('no-webgl'); return; }

    var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    var FS = [
      'precision highp float;',
      'uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform vec2 uFocus;uniform float uGlow;',
      'const vec3 INK=vec3(.043,.039,.035);const vec3 UMBER=vec3(.20,.09,.03);const vec3 EMBER=vec3(.98,.36,.08);',
      'const vec3 AMBER=vec3(.95,.66,.22);const vec3 CREAM=vec3(1.,.90,.72);',
      'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}',
      'float field(vec2 p,float t,vec2 m){',
      '  vec2 q=p*1.55+vec2(0.,t*.10);vec2 dm=p-m;q+=dm*-.32*exp(-dot(dm,dm)*5.);',
      '  for(int i=1;i<7;i++){float fi=float(i);',
      '    q.x+=.55/fi*sin(fi*1.7*q.y+t*1.2+fi*.7);',
      '    q.y+=.42/fi*cos(fi*1.4*q.x-t*.9+fi*1.3);}',
      '  return .5+.5*sin(q.x*2.1+q.y*1.3);}',
      'vec3 ramp(float h){vec3 c=mix(INK,UMBER,smoothstep(.05,.5,h));c=mix(c,EMBER,smoothstep(.5,.82,h));return mix(c,AMBER,smoothstep(.8,1.,h));}',
      'void main(){',
      '  vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;',
      '  vec2 p=uv-.5;p.x*=asp;vec2 m=uMouse-.5;m.x*=asp;vec2 f=uFocus-.5;f.x*=asp;',
      '  float t=uTime*.13;float e=2./uRes.y;',
      '  float h=field(p,t,m);float hx=field(p+vec2(e,0.),t,m);float hy=field(p+vec2(0.,e),t,m);',
      '  vec3 n=normalize(vec3((h-hx)/e*.03,(h-hy)/e*.03,1.));',
      '  vec3 L=normalize(vec3(-.35,.55,.75));',
      '  float dif=clamp(dot(n,L),0.,1.);',
      '  float spec=pow(clamp(dot(reflect(-L,n),vec3(0.,0.,1.)),0.,1.),28.);',
      '  float dF=length((p-f)*vec2(.85,1.05));float dM=length(p-m);',
      '  float pool=clamp(exp(-dF*dF*3.4)+.35*exp(-dM*dM*7.),0.,1.15)*uGlow;',
      '  vec3 col=ramp(h)*(.25+1.05*dif);col+=CREAM*spec*smoothstep(.35,.9,h)*.9;',
      '  col=mix(INK,col,pool);',
      '  col=mix(INK,col,smoothstep(1.3,.3,length(p*vec2(.72,1.))));',
      '  col+=(hash(gl_FragCoord.xy+fract(uTime)*91.7)-.5)*.035;',
      '  gl_FragColor=vec4(col,1.);}'
    ].join('\n');

    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { hero.classList.add('no-webgl'); return; }
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['uRes', 'uTime', 'uMouse', 'uFocus', 'uGlow'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

    var scale = w.innerWidth < 760 ? 0.34 : 0.5;
    var focus = [0.7, 0.55], mouse = [0.55, 0.5], target = [0.55, 0.5], hasPointer = false;
    var img = $('.hero__portrait img');
    var cw = 0, ch = 0;

    function resize() {
      var r = canvas.getBoundingClientRect();
      cw = Math.max(2, Math.round(r.width * scale));
      ch = Math.max(2, Math.round(r.height * scale));
      canvas.width = cw; canvas.height = ch;
      gl.viewport(0, 0, cw, ch);
      gl.uniform2f(U.uRes, cw, ch);
      if (img) {
        var ir = img.getBoundingClientRect();
        if (ir.width > 10) {
          focus[0] = clamp((ir.left + ir.width * 0.47 - r.left) / r.width, 0, 1);
          focus[1] = clamp(1 - (ir.top + ir.height * 0.3 - r.top) / r.height, 0, 1);
        }
      }
      gl.uniform2f(U.uFocus, focus[0], focus[1]);
      if (!hasPointer) { target[0] = focus[0] - 0.1; target[1] = focus[1]; }
    }
    resize();
    resizeSubs.push(resize);
    w.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      hasPointer = true;
      var r = canvas.getBoundingClientRect();
      target[0] = (e.clientX - r.left) / r.width;
      target[1] = 1 - (e.clientY - r.top) / r.height;
    }, { passive: true });

    var t = 20 + Math.random() * 40, glow = 0, frames = 0, slow = 0;
    gl.uniform1f(U.uGlow, 1);
    function draw(dt) {
      if (!hasPointer) {
        target[0] = focus[0] - 0.12 + Math.sin(t * 0.35) * 0.1;
        target[1] = focus[1] + Math.cos(t * 0.27) * 0.08;
      }
      mouse[0] = lerp(mouse[0], target[0], 0.045);
      mouse[1] = lerp(mouse[1], target[1], 0.045);
      glow = lerp(glow, 1, 0.03);
      gl.uniform1f(U.uTime, t);
      gl.uniform2f(U.uMouse, mouse[0], mouse[1]);
      gl.uniform1f(U.uGlow, glow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (reduce) { glow = 1; draw(0); return; }
    // na mobilu stačí poloviční snímková frekvence (pomalý pohyb, úspora baterie a plynulejší scroll)
    var half = !fine, odd = false, frozen = false, spent = 0, warm = 0;
    var loop = makeLoop(function (now, dt) {
      t += dt;
      if (half) { odd = !odd; if (odd) return; }
      draw(dt);
      // Slabší zařízení: když se nestíhá, světlo se kreslí v nižším rozlišení. Když nepomůže ani to, zůstane stát.
      // Prvních 1,5 s se neměří (načítání stránky).
      if (warm < 1.5) { warm += dt; return; }
      frames++; spent += dt;
      if (dt > 0.034) slow++;
      if (spent > 1.2 && frames >= 24) {
        if (slow * 2 > frames) {
          if (scale > 0.2) { scale *= 0.7; resize(); }
          else { frozen = true; loop.stop(); }
        }
        frames = 0; slow = 0; spent = 0;
      }
    });
    loop.start();
    if ('IntersectionObserver' in w) {
      new IntersectionObserver(function (es) { if (es[0].isIntersecting && !d.hidden && !frozen) loop.start(); else loop.stop(); }).observe(canvas);
    }
    d.addEventListener('visibilitychange', function () { if (d.hidden) loop.stop(); else if (heroVisible && !frozen) loop.start(); });
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); loop.stop(); hero.classList.add('no-webgl'); });
  });

  /* ---------- 4. reveal on scroll ---------- */
  var revealIO = null;
  safe(function () {
    $$('[data-stagger]').forEach(function (g) {
      Array.prototype.slice.call(g.children).forEach(function (c, i) {
        if (!c.hasAttribute('data-reveal')) c.setAttribute('data-reveal', '');
        c.style.setProperty('--d', (i * 0.08).toFixed(2) + 's');
      });
    });
    $$('[data-split]').forEach(function (el) {
      splitWords(el, 'sw', true).forEach(function (s, i) { s.style.setProperty('--wi', i); });
    });
    var els = $$('[data-reveal], [data-split]');
    if (reduce || !('IntersectionObserver' in w)) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
    revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); revealIO.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.1 });
    els.forEach(function (el) { revealIO.observe(el); });
  });

  /* ---------- 5. counters ---------- */
  function countUp(el) {
    var to = parseFloat(el.getAttribute('data-count'));
    if (isNaN(to)) return;
    var pre = el.getAttribute('data-prefix') || '', suf = el.getAttribute('data-suffix') || '';
    var fmt = function (v) { return pre + Math.round(v).toLocaleString('cs-CZ') + suf; };
    if (reduce) { el.textContent = fmt(to); return; }
    var t0 = performance.now(), dur = 1700;
    el.textContent = fmt(0);
    (function f(now) {
      var p = clamp((now - t0) / dur, 0, 1);
      el.textContent = fmt(to * (1 - Math.pow(1 - p, 4)));
      if (p < 1) requestAnimationFrame(f);
    })(t0);
  }
  function startHeroCounters() { if (hero) $$('[data-count]', hero).forEach(function (el) { setTimeout(function () { countUp(el); }, 900); }); }
  safe(function () {
    var list = $$('[data-count]').filter(function (el) { return !hero || !hero.contains(el); });
    if (!('IntersectionObserver' in w)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.6 });
    list.forEach(function (el) { io.observe(el); });
  });

  /* ---------- 6. header ---------- */
  safe(function () {
    var nav = $('[data-nav]');
    if (!nav) return;
    var links = $$('[data-nav-link]');
    var ind = $('.nav__indicator');
    var pill = $('.nav__links');
    var active = links.filter(function (l) { return l.classList.contains('is-active'); })[0] || null;
    function moveInd(a) {
      if (!ind) return;
      if (!a || !a.offsetWidth) { ind.style.opacity = '0'; return; }
      ind.style.opacity = '1';
      ind.style.width = a.offsetWidth + 'px';
      ind.style.transform = 'translateX(' + a.offsetLeft + 'px)';
    }
    function setActive(id) {
      var a = null;
      links.forEach(function (l) { var on = l.getAttribute('data-nav-link') === id; l.classList.toggle('is-active', on); if (on) a = l; });
      active = a;
      moveInd(a);
    }
    if (pill) {
      links.forEach(function (l) { l.addEventListener('pointerenter', function () { moveInd(l); }); });
      pill.addEventListener('pointerleave', function () { moveInd(active); });
    }
    (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(function () { moveInd(active); });
    resizeSubs.push(function () { moveInd(active); });

    var sections = $$('[data-nav-section]');
    if (sections.length && 'IntersectionObserver' in w) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) setActive(e.target.getAttribute('data-nav-section')); });
      }, { rootMargin: '-45% 0px -54% 0px' });
      sections.forEach(function (s) { io.observe(s); });
    }

    scrollSubs.push(function (s) {
      nav.classList.toggle('is-scrolled', s.y > 20);
      if (root.classList.contains('menu-open')) return;
      if (s.y > 240 && s.vel > 6) nav.classList.add('is-hidden');
      else if (s.vel < -6 || s.y < 120) nav.classList.remove('is-hidden');
    });
    nav.addEventListener('focusin', function () { nav.classList.remove('is-hidden'); });

    var btn = $('[data-menu-toggle]'), menu = $('[data-menu]');
    if (!btn || !menu) return;
    var label = $('.nav__toggle-label', btn);
    var labelOpen = label ? label.textContent : 'Menu', labelClose = btn.getAttribute('data-label-close') || 'Zavřít';
    function setMenu(open) {
      menu.classList.toggle('is-open', open);
      root.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-hidden', String(!open));
      if ('inert' in menu) menu.inert = !open;
      if (label) label.textContent = open ? labelClose : labelOpen;
      d.body.style.overflow = open ? 'hidden' : '';
      nav.classList.remove('is-hidden');
      if (open) { var first = $('a', menu); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 60); }
    }
    if ('inert' in menu) menu.inert = true;
    btn.addEventListener('click', function () { setMenu(!menu.classList.contains('is-open')); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('is-open')) { setMenu(false); btn.focus(); } });
  });

  /* ---------- 7. cursor (AF rámeček) + magnetická tlačítka ---------- */
  safe(function () {
    if (!fine || reduce) return;
    var cur = $('.cursor');
    if (!cur) return;
    root.classList.add('has-cursor');
    var dot = $('.cursor__dot', cur), af = $('.cursor__af', cur), lab = $('.cursor__label', cur);
    var mx = -100, my = -100, ax = -100, ay = -100, aw = 32, ah = 32;
    var mode = 'free', lockEl = null, shown = false, idle = 0;
    var SEL = 'a, button, summary, [data-cursor], .chip-check, input, textarea';

    var loop = makeLoop(function () {
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
      var tx, ty, tw, th;
      if (mode === 'lock' && lockEl) {
        var r = lockEl.getBoundingClientRect();
        var padX = 7, padY = 7;
        tx = r.left - padX; ty = r.top - padY; tw = r.width + padX * 2; th = r.height + padY * 2;
      } else {
        var size = mode === 'label' ? 20 : 32;
        tx = mx - size / 2; ty = my - size / 2; tw = size; th = size;
      }
      var k = mode === 'lock' ? 0.24 : 0.2;
      ax = lerp(ax, tx, k); ay = lerp(ay, ty, k); aw = lerp(aw, tw, k); ah = lerp(ah, th, k);
      af.style.transform = 'translate3d(' + ax.toFixed(2) + 'px,' + ay.toFixed(2) + 'px,0)';
      af.style.width = aw.toFixed(2) + 'px';
      af.style.height = ah.toFixed(2) + 'px';
      var settled = Math.abs(ax - tx) + Math.abs(ay - ty) + Math.abs(aw - tw) + Math.abs(ah - th) < 0.4;
      if (settled && mode !== 'lock') { if (++idle > 20) loop.stop(); } else idle = 0;
    });

    function setMode(m, el) {
      mode = m; lockEl = el || null;
      cur.classList.toggle('is-locked', m === 'lock');
      cur.classList.toggle('is-label', m === 'label');
      cur.classList.toggle('is-text', m === 'text');
      idle = 0; loop.start();
    }
    w.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (!shown) { shown = true; ax = mx - 16; ay = my - 16; cur.classList.add('is-visible'); }
      var t = e.target;
      cur.classList.toggle('on-light', !!(t && t.closest && t.closest('.paper')) && !(t.closest && t.closest('.glass')));
      idle = 0; loop.start();
    }, { passive: true });
    d.addEventListener('pointerover', function (e) {
      var t = e.target && e.target.closest ? e.target.closest(SEL) : null;
      if (!t) { setMode('free'); return; }
      if (t.matches('input:not([type=checkbox]), textarea')) { setMode('text'); return; }
      var lbl = t.getAttribute('data-cursor-label');
      if (lbl) { if (lab) lab.textContent = lbl; setMode('label', t); return; }
      var r = t.getBoundingClientRect();
      if (r.width * r.height > 90000) { setMode('free'); return; }
      setMode('lock', t.matches('.chip-check') ? $('span', t) || t : t);
    });
    d.addEventListener('pointerout', function (e) { if (!e.relatedTarget) { cur.classList.remove('is-visible'); shown = false; } });
    d.addEventListener('pointerdown', function () { cur.classList.add('is-down'); });
    d.addEventListener('pointerup', function () { cur.classList.remove('is-down'); });
    w.addEventListener('scroll', function () { if (mode === 'lock') { idle = 0; loop.start(); } }, { passive: true });

    $$('[data-magnetic]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        el.style.transform = 'translate(' + (x * 0.2).toFixed(1) + 'px,' + (y * 0.3).toFixed(1) + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  });

  /* ---------- 8. titulky v "O mně" ---------- */
  safe(function () {
    var el = $('[data-caption]');
    if (!el) return;
    var words = splitWords(el, 'w', false);
    if (reduce) return;
    el.classList.add('is-live');
    var n = words.length, last = -2, g = geo(el);
    function update(s) {
      var top = g.top - s.y;
      if (top + g.h < -200 || top > s.vh + 200) return;
      var p = clamp((s.vh * 0.82 - top) / (g.h + s.vh * 0.3), 0, 1);
      var idx = p >= 0.995 ? n : Math.floor(p * n);
      if (idx === last) return;
      last = idx;
      for (var i = 0; i < n; i++) {
        words[i].classList.toggle('is-read', i < idx || (i === idx && words[i].classList.contains('ichip')));
        words[i].classList.toggle('is-active', i === idx && !words[i].classList.contains('ichip'));
      }
    }
    scrollSubs.push(update);
    layout();
    update(S);
  });

  /* ---------- 9. moje cesta: střižna (tři stopy, klipy, monitor, přehrávání) ---------- */
  safe(function () {
    var nle = $('[data-nle]');
    if (!nle) return;
    var n = parseInt(nle.getAttribute('data-nle'), 10) || 0;
    if (!n) return;
    var screens = $$('[data-screen]', nle), clips = $$('.nle__clip', nle), btns = $$('[data-clip]', nle);
    var area = $('[data-nle-area]', nle), head = $('[data-nle-head]', nle), monitor = $('.nle__monitor', nle);
    var tcEls = $$('[data-nle-tc]', nle), curEl = $('[data-nle-cur]', nle), playBtn = $('[data-nle-play]', nle);
    var SLOT = 5; // sekundy na kapitolu
    var p = 0, cur = -1, width = 0, inView = false, hover = false, dragging = false, userPaused = reduce, holdUntil = 0, holdT, cutT;

    function draw() {
      if (head) head.style.transform = 'translate3d(' + (p / n * width).toFixed(1) + 'px,0,0)';
      var f = Math.floor(p * SLOT * 25), s = Math.floor(f / 25);
      var tc = pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60) + ':' + pad(f % 25);
      for (var i = 0; i < tcEls.length; i++) tcEls[i].textContent = tc;
    }
    function measure() { width = area ? area.clientWidth : 0; draw(); }
    function activate(i) {
      i = clamp(i, 0, n - 1);
      if (i === cur) return;
      var first = cur < 0;
      cur = i;
      screens.forEach(function (s, j) {
        var on = j === i;
        s.classList.toggle('is-active', on);
        if (on) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
        $$('a', s).forEach(function (a) { a.tabIndex = on ? 0 : -1; });
      });
      clips.forEach(function (c, j) { c.classList.toggle('is-active', j === i); });
      btns.forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === i)); });
      if (curEl) curEl.textContent = pad(i + 1);
      if (!first && monitor && !reduce) {
        monitor.classList.add('is-cut');
        clearTimeout(cutT);
        cutT = setTimeout(function () { monitor.classList.remove('is-cut'); }, 90);
      }
    }
    function seek(np) { p = clamp(np, 0, n - 0.001); activate(Math.floor(p)); draw(); }
    function playing() { return inView && !hover && !dragging && !userPaused && !d.hidden && Date.now() >= holdUntil; }
    var loop = makeLoop(function (now, dt) {
      p += dt / SLOT;
      if (p >= n) p = 0;
      activate(Math.floor(p));
      draw();
    });
    function sync() {
      if (playing()) loop.start(); else loop.stop();
      nle.classList.toggle('is-paused', userPaused);
      if (playBtn) {
        playBtn.setAttribute('aria-pressed', String(userPaused));
        playBtn.setAttribute('aria-label', playBtn.getAttribute(userPaused ? 'data-label-play' : 'data-label-pause') || '');
      }
    }
    function hold(ms) {
      holdUntil = Date.now() + ms;
      sync();
      clearTimeout(holdT);
      holdT = setTimeout(sync, ms + 30);
    }

    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { seek(i + 0.02); hold(7000); });
      b.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        var j = clamp(i + (e.key === 'ArrowRight' ? 1 : -1), 0, n - 1);
        btns[j].focus();
        seek(j + 0.02);
        hold(7000);
      });
    });

    // přetáčení tažením po časové ose (myš i prst)
    if (area) {
      var pid = null, sx = 0, moved = false;
      area.addEventListener('pointerdown', function (e) {
        if (e.button > 0) return;
        pid = e.pointerId; sx = e.clientX; moved = false;
      });
      area.addEventListener('pointermove', function (e) {
        if (pid !== e.pointerId) return;
        if (!moved) {
          if (Math.abs(e.clientX - sx) < 6) return;
          moved = true; dragging = true; sync();
          try { area.setPointerCapture(pid); } catch (x) { /* nic */ }
        }
        var r = area.getBoundingClientRect();
        seek(clamp((e.clientX - r.left) / r.width, 0, 0.999) * n);
      });
      var end = function (e) {
        if (pid !== e.pointerId) return;
        pid = null;
        if (moved) { dragging = false; hold(5000); }
      };
      area.addEventListener('pointerup', end);
      area.addEventListener('pointercancel', end);
      area.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    }
    var panel = $('.nle__panel', nle);
    if (fine && panel) {
      panel.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; sync(); } });
      panel.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hover = false; sync(); } });
    }
    if (playBtn) playBtn.addEventListener('click', function () { userPaused = !userPaused; holdUntil = 0; sync(); });
    nle.addEventListener('focusin', function () { hold(9000); });

    measure();
    resizeSubs.push(measure);
    layoutSubs.push(measure);
    activate(0);
    if ('IntersectionObserver' in w) {
      new IntersectionObserver(function (es) { inView = es[0].isIntersecting; sync(); }, { threshold: 0.35 }).observe(nle);
    } else { inView = true; sync(); }
    d.addEventListener('visibilitychange', sync);
    sync();
  });

  /* ---------- 10. marquee ---------- */
  safe(function () {
    var mq = $('[data-marquee]');
    if (!mq) return;
    var track = $('.marquee__track', mq);
    if (reduce) return;
    var x = 0, half = 0, dir = -1, boost = 0, skew = 0, prevY = w.scrollY;
    function measure() { half = track.scrollWidth / 2; }
    measure();
    resizeSubs.push(measure);
    (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(measure);
    var loop = makeLoop(function (now, dt) {
      var y = w.scrollY, v = y - prevY;
      prevY = y;
      if (v > 0.5) dir = -1; else if (v < -0.5) dir = 1;
      boost = lerp(boost, Math.min(Math.abs(v) * 14, 900), 0.1);
      skew = lerp(skew, clamp(-v * 0.35, -9, 9), 0.12);
      x += dir * (46 + boost) * dt;
      if (half > 0) { if (x <= -half) x += half; if (x > 0) x -= half; }
      track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0) skewX(' + skew.toFixed(2) + 'deg)';
    });
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { if (es[0].isIntersecting) loop.start(); else loop.stop(); }).observe(mq);
    else loop.start();
  });

  /* ---------- 10b. filmový pás fotek (Mimo kameru) ---------- */
  safe(function () {
    var rows = $$('[data-reel]');
    if (!rows.length || reduce) return;
    var st = rows.map(function (r) { return { track: $('.reel__track', r), dir: parseFloat(r.getAttribute('data-reel')) || -1, x: 0, half: 0 }; });
    function measure() {
      st.forEach(function (s) {
        var old = s.half;
        s.half = s.track.scrollWidth / 2;
        if (!old && s.dir > 0) s.x = -s.half;
      });
    }
    measure();
    resizeSubs.push(measure);
    var boost = 0, prevY = w.scrollY;
    var loop = makeLoop(function (now, dt) {
      var y = w.scrollY, v = y - prevY;
      prevY = y;
      boost = lerp(boost, Math.min(Math.abs(v) * 10, 600), 0.1);
      st.forEach(function (s) {
        s.x += s.dir * (26 + boost) * dt;
        if (s.half > 0) { if (s.x <= -s.half) s.x += s.half; if (s.x > 0) s.x -= s.half; }
        s.track.style.transform = 'translate3d(' + s.x.toFixed(2) + 'px,0,0)';
      });
    });
    var reel = rows[0].parentNode;
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { if (es[0].isIntersecting) loop.start(); else loop.stop(); }).observe(reel);
    else loop.start();
  });

  /* ---------- 10c. projekty: klipy ve střižně + detail projektu ---------- */
  safe(function () {
    var bin = $('[data-bin]');
    if (!bin) return;
    var grid = $('[data-bin-grid]', bin);
    var clips = $$('.clip', grid);
    var filters = $$('.bin__filter', bin);
    var curEl = $('[data-bin-cur]', bin), totEl = $('[data-bin-total]', bin), prog = $('[data-bin-progress]', bin);
    var mq = w.matchMedia('(max-width: 720px)');
    var SIZES = '(min-width: 1280px) 15vw, (min-width: 980px) 23vw, (min-width: 720px) 31vw, 78vw';
    if (!clips.length) return;

    function data(clip) {
      if (!clip._d) {
        try { clip._d = JSON.parse($('.clip__card', clip).getAttribute('data-frames') || '[]'); } catch (e) { clip._d = []; }
      }
      return clip._d;
    }
    // Další záběry se načtou, až když jsou potřeba (najetí myší nebo aktivní klip na mobilu).
    function frames(clip) {
      if (clip._f) return clip._f;
      var box = $('.clip__frames', clip), list = data(clip);
      if (!box) return (clip._f = []);
      var imgs = $$('img', box);
      for (var i = imgs.length; i < list.length; i++) {
        var im = d.createElement('img');
        im.alt = '';
        im.decoding = 'async';
        im.sizes = SIZES;
        im.srcset = list[i].c;
        if (list[i].p) im.style.objectPosition = list[i].p;
        box.appendChild(im);
        imgs.push(im);
      }
      return (clip._f = imgs);
    }
    function showFrame(clip, i) {
      var imgs = clip._f || $$('.clip__frames img', clip);
      if (!imgs.length) return;
      i = clamp(i, 0, imgs.length - 1);
      clip._want = i;
      var im = imgs[i];
      if (!im.complete || !im.naturalWidth) {
        // Záběr se ještě načítá: přepne se, až bude hotový (žádné prázdné bliknutí).
        im.addEventListener('load', function () { if (clip._want === i) showFrame(clip, i); }, { once: true });
        return;
      }
      if (clip._i === i) return;
      clip._i = i;
      imgs.forEach(function (x, j) { x.classList.toggle('is-on', j === i); });
      $$('.clip__scrub i', clip).forEach(function (s, j) {
        s.classList.toggle('is-past', j < i);
        if (j === i) { s.classList.remove('is-on'); void s.offsetWidth; s.classList.add('is-on'); } else s.classList.remove('is-on');
      });
    }
    clips.forEach(function (clip) { clip._i = -1; showFrame(clip, 0); });

    /* záběry se přetáčí samy: jen u klipů na obrazovce, každý trochu posunutě (ať to nebliká naráz) */
    var DUR = 2800, onScreen = [], reelT = 0;
    clips.forEach(function (clip, k) {
      var th = $('.clip__thumb', clip);
      if (th) th.style.setProperty('--dur', DUR + 'ms');
      clip._next = 0;
      clip._k = k;
    });
    function reelTick() {
      var now = Date.now();
      onScreen.forEach(function (clip) {
        if (clip.hidden || data(clip).length < 2) return;
        if (!clip._next) { clip._next = now + DUR * (0.35 + (clip._k % 4) * 0.22); return; }
        if (now < clip._next) return;
        clip._next = now + DUR;
        showFrame(clip, ((clip._want || 0) + 1) % data(clip).length);
      });
    }
    function reelSync() {
      clearInterval(reelT);
      if (!reduce && onScreen.length && !d.hidden) reelT = setInterval(reelTick, 200);
    }
    if (!reduce && 'IntersectionObserver' in w) {
      var reelIO = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var c = e.target, i = onScreen.indexOf(c);
          if (e.isIntersecting && i < 0) { frames(c); onScreen.push(c); }
          else if (!e.isIntersecting && i >= 0) { onScreen.splice(i, 1); c._next = 0; }
        });
        reelSync();
      }, { threshold: 0.25 });
      clips.forEach(function (c) { if (data(c).length > 1) reelIO.observe(c); });
      d.addEventListener('visibilitychange', reelSync);
    }

    /* mobil: posuvný pás, klip uprostřed se rozsvítí */
    var current = null, inView = false, sT = 0;
    function visible() { return clips.filter(function (c) { return !c.hidden; }); }
    function setCurrent(clip) {
      if (clip !== current) {
        if (current) {
          current.classList.remove('is-current');
          $('.clip__thumb', current).classList.remove('is-lit');
        }
        current = clip;
        if (clip) {
          clip.classList.add('is-current');
          $('.clip__thumb', clip).classList.add('is-lit');
          frames(clip);
        }
      }
      var v = visible(), k = clip ? v.indexOf(clip) : 0;
      if (curEl) curEl.textContent = pad(Math.max(1, k + 1));
      if (totEl) totEl.textContent = pad(v.length);
      if (prog) prog.style.setProperty('--p', v.length > 1 ? (Math.max(0, k) / (v.length - 1)).toFixed(3) : '1');
    }
    function pick() {
      if (!mq.matches) { setCurrent(null); return; }
      var gr = grid.getBoundingClientRect(), cx = gr.left + gr.width * 0.42, best = null, bd = 1e9;
      visible().forEach(function (c) {
        var r = c.getBoundingClientRect(), dd = Math.abs(r.left + r.width / 2 - cx);
        if (dd < bd) { bd = dd; best = c; }
      });
      setCurrent(best);
    }
    grid.addEventListener('scroll', function () {
      if (!sT) sT = requestAnimationFrame(function () { sT = 0; pick(); });
    }, { passive: true });
    if ('IntersectionObserver' in w) {
      new IntersectionObserver(function (es) { inView = es[0].isIntersecting; pick(); }, { threshold: 0.3 }).observe(grid);
    }
    if (mq.addEventListener) mq.addEventListener('change', pick);
    pick();

    /* filtry */
    filters.forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-filter');
        filters.forEach(function (x) { var on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', String(on)); });
        grid.classList.add('is-filtering');
        setTimeout(function () {
          clips.forEach(function (c) { c.hidden = f !== '*' && c.getAttribute('data-cat') !== f; });
          grid.scrollLeft = 0;
          current = null;
          pick();
          requestAnimationFrame(function () { grid.classList.remove('is-filtering'); });
        }, reduce ? 0 : 200);
      });
    });

    /* detail projektu: okno s fotkami v barvě */
    var dlg = $('[data-viewer]');
    if (!dlg || typeof dlg.showModal !== 'function') { bin.classList.add('no-viewer'); return; }
    var stage = $('[data-viewer-stage]', dlg), thumbs = $('[data-viewer-thumbs]', dlg), title = $('[data-viewer-title]', dlg);
    var body = $('[data-viewer-body]', dlg), num = $('[data-viewer-num]', dlg), frm = $('[data-viewer-frame]', dlg);
    var closeBtn = $('[data-viewer-close]', dlg);
    var openIdx = -1, fIdx = 0, lastFocus = null, closeT = 0, swT = 0;
    function frame(j) {
      var ims = $$('img', stage), n = ims.length;
      if (!n) { frm.textContent = ''; return; }
      fIdx = (j + n) % n;
      ims.forEach(function (im, k) { im.classList.toggle('is-on', k === fIdx); });
      $$('.viewer__thumb', thumbs).forEach(function (t, k) { t.classList.toggle('is-on', k === fIdx); t.setAttribute('aria-pressed', String(k === fIdx)); });
      frm.textContent = n > 1 ? 'Záběr ' + (fIdx + 1) + ' / ' + n : '';
    }
    function build(i) {
      var clip = clips[i], card = $('.clip__card', clip), list = data(clip), v = visible();
      openIdx = i;
      title.innerHTML = $('.clip__title', clip).innerHTML;
      body.innerHTML = '';
      body.appendChild($('.clip__detail', clip).cloneNode(true));
      num.textContent = 'Projekt ' + pad(Math.max(1, v.indexOf(clip) + 1)) + ' / ' + pad(v.length);
      stage.innerHTML = '';
      thumbs.innerHTML = '';
      if (list.length) {
        list.forEach(function (f, j) {
          var im = d.createElement('img');
          im.alt = j ? '' : title.textContent;
          im.decoding = 'async';
          im.sizes = '(min-width: 980px) 46vw, 92vw';
          im.srcset = f.c;
          im.src = f.cs;
          stage.appendChild(im);
          if (list.length > 1) {
            var t = d.createElement('button');
            t.type = 'button';
            t.className = 'viewer__thumb';
            t.setAttribute('aria-label', 'Záběr ' + (j + 1));
            var ti = d.createElement('img');
            ti.alt = '';
            ti.sizes = '46px';
            ti.srcset = f.c;
            ti.style.objectPosition = f.p || '';
            t.appendChild(ti);
            t.addEventListener('click', function () { frame(j); });
            thumbs.appendChild(t);
          }
        });
      } else {
        var art = $('.clip__thumb .vis', clip);
        if (art) stage.appendChild(art.cloneNode(true));
      }
      frame(0);
      if (w.history && history.replaceState) history.replaceState(null, '', '#' + card.id);
    }
    function open(i) {
      clearTimeout(closeT);
      if (!dlg.open) lastFocus = d.activeElement;
      build(i);
      if (!dlg.open) {
        dlg.showModal();
        root.classList.add('has-viewer');
        closeBtn.focus({ preventScroll: true });
        requestAnimationFrame(function () { requestAnimationFrame(function () { dlg.classList.add('is-open'); }); });
      }
    }
    function close() {
      if (!dlg.open || !dlg.classList.contains('is-open')) return;
      dlg.classList.remove('is-open');
      root.classList.remove('has-viewer');
      if (w.history && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
      closeT = setTimeout(function () {
        dlg.close();
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      }, reduce ? 0 : 420);
    }
    function step(dir) {
      var v = visible(), k = v.indexOf(clips[openIdx]);
      if (v.length < 2) return;
      var next = v[(k + dir + v.length) % v.length];
      clearTimeout(swT);
      dlg.classList.add('is-switching');
      swT = setTimeout(function () { build(clips.indexOf(next)); dlg.classList.remove('is-switching'); }, reduce ? 0 : 160);
    }
    clips.forEach(function (clip, i) {
      $('[data-clip-open]', clip).addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
        e.preventDefault();
        open(i);
      });
    });
    closeBtn.addEventListener('click', close);
    $('[data-viewer-prev]', dlg).addEventListener('click', function () { step(-1); });
    $('[data-viewer-next]', dlg).addEventListener('click', function () { step(1); });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        if (e.target.closest && e.target.closest('.viewer__thumbs')) { frame(fIdx + (e.key === 'ArrowRight' ? 1 : -1)); return; }
        e.preventDefault();
        step(e.key === 'ArrowRight' ? 1 : -1);
      }
    });
    // přejetí prstem (nebo kliknutí) po fotce = další záběr
    var sx = null;
    stage.addEventListener('pointerdown', function (e) { sx = e.clientX; });
    stage.addEventListener('pointerup', function (e) {
      if (sx === null) return;
      var dx = e.clientX - sx;
      sx = null;
      if (Math.abs(dx) > 40) frame(fIdx + (dx < 0 ? 1 : -1));
      else if (e.pointerType === 'mouse') frame(fIdx + 1);
    });
    // odkaz na konkrétní projekt (#projekt-3) otevře rovnou jeho detail
    var m = /^#projekt-(\d+)$/.exec(location.hash);
    if (m && clips[+m[1] - 1]) setTimeout(function () { open(+m[1] - 1); }, 450);
  });

  /* ---------- 10d. titulky (Klienti) ---------- */
  safe(function () {
    var box = $('[data-credits]');
    if (!box || reduce) return;
    var track = $('.credits__track', box), group = $('.credits__group', box);
    box.classList.add('is-rolling');
    // Titulky jedou pořád dokola (nezastavují se). Šipky je jen plynule posunou o kus dál nebo zpět.
    var y = 0, h = 0, jump = 0, boost = 0, prevY = w.scrollY;
    function measure() { h = group.offsetHeight; }
    measure();
    resizeSubs.push(measure);
    (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(measure);
    var loop = makeLoop(function (now, dt) {
      var sy = w.scrollY, v = sy - prevY;
      prevY = sy;
      boost = lerp(boost, Math.min(Math.abs(v) * 4, 240), 0.08);
      var step = jump * Math.min(1, dt * 7);
      jump -= step;
      y += (34 + boost) * dt + step;
      if (h > 0) { while (y >= h) y -= h; while (y < 0) y += h; }
      track.style.transform = 'translate3d(0,' + (-y).toFixed(2) + 'px,0)';
    });
    $$('[data-credits-step]', box).forEach(function (b) {
      b.addEventListener('click', function () { jump += parseFloat(b.getAttribute('data-credits-step')) * Math.min(260, box.clientHeight * 0.45); });
    });
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { if (es[0].isIntersecting) loop.start(); else loop.stop(); }).observe(box);
    else loop.start();
  });

  /* ---------- 11. HUD: timecode celé stránky ---------- */
  safe(function () {
    var hud = $('[data-hud]');
    if (!hud) return;
    var scenes = $$('[data-scene]');
    var tc = $('[data-hud-tc]', hud), name = $('[data-hud-scene]', hud), sc = $('[data-hud-sc]', hud), play = $('.hud__play', hud), track = $('.hud__track', hud);
    var tops = [], TOTAL = 25 * 150, lastScene = -1, trackW = 96;
    function measure() {
      S.docH = root.scrollHeight;
      var max = Math.max(1, S.docH - S.vh);
      trackW = track.offsetWidth || trackW;
      tops = scenes.map(function (s) { return s.getBoundingClientRect().top + w.scrollY; });
      $$('i', track).forEach(function (i) { i.remove(); });
      tops.forEach(function (t) {
        var m = d.createElement('i');
        m.style.left = (clamp(t / max, 0, 1) * 100).toFixed(2) + '%';
        track.insertBefore(m, play);
      });
    }
    measure();
    resizeSubs.push(measure);
    layoutSubs.push(measure);
    var hudOn = null;
    scrollSubs.push(function (s) {
      var max = Math.max(1, S.docH - s.vh);
      var p = clamp(s.y / max, 0, 1);
      var on = s.y > s.vh * 0.7 && s.y < max - s.vh * 0.35 && !root.classList.contains('menu-open');
      if (on !== hudOn) { hudOn = on; hud.classList.toggle('is-visible', on); }
      if (!on) return;
      var f = Math.round(p * TOTAL), sec = Math.floor(f / 25);
      tc.textContent = pad(Math.floor(sec / 3600)) + ':' + pad(Math.floor(sec / 60) % 60) + ':' + pad(sec % 60) + ':' + pad(f % 25);
      play.style.transform = 'translate3d(' + (p * (trackW - 2)).toFixed(1) + 'px,0,0)';
      var idx = 0;
      for (var i = 0; i < tops.length; i++) if (tops[i] <= s.y + s.vh * 0.45) idx = i;
      if (idx !== lastScene) {
        lastScene = idx;
        name.textContent = scenes[idx].getAttribute('data-scene');
        sc.textContent = 'SC ' + pad(idx + 1);
      }
    });
  });

  /* ---------- 12. karty: spotlight, přehrávání, náklon ---------- */
  safe(function () {
    $$('[data-spot]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
        el.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      });
    });
    var plays = $$('[data-play]');
    if ('IntersectionObserver' in w) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { e.target.classList.toggle('is-playing', e.isIntersecting); });
      }, { threshold: 0.12 });
      plays.forEach(function (el) { io.observe(el); });
    } else plays.forEach(function (el) { el.classList.add('is-playing'); });

    function sizeTl() { $$('.tl').forEach(function (tl) { tl.style.setProperty('--tlw', tl.clientWidth + 'px'); }); }
    sizeTl();
    resizeSubs.push(sizeTl);

    if (!fine || reduce) return;
    $$('[data-tilt]').forEach(function (el) {
      var max = parseFloat(el.getAttribute('data-tilt')) || 4;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'perspective(1100px) rotateX(' + (-py * max).toFixed(2) + 'deg) rotateY(' + (px * max).toFixed(2) + 'deg)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
    var phones = $('.phones'), content = $('.content');
    if (phones && content && w.innerWidth > 980) {
      content.addEventListener('pointermove', function (e) {
        var r = content.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        phones.style.transform = 'rotateY(' + (px * 10).toFixed(2) + 'deg) rotateX(' + (-py * 6).toFixed(2) + 'deg)';
      });
      content.addEventListener('pointerleave', function () { phones.style.transform = ''; });
      phones.style.transition = 'transform 1s cubic-bezier(.16,1,.3,1)';
      phones.style.transformStyle = 'preserve-3d';
    }
  });

  /* ---------- 13. FAQ ---------- */
  safe(function () {
    $$('.faq details').forEach(function (dt) {
      var sum = $('summary', dt), body = $('.faq__answer', dt);
      if (dt.open) dt.classList.add('is-open');
      sum.addEventListener('click', function (e) {
        if (reduce || !body.animate) { setTimeout(function () { dt.classList.toggle('is-open', dt.open); }, 0); return; }
        e.preventDefault();
        if (dt.classList.contains('is-open')) {
          dt.classList.remove('is-open');
          var h = body.offsetHeight;
          body.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.65,0,.35,1)' }).onfinish = function () { dt.open = false; };
        } else {
          dt.open = true;
          dt.classList.add('is-open');
          var h2 = body.offsetHeight;
          body.animate([{ height: '0px', opacity: 0 }, { height: h2 + 'px', opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' });
        }
      });
    });
  });

  /* ---------- 14. kopírování + toast ---------- */
  var toastEl = $('[data-toast]'), toastT;
  function toast(msg) {
    if (!toastEl) return;
    $('[data-toast-text]', toastEl).textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 2600);
  }
  function fallbackCopy(text) {
    var ta = d.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.top = '0';
    d.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = d.execCommand('copy'); } catch (e) { ok = false; }
    d.body.removeChild(ta);
    return ok;
  }
  safe(function () {
    $$('[data-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-copy');
        var done = function (ok) { toast(ok ? (b.getAttribute('data-copy-ok') || 'Zkopírováno') + ': ' + v : 'Zkopíruj si: ' + v); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(v).then(function () { done(true); }, function () { done(fallbackCopy(v)); });
        } else done(fallbackCopy(v));
      });
    });
  });

  /* ---------- 15. modal + formulář ---------- */
  var modal = $('[data-modal]'), lastFocus = null;
  function openModal(preview) {
    if (!modal) return;
    lastFocus = d.activeElement;
    var note = $('[data-modal-note]', modal);
    if (note) note.hidden = !preview;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    setTimeout(function () { var c = $('[data-modal-close]', modal); if (c) c.focus(); }, 60);
  }
  function closeModal() {
    if (!modal || !modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  safe(function () {
    if (!modal) return;
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    $$('[data-modal-close]', modal).forEach(function (b) { b.addEventListener('click', closeModal); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
    if (/[?&]odeslano=1/.test(location.search)) {
      openModal(false);
      if (history.replaceState) history.replaceState(null, '', location.pathname + '#kontakt');
    }
  });
  safe(function () {
    var form = $('[data-form]');
    if (!form) return;
    var ts = form.elements.ts;
    if (ts) ts.value = String(Date.now());
    var status = $('[data-form-status]', form), btn = $('button[type=submit]', form);
    var btnLabel = btn ? $('[data-btn-label]', btn) : null;
    var btnText = btnLabel ? btnLabel.textContent : 'Odeslat zprávu';
    var msg = function (k, def) { return form.getAttribute('data-msg-' + k) || def; };
    var rules = {
      jmeno: function (v) { return v.trim().length >= 2 || msg('jmeno', 'Napiš prosím své jméno.'); },
      email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || msg('email', 'Tenhle e-mail nevypadá správně.'); },
      zprava: function (v) { return v.trim().length >= 10 || msg('zprava', 'Napiš mi prosím pár slov o tom, co potřebuješ.'); }
    };
    function check(name) {
      var input = form.elements[name];
      var res = rules[name](input.value);
      var field = input.closest('.field');
      var err = $('.field__error', field);
      var bad = res !== true;
      field.classList.toggle('is-invalid', bad);
      input.setAttribute('aria-invalid', String(bad));
      if (err) err.textContent = bad ? res : '';
      return !bad;
    }
    Object.keys(rules).forEach(function (n) {
      var i = form.elements[n];
      i.addEventListener('blur', function () { if (i.value) check(n); });
      i.addEventListener('input', function () { if (i.closest('.field').classList.contains('is-invalid')) check(n); });
    });
    function setLoading(on) {
      if (!btn) return;
      btn.classList.toggle('is-loading', on);
      btn.disabled = on;
      if (btnLabel) btnLabel.textContent = on ? msg('sending', 'Odesílám…') : btnText;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (status) status.textContent = '';
      var ok = Object.keys(rules).map(check).indexOf(false) === -1;
      if (!ok) { var first = $('[aria-invalid="true"]', form); if (first) first.focus(); return; }
      setLoading(true);
      var done = function (preview) {
        form.reset();
        if (ts) ts.value = String(Date.now());
        setLoading(false);
        openModal(preview);
      };
      var fail = function () {
        setLoading(false);
        if (status) status.textContent = msg('fail', 'Zprávu se nepodařilo odeslat. Zkus to prosím znovu, nebo mi napiš přímo na vd@vojtechdvorak.cz.');
      };
      if (PREVIEW) { wait(900).then(function () { done(true); }); return; }
      fetch(form.getAttribute('action'), { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json', 'X-Requested-With': 'fetch' } })
        .then(function (res) { return res.json().then(function (j) { return res.ok && j && j.ok; }, function () { return false; }); })
        .then(function (sent) { if (sent) done(false); else fail(); }, fail);
    });
  });

  /* ---------- 16. rozteklý přechod do světlé sekce ---------- */
  safe(function () {
    var melt = $('[data-melt]');
    if (!melt || reduce) return;
    var g = geo(melt.parentElement), last = -1;
    scrollSubs.push(function (s) {
      var top = g.top - s.y;
      if (top > s.vh || top + g.h < 0) return;
      var v = Math.round((0.3 + clamp(1 - top / s.vh, 0, 1) * 0.95) * 200) / 200;
      if (v === last) return;
      last = v;
      melt.style.setProperty('--melt', v.toFixed(3));
    });
    layout();
  });

  /* ---------- 16b. videa v telefonech: hrají jen, když jsou vidět ---------- */
  safe(function () {
    var vids = $$('.phone__clip');
    if (!vids.length) return;
    function on(v) {
      if (!v.getAttribute('src')) { v.setAttribute('src', v.getAttribute('data-src')); }
      if (reduce) return;
      var pr = v.play();
      if (pr && pr.catch) pr.catch(function () { /* autoplay zakázané: zůstane náhled */ });
    }
    if (!('IntersectionObserver' in w)) { vids.forEach(on); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) on(e.target); else e.target.pause(); });
    }, { threshold: 0.2 });
    vids.forEach(function (v) { io.observe(v); });
    d.addEventListener('visibilitychange', function () { if (d.hidden) vids.forEach(function (v) { v.pause(); }); });
  });

  /* ---------- 17. patička ---------- */
  safe(function () {
    var word = $('[data-footer-word]');
    if (!word) return;
    var foot = word.closest('footer') || word;
    foot.addEventListener('pointermove', function (e) {
      var r = word.getBoundingClientRect();
      word.style.setProperty('--fx', (e.clientX - r.left).toFixed(0) + 'px');
      word.style.setProperty('--fy', (e.clientY - r.top).toFixed(0) + 'px');
    });
    $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
  });

  /* ---------- 18. čtení článku ---------- */
  safe(function () {
    var bar = $('[data-progress]'), art = $('[data-article]');
    if (!bar || !art) return;
    var g = geo(art);
    scrollSubs.push(function (s) {
      var top = g.top - s.y;
      var p = clamp((s.vh * 0.25 - top) / Math.max(1, g.h - s.vh * 0.5), 0, 1);
      bar.style.setProperty('--p', p.toFixed(4));
    });
    layout();
  });

  tick();
})();
