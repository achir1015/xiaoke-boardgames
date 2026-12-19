// 棋類大全的共用橋：放在每個遊戲的 index.html（在 js/xk-mobile.js 之前載入）
// 1. 共用設定：暱稱、背景音樂與音效、Claude 金鑰與同意、連線對戰須知、封鎖名單——在任一個棋改了，其他棋也跟著改
// 2. 遊戲首頁左上角加「‹ 棋類大全」回到總選單
// 3. 從總選單按「學下棋」進來時，自動打開該遊戲的「遊戲說明」
(function () {
  var m = /\/(chess|checkers|go)\//.exec(location.pathname);
  if (!m) return;
  var GAME = m[1];
  var KEY = { chess: 'xkc.settings', checkers: 'xkj.settings', go: 'xkg.settings' }[GAME];
  var SHARED = 'xks.shared';
  var FIELDS = ['playerName', 'sfx', 'netTermsOK', 'claudeConsent', 'blocked'];
  var setItem = Storage.prototype.setItem;
  function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  function get(k) { try { return parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function put(k, v) { try { setItem.call(localStorage, k, JSON.stringify(v)); } catch (e) { /* 空間不足 */ } }

  // 還沒同意使用條款（總選單第一次打開時同意）：先回總選單
  var sh = get(SHARED);
  if (!sh || !sh.termsOK) { location.replace('../index.html'); return; }

  // 共用 → 這個棋（遊戲讀設定之前）
  if (sh) {
    var g = get(KEY) || {};
    FIELDS.forEach(function (k) { if (k in sh) g[k] = sh[k]; });
    if (sh.music) g.music = Object.assign({}, g.music || {}, sh.music);
    if (sh.apiKey !== undefined) g.advisor = Object.assign({}, g.advisor || {}, { apiKey: sh.apiKey });
    put(KEY, g);
  }
  // 這個棋 → 共用（遊戲每次存設定時）
  function pushShared(g) {
    if (!g) return;
    var s = get(SHARED) || {};
    FIELDS.forEach(function (k) { if (k in g) s[k] = g[k]; });
    if (g.music) s.music = { volume: g.music.volume, enabled: g.music.enabled };
    if (g.advisor && 'apiKey' in g.advisor) s.apiKey = g.advisor.apiKey;
    s.last = GAME;
    put(SHARED, s);
  }
  Storage.prototype.setItem = function (k, v) {
    setItem.call(this, k, v);
    if (this === localStorage && k === KEY) pushShared(parse(v));
  };
  pushShared(get(KEY) || {});

  function goSuite() { location.href = '../index.html'; }

  // ---------- 逐則檢舉聊天訊息（App Store 準則 1.2：可以檢舉不當內容） ----------
  // 對手（或其他棋友）的每則訊息旁加「⚑ 檢舉」：訊息立刻隱藏、記在本機，開啟棋類大全的回報頁（帶遊戲、暱稱、時間、訊息內容）；
  // 可勾選同時封鎖，會接著打開遊戲本身的「封鎖並檢舉」。
  var SITE = 'https://achir1015.github.io/xiaoke-boardgames/';
  function openExt(u) {
    try { if (window.xk && window.xk.openExternal) { window.xk.openExternal(u); return; } } catch (e) { /* 改用瀏覽器 */ }
    window.open(u, '_blank');
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function reportDialog(who, text, done) {
    var back = el('div', 'xks-back');
    var box = el('div', 'xks-dlg');
    box.setAttribute('role', 'dialog');
    box.appendChild(el('h3', '', '檢舉這則訊息'));
    box.appendChild(el('p', '', '「' + who + '」說：'));
    box.appendChild(el('blockquote', '', text.length > 200 ? text.slice(0, 200) + '…' : text));
    box.appendChild(el('p', 'xks-muted', '檢舉後這則訊息會立刻隱藏，並開啟回報頁通知開發者（24 小時內處理）。'));
    var lab = el('label', 'xks-chk');
    var chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = true;
    lab.appendChild(chk);
    lab.appendChild(document.createTextNode(' 同時封鎖這位棋友（結束對局，之後無法再連線）'));
    var canBlock = !!document.getElementById('btnBlock');
    if (canBlock) box.appendChild(lab);
    var btns = el('div', 'xks-btns');
    var no = el('button', 'xks-ghost', '取消');
    var yes = el('button', 'xks-primary', '檢舉');
    no.type = yes.type = 'button';
    no.onclick = function () { back.remove(); };
    yes.onclick = function () { back.remove(); done(canBlock && chk.checked); };
    btns.appendChild(no);
    btns.appendChild(yes);
    box.appendChild(btns);
    back.appendChild(box);
    back.addEventListener('click', function (e) { if (e.target === back) back.remove(); });
    document.body.appendChild(back);
  }
  function addReportButton(msg) {
    if (msg.__xksReport || msg.classList.contains('me') || msg.classList.contains('sys')) return;
    var b = msg.querySelector('b'), span = msg.querySelector('span');
    if (!b || !span) return;
    msg.__xksReport = true;
    var btn = el('button', 'xks-flag', '⚑ 檢舉');
    btn.type = 'button';
    btn.title = '檢舉這則訊息';
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var who = b.textContent.replace(/（觀棋）$/, ''), text = span.textContent;
      reportDialog(who, text, function (block) {
        span.textContent = '（此訊息已檢舉並隱藏）';
        msg.classList.add('xks-reported');
        btn.remove();
        var s = get(SHARED) || {};
        s.reports = (s.reports || []).concat([{ game: GAME, who: who, text: text.slice(0, 500), date: new Date().toISOString() }]).slice(-50);
        put(SHARED, s);
        openExt(SITE + 'support.html?game=' + GAME + '&who=' + encodeURIComponent(who) + '&date=' + encodeURIComponent(new Date().toISOString().slice(0, 16).replace('T', ' ')) +
          '&msg=' + encodeURIComponent(text.slice(0, 300)) + '#report');
        if (block) setTimeout(function () { var bb = document.getElementById('btnBlock'); if (bb) bb.click(); }, 300);
      });
    });
    msg.appendChild(btn);
  }
  function setupReport() {
    var css = document.createElement('style');
    css.textContent = '.xks-flag{margin-left:8px;padding:2px 8px;font-size:12px;line-height:18px;border-radius:999px;border:1px solid rgba(255,150,130,.55);' +
      'background:transparent;color:#ffb4a8;cursor:pointer;vertical-align:middle}.xks-flag:active{transform:scale(.95)}' +
      '.chat-msg.xks-reported span{color:#a99;font-style:italic}' +
      '.xks-back{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px}' +
      '.xks-dlg{width:min(440px,100%);background:#2b2018;color:#f6e2c0;border:1px solid rgba(240,200,140,.45);border-radius:16px;padding:18px 20px;' +
      'font:15px/1.6 system-ui,"PingFang TC","Microsoft JhengHei",sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.6)}' +
      '.xks-dlg h3{margin:0 0 8px;color:#f0c27a;font-size:19px}.xks-dlg p{margin:6px 0}' +
      '.xks-dlg blockquote{margin:6px 0;padding:8px 10px;border-left:3px solid #c0392b;background:rgba(0,0,0,.25);border-radius:6px;word-break:break-word}' +
      '.xks-muted{color:#c9bba6;font-size:13px}.xks-chk{display:block;margin:10px 0 4px}' +
      '.xks-btns{display:flex;justify-content:flex-end;gap:10px;margin-top:14px}' +
      '.xks-btns button{padding:8px 16px;border-radius:10px;font-size:15px;cursor:pointer}' +
      '.xks-ghost{background:transparent;color:#f6e2c0;border:1px solid rgba(240,200,140,.45)}.xks-primary{background:#c0392b;color:#fff;border:0}';
    document.head.appendChild(css);
    var log = document.getElementById('chatLog');
    if (!log) return;
    var scan = function () { log.querySelectorAll('.chat-msg').forEach(addReportButton); };
    new MutationObserver(scan).observe(log, { childList: true });
    scan();
  }
  window.XiaokeSuite = { game: GAME, home: goSuite };

  document.addEventListener('DOMContentLoaded', function () {
    var css = document.createElement('style');
    // 遊戲首頁最上面騰出一列放「‹ 棋類大全」（跟著首頁一起捲動，不蓋住遊戲的標題）
    css.textContent = 'html.xks-home #scr-home::before{content:"";display:block;height:calc(50px + env(safe-area-inset-top));flex:none}' +
      '#xksHome{position:absolute;z-index:50;left:calc(14px + env(safe-area-inset-left));top:calc(8px + env(safe-area-inset-top));' +
      'display:none;align-items:center;gap:6px;padding:8px 14px 8px 10px;border-radius:999px;border:1px solid rgba(240,200,140,.45);' +
      'background:rgba(40,28,18,.86);color:#f6e2c0;font:600 15px/1 system-ui,"PingFang TC","Microsoft JhengHei",sans-serif;cursor:pointer;' +
      'box-shadow:0 4px 14px rgba(0,0,0,.35);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}' +
      '#xksHome b{font-size:20px;line-height:14px;margin-top:-2px}#xksHome:active{transform:scale(.96)}' +
      'html.xks-home #xksHome{display:inline-flex}';
    document.head.appendChild(css);
    var b = document.createElement('button');
    b.id = 'xksHome';
    b.type = 'button';
    b.title = '回到棋類大全';
    b.innerHTML = '<b>‹</b>棋類大全';
    b.addEventListener('click', goSuite);
    // 只在遊戲首頁、沒有對話框時顯示
    var home = document.getElementById('scr-home');
    if (home && getComputedStyle(home).position === 'static') home.style.position = 'relative';
    function sync() {
      if (home && b.parentNode !== home) home.insertBefore(b, home.firstChild);   // 首頁重畫時放回去
      var on = !!home && home.classList.contains('on') && !document.querySelector('.modal-back, .modal');
      document.documentElement.classList.toggle('xks-home', on);
    }
    new MutationObserver(sync).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    sync();

    setupReport();

    // 從總選單直接打開「遊戲說明」
    var open = null;
    try { open = sessionStorage.getItem('xks.open'); sessionStorage.removeItem('xks.open'); } catch (e) { /* 無 */ }
    if (open === 'guide') {
      var t0 = Date.now();
      (function tryOpen() {
        var btn = document.getElementById('btnGuide');
        if (btn && !document.querySelector('.modal') && btn.offsetParent !== null) { btn.click(); return; }
        if (Date.now() - t0 < 20000) setTimeout(tryOpen, 250);
      })();
    }
  });
})();
