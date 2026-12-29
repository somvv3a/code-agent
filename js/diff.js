/* Code Agent — tiny line diff (LCS) used to show what a change does */
(function () {
  var App = (window.App = window.App || {});

  function splitLines(text) {
    if (text == null) return [];
    return String(text).replace(/\r\n/g, '\n').split('\n');
  }

  function lcsDiff(a, b) {
    var n = a.length, m = b.length;
    // guard: fall back to a coarse diff on very large inputs
    if (n * m > 1200000) {
      return [{ t: 'del', text: a.join('\n') }, { t: 'add', text: b.join('\n') }];
    }
    var dp = [];
    for (var i = 0; i <= n; i++) dp.push(new Uint32Array(m + 1));
    for (i = n - 1; i >= 0; i--) {
      for (var j = m - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    var out = [], x = 0, y = 0;
    while (x < n && y < m) {
      if (a[x] === b[y]) { out.push({ t: 'eq', text: a[x] }); x++; y++; }
      else if (dp[x + 1][y] >= dp[x][y + 1]) { out.push({ t: 'del', text: a[x] }); x++; }
      else { out.push({ t: 'add', text: b[y] }); y++; }
    }
    while (x < n) { out.push({ t: 'del', text: a[x++] }); }
    while (y < m) { out.push({ t: 'add', text: b[y++] }); }
    return out;
  }

  function compute(oldText, newText) {
    return lcsDiff(splitLines(oldText), splitLines(newText));
  }

  function stats(ops) {
    var add = 0, del = 0;
    ops.forEach(function (op) {
      if (op.t === 'add') add += 1;
      if (op.t === 'del') del += 1;
    });
    return { add: add, del: del };
  }

  // Collapse long runs of unchanged lines so a big file stays readable.
  function condense(ops, context) {
    context = context == null ? 2 : context;
    var out = [], keep = new Array(ops.length).fill(false), i;
    for (i = 0; i < ops.length; i++) {
      if (ops[i].t === 'eq') continue;
      for (var k = Math.max(0, i - context); k <= Math.min(ops.length - 1, i + context); k++) keep[k] = true;
    }
    var hidden = 0;
    for (i = 0; i < ops.length; i++) {
      if (keep[i]) {
        if (hidden) { out.push({ t: 'gap', text: '… ' + hidden }); hidden = 0; }
        out.push(ops[i]);
      } else hidden += 1;
    }
    if (hidden) out.push({ t: 'gap', text: '… ' + hidden });
    return out;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderHtml(ops) {
    return condense(ops)
      .map(function (op) {
        var sign = op.t === 'add' ? '+' : op.t === 'del' ? '-' : op.t === 'gap' ? ' ' : ' ';
        var cls = op.t === 'add' ? 'add' : op.t === 'del' ? 'del' : op.t === 'gap' ? 'gap' : 'eq';
        return '<span class="dl ' + cls + '">' + sign + ' ' + escapeHtml(op.text) + '</span>';
      })
      .join('');
  }

  App.Diff = { compute: compute, stats: stats, renderHtml: renderHtml, splitLines: splitLines };
})();
