// 상단 포스터 편집기 (관리자 페이지)
// ctx: { get, set, data, photos, setPhoto, changed, toast }
(function () {
  var LABEL = { text: '텍스트', image: '이미지', rect: '사각형', ellipse: '원', line: '선' };
  var MAX_LEN = 1450000; // DB 한 장 제한(1.5MB)보다 조금 작게

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function get(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }

  function loadImg(url) {
    return new Promise(function (res, rej) {
      var i = new Image();
      i.onload = function () { res(i); };
      i.onerror = function () { rej(new Error('img')); };
      i.src = url;
    });
  }
  function svgSize(t, i) {
    var m = t.match(/viewBox\s*=\s*["']\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i);
    if (m && +m[1] > 0 && +m[2] > 0) return [+m[1], +m[2]];
    return [i.naturalWidth || 300, i.naturalHeight || 300];
  }
  // SVG는 그대로, 투명 배경이 있을 수 있는 PNG/WebP/GIF는 PNG로, 나머지는 JPEG로 줄여서 저장
  function readImage(f) {
    var isSvg = /svg/i.test(f.type) || /\.svg$/i.test(f.name);
    if (isSvg) {
      return f.text().then(function (t) {
        if (!/<svg[\s>]/i.test(t)) throw new Error('img');
        var url = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(t)));
        if (url.length > MAX_LEN) throw new Error('too_big');
        return loadImg(url).then(function (i) { var d = svgSize(t, i); return { url: url, nw: d[0], nh: d[1] }; });
      });
    }
    var u = URL.createObjectURL(f);
    return loadImg(u).then(function (img) {
      URL.revokeObjectURL(u);
      var alpha = /png|webp|gif|avif|heic/i.test(f.type), side = 1600;
      for (var k = 0; k < 7; k++) {
        var s = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * s));
        c.height = Math.max(1, Math.round(img.naturalHeight * s));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var url = alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
        if (url.length < MAX_LEN) return { url: url, nw: c.width, nh: c.height };
        side *= 0.75;
      }
      throw new Error('too_big');
    }, function (e) { URL.revokeObjectURL(u); throw e; });
  }

  window.PosterEditor = function (root, ctx) {
    var P = null, sels = [], multi = false, hist = [], fut = [], histT = null, drag = null, fileMode = 'new';

    root.innerHTML =
      '<section class="sec pe-sec"><h2>상단 포스터</h2>' +
      '<p class="desc">요소를 눌러 선택하고 끌어서 옮겨요. 흰 점은 크기, 위쪽 둥근 점은 회전이에요. 빈 곳을 끌거나 Shift를 누른 채 누르면(휴대폰은 ‘여러 개 선택’) 여러 개를 함께 옮길 수 있어요.</p>' +
      '<div class="pe-tools">' +
        '<button data-add="text">＋ 텍스트</button><button data-add="image">＋ 이미지</button>' +
        '<button data-add="group">＋ 단체사진</button><button data-add="rect">＋ 사각형</button>' +
        '<button data-add="ellipse">＋ 원</button><button data-add="line">＋ 선</button>' +
        '<button data-multi class="pe-multi">☐ 여러 개 선택</button>' +
      '</div>' +
      '<div class="pe-stage"><div class="pe-canvas"></div>' +
        '<div class="pe-gx" hidden></div><div class="pe-gy" hidden></div>' +
        '<div class="pe-sels"></div><div class="pe-box" hidden></div>' +
      '</div>' +
      '<div class="pe-bar"><button data-op="undo" title="Ctrl/⌘+Z">↶ 되돌리기</button><button data-op="redo" title="Ctrl/⌘+Shift+Z">↷ 다시</button>' +
        '<label>포스터 길이<input type="range" min="60" max="320" step="1" data-ph></label>' +
        '<button data-op="reset">처음 디자인으로</button></div>' +
      '<div class="pe-props"></div></section>' +
      '<input type="file" accept="image/*,.svg" hidden>';

    function q(s) { return root.querySelector(s); }
    var canvas = q('.pe-canvas'), stage = q('.pe-stage'), selWrap = q('.pe-sels'), boxEl = q('.pe-box'), gx = q('.pe-gx'), gy = q('.pe-gy'),
      props = q('.pe-props'), fileIn = q('input[type=file]'), hIn = q('[data-ph]');

    function opts() { return { photos: ctx.photos(), data: ctx.data(), editing: true }; }
    function find(id) { return P.els.filter(function (e) { return e.id === id; })[0]; }
    function nodeOf(id) { return canvas.querySelector('.pe[data-id="' + CSS.escape(id) + '"]'); }
    function U() { return canvas.clientWidth / 100; }
    function hOf(el) { var n = nodeOf(el.id); return n ? n.offsetHeight / U() : (el.h || 0); }

    function draw() { Poster.render(canvas, P, opts()); hIn.value = P.h; updateSel(); }
    function repaint(el, o) { var n = nodeOf(el.id); if (n) Poster.paint(n, el, o || opts()); updateSel(); }

    // 기본 정보 칸이 없으므로, 연결된 텍스트는 지금 내용 그대로 직접 입력 텍스트로 바꿈
    function unbindAll() {
      P.els.forEach(function (el) {
        if (el.bind) { var v = get(ctx.data(), el.bind); el.text = v == null ? '' : String(v); delete el.bind; }
      });
    }
    function selEls() { return sels.map(find).filter(Boolean); }
    function cur() { return sels.length === 1 ? find(sels[0]) || null : null; }

    function updateSel() {
      var els = selEls(), u = U(), h = '';
      els.forEach(function (el) {
        var n = nodeOf(el.id); if (!n) return;
        var hs = '';
        if (els.length === 1) {
          hs = ({ text: 'e se', image: el.crop ? 'se' : 'e s se', rect: 'e s se', ellipse: 'e s se', line: 'e' }[el.type] + ' r')
            .split(' ').map(function (k) { return '<i data-h="' + k + '"></i>'; }).join('');
        }
        h += '<div class="pe-sel" style="left:' + el.x * u + 'px;top:' + el.y * u + 'px;width:' + n.offsetWidth + 'px;height:' +
          n.offsetHeight + 'px;' + (el.rot ? 'transform:rotate(' + el.rot + 'deg)' : '') + '">' + hs + '</div>';
      });
      selWrap.innerHTML = h;
    }

    // ids: 아이디 하나, 배열, 또는 null
    function select(ids) {
      sels = ids == null ? [] : [].concat(ids);
      updateSel(); renderProps();
    }

    /* ---------- 되돌리기 ---------- */
    // 기록 한 칸 = 포스터 + (관리자 화면이 넘겨주는) 단체사진 상태
    function snapshot() { return JSON.stringify({ p: P, x: ctx.snapExtra ? ctx.snapExtra() : null }); }
    function pushHist() {
      var s = snapshot();
      if (hist[hist.length - 1] !== s) { hist.push(s); fut = []; if (hist.length > 100) hist.shift(); }
    }
    function changed() { ctx.changed(); clearTimeout(histT); histT = setTimeout(pushHist, 300); }
    function applySnap(s) {
      var o = JSON.parse(s);
      P = o.p; ctx.set(P);
      if (ctx.restoreExtra) ctx.restoreExtra(o.x);
      sels = sels.filter(find);
      draw(); renderProps(); ctx.changed();
    }
    function undo() {
      clearTimeout(histT); pushHist();
      if (hist.length < 2) { ctx.toast('더 되돌릴 게 없어요'); return; }
      fut.push(hist.pop()); applySnap(hist[hist.length - 1]);
    }
    function redo() {
      clearTimeout(histT); pushHist();
      if (!fut.length) { ctx.toast('다시 할 게 없어요'); return; }
      var s = fut.pop(); hist.push(s); applySnap(s);
    }

    /* ---------- 끌기 / 크기 ---------- */
    function best(vals, lines, thr) {
      var r = null;
      vals.forEach(function (v) {
        lines.forEach(function (l) {
          var d = l - v;
          if (Math.abs(d) < thr && (!r || Math.abs(d) < Math.abs(r.d))) r = { d: d, line: l };
        });
      });
      return r;
    }
    function bbox(els) {
      var L = 1e9, T = 1e9, R = -1e9, B = -1e9;
      els.forEach(function (el) { var h = hOf(el); L = Math.min(L, el.x); T = Math.min(T, el.y); R = Math.max(R, el.x + el.w); B = Math.max(B, el.y + h); });
      return { x: L, y: T, w: R - L, h: B - T };
    }
    // 움직이는 묶음(els)의 테두리를 다른 요소/가운데 선에 맞춤
    function snap(els) {
      var u = U(), thr = 6 / u, b = bbox(els), xs = [50], ys = [P.h / 2], ids = els.map(function (e) { return e.id; });
      if (els.length === 1 && els[0].rot) { gx.hidden = gy.hidden = true; return; }
      P.els.forEach(function (o) {
        if (ids.indexOf(o.id) > -1) return;
        var n = nodeOf(o.id); if (!n || n.style.display === 'none') return;
        var oh = n.offsetHeight / u;
        xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + oh / 2, o.y + oh);
      });
      var bx = best([b.x, b.x + b.w / 2, b.x + b.w], xs, thr), by = best([b.y, b.y + b.h / 2, b.y + b.h], ys, thr);
      els.forEach(function (el) {
        if (bx) el.x = r2(el.x + bx.d);
        if (by) el.y = r2(el.y + by.d);
      });
      if (bx) gx.style.left = bx.line * u + 'px';
      if (by) gy.style.top = by.line * u + 'px';
      gx.hidden = !bx; gy.hidden = !by;
    }

    stage.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var h = e.target.closest('.pe-sel i'), n = e.target.closest('.pe-canvas .pe'),
        adding = multi || e.shiftKey || e.metaKey || e.ctrlKey, base = { sx: e.clientX, sy: e.clientY, opts: opts() };
      if (h) {
        var el = cur(); if (!el) return;
        drag = Object.assign(base, { mode: h.dataset.h, el: el, o: JSON.parse(JSON.stringify(el)) });
        if (h.dataset.h === 'r') {
          var r = nodeOf(el.id).getBoundingClientRect();
          drag.cx = r.left + r.width / 2; drag.cy = r.top + r.height / 2;
          drag.a0 = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
        }
      } else if (n) {
        var id = n.dataset.id, has = sels.indexOf(id) > -1;
        if (adding && has) { select(sels.filter(function (x) { return x !== id; })); return; }
        if (adding) select(sels.concat(id)); else if (!has) select(id);
        drag = Object.assign(base, { mode: 'move', items: selEls().map(function (el) { return { el: el, x: el.x, y: el.y }; }) });
      } else {
        if (e.pointerType === 'touch' && !multi) { select(null); return; }
        drag = Object.assign(base, { mode: 'box', keep: adding ? sels.slice() : [] });
      }
      e.preventDefault();
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    });
    stage.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var u = U(), dx = (e.clientX - drag.sx) / u, dy = (e.clientY - drag.sy) / u, el = drag.el, o = drag.o, k;
      if (!drag.moved && Math.abs(dx) * u < 3 && Math.abs(dy) * u < 3) return;
      drag.moved = true;
      if (drag.mode === 'box') {
        var cr = canvas.getBoundingClientRect();
        var x1 = (Math.min(drag.sx, e.clientX) - cr.left) / u, y1 = (Math.min(drag.sy, e.clientY) - cr.top) / u;
        var x2 = (Math.max(drag.sx, e.clientX) - cr.left) / u, y2 = (Math.max(drag.sy, e.clientY) - cr.top) / u;
        boxEl.hidden = false;
        boxEl.style.cssText = 'left:' + x1 * u + 'px;top:' + y1 * u + 'px;width:' + (x2 - x1) * u + 'px;height:' + (y2 - y1) * u + 'px';
        var hit = P.els.filter(function (el2) {
          var n2 = nodeOf(el2.id); if (!n2 || n2.style.display === 'none') return false;
          var h2 = hOf(el2);
          return el2.x < x2 && el2.x + el2.w > x1 && el2.y < y2 && el2.y + h2 > y1;
        }).map(function (el2) { return el2.id; });
        sels = drag.keep.concat(hit.filter(function (id) { return drag.keep.indexOf(id) < 0; }));
        updateSel();
        return;
      }
      if (drag.mode === 'move') {
        drag.items.forEach(function (it) { it.el.x = r1(it.x + dx); it.el.y = r1(it.y + dy); });
        var els = drag.items.map(function (it) { return it.el; });
        snap(els);
        els.forEach(function (el2) { var n2 = nodeOf(el2.id); if (n2) Poster.paint(n2, el2, drag.opts); });
        updateSel();
        return;
      }
      if (drag.mode === 'r') {
        var a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
        var deg = o.rot + (a - drag.a0) * 180 / Math.PI;
        deg = ((deg + 180) % 360 + 360) % 360 - 180;
        var near = Math.round(deg / 15) * 15;
        if (e.shiftKey || Math.abs(deg - near) < 3) deg = near; // 15°마다 살짝 붙음
        el.rot = Math.round(deg);
      }
      else if (drag.mode === 'e') el.w = Math.max(2, r1(o.w + dx));
      else if (drag.mode === 's') el.h = Math.max(1, r1(o.h + dy));
      else if (drag.mode === 'se') {
        if (el.type === 'text') { k = Math.max(0.1, (o.w + dx) / o.w); el.w = r1(o.w * k); el.size = r2(o.size * k); }
        else if (el.type === 'image') { k = Math.max(0.05, (o.w + dx) / o.w); el.w = r1(o.w * k); el.h = r1(o.h * k); }
        else { el.w = Math.max(1, r1(o.w + dx)); el.h = Math.max(1, r1(o.h + dy)); }
      }
      repaint(el, drag.opts);
    });
    function endDrag() {
      if (!drag) return;
      var d = drag; drag = null; gx.hidden = gy.hidden = true; boxEl.hidden = true;
      if (d.mode === 'box') { if (!d.moved) sels = d.keep; select(sels); return; }
      if (d.moved) { changed(); renderProps(); }
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('dblclick', function (e) {
      var n = e.target.closest('.pe-canvas .pe'); if (!n) return;
      var el = find(n.dataset.id);
      if (el && el.type === 'text') { var t = props.querySelector('textarea'); if (t) { t.focus(); t.select(); } }
      if (el && el.type === 'image') openCrop(el);
    });
    if (window.ResizeObserver) new ResizeObserver(updateSel).observe(canvas);

    /* ---------- 요소 추가 ---------- */
    function viewY(hh) {
      var r = canvas.getBoundingClientRect(), u = U();
      var top = Math.max(0, -r.top), bot = Math.min(r.height, innerHeight - r.top);
      var mid = bot > top ? (top + bot) / 2 / u : P.h / 2;
      return r1(clamp(mid - hh / 2, 0, Math.max(0, P.h - hh)));
    }
    function add(el) {
      el.id = Poster.uid(); el.rot = 0; el.opacity = 1;
      P.els.push(el); draw(); select(el.id); changed();
    }
    q('.pe-tools').addEventListener('click', function (e) {
      var mb = e.target.closest('[data-multi]');
      if (mb) { multi = !multi; mb.classList.toggle('on', multi); mb.textContent = (multi ? '☑' : '☐') + ' 여러 개 선택'; return; }
      var b = e.target.closest('[data-add]'); if (!b) return;
      var t = b.dataset.add, C = Poster.COLORS;
      if (t === 'text') {
        add({ type: 'text', text: '텍스트를 입력하세요', x: 10, y: viewY(6), w: 80, size: 5, weight: 800, color: C[0], font: 'sans', align: 'left', ls: 0, lh: 1.3 });
        var ta = props.querySelector('textarea'); if (ta) { ta.focus(); ta.select(); }
      }
      else if (t === 'image') { fileMode = 'new'; fileIn.click(); }
      else if (t === 'group') add({ type: 'image', src: 'photo:group', x: 8.5, y: viewY(62.25), w: 83, h: 62.25, fit: 'cover', radius: 0 });
      else if (t === 'rect') add({ type: 'rect', x: 30, y: viewY(25), w: 40, h: 25, fill: C[1], stroke: '', sw: 0, radius: 0 });
      else if (t === 'ellipse') add({ type: 'ellipse', x: 35, y: viewY(30), w: 30, h: 30, fill: C[0], stroke: '', sw: 0 });
      else if (t === 'line') add({ type: 'line', x: 10, y: viewY(1), w: 80, sw: 0.4, stroke: C[0] });
    });

    fileIn.addEventListener('change', function () {
      var f = this.files[0]; this.value = '';
      if (!f) return;
      readImage(f).then(function (r) {
        var pid = 'el:' + Poster.uid(), el = fileMode === 'replace' && cur();
        ctx.setPhoto(pid, r.url);
        if (el && el.type === 'image') {
          el.src = 'photo:' + pid; el.nw = r.nw; el.nh = r.nh; delete el.crop;
          el.h = r1(el.w * r.nh / r.nw); el.fit = 'contain';
          draw(); renderProps(); changed();
        } else placeImage(pid, r);
      }).catch(imgErr);
    });
    function imgErr(e) { ctx.toast(e.message === 'too_big' ? '이미지가 너무 커요. 더 작은 파일로 해주세요' : '이미지를 읽지 못했어요'); }
    // 새 이미지 요소 추가. cx, cy가 있으면 그 점을 가운데로
    function placeImage(pid, r, cx, cy) {
      var w = 60, h = w * r.nh / r.nw;
      if (h > 90) { w = w * 90 / h; h = 90; }
      var x = cx == null ? (100 - w) / 2 : cx - w / 2, y = cy == null ? viewY(h) : cy - h / 2;
      add({ type: 'image', src: 'photo:' + pid, x: r1(x), y: r1(y), w: r1(w), h: r1(h), fit: 'contain', radius: 0, nw: r.nw, nh: r.nh });
    }

    /* ---------- 파일 끌어다 놓기 ---------- */
    function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') > -1; }
    function isImg(f) { return /^image\//.test(f.type) || /\.svg$/i.test(f.name); }
    stage.addEventListener('dragover', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; stage.classList.add('pe-drop');
    });
    stage.addEventListener('dragleave', function (e) { if (!stage.contains(e.relatedTarget)) stage.classList.remove('pe-drop'); });
    stage.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault(); stage.classList.remove('pe-drop');
      var files = Array.prototype.filter.call(e.dataTransfer.files, isImg);
      if (!files.length) { ctx.toast('이미지 파일만 넣을 수 있어요'); return; }
      var cr = canvas.getBoundingClientRect(), u = U(), px = (e.clientX - cr.left) / u, py = (e.clientY - cr.top) / u;
      files.forEach(function (f, i) {
        readImage(f).then(function (r) {
          var pid = 'el:' + Poster.uid(); ctx.setPhoto(pid, r.url);
          placeImage(pid, r, px + i * 4, py + i * 4);
        }).catch(imgErr);
      });
    });

    /* ---------- 자르기 ---------- */
    function openCrop(el) {
      var url = el.type === 'image' && nodeOf(el.id) && (nodeOf(el.id).querySelector('img') || {}).src;
      if (!url) { ctx.toast('먼저 이미지를 넣어주세요'); return; }
      var m = document.createElement('div');
      m.className = 'pe-crop';
      m.innerHTML = '<div class="pc-box"><div class="pc-title">이미지 자르기</div>' +
        '<div class="pc-wrap"><img alt=""><div class="pc-rect"><i data-c="nw"></i><i data-c="ne"></i><i data-c="sw"></i><i data-c="se"></i></div></div>' +
        '<div class="pc-ratios"><button data-r="0" class="on">자유</button><button data-r="1">1:1</button>' +
        '<button data-r="1.3333">4:3</button><button data-r="0.75">3:4</button><button data-r="1.7778">16:9</button></div>' +
        '<div class="pc-btns"><button data-a="cancel">취소</button><button data-a="full">자르기 없음</button><button data-a="ok" class="pri">적용</button></div></div>';
      document.body.appendChild(m);
      var img = m.querySelector('img'), wrap = m.querySelector('.pc-wrap'), rect = m.querySelector('.pc-rect');
      var c = el.crop ? { x: el.crop.x, y: el.crop.y, w: el.crop.w, h: el.crop.h } : { x: 0, y: 0, w: 1, h: 1 }, ratio = 0, d = null;
      function show() {
        rect.style.left = c.x * 100 + '%'; rect.style.top = c.y * 100 + '%';
        rect.style.width = c.w * 100 + '%'; rect.style.height = c.h * 100 + '%';
      }
      function aspect() { return wrap.clientWidth / wrap.clientHeight; } // 원본 가로/세로 비
      function setRatio(r) {
        ratio = r;
        m.querySelectorAll('[data-r]').forEach(function (b) { b.classList.toggle('on', +b.dataset.r === r); });
        if (!r) return;
        var w = 1, h = aspect() / r;
        if (h > 1) { h = 1; w = r / aspect(); }
        c = { x: (1 - w) / 2, y: (1 - h) / 2, w: w, h: h }; show();
      }
      img.onload = show;
      img.src = url;
      wrap.addEventListener('pointerdown', function (e) {
        var cn = e.target.closest('[data-c]');
        if (!cn && !e.target.closest('.pc-rect')) return;
        d = { mode: cn ? cn.dataset.c : 'move', sx: e.clientX, sy: e.clientY, o: { x: c.x, y: c.y, w: c.w, h: c.h } };
        try { wrap.setPointerCapture(e.pointerId); } catch (err) {} e.preventDefault();
      });
      wrap.addEventListener('pointermove', function (e) {
        if (!d) return;
        var dx = (e.clientX - d.sx) / wrap.clientWidth, dy = (e.clientY - d.sy) / wrap.clientHeight, o = d.o, M = 0.03;
        if (d.mode === 'move') { c.x = clamp(o.x + dx, 0, 1 - o.w); c.y = clamp(o.y + dy, 0, 1 - o.h); show(); return; }
        var L = o.x, T = o.y, R = o.x + o.w, B = o.y + o.h, v = d.mode[0], hz = d.mode[1];
        if (hz === 'w') L = clamp(L + dx, 0, R - M); else R = clamp(R + dx, L + M, 1);
        if (v === 'n') T = clamp(T + dy, 0, B - M); else B = clamp(B + dy, T + M, 1);
        if (ratio) {
          var w = R - L, h = w * aspect() / ratio;
          var room = v === 'n' ? B : 1 - T;
          if (h > room) { h = room; w = h * ratio / aspect(); if (hz === 'w') L = R - w; else R = L + w; }
          if (v === 'n') T = B - h; else B = T + h;
        }
        c = { x: L, y: T, w: R - L, h: B - T }; show();
      });
      wrap.addEventListener('pointerup', function () { d = null; });
      m.addEventListener('click', function (e) {
        var r = e.target.closest('[data-r]'); if (r) { setRatio(+r.dataset.r); return; }
        var a = e.target.closest('[data-a]'); if (!a) return;
        if (a.dataset.a === 'full') { c = { x: 0, y: 0, w: 1, h: 1 }; setRatio(0); show(); return; }
        if (a.dataset.a === 'ok') {
          var full = c.x < 0.002 && c.y < 0.002 && c.w > 0.996 && c.h > 0.996;
          var asp = aspect();
          if (full) { delete el.crop; el.h = r1(el.w / asp); el.fit = 'contain'; }
          else {
            el.crop = { x: +c.x.toFixed(4), y: +c.y.toFixed(4), w: +c.w.toFixed(4), h: +c.h.toFixed(4) };
            el.h = r1(el.w * c.h / (c.w * asp));
          }
          draw(); renderProps(); changed();
        }
        m.remove();
      });
    }

    /* ---------- 속성 패널 ---------- */
    function renderProps() {
      var el = cur();
      if (sels.length > 1) { renderMulti(); return; }
      if (!el) { props.innerHTML = '<p class="pe-hint">요소를 눌러 선택하면 여기서 편집할 수 있어요. 키보드: 방향키 이동, Delete 삭제, ⌘/Ctrl+Z 되돌리기, ⌘/Ctrl+D 복제, ⌘/Ctrl+A 전체 선택</p>'; return; }
      function row(label, inner) { return '<div class="pp-row"><span>' + label + '</span><div class="pp-c">' + inner + '</div></div>'; }
      function range(label, k, min, max, step) {
        var v = el[k] == null ? 0 : el[k];
        return '<label class="pp-row"><span>' + label + '</span><input type="range" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '"><output>' + r2(v) + '</output></label>';
      }
      function seg(k, list) {
        return '<div class="seg">' + list.map(function (o) {
          return '<button data-k="' + k + '" data-v="' + o[0] + '"' + (String(el[k]) === String(o[0]) ? ' class="on"' : '') + '>' + o[1] + '</button>';
        }).join('') + '</div>';
      }
      function select(k, list) {
        return '<select class="in" data-k="' + k + '">' + list.map(function (o) {
          return '<option value="' + o[0] + '"' + (String(el[k]) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>';
      }
      function colors(k, none) {
        var cur = el[k] || '';
        return (none ? '<button class="sw none' + (!cur ? ' on' : '') + '" data-k="' + k + '" data-v="" title="없음"></button>' : '') +
          Poster.COLORS.map(function (c) {
            return '<button class="sw' + (cur.toLowerCase() === c ? ' on' : '') + '" style="background:' + c + '" data-k="' + k + '" data-v="' + c + '"></button>';
          }).join('') +
          '<input type="color" data-k="' + k + '" value="' + (/^#[0-9a-f]{6}$/i.test(cur) ? cur : '#ffffff') + '" title="다른 색">';
      }
      function num(k, label) {
        return '<label class="pp-num"><span>' + label + '</span><input type="number" step="0.1" data-k="' + k + '" value="' + r1(el[k] || 0) + '"></label>';
      }
      function op(o, label, cls) { return '<button data-op="' + o + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + label + '</button>'; }

      var h = '<div class="pp-head"><b>' + LABEL[el.type] + '</b><span class="pp-ops">' +
        op('front', '맨 앞') + op('fwd', '앞으로') + op('back', '뒤로') + op('bottom', '맨 뒤') + op('dup', '복제') + op('del', '삭제', 'danger') + '</span></div>';

      if (el.type === 'text') {
        if (el.bind) h += '<div class="pp-note">기본 정보의 <b>' + Poster.BINDS[el.bind] + '</b> 내용이 그대로 표시돼요.' + op('unbind', '직접 입력으로 바꾸기') + '</div>';
        else h += row('내용', '<textarea class="in" rows="2" data-k="text">' + esc(el.text) + '</textarea>');
        var F = Poster.FONTS;
        h += row('글꼴', select('font', Object.keys(F).map(function (k) { return [k, F[k].label]; })) +
          select('weight', [[300, '얇게'], [400, '보통'], [600, '약간 굵게'], [800, '굵게'], [900, '아주 굵게']]));
        h += range('크기', 'size', 1, 24, 0.05);
        h += row('색', colors('color', false));
        h += row('정렬', seg('align', [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']]));
        h += range('자간', 'ls', -10, 60, 1) + range('줄 간격', 'lh', 0.8, 2.5, 0.05);
      }
      if (el.type === 'image') {
        h += row('이미지', '<button class="pp-btn" data-op="replace">이미지 바꾸기</button><button class="pp-btn" data-op="crop">✂ 자르기</button>' +
          (el.crop ? '<button class="pp-btn" data-op="uncrop">자르기 취소</button>' : ''));
        if (!el.crop) h += row('맞춤', seg('fit', [['contain', '전체 보이기'], ['cover', '꽉 채우기']]));
        var su = Poster.resolveSrc(el.src, opts());
        if (su && Poster.isSvg(su)) h += '<div class="pp-row pp-svg"><span>SVG 색</span><div class="pp-c" data-svgc><span class="pe-hint">색을 읽는 중…</span></div></div>';
        h += range('모서리', 'radius', 0, 50, 0.1);
      }
      if (el.type === 'rect' || el.type === 'ellipse') {
        h += row('채우기', colors('fill', true)) + row('테두리', colors('stroke', true)) + range('테두리 두께', 'sw', 0, 5, 0.05);
        if (el.type === 'rect') h += range('모서리', 'radius', 0, 50, 0.1);
      }
      if (el.type === 'line') h += row('색', colors('stroke', false)) + range('두께', 'sw', 0.1, 5, 0.05);
      h += range('회전', 'rot', -180, 180, 1) +
        row('', '<button class="pp-btn" data-op="rotl">↺ 90°</button><button class="pp-btn" data-op="rotr">↻ 90°</button><button class="pp-btn" data-op="rot0">0°</button>') +
        range('투명도', 'opacity', 0, 1, 0.01);
      h += row('위치', '<div class="pp-nums">' + num('x', 'X') + num('y', 'Y') + num('w', '너비') +
        (el.type === 'text' || el.type === 'line' ? '' : num('h', '높이')) + '</div>');
      props.innerHTML = h;
      var ta = props.querySelector('textarea'); if (ta) grow(ta);
      var sc = props.querySelector('[data-svgc]');
      if (sc) Poster.svgColors(su).then(function (list) {
        if (!sc.isConnected) return;
        if (!list.length) { sc.innerHTML = '<span class="pe-hint">이 SVG에서는 바꿀 수 있는 색을 찾지 못했어요</span>'; return; }
        var map = el.colors || {};
        sc.innerHTML = list.map(function (c) {
          var v = map[c] || c;
          return '<label class="svc' + (map[c] ? ' changed' : '') + '" title="원래 색 ' + c + '"><i style="background:' + c + '"></i>→' +
            '<input type="color" data-svc="' + c + '" value="' + v + '"></label>';
        }).join('') + (Object.keys(map).length ? '<button class="pp-btn" data-op="svgreset">원래 색으로</button>' : '');
      });
    }

    // 여러 개 선택했을 때
    function renderMulti() {
      function op(o, label, cls) { return '<button data-op="' + o + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + label + '</button>'; }
      props.innerHTML = '<div class="pp-head"><b>' + sels.length + '개 선택됨</b><span class="pp-ops">' +
        op('front', '맨 앞') + op('bottom', '맨 뒤') + op('dup', '복제') + op('del', '삭제', 'danger') + '</span></div>' +
        '<div class="pp-row"><span>맞추기</span><div class="pp-c pp-align">' +
          op('al-l', '왼쪽') + op('al-c', '가운데') + op('al-r', '오른쪽') + op('al-t', '위') + op('al-m', '중간') + op('al-b', '아래') + '</div></div>' +
        (sels.length > 2 ? '<div class="pp-row"><span>간격</span><div class="pp-c pp-align">' + op('ds-x', '가로 간격 같게') + op('ds-y', '세로 간격 같게') + '</div></div>' : '') +
        '<p class="pe-hint" style="margin-top:10px">함께 끌어서 옮기거나 방향키로 움직일 수 있어요. 하나만 고치려면 빈 곳을 누른 뒤 다시 선택하세요.</p>';
    }
    function multiOp(o) {
      var els = selEls(), b = bbox(els), a = P.els;
      if (o === 'front' || o === 'bottom') {
        var keep = a.filter(function (x) { return els.indexOf(x) < 0; });
        P.els = o === 'front' ? keep.concat(els) : els.concat(keep); a.length = 0; P.els.forEach(function (x) { a.push(x); }); P.els = a;
      }
      else if (o === 'dup') {
        var ids = els.map(function (el) {
          var c = JSON.parse(JSON.stringify(el)); delete c.bind;
          if (el.bind) c.text = get(ctx.data(), el.bind) || '';
          c.id = Poster.uid(); c.x = r1(c.x + 3); c.y = r1(c.y + 3); a.push(c); return c.id;
        });
        sels = ids;
      }
      else if (o === 'del') { P.els = a.filter(function (x) { return els.indexOf(x) < 0; }); a.length = 0; P.els.forEach(function (x) { a.push(x); }); P.els = a; sels = []; }
      else if (o.indexOf('al-') === 0) els.forEach(function (el) {
        var h = hOf(el);
        if (o === 'al-l') el.x = b.x; if (o === 'al-c') el.x = r2(b.x + b.w / 2 - el.w / 2); if (o === 'al-r') el.x = r2(b.x + b.w - el.w);
        if (o === 'al-t') el.y = b.y; if (o === 'al-m') el.y = r2(b.y + b.h / 2 - h / 2); if (o === 'al-b') el.y = r2(b.y + b.h - h);
      });
      else if (o === 'ds-x' || o === 'ds-y') {
        var X = o === 'ds-x', s = els.slice().sort(function (p, q2) { return X ? p.x - q2.x : p.y - q2.y; });
        var size = s.reduce(function (t, el) { return t + (X ? el.w : hOf(el)); }, 0);
        var gap = ((X ? b.w : b.h) - size) / (s.length - 1), pos = X ? b.x : b.y;
        s.forEach(function (el) { if (X) el.x = r2(pos); else el.y = r2(pos); pos += (X ? el.w : hOf(el)) + gap; });
      }
      else return;
      draw(); renderProps(); changed();
    }
    function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }

    props.addEventListener('input', function (e) {
      var t = e.target, k = t.dataset.k, el = cur();
      if (el && t.dataset.svc) {
        el.colors = el.colors || {};
        if (t.value.toLowerCase() === t.dataset.svc) delete el.colors[t.dataset.svc]; else el.colors[t.dataset.svc] = t.value.toLowerCase();
        if (!Object.keys(el.colors).length) delete el.colors;
        t.parentNode.classList.toggle('changed', !!(el.colors && el.colors[t.dataset.svc]));
        repaint(el); changed(); return;
      }
      if (!k || !el) return;
      var v = t.value;
      if (t.type === 'range' || t.type === 'number' || k === 'weight') { v = parseFloat(v); if (isNaN(v)) return; }
      el[k] = v;
      if (t.type === 'range' && t.nextElementSibling) t.nextElementSibling.textContent = r2(v);
      if (t.tagName === 'TEXTAREA') grow(t);
      if (t.type === 'color') props.querySelectorAll('.sw[data-k="' + k + '"]').forEach(function (s) { s.classList.remove('on'); });
      if (k === 'stroke' && v && !el.sw && el.type !== 'line') el.sw = 0.4;
      repaint(el); changed();
    });
    props.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (sels.length > 1) { if (b.dataset.op) multiOp(b.dataset.op); return; }
      var el = cur(); if (!el) return;
      if (b.dataset.k) {
        el[b.dataset.k] = b.dataset.v;
        if (b.dataset.k === 'stroke' && b.dataset.v && !el.sw && el.type !== 'line') el.sw = 0.4;
        repaint(el); renderProps(); changed(); return;
      }
      var o = b.dataset.op, i = P.els.indexOf(el), a = P.els;
      if (o === 'front') { a.splice(i, 1); a.push(el); }
      else if (o === 'bottom') { a.splice(i, 1); a.unshift(el); }
      else if (o === 'fwd' && i < a.length - 1) { a[i] = a[i + 1]; a[i + 1] = el; }
      else if (o === 'back' && i > 0) { a[i] = a[i - 1]; a[i - 1] = el; }
      else if (o === 'dup') {
        var c = JSON.parse(JSON.stringify(el)); delete c.bind;
        if (el.bind) c.text = get(ctx.data(), el.bind) || '';
        c.x = r1(c.x + 3); c.y = r1(c.y + 3); add(c); return;
      }
      else if (o === 'del') { a.splice(i, 1); sels = []; }
      else if (o === 'rotl' || o === 'rotr') { var nr = (el.rot || 0) + (o === 'rotl' ? -90 : 90); el.rot = ((nr + 180) % 360 + 360) % 360 - 180; }
      else if (o === 'rot0') el.rot = 0;
      else if (o === 'svgreset') delete el.colors;
      else if (o === 'unbind') { el.text = get(ctx.data(), el.bind) || ''; delete el.bind; }
      else if (o === 'replace') { fileMode = 'replace'; fileIn.click(); return; }
      else if (o === 'crop') { openCrop(el); return; }
      else if (o === 'uncrop') {
        var asp = (el.w / el.h) * (el.crop.h / el.crop.w); // 원본 가로/세로 비
        delete el.crop; el.h = r1(el.w / asp); el.fit = 'contain';
      }
      else return;
      draw(); renderProps(); changed();
    });

    q('.pe-bar').addEventListener('click', function (e) {
      var o = (e.target.closest('[data-op]') || {}).dataset; if (!o) return;
      if (o.op === 'undo') undo();
      if (o.op === 'redo') redo();
      if (o.op === 'reset' && confirm('포스터를 처음 디자인으로 되돌릴까요? 저장하기 전에는 ‘되돌리기’로 다시 살릴 수 있어요.')) {
        P = Poster.defaults(); ctx.set(P); unbindAll(); sels = []; draw(); renderProps(); changed();
      }
    });
    hIn.addEventListener('input', function () { P.h = +hIn.value; draw(); changed(); });

    document.addEventListener('keydown', function (e) {
      if (!P || root.closest('[hidden]') || document.querySelector('.pe-crop')) return;
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      var mod = e.metaKey || e.ctrlKey;
      // e.code를 써야 한글 입력 상태(ㅋ)에서도 단축키가 됨
      if (mod && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.code === 'KeyY') { e.preventDefault(); redo(); return; }
      if (mod && e.code === 'KeyA') { e.preventDefault(); select(P.els.map(function (x) { return x.id; })); return; }
      var els = selEls(); if (!els.length) return;
      var st = e.shiftKey ? 2 : 0.5, mx = 0, my = 0;
      if (e.key === 'ArrowLeft') mx = -st;
      else if (e.key === 'ArrowRight') mx = st;
      else if (e.key === 'ArrowUp') my = -st;
      else if (e.key === 'ArrowDown') my = st;
      else if (e.key === 'Delete' || e.key === 'Backspace') {
        P.els = P.els.filter(function (x) { return els.indexOf(x) < 0; }); ctx.set(P);
        sels = []; draw(); renderProps(); changed(); e.preventDefault(); return;
      }
      else if (e.key === 'Escape') { select(null); return; }
      else if (mod && e.code === 'KeyD') { e.preventDefault(); var db = props.querySelector('[data-op="dup"]'); if (db) db.click(); return; }
      else return;
      e.preventDefault();
      els.forEach(function (el) { el.x = r1(el.x + mx); el.y = r1(el.y + my); repaint(el); });
      changed();
    });

    return {
      load: function (p) { P = p; unbindAll(); hist = [snapshot()]; fut = []; sels = []; draw(); renderProps(); },
      record: function () { changed(); },
      refresh: function () { if (P) draw(); },
    };
  };
  window.PosterEditor.readImage = readImage;
})();
