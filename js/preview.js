/* Code Agent — turn the project files into a single self-contained preview document */
(function () {
  var App = (window.App = window.App || {});

  function isLocal(url) {
    if (!url) return false;
    if (/^(https?:)?\/\//i.test(url)) return false;
    if (/^(data:|blob:|mailto:|tel:|#)/i.test(url)) return false;
    return true;
  }

  function normalize(p) {
    return String(p).replace(/^\.\//, '').replace(/^\//, '');
  }

  function dirOf(path) {
    var i = path.lastIndexOf('/');
    return i === -1 ? '' : path.slice(0, i + 1);
  }

  // resolve a relative href against the html file's own folder
  function resolve(base, href) {
    var clean = href.split('?')[0].split('#')[0];
    var joined = (base + clean).split('/');
    var out = [];
    joined.forEach(function (part) {
      if (part === '..') out.pop();
      else if (part !== '.' && part !== '') out.push(part);
    });
    return out.join('/');
  }

  var ERROR_HOOK =
    '<script>(function(){' +
    'function send(kind,msg){try{parent.postMessage({__codeAgentPreview:1,kind:kind,message:String(msg)},\'*\');}catch(e){}}' +
    'window.addEventListener("error",function(e){send("error",(e.message||"script error")+(e.lineno?(" @ line "+e.lineno):""));});' +
    'window.addEventListener("unhandledrejection",function(e){send("error","unhandled promise: "+(e.reason&&e.reason.message||e.reason));});' +
    'var ce=console.error;console.error=function(){send("console",Array.prototype.join.call(arguments," "));ce.apply(console,arguments);};' +
    '})();<\/script>';

  function pickEntry(files) {
    if (files['index.html'] != null) return 'index.html';
    var names = Object.keys(files);
    for (var i = 0; i < names.length; i++) if (/\.html?$/i.test(names[i])) return names[i];
    return null;
  }

  function inlineHtml(entryPath, html, files) {
    var base = dirOf(entryPath);

    // <link rel="stylesheet" href="...">
    html = html.replace(/<link\b[^>]*>/gi, function (tag) {
      if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) return tag;
      var m = tag.match(/href\s*=\s*["']([^"']+)["']/i);
      if (!m || !isLocal(m[1])) return tag;
      var target = resolve(base, m[1]);
      var css = files[target] != null ? files[target] : files[normalize(m[1])];
      if (css == null) return tag;
      return '<style data-from="' + target + '">\n' + css + '\n</style>';
    });

    // <script src="..."></script>
    html = html.replace(/<script\b([^>]*)>\s*<\/script>/gi, function (tag, attrs) {
      var m = attrs.match(/src\s*=\s*["']([^"']+)["']/i);
      if (!m || !isLocal(m[1])) return tag;
      var target = resolve(base, m[1]);
      var js = files[target] != null ? files[target] : files[normalize(m[1])];
      if (js == null) return tag;
      var keep = /type\s*=\s*["']module["']/i.test(attrs) ? ' type="module"' : '';
      return '<script' + keep + ' data-from="' + target + '">\n' + js + '\n<\/script>';
    });

    // local images that happen to be SVG text files
    html = html.replace(/<img\b[^>]*>/gi, function (tag) {
      var m = tag.match(/src\s*=\s*["']([^"']+)["']/i);
      if (!m || !isLocal(m[1])) return tag;
      var target = resolve(base, m[1]);
      var svg = files[target];
      if (svg == null || !/\.svg$/i.test(target)) return tag;
      return tag.replace(m[1], 'data:image/svg+xml;utf8,' + encodeURIComponent(svg));
    });

    return html;
  }

  function build(files) {
    var entry = pickEntry(files);
    if (!entry) return null;
    var html = inlineHtml(entry, files[entry], files);
    if (/<head[^>]*>/i.test(html)) html = html.replace(/<head([^>]*)>/i, '<head$1>' + ERROR_HOOK);
    else html = ERROR_HOOK + html;
    return { entry: entry, html: html };
  }

  function openInTab(files) {
    var built = build(files);
    if (!built) return null;
    var blob = new Blob([built.html], { type: 'text/html' });
    return URL.createObjectURL(blob);
  }

  App.Preview = { build: build, openInTab: openInTab, pickEntry: pickEntry };
})();
