// Supabase 연결 정보 (공개용 publishable 키라 노출되어도 괜찮습니다.
// 쓰기는 관리자 비밀번호가 있어야만 가능합니다.)
window.SB = {
  url: "https://euriqniyfqfwuxubufrh.supabase.co",
  key: "sb_publishable_uHewIT5T4w0J9VChWCYY9g_0GFvqRfd",
};

// 기도제목 구글 시트 ('링크가 있는 모든 사용자: 보기'로 공유되어 있어야 함)
window.SHEET = {
  id: "1dsAFMeyFM9exv12LMl0Z4WlUTrVVe5KVqi-1FC7sj2A",
  url: "https://docs.google.com/spreadsheets/d/1dsAFMeyFM9exv12LMl0Z4WlUTrVVe5KVqi-1FC7sj2A/edit",
};

// 멤버 DB 시트: 이름 | 링크 | 사진  (사진 칸에 구글 드라이브 공유 링크나 이미지 주소)
window.MEMBER_DB = {
  id: "13NMhES6TekXvCaNGyksVp08TghDRm5C9K9psbJADN_4",
  url: "https://docs.google.com/spreadsheets/d/13NMhES6TekXvCaNGyksVp08TghDRm5C9K9psbJADN_4/edit",
  tab: "시트1",
};

function parseCsv(text) {
  var rows = [], row = [], cell = "", q = false;
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// 시트 탭 하나를 읽어서 머리줄을 뺀 행 배열로 돌려줌
window.sheetRows = function (tab, id) {
  var u = "https://docs.google.com/spreadsheets/d/" + (id || SHEET.id) +
    "/gviz/tq?tqx=out:csv&headers=1&sheet=" + encodeURIComponent(tab) + "&_=" + Date.now();
  return fetch(u, { cache: "no-store" }).then(function (r) {
    if (!r.ok) throw new Error("sheet_failed");
    return r.text();
  }).then(function (t) {
    if (/^\s*</.test(t)) throw new Error("sheet_not_shared");
    return parseCsv(t).slice(1).map(function (r) {
      return r.map(function (c) { return c.trim(); });
    });
  });
};

// '공통' 탭: 묶음 | 기도제목  (묶음이 비면 위 묶음에 이어짐)
window.loadCommon = function () {
  return sheetRows("공통").then(function (rows) {
    var groups = [], last = null;
    rows.forEach(function (r) {
      var g = r[0] || (last ? last.group : ""), item = r[1];
      if (!item) return;
      if (!last || last.group !== g) {
        last = groups.find(function (x) { return x.group === g; });
        if (!last) { last = { group: g, items: [] }; groups.push(last); }
      }
      last.items.push(item);
    });
    return groups;
  });
};

// '팀원' 탭: 이름 | 역할 | 기도제목1 | 기도제목2 | ...
window.loadMembers = function () {
  return sheetRows("팀원").then(function (rows) {
    return rows.filter(function (r) { return r[0]; }).map(function (r) {
      return { id: r[0], name: r[0], role: r[1] || "", prayers: r.slice(2).filter(Boolean) };
    });
  });
};

// 구글 드라이브 공유 링크 → 바로 보이는 이미지 주소
window.photoUrl = function (v) {
  v = (v || "").trim();
  if (!/^https?:\/\//i.test(v)) return "";
  var m = v.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=|thumbnail\?(?:[^#]*&)?id=)([\w-]{10,})/i);
  return m ? "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w600" : v;
};

// '멤버 DB' 시트: 이름 → 사진 주소
window.loadMemberDb = function () {
  return sheetRows(MEMBER_DB.tab, MEMBER_DB.id).then(function (rows) {
    var out = {};
    rows.forEach(function (r) { var u = photoUrl(r[2]); if (r[0] && u) out[r[0]] = u; });
    return out;
  });
};

window.sbGet = function (path) {
  return fetch(SB.url + "/rest/v1/" + path, {
    headers: { apikey: SB.key, Authorization: "Bearer " + SB.key },
    cache: "no-store",
  }).then(function (r) {
    if (!r.ok) throw new Error("load_failed");
    return r.json();
  });
};

window.sbRpc = function (fn, body) {
  return fetch(SB.url + "/rest/v1/rpc/" + fn, {
    method: "POST",
    headers: {
      apikey: SB.key,
      Authorization: "Bearer " + SB.key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  }).then(function (r) {
    return r.json().then(function (j) {
      if (!r.ok) throw new Error((j && j.message) || "request_failed");
      return j;
    });
  });
};
