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


// 단체사진 아래 이름 기본값 (관리자에서 저장한 게 있으면 그걸 씀)
// 사진 속 줄마다 왼쪽부터. label = 기수나 직분 (이름 아래 작게)
window.PHOTO_NAMES = [
  [
    { name: '정신영', label: '00기' },
    { name: '장서윤', label: '00기' },
    { name: '임리사', label: '00기' },
    { name: '이수경', label: '00기' },
    { name: '양하린', label: '00기' },
    { name: '길서영', label: '00기' },
    { name: '정서영', label: '00기' },
    { name: '도은교', label: '00기' },
    { name: '김지인', label: '00기' },
    { name: '김아인', label: '00기' },
  ],
  [
    { name: '이재은', label: '00기' },
    { name: '함지선', label: '권사' },
    { name: '유종선', label: '선교사' },
    { name: '김영한', label: '목사' },
    { name: '이경원', label: '권사' },
    { name: '조은', label: '00기' },
  ],
  [
    { name: '김찬우', label: '00기' },
    { name: '박찬웅', label: '00기' },
    { name: '강수혁', label: '00기' },
    { name: '민지원', label: '00기' },
    { name: '원종유', label: '00기' },
    { name: '서은수', label: '00기' },
    { name: '이동진', label: '00기' },
    { name: '이주은', label: '00기' },
    { name: '최유건', label: '00기' },
  ],
];

// 팀원 얼굴 기본 사진 (단체사진에서 잘라냄). 시트 '사진' 칸이나 관리자에서 올린 사진이 있으면 그걸 먼저 씀
window.MEMBER_FACES = {
  '정신영': 'images/faces/01.jpg',
  '장서윤': 'images/faces/02.jpg',
  '임리사': 'images/faces/03.jpg',
  '이수경': 'images/faces/04.jpg',
  '양하린': 'images/faces/05.jpg',
  '길서영': 'images/faces/06.jpg',
  '정서영': 'images/faces/07.jpg',
  '도은교': 'images/faces/08.jpg',
  '김지인': 'images/faces/09.jpg',
  '김아인': 'images/faces/10.jpg',
  '이재은': 'images/faces/11.jpg',
  '김영한': 'images/faces/14.jpg',
  '조은': 'images/faces/16.jpg',
  '박찬웅': 'images/faces/17.jpg',
  '강수혁': 'images/faces/18.jpg',
  '민지원': 'images/faces/19.jpg',
  '원종유': 'images/faces/20.jpg',
  '서은수': 'images/faces/21.jpg',
  '이동진': 'images/faces/22.jpg',
  '이주은': 'images/faces/23.jpg',
  '최유건': 'images/faces/24.jpg',
  '김찬우': 'images/faces/25.jpg',
};

// 팀원 기도제목에서 이름 뒤에 붙일 호칭 (시트의 이름은 그대로 둠)
window.MEMBER_TITLES = { '김영한': '목사님' };

// 피지 정보 카드 기본값 (관리자에서 저장한 게 있으면 그걸 씀)
// 내용 줄 중 '이름: 값' 모양은 표로 보여줌, **글자** 는 굵은 갈색으로 강조
window.FIJI_DEFAULT = [
  { title: '피지에 대해서', body: [
    '위치: 남태평양의 섬나라',
    '인구 구성: 원주민 약 57%, 인도계 약 37%',
    '종교: 전체 인구의 약 64%가 기독교지만, **인도계는 약 6%만 기독교**',
    '저희는 유종선 선교사님의 사역지인 수바, 나부아, 라키라키 지역으로, 그곳에 살고 있는 인도계 피지인들에게 복음을 전하러 갑니다. 에메랄드빛 바다로 알려진 피지이지만, 인도계 피지인 가운데 예수님을 믿는 사람은 아직 많지 않습니다. 선교사님께서 씨 뿌려 오신 그 땅에서 저희도 작은 손길을 보태려 합니다. 복음이 잘 전해지고 하나님의 사랑을 나눠주고 올 수 있도록 기도 부탁드립니다.',
  ].join('\n') },
];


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

// 시트 탭 하나를 읽어서 머리줄을 포함한 행 배열로 돌려줌
window.sheetTable = function (tab) {
  var u = "https://docs.google.com/spreadsheets/d/" + SHEET.id +
    "/gviz/tq?tqx=out:csv&headers=1&sheet=" + encodeURIComponent(tab) + "&_=" + Date.now();
  return fetch(u, { cache: "no-store" }).then(function (r) {
    if (!r.ok) throw new Error("sheet_failed");
    return r.text();
  }).then(function (t) {
    if (/^\s*</.test(t)) throw new Error("sheet_not_shared");
    return parseCsv(t).map(function (r) {
      return r.map(function (c) { return c.trim(); });
    });
  });
};
window.sheetRows = function (tab) {
  return sheetTable(tab).then(function (rows) { return rows.slice(1); });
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

// '팀원' 탭: 이름 | 기도제목1 | 기도제목2 | ... | 링크 | 사진
// 머리줄 이름으로 칸을 찾으니 칸 순서는 바뀌어도 됨.
// '링크'·'사진'·'역할'이 아닌 나머지 칸은 모두 기도제목 (링크는 시트 수식으로 만드는 개인 링크라 사이트에선 안 씀)
window.loadMembers = function () {
  return sheetTable("팀원").then(function (rows) {
    var head = rows[0] || [], col = {};
    head.forEach(function (h, i) { if (i && /^(링크|사진|역할)$/.test(h)) col[h] = i; });
    return rows.slice(1).filter(function (r) { return r[0]; }).map(function (r) {
      return {
        id: r[0], name: r[0],
        role: col["역할"] ? r[col["역할"]] || "" : "",
        photo: col["사진"] ? photoUrl(r[col["사진"]]) : "",
        prayers: r.filter(function (c, i) {
          return i && c && i !== col["링크"] && i !== col["사진"] && i !== col["역할"];
        }),
      };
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
