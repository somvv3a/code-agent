/* Code Agent — demo mode.
   A scripted stand-in for the model so the whole loop (tools, diffs, preview,
   zip) can be tried with no key at all. It implements the same turn() interface
   as the real providers. It is clearly labelled as fake in the UI. */
(function () {
  var App = (window.App = window.App || {});

  function pick(text) {
    var t = String(text || '').toLowerCase();
    if (/متجر|ستور|shop|store|منتجات|products/.test(t)) return 'store';
    if (/داشبورد|لوحة|dashboard|admin|إدارة|ادارة/.test(t)) return 'dashboard';
    return 'landing';
  }

  /* ---------------- landing page ---------------- */
  function landingFiles() {
    var index = [
      '<!DOCTYPE html>',
      '<html lang="ar" dir="rtl">',
      '<head>',
      '  <meta charset="utf-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1">',
      '  <title>Nova — حلول برمجية</title>',
      '  <link rel="stylesheet" href="styles.css">',
      '</head>',
      '<body>',
      '  <header class="nav">',
      '    <div class="brand">Nova<span>.</span></div>',
      '    <nav>',
      '      <a href="#services">خدماتنا</a>',
      '      <a href="#work">أعمالنا</a>',
      '      <a href="#contact">تواصل</a>',
      '    </nav>',
      '    <a class="btn small" href="#contact">ابدأ مشروعك</a>',
      '  </header>',
      '',
      '  <section class="hero">',
      '    <div class="glow"></div>',
      '    <h1>بنبني برمجيات <span class="accent">بتشتغل</span> من أول مرة</h1>',
      '    <p>فريق صغير، شغل مركز: مواقع، تطبيقات، وأنظمة داخلية للشركات اللي مش بتقبل التأجيل.</p>',
      '    <div class="hero-actions">',
      '      <a class="btn" href="#contact">احجز مكالمة</a>',
      '      <a class="btn ghost" href="#work">شوف شغلنا</a>',
      '    </div>',
      '    <div class="stats">',
      '      <div><strong data-count="64">0</strong><span>مشروع مسلَّم</span></div>',
      '      <div><strong data-count="12">0</strong><span>عميل دائم</span></div>',
      '      <div><strong data-count="99">0</strong><span>% رضا</span></div>',
      '    </div>',
      '  </section>',
      '',
      '  <section id="services" class="section">',
      '    <h2>بنعمل إيه</h2>',
      '    <div class="cards">',
      '      <article class="card"><h3>مواقع سريعة</h3><p>صفحات خفيفة بتفتح في أقل من ثانية، ومبنية تظهر في جوجل.</p></article>',
      '      <article class="card"><h3>تطبيقات موبايل</h3><p>تطبيق واحد لأندرويد و iOS بكود واحد وتجربة أصلية.</p></article>',
      '      <article class="card"><h3>أنظمة داخلية</h3><p>لوحات تحكم ومخزون وفواتير، مربوطة بشغلك الحقيقي.</p></article>',
      '    </div>',
      '  </section>',
      '',
      '  <section id="work" class="section alt">',
      '    <h2>آخر أعمالنا</h2>',
      '    <div class="work">',
      '      <div class="tile"><span>متجر رياضي</span></div>',
      '      <div class="tile"><span>منصة كورسات</span></div>',
      '      <div class="tile"><span>لوحة مخزون</span></div>',
      '    </div>',
      '  </section>',
      '',
      '  <section id="contact" class="section">',
      '    <h2>قولنا على فكرتك</h2>',
      '    <form id="lead" class="form">',
      '      <input required name="name" placeholder="اسمك">',
      '      <input required type="email" name="email" placeholder="إيميلك">',
      '      <textarea required name="idea" rows="3" placeholder="فكرتك في سطرين"></textarea>',
      '      <button class="btn" type="submit">ابعت</button>',
      '      <p id="done" class="done" hidden>وصلنا طلبك، هنتواصل معاك.</p>',
      '    </form>',
      '  </section>',
      '',
      '  <footer class="footer">© 2026 Nova — كل الحقوق محفوظة</footer>',
      '  <script src="app.js"></script>',
      '</body>',
      '</html>'
    ].join('\n');

    var styles = [
      ':root {',
      '  --bg: #0b0d14;',
      '  --panel: #121622;',
      '  --line: #1f2534;',
      '  --text: #e8ecf6;',
      '  --muted: #98a2b8;',
      '  --accent: #7c5cff;',
      '}',
      '* { box-sizing: border-box; }',
      'body {',
      '  margin: 0;',
      '  background: var(--bg);',
      '  color: var(--text);',
      '  font-family: "Segoe UI", Tahoma, system-ui, sans-serif;',
      '  line-height: 1.7;',
      '}',
      'a { color: inherit; text-decoration: none; }',
      '.nav {',
      '  display: flex; align-items: center; gap: 24px;',
      '  padding: 18px 6vw; position: sticky; top: 0; z-index: 10;',
      '  background: rgba(11,13,20,.82); backdrop-filter: blur(10px);',
      '  border-bottom: 1px solid var(--line);',
      '}',
      '.brand { font-weight: 800; font-size: 22px; letter-spacing: -.5px; }',
      '.brand span { color: var(--accent); }',
      '.nav nav { display: flex; gap: 20px; margin-inline-start: auto; color: var(--muted); font-size: 15px; }',
      '.nav nav a:hover { color: var(--text); }',
      '.btn {',
      '  display: inline-block; padding: 12px 22px; border-radius: 12px;',
      '  background: var(--accent); color: #fff; font-weight: 600; border: 0; cursor: pointer;',
      '  transition: transform .18s ease, box-shadow .18s ease;',
      '}',
      '.btn:hover { transform: translateY(-2px); box-shadow: 0 12px 30px -12px var(--accent); }',
      '.btn.small { padding: 9px 16px; font-size: 14px; }',
      '.btn.ghost { background: transparent; border: 1px solid var(--line); color: var(--text); }',
      '.hero { position: relative; padding: 12vh 6vw 8vh; text-align: center; overflow: hidden; }',
      '.glow {',
      '  position: absolute; inset: -30% 20% auto; height: 460px;',
      '  background: radial-gradient(circle, rgba(124,92,255,.35), transparent 65%);',
      '  filter: blur(20px); animation: float 9s ease-in-out infinite;',
      '}',
      '@keyframes float { 50% { transform: translateY(30px) scale(1.08); } }',
      '.hero h1 { font-size: clamp(30px, 5vw, 58px); line-height: 1.25; margin: 0 0 16px; }',
      '.accent { color: var(--accent); }',
      '.hero p { color: var(--muted); max-width: 620px; margin: 0 auto 28px; font-size: 18px; }',
      '.hero-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }',
      '.stats { display: flex; gap: 44px; justify-content: center; margin-top: 60px; flex-wrap: wrap; }',
      '.stats div { display: flex; flex-direction: column; }',
      '.stats strong { font-size: 34px; }',
      '.stats span { color: var(--muted); font-size: 14px; }',
      '.section { padding: 10vh 6vw; }',
      '.section.alt { background: var(--panel); }',
      '.section h2 { font-size: clamp(24px, 3vw, 34px); margin: 0 0 28px; }',
      '.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 18px; }',
      '.card {',
      '  background: var(--panel); border: 1px solid var(--line); border-radius: 18px; padding: 26px;',
      '  transition: transform .2s ease, border-color .2s ease;',
      '}',
      '.card:hover { transform: translateY(-4px); border-color: var(--accent); }',
      '.card h3 { margin: 0 0 8px; font-size: 19px; }',
      '.card p { margin: 0; color: var(--muted); font-size: 15px; }',
      '.work { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 18px; }',
      '.tile {',
      '  height: 190px; border-radius: 18px; display: grid; place-items: center;',
      '  background: linear-gradient(135deg, #1b2130, #2a1f4d); border: 1px solid var(--line);',
      '  font-weight: 600; color: var(--muted);',
      '}',
      '.form { display: grid; gap: 12px; max-width: 520px; }',
      '.form input, .form textarea {',
      '  background: var(--panel); border: 1px solid var(--line); border-radius: 12px;',
      '  padding: 13px 15px; color: var(--text); font: inherit;',
      '}',
      '.form input:focus, .form textarea:focus { outline: 2px solid var(--accent); border-color: transparent; }',
      '.done { color: #59d99a; margin: 4px 0 0; }',
      '.footer { padding: 30px 6vw; color: var(--muted); border-top: 1px solid var(--line); font-size: 14px; }',
      '@media (max-width: 720px) {',
      '  .nav nav { display: none; }',
      '  .stats { gap: 28px; }',
      '}'
    ].join('\n');

    var js = [
      '// counters animate when they come into view',
      'var counters = document.querySelectorAll("[data-count]");',
      'var io = new IntersectionObserver(function (entries) {',
      '  entries.forEach(function (entry) {',
      '    if (!entry.isIntersecting) return;',
      '    var el = entry.target;',
      '    var target = Number(el.dataset.count);',
      '    var start = performance.now();',
      '    function tick(now) {',
      '      var p = Math.min(1, (now - start) / 900);',
      '      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));',
      '      if (p < 1) requestAnimationFrame(tick);',
      '    }',
      '    requestAnimationFrame(tick);',
      '    io.unobserve(el);',
      '  });',
      '});',
      'counters.forEach(function (c) { io.observe(c); });',
      '',
      'document.getElementById("lead").addEventListener("submit", function (e) {',
      '  e.preventDefault();',
      '  document.getElementById("done").hidden = false;',
      '  e.target.reset();',
      '});'
    ].join('\n');

    return { 'index.html': index, 'styles.css': styles, 'app.js': js };
  }

  /* ---------------- store ---------------- */
  function storeFiles() {
    var index = [
      '<!DOCTYPE html>',
      '<html lang="ar" dir="rtl">',
      '<head>',
      '  <meta charset="utf-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1">',
      '  <title>Rush — متجر ملابس رياضية</title>',
      '  <link rel="stylesheet" href="styles.css">',
      '</head>',
      '<body>',
      '  <header class="bar">',
      '    <div class="logo">RUSH</div>',
      '    <input id="search" type="search" placeholder="دوّر على منتج…">',
      '    <button id="cartBtn" class="cart">السلة <b id="cartCount">0</b></button>',
      '  </header>',
      '',
      '  <section class="filters">',
      '    <button class="chip active" data-cat="all">الكل</button>',
      '    <button class="chip" data-cat="shirt">تيشيرتات</button>',
      '    <button class="chip" data-cat="shoe">أحذية</button>',
      '    <button class="chip" data-cat="acc">إكسسوار</button>',
      '  </section>',
      '',
      '  <main id="grid" class="grid"></main>',
      '',
      '  <aside id="drawer" class="drawer" hidden>',
      '    <h2>سلة الشراء</h2>',
      '    <ul id="cartList"></ul>',
      '    <div class="total">الإجمالي: <b id="total">0</b> ج.م</div>',
      '    <button class="primary" id="checkout">إتمام الطلب</button>',
      '  </aside>',
      '',
      '  <script src="app.js"></script>',
      '</body>',
      '</html>'
    ].join('\n');

    var styles = [
      ':root { --bg:#0f1117; --card:#171a24; --line:#252a38; --text:#eef1f8; --muted:#9aa4bb; --accent:#ff4d5e; }',
      '* { box-sizing: border-box; }',
      'body { margin:0; background:var(--bg); color:var(--text); font-family:"Segoe UI",Tahoma,system-ui,sans-serif; }',
      '.bar { display:flex; align-items:center; gap:16px; padding:16px 5vw; border-bottom:1px solid var(--line); position:sticky; top:0; background:rgba(15,17,23,.9); backdrop-filter:blur(8px); z-index:5; }',
      '.logo { font-weight:900; letter-spacing:3px; color:var(--accent); }',
      '#search { flex:1; max-width:420px; margin-inline-start:auto; background:var(--card); border:1px solid var(--line); border-radius:10px; padding:10px 14px; color:var(--text); font:inherit; }',
      '.cart { background:var(--card); border:1px solid var(--line); color:var(--text); border-radius:10px; padding:10px 16px; cursor:pointer; }',
      '.cart b { color:var(--accent); }',
      '.filters { display:flex; gap:10px; padding:18px 5vw; flex-wrap:wrap; }',
      '.chip { background:transparent; border:1px solid var(--line); color:var(--muted); border-radius:999px; padding:8px 18px; cursor:pointer; font:inherit; }',
      '.chip.active, .chip:hover { color:#fff; border-color:var(--accent); }',
      '.grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:18px; padding:0 5vw 60px; }',
      '.product { background:var(--card); border:1px solid var(--line); border-radius:16px; overflow:hidden; display:flex; flex-direction:column; transition:transform .18s ease, border-color .18s ease; }',
      '.product:hover { transform:translateY(-4px); border-color:var(--accent); }',
      '.thumb { height:150px; display:grid; place-items:center; font-size:44px; background:linear-gradient(135deg,#20263a,#2f1c26); }',
      '.body { padding:14px 16px 18px; display:flex; flex-direction:column; gap:6px; }',
      '.name { font-weight:600; }',
      '.price { color:var(--accent); font-weight:700; }',
      '.add { margin-top:6px; background:var(--accent); color:#fff; border:0; border-radius:10px; padding:9px; cursor:pointer; font:inherit; font-weight:600; }',
      '.drawer { position:fixed; inset-inline-end:0; top:0; bottom:0; width:min(360px,90vw); background:var(--card); border-inline-start:1px solid var(--line); padding:22px; display:flex; flex-direction:column; gap:14px; z-index:9; }',
      '.drawer ul { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:10px; overflow:auto; }',
      '.drawer li { display:flex; justify-content:space-between; font-size:14px; border-bottom:1px dashed var(--line); padding-bottom:8px; }',
      '.total { margin-top:auto; font-size:17px; }',
      '.primary { background:var(--accent); color:#fff; border:0; border-radius:12px; padding:12px; font:inherit; font-weight:700; cursor:pointer; }'
    ].join('\n');

    var js = [
      'var PRODUCTS = [',
      '  { id: 1, name: "تيشيرت كلاسيك أسود", price: 450, cat: "shirt", icon: "👕" },',
      '  { id: 2, name: "تيشيرت أوفرسايز رمادي", price: 520, cat: "shirt", icon: "👕" },',
      '  { id: 3, name: "حذاء ركض أحمر", price: 1450, cat: "shoe", icon: "👟" },',
      '  { id: 4, name: "حذاء تدريب أسود", price: 1290, cat: "shoe", icon: "👟" },',
      '  { id: 5, name: "كاب رياضي", price: 220, cat: "acc", icon: "🧢" },',
      '  { id: 6, name: "شنطة جيم", price: 380, cat: "acc", icon: "🎒" }',
      '];',
      '',
      'var state = { cat: "all", q: "", cart: {} };',
      'var grid = document.getElementById("grid");',
      'var drawer = document.getElementById("drawer");',
      '',
      'function money(n) { return n.toLocaleString("ar-EG"); }',
      '',
      'function render() {',
      '  var list = PRODUCTS.filter(function (p) {',
      '    return (state.cat === "all" || p.cat === state.cat) &&',
      '      (state.q === "" || p.name.indexOf(state.q) !== -1);',
      '  });',
      '  grid.innerHTML = list.map(function (p) {',
      '    return \'<article class="product"><div class="thumb">\' + p.icon +',
      '      \'</div><div class="body"><div class="name">\' + p.name +',
      '      \'</div><div class="price">\' + money(p.price) + \' ج.م</div>\' +',
      '      \'<button class="add" data-id="\' + p.id + \'">أضف للسلة</button></div></article>\';',
      '  }).join("");',
      '}',
      '',
      'function renderCart() {',
      '  var ids = Object.keys(state.cart);',
      '  var total = 0;',
      '  document.getElementById("cartList").innerHTML = ids.map(function (id) {',
      '    var p = PRODUCTS.find(function (x) { return String(x.id) === id; });',
      '    var qty = state.cart[id];',
      '    total += p.price * qty;',
      '    return "<li><span>" + p.name + " × " + qty + "</span><span>" + money(p.price * qty) + "</span></li>";',
      '  }).join("");',
      '  document.getElementById("total").textContent = money(total);',
      '  var count = ids.reduce(function (s, id) { return s + state.cart[id]; }, 0);',
      '  document.getElementById("cartCount").textContent = count;',
      '}',
      '',
      'document.addEventListener("click", function (e) {',
      '  var add = e.target.closest(".add");',
      '  if (add) {',
      '    var id = add.dataset.id;',
      '    state.cart[id] = (state.cart[id] || 0) + 1;',
      '    renderCart();',
      '    drawer.hidden = false;',
      '  }',
      '  var chip = e.target.closest(".chip");',
      '  if (chip) {',
      '    document.querySelectorAll(".chip").forEach(function (c) { c.classList.remove("active"); });',
      '    chip.classList.add("active");',
      '    state.cat = chip.dataset.cat;',
      '    render();',
      '  }',
      '});',
      '',
      'document.getElementById("search").addEventListener("input", function (e) {',
      '  state.q = e.target.value.trim();',
      '  render();',
      '});',
      'document.getElementById("cartBtn").addEventListener("click", function () { drawer.hidden = !drawer.hidden; });',
      'document.getElementById("checkout").addEventListener("click", function () {',
      '  if (!Object.keys(state.cart).length) return;',
      '  alert("تم تسجيل الطلب — هنكلمك لتأكيد التوصيل.");',
      '  state.cart = {};',
      '  renderCart();',
      '});',
      '',
      'render();',
      'renderCart();'
    ].join('\n');

    return { 'index.html': index, 'styles.css': styles, 'app.js': js };
  }

  /* ---------------- dashboard ---------------- */
  function dashboardFiles() {
    var index = [
      '<!DOCTYPE html>',
      '<html lang="ar" dir="rtl">',
      '<head>',
      '  <meta charset="utf-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1">',
      '  <title>لوحة الإدارة</title>',
      '  <link rel="stylesheet" href="styles.css">',
      '</head>',
      '<body>',
      '  <div class="shell">',
      '    <aside class="side">',
      '      <div class="brand">لوحة</div>',
      '      <nav>',
      '        <a class="active" href="#">نظرة عامة</a>',
      '        <a href="#">الطلبات</a>',
      '        <a href="#">العملاء</a>',
      '        <a href="#">التقارير</a>',
      '      </nav>',
      '    </aside>',
      '    <main class="main">',
      '      <header class="head">',
      '        <h1>نظرة عامة</h1>',
      '        <span class="pill">آخر تحديث: الآن</span>',
      '      </header>',
      '      <section class="kpis">',
      '        <div class="kpi"><span>إيراد الشهر</span><strong>184,500 ج.م</strong><em class="up">+12%</em></div>',
      '        <div class="kpi"><span>طلبات</span><strong>1,284</strong><em class="up">+6%</em></div>',
      '        <div class="kpi"><span>عملاء جدد</span><strong>312</strong><em class="down">-3%</em></div>',
      '        <div class="kpi"><span>متوسط الطلب</span><strong>143 ج.م</strong><em class="up">+2%</em></div>',
      '      </section>',
      '      <section class="panel">',
      '        <h2>المبيعات آخر ٧ أيام</h2>',
      '        <canvas id="chart" height="220"></canvas>',
      '      </section>',
      '      <section class="panel">',
      '        <h2>أحدث الطلبات</h2>',
      '        <table>',
      '          <thead><tr><th>#</th><th>العميل</th><th>الحالة</th><th>المبلغ</th></tr></thead>',
      '          <tbody id="rows"></tbody>',
      '        </table>',
      '      </section>',
      '    </main>',
      '  </div>',
      '  <script src="app.js"></script>',
      '</body>',
      '</html>'
    ].join('\n');

    var styles = [
      ':root { --bg:#0e1016; --panel:#151925; --line:#232a3a; --text:#e9edf7; --muted:#94a0b8; --accent:#37d0a0; }',
      '* { box-sizing:border-box; }',
      'body { margin:0; background:var(--bg); color:var(--text); font-family:"Segoe UI",Tahoma,system-ui,sans-serif; }',
      '.shell { display:grid; grid-template-columns:230px 1fr; min-height:100vh; }',
      '.side { background:var(--panel); border-inline-end:1px solid var(--line); padding:24px 18px; }',
      '.brand { font-weight:800; font-size:20px; margin-bottom:28px; color:var(--accent); }',
      '.side nav { display:flex; flex-direction:column; gap:6px; }',
      '.side a { color:var(--muted); padding:10px 14px; border-radius:10px; text-decoration:none; font-size:15px; }',
      '.side a.active, .side a:hover { background:rgba(55,208,160,.12); color:var(--text); }',
      '.main { padding:28px 4vw 60px; }',
      '.head { display:flex; align-items:center; justify-content:space-between; margin-bottom:22px; }',
      '.head h1 { margin:0; font-size:26px; }',
      '.pill { background:var(--panel); border:1px solid var(--line); border-radius:999px; padding:6px 14px; font-size:13px; color:var(--muted); }',
      '.kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:16px; margin-bottom:22px; }',
      '.kpi { background:var(--panel); border:1px solid var(--line); border-radius:16px; padding:18px; display:flex; flex-direction:column; gap:6px; }',
      '.kpi span { color:var(--muted); font-size:14px; }',
      '.kpi strong { font-size:24px; }',
      '.kpi em { font-style:normal; font-size:13px; }',
      '.up { color:var(--accent); }',
      '.down { color:#ff6b7a; }',
      '.panel { background:var(--panel); border:1px solid var(--line); border-radius:16px; padding:20px; margin-bottom:20px; }',
      '.panel h2 { margin:0 0 16px; font-size:18px; }',
      'canvas { width:100%; }',
      'table { width:100%; border-collapse:collapse; font-size:14px; }',
      'th { text-align:start; color:var(--muted); font-weight:500; padding-bottom:10px; border-bottom:1px solid var(--line); }',
      'td { padding:12px 0; border-bottom:1px dashed var(--line); }',
      '.badge { padding:4px 10px; border-radius:999px; font-size:12px; }',
      '.paid { background:rgba(55,208,160,.15); color:var(--accent); }',
      '.pending { background:rgba(255,193,94,.15); color:#ffc15e; }',
      '@media (max-width:820px) { .shell { grid-template-columns:1fr; } .side { display:flex; align-items:center; gap:14px; overflow:auto; } .side nav { flex-direction:row; } .brand { margin:0; } }'
    ].join('\n');

    var js = [
      'var ORDERS = [',
      '  { id: "1042", name: "أحمد سيد", status: "paid", amount: 640 },',
      '  { id: "1041", name: "منة الله", status: "pending", amount: 1290 },',
      '  { id: "1040", name: "كريم فؤاد", status: "paid", amount: 220 },',
      '  { id: "1039", name: "سارة عادل", status: "paid", amount: 980 }',
      '];',
      '',
      'document.getElementById("rows").innerHTML = ORDERS.map(function (o) {',
      '  var cls = o.status === "paid" ? "paid" : "pending";',
      '  var label = o.status === "paid" ? "مدفوع" : "قيد الانتظار";',
      '  return "<tr><td>#" + o.id + "</td><td>" + o.name + "</td><td><span class=\\"badge " + cls + "\\">" + label + "</span></td><td>" + o.amount + " ج.م</td></tr>";',
      '}).join("");',
      '',
      'var canvas = document.getElementById("chart");',
      'var ctx = canvas.getContext("2d");',
      'var data = [42, 58, 51, 73, 66, 88, 95];',
      'var labels = ["السبت", "الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة"];',
      '',
      'function draw() {',
      '  var w = canvas.width = canvas.offsetWidth;',
      '  var h = canvas.height;',
      '  ctx.clearRect(0, 0, w, h);',
      '  var max = Math.max.apply(null, data) * 1.15;',
      '  var bar = (w - 60) / data.length;',
      '  ctx.font = "12px Segoe UI";',
      '  data.forEach(function (v, i) {',
      '    var bh = (v / max) * (h - 50);',
      '    var x = 40 + i * bar;',
      '    var y = h - 30 - bh;',
      '    var g = ctx.createLinearGradient(0, y, 0, h - 30);',
      '    g.addColorStop(0, "#37d0a0");',
      '    g.addColorStop(1, "rgba(55,208,160,.15)");',
      '    ctx.fillStyle = g;',
      '    ctx.fillRect(x, y, bar * 0.55, bh);',
      '    ctx.fillStyle = "#94a0b8";',
      '    ctx.fillText(labels[i], x - 4, h - 10);',
      '  });',
      '}',
      'draw();',
      'window.addEventListener("resize", draw);'
    ].join('\n');

    return { 'index.html': index, 'styles.css': styles, 'app.js': js };
  }

  function planFor(kind) {
    var files = kind === 'store' ? storeFiles() : kind === 'dashboard' ? dashboardFiles() : landingFiles();
    var names = Object.keys(files);
    var turns = [];

    turns.push({
      text:
        kind === 'store'
          ? 'تمام. هبني متجر ملابس رياضية بصفحة واحدة: شبكة منتجات، بحث، فلتر أقسام، وسلة بتتحفظ في المتصفح. هبدأ بملف الصفحة.'
          : kind === 'dashboard'
          ? 'تمام. هعمل لوحة إدارة: سايدبار، كروت إحصائيات، رسم بياني على canvas، وجدول طلبات. هبدأ بالهيكل.'
          : 'تمام. هبني لاندنج بيج لشركة برمجيات: هيرو، خدمات، أعمال، وفورم تواصل، مع حركة بسيطة. هبدأ بالهيكل.',
      calls: [{ name: 'write_file', args: { path: 'index.html', content: files['index.html'] } }]
    });

    turns.push({
      text: 'الهيكل جاهز. دلوقتي التنسيق في ملف CSS منفصل.',
      calls: [{ name: 'write_file', args: { path: 'styles.css', content: files['styles.css'] } }]
    });

    turns.push({
      text: 'آخر حاجة: السلوك في ملف JS.',
      calls: [{ name: 'write_file', args: { path: 'app.js', content: files['app.js'] } }]
    });

    turns.push({
      text:
        'خلص. الملفات: ' +
        names.join('، ') +
        '. المعاينة على الشمال بتتحدث لوحدها، وتقدر تحمّل المشروع ZIP أو تعدّل عليه من الشجرة. لو عايز أزود سكشن تاني أو أغيّر الألوان، اكتبلي.',
      calls: []
    });

    return turns;
  }

  function MockProvider() {
    this.turns = [];
    this.index = 0;
  }

  MockProvider.prototype.reset = function () {
    this.turns = [];
    this.index = 0;
  };

  MockProvider.prototype.turn = function (opts) {
    var self = this;
    if (opts.input != null) {
      this.turns = planFor(pick(opts.input));
      this.index = 0;
    }
    var turn = this.turns[this.index++] || { text: 'خلصنا.', calls: [] };
    var calls = (turn.calls || []).map(function (c, i) {
      return { name: c.name, args: c.args, callId: 'mock_' + self.index + '_' + i };
    });
    return new Promise(function (resolve) {
      setTimeout(function () {
        resolve({ text: turn.text || '', calls: calls });
      }, 550 + Math.random() * 450);
    });
  };

  App.MockProvider = MockProvider;
  App.mockPlan = planFor;
})();
