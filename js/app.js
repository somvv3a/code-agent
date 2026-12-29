/* Code Agent — UI wiring: state, persistence, rendering, events */
(function () {
  var App = window.App;
  var t = function (k) { return App.t(k); };

  var LS = {
    settings: 'codeagent.settings.v1',
    files: 'codeagent.files.v1',
    lang: 'codeagent.lang.v1'
  };

  var DEFAULT_MODELS = {
    gemini: 'gemini-3-flash-preview',
    anthropic: 'claude-sonnet-5-6',
    openai: ''
  };
  var DEFAULT_BASE = {
    gemini: 'https://generativelanguage.googleapis.com/v1beta',
    anthropic: 'https://api.anthropic.com/v1',
    openai: 'https://api.openai.com/v1'
  };
  var MODEL_CHOICES = {
    gemini: ['gemini-3-flash-preview', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'],
    anthropic: ['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-haiku-5-5', 'claude-fable-5-2'],
    openai: []
  };

  var STARTERS = [
    {
      ar: 'لاندنج بيج',
      en: 'Landing page',
      promptAr: 'اعمللي لاندنج بيج احترافية لشركة برمجة اسمها Nova: هيرو، خدماتنا، أعمالنا، وفورم تواصل، بألوان غامقة ولمسات حركة.',
      promptEn: 'Build a professional landing page for a software company called Nova: hero, services, work, and a contact form, dark palette with some motion.'
    },
    {
      ar: 'متجر',
      en: 'Store',
      promptAr: 'اعمللي صفحة متجر ملابس رياضية فيها ٦ منتجات بكروت وأسعار، بحث وفلتر أقسام، وسلة بتتحفظ في المتصفح.',
      promptEn: 'Build a sportswear store page with 6 product cards and prices, search, category filters, and a cart that persists in the browser.'
    },
    {
      ar: 'داشبورد',
      en: 'Dashboard',
      promptAr: 'اعمللي داشبورد إدارة فيها سايدبار وكروت إحصائيات وجدول طلبات ورسم بياني بالـ canvas.',
      promptEn: 'Build an admin dashboard with a sidebar, KPI cards, an orders table, and a canvas chart.'
    }
  ];

  var el = {};
  var state = {
    files: {},
    messages: [],
    log: [],
    selected: null,
    steps: 0
  };

  /* ------------------------------------------------------------------ *
   * settings
   * ------------------------------------------------------------------ */
  function loadSettings() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(LS.settings) || 'null'); } catch (e) {}
    var s = raw || {};
    return {
      provider: s.provider || 'gemini',
      keys: Object.assign({ gemini: '', anthropic: '', openai: '' }, s.keys || {}),
      models: Object.assign({}, DEFAULT_MODELS, s.models || {}),
      baseUrls: Object.assign({}, DEFAULT_BASE, s.baseUrls || {}),
      review: !!s.review,
      demo: !!s.demo
    };
  }

  var settings = loadSettings();

  Object.defineProperty(App, 'settings', {
    get: function () {
      var p = settings.provider;
      return {
        provider: p,
        apiKey: settings.keys[p] || '',
        model: settings.models[p] || DEFAULT_MODELS[p],
        baseUrl: settings.baseUrls[p] || DEFAULT_BASE[p],
        review: settings.review,
        demo: settings.demo
      };
    }
  });
  App.settingsRaw = settings;

  function saveSettings() {
    try { localStorage.setItem(LS.settings, JSON.stringify(settings)); } catch (e) {}
    renderBadges();
    renderHint();
  }

  function loadFiles() {
    try {
      var raw = JSON.parse(localStorage.getItem(LS.files) || 'null');
      if (raw && typeof raw === 'object') return raw;
    } catch (e) {}
    return {};
  }

  var saveTimer = null;
  function saveFiles() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(LS.files, JSON.stringify(state.files)); } catch (e) {}
    }, 250);
  }

  /* ------------------------------------------------------------------ *
   * helpers
   * ------------------------------------------------------------------ */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function scrollChat() {
    requestAnimationFrame(function () {
      el.chatScroll.scrollTop = el.chatScroll.scrollHeight;
    });
  }

  function fmtSize(n) {
    if (n < 1024) return n + ' B';
    return (n / 1024).toFixed(1) + ' KB';
  }

  /* ------------------------------------------------------------------ *
   * messages
   * ------------------------------------------------------------------ */
  function addMessage(role, text) {
    state.messages.push({ role: role, text: text });
    var welcome = el.messages.querySelector('.welcome');
    if (welcome) welcome.remove();
    var node = document.createElement('div');
    node.className = 'msg ' + role;
    var who = role === 'user' ? (App.lang === 'ar' ? 'انت' : 'You') : role === 'error' ? t('error') : 'Agent';
    node.innerHTML = '<div class="who">' + esc(who) + '</div><div class="bubble"></div>';
    node.querySelector('.bubble').textContent = text;
    el.messages.appendChild(node);
    scrollChat();
    return node;
  }

  function addSystem(text) {
    return addMessage('system', text);
  }

  /* ------------------------------------------------------------------ *
   * change cards (diff + undo + approval)
   * ------------------------------------------------------------------ */
  function diffCard(change, opts) {
    opts = opts || {};
    var card = document.createElement('div');
    card.className = 'change-card';
    var tagClass = change.type === 'delete' ? 'del' : change.type === 'edit' ? 'edit' : change.type === 'create' ? 'create' : 'edit';
    var ops = change.before == null
      ? App.Diff.splitLines(change.after || '').map(function (line) { return { t: 'add', text: line }; })
      : App.Diff.compute(change.before, change.after == null ? '' : change.after);
    var stats = App.Diff.stats(ops);

    if (!stats.add && !stats.del) {
      card.innerHTML =
        '<div class="change-head">' +
        '<span class="tag ' + tagClass + '">' + esc(change.type) + '</span>' +
        '<span class="path">' + esc(change.path) + '</span>' +
        '<span class="counts">no change</span>' +
        '</div>';
      return { card: card };
    }

    card.innerHTML =
      '<div class="change-head">' +
      '<span class="tag ' + tagClass + '">' + esc(change.type) + '</span>' +
      '<span class="path">' + esc(change.path) + '</span>' +
      '<span class="counts" dir="ltr">+' + stats.add + ' −' + stats.del + '</span>' +
      '</div>' +
      '<div class="change-body"><pre>' + App.Diff.renderHtml(ops) + '</pre></div>' +
      '<div class="change-actions"></div>';

    var actions = card.querySelector('.change-actions');

    if (opts.pending) {
      var applyBtn = document.createElement('button');
      applyBtn.className = 'btn primary tiny';
      applyBtn.textContent = t('apply');
      var rejectBtn = document.createElement('button');
      rejectBtn.className = 'btn ghost tiny';
      rejectBtn.textContent = t('reject');
      actions.appendChild(applyBtn);
      actions.appendChild(rejectBtn);
      return { card: card, applyBtn: applyBtn, rejectBtn: rejectBtn };
    }

    var undoBtn = document.createElement('button');
    undoBtn.className = 'btn ghost tiny';
    undoBtn.textContent = t('undo');
    undoBtn.addEventListener('click', function () {
      if (change.type === 'create') delete state.files[change.path];
      else state.files[change.path] = change.before;
      undoBtn.disabled = true;
      undoBtn.textContent = '✓';
      saveFiles();
      renderTree();
      renderPreview();
      if (state.selected === change.path) showFile(change.path);
    });
    actions.appendChild(undoBtn);
    return { card: card };
  }

  function requestApproval(info) {
    return new Promise(function (resolve) {
      var change = {
        type: info.tool === 'delete_file' ? 'delete' : info.tool === 'edit_file' ? 'edit' : info.before == null ? 'create' : 'write',
        path: App.Tools.normalizePath(info.args.path || '').path || String(info.args.path || ''),
        before: info.before,
        after: info.tool === 'delete_file' ? null : info.tool === 'edit_file' ? null : info.args.content
      };
      if (info.tool === 'edit_file') {
        // preview what the edit would do, without touching the file
        var src = state.files[change.path] || '';
        var find = String(info.args.find || '');
        var at = src.indexOf(find);
        change.after = at === -1 ? src : src.slice(0, at) + String(info.args.replace || '') + src.slice(at + find.length);
      }
      var parts = diffCard(change, { pending: true });
      var wrap = document.createElement('div');
      wrap.className = 'msg agent';
      wrap.innerHTML = '<div class="who">' + esc(t('reviewTitle')) + '</div>';
      wrap.appendChild(parts.card);
      el.messages.appendChild(wrap);
      scrollChat();

      function finish(ok) {
        parts.applyBtn.disabled = true;
        parts.rejectBtn.disabled = true;
        parts.applyBtn.textContent = ok ? '✓' : t('apply');
        parts.rejectBtn.textContent = ok ? t('reject') : '✕';
        resolve(ok);
      }
      parts.applyBtn.addEventListener('click', function () { finish(true); });
      parts.rejectBtn.addEventListener('click', function () { finish(false); });
    });
  }

  /* ------------------------------------------------------------------ *
   * log
   * ------------------------------------------------------------------ */
  function addLog(entry) {
    state.log.push(entry);
    var li = document.createElement('li');
    li.className = 'entry ' + (entry.kind || 'text');
    li.innerHTML = '<span class="idx">' + (state.log.length) + '</span><span class="txt"></span>';
    li.querySelector('.txt').textContent = entry.text;
    el.stepLog.appendChild(li);
    el.stepLog.scrollTop = el.stepLog.scrollHeight;
  }

  function resetLog() {
    state.log = [];
    el.stepLog.innerHTML = '<li class="empty">' + esc(t('logEmpty')) + '</li>';
  }

  /* ------------------------------------------------------------------ *
   * file tree + viewer
   * ------------------------------------------------------------------ */
  function fileIcon(name) {
    var common = 'class="ficon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
    if (/\.html?$/i.test(name)) {
      return '<svg ' + common + '><path d="M4 5h16l-2 14H6z"/><path d="M9 10h6M9 14h4"/></svg>';
    }
    if (/\.css$/i.test(name)) {
      return '<svg ' + common + '><path d="M6 3h7l5 5v13H6z"/><path d="M13 3v5h5"/><path d="M9 13h6M9 17h6"/></svg>';
    }
    if (/\.m?js$/i.test(name)) {
      return '<svg ' + common + '><path d="M6 3h7l5 5v13H6z"/><path d="M13 3v5h5"/><path d="M11 13v4a1.5 1.5 0 0 1-3 0"/></svg>';
    }
    return '<svg ' + common + '><path d="M6 3h7l5 5v13H6z"/><path d="M13 3v5h5"/></svg>';
  }

  function renderTree() {
    var names = Object.keys(state.files).sort();
    el.filesCount.textContent = names.length ? names.length + ' ' + t('filesCount') : '';
    el.fileTree.innerHTML = '';
    if (!names.length) {
      var li = document.createElement('li');
      li.className = 'empty';
      li.textContent = t('empty');
      el.fileTree.appendChild(li);
      return;
    }
    names.forEach(function (name) {
      var li = document.createElement('li');
      if (name === state.selected) li.className = 'active';
      li.innerHTML = fileIcon(name) + '<span class="fname"></span><span class="size" dir="ltr">' + fmtSize(state.files[name].length) + '</span>';
      li.querySelector('.fname').textContent = name;
      li.addEventListener('click', function () { showFile(name); });
      el.fileTree.appendChild(li);
    });
  }

  function showFile(name) {
    state.selected = name;
    el.viewerPath.textContent = name;
    el.viewerCode.textContent = state.files[name] == null ? '' : state.files[name];
    Array.prototype.forEach.call(el.fileTree.children, function (li) {
      var label = li.querySelector('.fname');
      if (label) li.classList.toggle('active', label.textContent === name);
    });
  }

  /* ------------------------------------------------------------------ *
   * preview
   * ------------------------------------------------------------------ */
  var previewTimer = null;
  function renderPreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      var built = App.Preview.build(state.files);
      if (!built) {
        el.previewEmpty.classList.remove('hidden');
        el.preview.removeAttribute('srcdoc');
        return;
      }
      el.previewEmpty.classList.add('hidden');
      el.preview.srcdoc = built.html;
    }, 280);
  }

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || data.__codeAgentPreview !== 1) return;
    addLog({ kind: 'error', text: (App.lang === 'ar' ? 'خطأ في المعاينة: ' : 'Preview error: ') + data.message });
  });

  /* ------------------------------------------------------------------ *
   * badges + hint
   * ------------------------------------------------------------------ */
  function renderBadges() {
    var p = settings.provider;
    var model = settings.models[p] || DEFAULT_MODELS[p] || '—';
    var label = settings.demo ? t('demoBadge') : (p === 'gemini' ? 'Gemini' : p === 'anthropic' ? 'Claude' : 'OpenAI API') + ' · ' + model;
    el.modelBadge.textContent = label;
    el.modelBadge.title = label;
    el.statusBadge.classList.toggle('demo', !!settings.demo);
  }

  function setStatus(running) {
    var label = el.statusBadge.querySelector('.status-label');
    if (label) label.textContent = running ? t('running') : t('ready');
    el.statusBadge.classList.toggle('running', running);
    el.statusBadge.classList.toggle('ready', !running);
    el.btnSend.disabled = running;
    el.btnStop.classList.toggle('hidden', !running);
    el.btnSend.classList.toggle('hidden', running);
  }

  function renderHint() {
    if (settings.demo) {
      el.keyHint.textContent = t('demoNotice');
      el.keyHint.className = 'hint';
      return;
    }
    if (!settings.keys[settings.provider]) {
      el.keyHint.textContent = t('keyMissing');
      el.keyHint.className = 'hint warn';
      return;
    }
    el.keyHint.textContent = '';
    el.keyHint.className = 'hint';
  }

  /* ------------------------------------------------------------------ *
   * starters + welcome
   * ------------------------------------------------------------------ */
  function renderStarters() {
    el.starters.innerHTML = '';
    STARTERS.forEach(function (s) {
      var b = document.createElement('button');
      b.className = 'starter';
      b.textContent = App.lang === 'ar' ? s.ar : s.en;
      b.addEventListener('click', function () {
        el.prompt.value = App.lang === 'ar' ? s.promptAr : s.promptEn;
        el.prompt.focus();
      });
      el.starters.appendChild(b);
    });
  }

  function renderWelcome() {
    if (el.messages.children.length) return;
    var w = document.createElement('div');
    w.className = 'welcome';
    var ar = App.lang === 'ar';
    w.innerHTML =
      '<h2>' + (ar ? 'اكتب الموقع اللي في دماغك، وشوفه بيتبني' : 'Describe the site, watch it get built') + '</h2>' +
      '<p>' + (ar
        ? 'الايجنت بيشتغل جوه المتصفح: بيكتب ملفات حقيقية، يعدلها، ويعرضها في المعاينة على طول. مفيش سيرفر ومفيش حساب.'
        : 'The agent runs in your browser: it writes real files, edits them, and renders them in the preview. No server, no account.') + '</p>' +
      '<ol>' +
      '<li><b>1</b><span>' + (ar ? 'حط مفتاحك المجاني من Google AI Studio في الإعدادات، أو جرّب وضع التجربة.' : 'Add your free Google AI Studio key in settings, or try demo mode.') + '</span></li>' +
      '<li><b>2</b><span>' + (ar ? 'اكتب طلبك بالمصري: «اعمللي متجر ملابس رياضية».' : 'Type your request: “build me a sportswear store”.') + '</span></li>' +
      '<li><b>3</b><span>' + (ar ? 'شوف الخطوات والمعاينة، وحمّل المشروع ZIP لما يعجبك.' : 'Watch the steps and the preview, then download the project as a ZIP.') + '</span></li>' +
      '</ol>' +
      '<div class="cta-row">' +
      '<button class="btn primary tiny" id="wStart">' + (ar ? 'اكتب أول طلب' : 'Start with a request') + '</button>' +
      '<button class="btn ghost tiny" id="wDemo">' + (ar ? 'جرّب من غير مفتاح' : 'Try without a key') + '</button>' +
      '<button class="btn ghost tiny" id="wSettings">' + t('settings') + '</button>' +
      '</div>';
    el.messages.appendChild(w);
    w.querySelector('#wStart').addEventListener('click', function () { el.prompt.focus(); });
    w.querySelector('#wDemo').addEventListener('click', function () { startDemo(); });
    w.querySelector('#wSettings').addEventListener('click', openSettings);
  }

  /* ------------------------------------------------------------------ *
   * the run
   * ------------------------------------------------------------------ */
  function buildProvider() {
    if (settings.demo) {
      var mock = new App.MockProvider();
      return mock;
    }
    return App.Providers.create(App.settings, App.SYSTEM_PROMPT);
  }

  function send(text) {
    if (!text || App.Agent.isRunning()) return;
    if (!settings.demo && !settings.keys[settings.provider]) {
      addSystem(t('keyMissing'));
      openSettings();
      return;
    }
    if (!App.Agent.provider) App.Agent.provider = buildProvider();
    if (settings.demo && !(App.Agent.provider instanceof App.MockProvider)) {
      App.Agent.provider = buildProvider();
    }
    if (!settings.demo && App.Agent.provider instanceof App.MockProvider) {
      App.Agent.provider = buildProvider();
    }

    addMessage('user', text);
    el.prompt.value = '';
    App.Agent.hooks = {
      onState: function (running, outcome) {
        setStatus(running);
        if (!running) {
          if (outcome && outcome.stopped) addLog({ kind: 'warn', text: t('stopped') });
          else if (outcome && !outcome.error) addLog({ kind: 'result', text: t('finished') });
        }
      },
      onText: function (txt) { addMessage('agent', txt); },
      onLog: function (entry) { addLog(entry); },
      onStep: function (n) { state.steps = n; },
      onError: function (msg) { addMessage('error', msg); addLog({ kind: 'error', text: msg }); },
      onChange: function (change) {
        saveFiles();
        renderTree();
        renderPreview();
        if (!state.selected || state.selected === change.path) showFile(change.path);
        var card = diffCard(change);
        var wrap = document.createElement('div');
        wrap.className = 'msg agent';
        wrap.innerHTML = '<div class="who">' + esc(change.type + ' ' + change.path) + '</div>';
        wrap.appendChild(card.card);
        el.messages.appendChild(wrap);
        scrollChat();
      },
      onApproval: requestApproval
    };
    App.Agent.run(text, state.files);
  }

  function startDemo() {
    settings.demo = true;
    saveSettings();
    openSettingsClose();
    addSystem(t('demoNotice'));
    var sample = App.lang === 'ar' ? STARTERS[0].promptAr : STARTERS[0].promptEn;
    el.prompt.value = sample;
    el.prompt.focus();
  }

  /* ------------------------------------------------------------------ *
   * settings modal
   * ------------------------------------------------------------------ */
  function fillSettingsForm() {
    var p = settings.provider;
    el.selProvider.value = p;
    el.inputKey.value = settings.keys[p] || '';
    el.inputModel.value = settings.models[p] || '';
    el.inputBaseUrl.value = settings.baseUrls[p] || DEFAULT_BASE[p];
    el.chkReview.checked = !!settings.review;
    el.chkDemo.checked = !!settings.demo;
    el.fieldBaseUrl.classList.toggle('hidden', p === 'gemini');
    el.linkGetKey.href = p === 'anthropic'
      ? 'https://console.anthropic.com/settings/keys'
      : p === 'openai'
      ? 'https://platform.openai.com/api-keys'
      : 'https://aistudio.google.com/apikey';
    el.linkGetKey.textContent = p === 'anthropic'
      ? (App.lang === 'ar' ? 'هات مفتاح من Anthropic' : 'Get an Anthropic key')
      : p === 'openai'
      ? (App.lang === 'ar' ? 'هات مفتاح من OpenAI' : 'Get an OpenAI key')
      : t('getKey');
    var list = el.modelList;
    list.innerHTML = '';
    (MODEL_CHOICES[p] || []).forEach(function (m) {
      var o = document.createElement('option');
      o.value = m;
      list.appendChild(o);
    });
    el.testResult.textContent = '';
  }

  function openSettings() {
    fillSettingsForm();
    el.settingsModal.classList.remove('hidden');
  }
  function openSettingsClose() {
    el.settingsModal.classList.add('hidden');
  }

  function commitSettings() {
    var p = el.selProvider.value;
    settings.provider = p;
    settings.keys[p] = el.inputKey.value.trim();
    settings.models[p] = el.inputModel.value.trim() || DEFAULT_MODELS[p];
    settings.baseUrls[p] = el.inputBaseUrl.value.trim() || DEFAULT_BASE[p];
    settings.review = el.chkReview.checked;
    settings.demo = el.chkDemo.checked;
    saveSettings();
    // a provider or model change starts a fresh conversation
    App.Agent.reset();
    openSettingsClose();
  }

  function testKey() {
    var p = el.selProvider.value;
    var key = el.inputKey.value.trim();
    var base = el.inputBaseUrl.value.trim() || DEFAULT_BASE[p];
    var model = el.inputModel.value.trim() || DEFAULT_MODELS[p];
    el.testResult.textContent = '…';
    el.testResult.className = 'field-note';

    var done = function (ok, msg) {
      el.testResult.textContent = (ok ? '✓ ' + t('testOk') : '✗ ' + t('testFail')) + (msg ? ' — ' + msg : '');
      el.testResult.className = 'field-note ' + (ok ? 'ok' : 'bad');
      el.testResult.style.color = ok ? 'var(--ok)' : 'var(--danger)';
    };

    if (!key) return done(false, App.lang === 'ar' ? 'مفيش مفتاح' : 'no key');

    var req;
    if (p === 'gemini') {
      // ask about the exact model, so a wrong model name shows up here and not mid-run
      req = fetch(base.replace(/\/+$/, '') + '/models/' + encodeURIComponent(model) + '?key=' + encodeURIComponent(key));
    } else if (p === 'anthropic') {
      req = fetch(base.replace(/\/+$/, '') + '/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({ model: model, max_tokens: 1, messages: [{ role: 'user', content: 'ping' }] })
      });
    } else {
      req = fetch(base.replace(/\/+$/, '') + '/models', { headers: { Authorization: 'Bearer ' + key } });
    }

    req
      .then(function (res) {
        return res.text().then(function (raw) {
          if (res.ok) return done(true, 'HTTP ' + res.status);
          var msg = raw;
          try { msg = JSON.parse(raw).error.message; } catch (e) {}
          done(false, 'HTTP ' + res.status + (msg ? ' — ' + String(msg).slice(0, 120) : ''));
        });
      })
      .catch(function (err) {
        done(false, (err && err.message) || String(err));
      });
  }

  /* ------------------------------------------------------------------ *
   * zip
   * ------------------------------------------------------------------ */
  function downloadZip() {
    var names = Object.keys(state.files);
    if (!names.length) {
      addSystem(t('zipEmpty'));
      return;
    }
    var files = names.map(function (n) { return { path: n, content: state.files[n] }; });
    var bytes = App.Zip.build(files);
    var blob = new Blob([bytes], { type: 'application/zip' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'code-agent-project.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    addLog({ kind: 'result', text: 'ZIP · ' + files.length + ' ' + t('filesCount') + ' · ' + fmtSize(bytes.length) });
  }

  /* ------------------------------------------------------------------ *
   * language
   * ------------------------------------------------------------------ */
  function applyLang() {
    document.documentElement.lang = App.lang;
    document.documentElement.dir = App.dir();
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (node) {
      var key = node.getAttribute('data-i18n');
      var val = App.t(key);
      if (val) node.textContent = val;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-placeholder]'), function (node) {
      node.placeholder = App.t(node.getAttribute('data-i18n-placeholder'));
    });
    el.btnLang.textContent = App.lang === 'ar' ? 'EN' : 'ع';
    renderStarters();
    renderTree();
    renderHint();
    renderBadges();
    resetLog();
    // the welcome block is regenerated only when the chat is empty
    if (el.messages.children.length === 1 && el.messages.firstChild.classList.contains('welcome')) {
      el.messages.innerHTML = '';
      renderWelcome();
    }
    setStatus(App.Agent.isRunning());
  }

  /* ------------------------------------------------------------------ *
   * view switching (mobile)
   * ------------------------------------------------------------------ */
  function setView(view) {
    var panels = { chat: '.pane-chat', files: '.pane-code', log: '.pane-code', preview: '.pane-preview' };
    Array.prototype.forEach.call(document.querySelectorAll('.pane'), function (p) {
      p.classList.remove('active');
    });
    var target = document.querySelector(panels[view] || '.chat-panel');
    if (target) target.classList.add('active');
    Array.prototype.forEach.call(document.querySelectorAll('.mtab'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-view') === view);
    });
    if (view === 'log') switchTab('log');
    if (view === 'files') switchTab('files');
  }

  function switchTab(name) {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === name);
    });
    document.getElementById('tabFiles').classList.toggle('hidden', name !== 'files');
    document.getElementById('tabLog').classList.toggle('hidden', name !== 'log');
  }

  /* ------------------------------------------------------------------ *
   * boot
   * ------------------------------------------------------------------ */
  function cache() {
    el = {
      messages: document.getElementById('messages'),
      chatScroll: document.getElementById('chatScroll'),
      prompt: document.getElementById('prompt'),
      btnSend: document.getElementById('btnSend'),
      btnStop: document.getElementById('btnStop'),
      btnZip: document.getElementById('btnZip'),
      btnLang: document.getElementById('btnLang'),
      btnSettings: document.getElementById('btnSettings'),
      btnNew: document.getElementById('btnNew'),
      modelBadge: document.getElementById('modelBadge'),
      statusBadge: document.getElementById('statusBadge'),
      keyHint: document.getElementById('keyHint'),
      starters: document.getElementById('starters'),
      fileTree: document.getElementById('fileTree'),
      filesCount: document.getElementById('filesCount'),
      viewerPath: document.getElementById('viewerPath'),
      viewerCode: document.getElementById('viewerCode'),
      btnCopy: document.getElementById('btnCopy'),
      stepLog: document.getElementById('stepLog'),
      preview: document.getElementById('preview'),
      previewEmpty: document.getElementById('previewEmpty'),
      btnReload: document.getElementById('btnReload'),
      btnOpen: document.getElementById('btnOpen'),
      settingsModal: document.getElementById('settingsModal'),
      selProvider: document.getElementById('selProvider'),
      inputKey: document.getElementById('inputKey'),
      inputModel: document.getElementById('inputModel'),
      modelList: document.getElementById('modelList'),
      inputBaseUrl: document.getElementById('inputBaseUrl'),
      fieldBaseUrl: document.getElementById('fieldBaseUrl'),
      chkReview: document.getElementById('chkReview'),
      chkDemo: document.getElementById('chkDemo'),
      btnSaveSettings: document.getElementById('btnSaveSettings'),
      btnCloseSettings: document.getElementById('btnCloseSettings'),
      btnClearProject: document.getElementById('btnClearProject'),
      btnTestKey: document.getElementById('btnTestKey'),
      testResult: document.getElementById('testResult'),
      linkGetKey: document.getElementById('linkGetKey')
    };
  }

  function bind() {
    el.btnSend.addEventListener('click', function () { send(el.prompt.value.trim()); });
    el.btnStop.addEventListener('click', function () { App.Agent.stop(); });
    el.prompt.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send(el.prompt.value.trim());
      }
    });
    el.btnZip.addEventListener('click', downloadZip);
    el.btnSettings.addEventListener('click', openSettings);
    el.btnNew.addEventListener('click', function () {
      if (App.Agent.isRunning()) App.Agent.stop();
      el.messages.innerHTML = '';
      state.messages = [];
      App.Agent.reset();
      resetLog();
      renderWelcome();
      el.prompt.focus();
    });
    el.btnCloseSettings.addEventListener('click', openSettingsClose);
    el.btnSaveSettings.addEventListener('click', commitSettings);
    el.btnTestKey.addEventListener('click', testKey);
    el.btnClearProject.addEventListener('click', function () {
      if (!window.confirm(t('confirmClear'))) return;
      state.files = {};
      state.selected = null;
      saveFiles();
      renderTree();
      renderPreview();
      el.viewerPath.textContent = '—';
      el.viewerCode.textContent = '';
      App.Agent.reset();
      resetLog();
    });
    el.selProvider.addEventListener('change', function () {
      var p = el.selProvider.value;
      el.inputKey.value = settings.keys[p] || '';
      el.inputModel.value = settings.models[p] || '';
      el.inputBaseUrl.value = settings.baseUrls[p] || DEFAULT_BASE[p];
      el.fieldBaseUrl.classList.toggle('hidden', p === 'gemini');
    });
    el.btnLang.addEventListener('click', function () {
      App.lang = App.lang === 'ar' ? 'en' : 'ar';
      try { localStorage.setItem(LS.lang, App.lang); } catch (e) {}
      applyLang();
    });
    el.btnReload.addEventListener('click', renderPreview);
    el.btnOpen.addEventListener('click', function () {
      var url = App.Preview.openInTab(state.files);
      if (url) window.open(url, '_blank', 'noopener');
    });
    el.btnCopy.addEventListener('click', function () {
      var text = state.files[state.selected] || '';
      if (navigator.clipboard) navigator.clipboard.writeText(text);
      el.btnCopy.textContent = t('copied');
      setTimeout(function () { el.btnCopy.textContent = t('copy'); }, 1200);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.mtab'), function (b) {
      b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
    });
    el.settingsModal.addEventListener('click', function (e) {
      if (e.target === el.settingsModal) openSettingsClose();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !el.settingsModal.classList.contains('hidden')) openSettingsClose();
    });
  }

  function boot() {
    cache();
    try {
      var savedLang = localStorage.getItem(LS.lang);
      if (savedLang === 'en' || savedLang === 'ar') App.lang = savedLang;
    } catch (e) {}
    state.files = loadFiles();
    bind();
    applyLang();
    resetLog();
    renderWelcome();
    renderTree();
    if (Object.keys(state.files).length) {
      var first = state.files['index.html'] != null ? 'index.html' : Object.keys(state.files).sort()[0];
      showFile(first);
      renderPreview();
    }
    // ?demo=1 opens straight into demo mode
    if (/[?&]demo=1/.test(location.search)) {
      settings.demo = true;
      saveSettings();
    }
    // small screens start on the chat panel
    if (window.matchMedia('(max-width: 780px)').matches) setView('chat');
    window.addEventListener('resize', function () {
      if (window.matchMedia('(max-width: 780px)').matches && !document.querySelector('.pane.active')) {
        setView('chat');
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  App.downloadZip = downloadZip;
  App.send = send;
  App.state = state;
})();
