// Supabase 연결 정보 (공개용 publishable 키라 노출되어도 괜찮습니다.
// 쓰기는 관리자 비밀번호가 있어야만 가능합니다.)
window.SB = {
  url: "https://euriqniyfqfwuxubufrh.supabase.co",
  key: "sb_publishable_uHewIT5T4w0J9VChWCYY9g_0GFvqRfd",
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
