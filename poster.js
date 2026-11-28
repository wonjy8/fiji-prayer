// 상단 포스터: 사이트와 관리자 편집기가 같이 쓰는 그리기 코드
// 좌표 단위: 포스터 가로폭 = 100 (화면 폭이 달라도 비율이 그대로 유지됨)
(function () {
  var CREAM = '#f3e7a9', BLUE = '#3f97d6';

  var FONTS = {
    sans:    { label: '고딕',       css: 'Pretendard,-apple-system,"Apple SD Gothic Neo",sans-serif' },
    display: { label: '굵은 제목',  css: '"Black Han Sans",Pretendard,sans-serif' },
    hand:    { label: '손글씨',     css: '"Nanum Pen Script",cursive' },
    serif:   { label: '명조',       css: '"Nanum Myeongjo",serif' },
    eng:     { label: '영문 손글씨', css: 'Caveat,"Nanum Pen Script",cursive' },
  };
  var COLORS = [CREAM, BLUE, '#1f5f93', '#ece6d6', '#9a9384', '#1c1b19', '#ffffff', '#e8735a'];
  var BINDS = { 'verse.ref': '말씀 출처', 'verse.text': '말씀 구절', 'date': '기간', 'title': '제목' };

  function ensureFonts() {
    if (document.getElementById('poster-fonts')) return;
    var l = document.createElement('link');
    l.id = 'poster-fonts'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Nanum+Pen+Script&family=Nanum+Myeongjo:wght@400;800&family=Caveat:wght@500;700&display=swap';
    document.head.appendChild(l);
  }

  function get(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }

  function uid() { return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  function defaults() {
    var t = { type: 'text', font: 'sans', align: 'left', ls: 0, lh: 1.3, rot: 0, opacity: 1 };
    function T(o) { var r = {}; for (var k in t) r[k] = t[k]; for (var j in o) r[j] = o[j]; return r; }
    function I(o) { var r = { type: 'image', fit: 'contain', radius: 0, rot: 0, opacity: 1 }; for (var j in o) r[j] = o[j]; return r; }
    return {
      h: 199,
      els: [
        T({ id: 'ref', bind: 'verse.ref', text: '', x: 8.5, y: 7.4, w: 70, size: 3.75, weight: 900, color: CREAM, ls: 3 }),
        T({ id: 'verse', bind: 'verse.text', text: '', x: 8.5, y: 12.6, w: 66, size: 3.07, weight: 600, color: BLUE, lh: 1.5 }),
        I({ id: 'photo', src: 'photo:group', x: 8.5, y: 26.5, w: 83, h: 62.25, fit: 'cover', radius: 0.8 }),
        I({ id: 'art-top', src: 'url:images/art-top.svg', x: 5.9, y: 93.6, w: 88.3, h: 9.7 }),
        I({ id: 'art-main', src: 'url:images/art-main.svg', x: 5.9, y: 103.4, w: 88.3, h: 81.4 }),
        I({ id: 'art-pray', src: 'url:images/art-pray.svg', x: 13.65, y: 166.9, w: 81.4, h: 20.8 }),
        T({ id: 'date', bind: 'date', text: '', x: 8.5, y: 186.6, w: 45, size: 3.75, weight: 900, color: CREAM, ls: 2 }),
        T({ id: 'church', text: '서울영동교회 청년1부', x: 46.5, y: 186.6, w: 45, size: 3.75, weight: 900, color: CREAM, ls: 2, align: 'right' }),
      ],
    };
  }

  function resolveSrc(src, opts) {
    if (!src) return '';
    if (src.indexOf('photo:') === 0) return (opts.photos || {})[src.slice(6)] || '';
    if (src.indexOf('url:') === 0) return (opts.base || '') + src.slice(4);
    return src;
  }

  /* ---------- SVG 색 바꾸기 ---------- */
  var svgText = {}, svgWait = {}, recolored = {};
  var HEX = /#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z_-])/gi;
  function isSvg(url) { return /^data:image\/svg\+xml/i.test(url) || /\.svg(\?|#|$)/i.test(url); }
  function normHex(h) { h = h.toLowerCase(); return h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h; }
  function isRef(t, off) { var p = t.slice(Math.max(0, off - 6), off); return /url\(\s*$|href=["']?$/i.test(p); }
  function svgSync(url) {
    if (svgText[url] != null) return svgText[url];
    if (/^data:/i.test(url)) {
      try {
        var i = url.indexOf(','), d = url.slice(i + 1);
        svgText[url] = /;base64/i.test(url.slice(0, i)) ? decodeURIComponent(escape(atob(d))) : decodeURIComponent(d);
      } catch (e) { svgText[url] = ''; }
      return svgText[url];
    }
    return null;
  }
  function svgLoad(url) {
    var t = svgSync(url);
    if (t != null) return Promise.resolve(t);
    if (!svgWait[url]) svgWait[url] = fetch(url).then(function (r) { return r.text(); })
      .then(function (x) { return (svgText[url] = x); }, function () { return (svgText[url] = ''); });
    return svgWait[url];
  }
  // SVG 안에서 쓰인 색 목록 (#rrggbb, 나온 순서대로)
  function svgColors(url) {
    return svgLoad(url).then(function (t) {
      var seen = {}, out = [];
      t.replace(HEX, function (m, g, off) {
        if (isRef(t, off)) return m;
        var n = normHex(m); if (!seen[n]) { seen[n] = 1; out.push(n); }
        return m;
      });
      return out;
    });
  }
  function recolor(url, map) {
    var key = JSON.stringify(map), c = recolored[url] || (recolored[url] = {});
    if (c[key]) return c[key];
    var t = svgSync(url);
    var out = t.replace(HEX, function (m, g, off) { if (isRef(t, off)) return m; var n = normHex(m); return map[n] || m; });
    return (c[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out));
  }
  function hasColors(el) { if (!el.colors) return false; for (var k in el.colors) if (el.colors[k]) return true; return false; }

  function textOf(el, data) {
    if (el.bind) { var v = get(data || {}, el.bind); return v == null ? '' : String(v); }
    return el.text || '';
  }

  // 요소 하나의 스타일/내용을 node에 적용
  function paint(node, el, opts) {
    var s = node.style, u = 'cqw';
    node.className = 'pe pe-' + el.type;
    node.dataset.id = el.id;
    s.left = el.x + u; s.top = el.y + u; s.width = el.w + u;
    s.height = el.type === 'text' ? '' : (el.type === 'line' ? Math.max(el.sw || 0.5, 0.1) + u : el.h + u);
    s.transform = el.rot ? 'rotate(' + el.rot + 'deg)' : '';
    s.opacity = el.opacity == null ? 1 : el.opacity;
    s.background = ''; s.border = ''; s.borderRadius = '';

    if (el.type === 'text') {
      var txt = textOf(el, opts.data);
      node.textContent = txt || (opts.editing ? (el.bind ? '(' + BINDS[el.bind] + ' 비어있음)' : '텍스트') : '');
      node.classList.toggle('pe-empty', !txt);
      s.fontFamily = (FONTS[el.font] || FONTS.sans).css;
      s.fontSize = el.size + u;
      s.fontWeight = el.weight || 400;
      s.color = el.color || CREAM;
      s.textAlign = el.align || 'left';
      s.letterSpacing = (el.ls || 0) / 100 + 'em';
      s.lineHeight = el.lh || 1.3;
    } else if (el.type === 'image') {
      var url = resolveSrc(el.src, opts), img = node.querySelector('img'), waiting = false;
      s.borderRadius = (el.radius || 0) + u;
      if (url && hasColors(el) && isSvg(url)) {
        if (svgSync(url) == null) {
          waiting = true;
          svgLoad(url).then(function () { if (node.dataset.id === el.id) paint(node, el, opts); });
        } else url = recolor(url, el.colors);
      }
      if (url) {
        if (!img) { node.textContent = ''; img = document.createElement('img'); img.alt = ''; img.draggable = false; node.appendChild(img); }
        if (img.getAttribute('src') !== url) img.src = url;
        img.style.visibility = waiting ? 'hidden' : '';
        var c = el.crop, is = img.style;
        if (c && c.w > 0 && c.h > 0) {
          // 자르기: 원본에서 c(0~1 비율) 영역만 상자에 꽉 차게
          is.position = 'absolute'; is.objectFit = 'fill'; is.maxWidth = 'none';
          is.width = 100 / c.w + '%'; is.height = 100 / c.h + '%';
          is.left = -c.x / c.w * 100 + '%'; is.top = -c.y / c.h * 100 + '%';
        } else {
          is.position = ''; is.width = ''; is.height = ''; is.left = ''; is.top = ''; is.maxWidth = '';
          is.objectFit = el.fit || 'contain';
        }
      } else {
        if (img) img.remove();
        node.textContent = opts.editing ? (el.src === 'photo:group' ? '단체사진' : '이미지') : '';
        node.classList.add('pe-missing');
        if (!opts.editing) s.display = 'none';
      }
    } else if (el.type === 'rect' || el.type === 'ellipse') {
      s.background = el.fill || 'transparent';
      if (el.stroke && el.sw) s.border = el.sw + u + ' solid ' + el.stroke;
      s.borderRadius = el.type === 'ellipse' ? '50%' : (el.radius || 0) + u;
    } else if (el.type === 'line') {
      s.background = el.stroke || CREAM;
      s.borderRadius = (el.sw || 0.5) + u;
    }
  }

  function render(root, poster, opts) {
    opts = opts || {};
    ensureFonts();
    root.classList.add('poster');
    root.style.aspectRatio = '100 / ' + poster.h;
    var keep = {};
    root.querySelectorAll(':scope > .pe').forEach(function (n) { keep[n.dataset.id] = n; });
    poster.els.forEach(function (el) {
      var n = keep[el.id] || document.createElement('div');
      delete keep[el.id];
      n.style.display = '';
      paint(n, el, opts);
      root.appendChild(n); // 배열 순서 = 겹침 순서
    });
    for (var k in keep) keep[k].remove();
  }

  var css = '.poster{position:relative;width:100%;container-type:inline-size;overflow:hidden}' +
    '.poster .pe{position:absolute;transform-origin:center;white-space:pre-wrap;word-break:keep-all;box-sizing:border-box}' +
    '.poster .pe-image{overflow:hidden}' +
    '.poster .pe-image.pe-missing{overflow:hidden}' +
    '.poster .pe-image img{display:block;width:100%;height:100%;-webkit-user-drag:none;user-select:none}' +
    '.poster .pe-missing{display:flex;align-items:center;justify-content:center;background:#2d2b28;color:#9a9384;font-size:3.4cqw}' +
    '.poster .pe-empty{opacity:.45}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  window.Poster = { render: render, paint: paint, resolveSrc: resolveSrc, isSvg: isSvg, svgColors: svgColors, defaults: defaults, uid: uid, FONTS: FONTS, COLORS: COLORS, BINDS: BINDS };
})();
