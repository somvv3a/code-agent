/* Code Agent — the loop.
   One request = model turn -> tool calls -> tool results -> model turn -> …
   until the model stops asking for tools, the user stops it, or we hit the cap. */
(function () {
  var App = (window.App = window.App || {});

  var SYSTEM = [
    'You are a coding agent that builds websites inside a web page, for a user who is watching.',
    'You work on a project made only of plain text files (HTML, CSS, JS, JSON, SVG). There is no build step and no package install: the files must work when opened directly.',
    '',
    'Rules:',
    '1. index.html is the entry point. Create it first if it does not exist.',
    '2. Keep CSS and JS in separate files (styles.css, app.js) instead of one giant HTML file, unless the user asks for one file.',
    '3. Use write_file to create a file or rewrite it completely, edit_file for a small change inside an existing file. Read a file before editing it if you are not sure of its exact content.',
    '4. Write complete, working code. No placeholders, no "TODO", no "rest of the code here".',
    '5. No external build tools. External CDN links (fonts, icons, chart libraries) are allowed, but the page must still work if they fail.',
    '6. Design like a professional: real spacing, a coherent palette, responsive layout, hover states, and a little motion.',
    '7. Use real-looking Arabic content when the user writes in Arabic, with correct RTL markup (dir="rtl").',
    '8. When the work is done, stop calling tools and reply with two or three short lines: what you built, which files, and one idea for the next step.',
    '9. Always answer the user in the language they used (Egyptian Arabic if they write Arabic).'
  ].join('\n');

  var Agent = {
    running: false,
    steps: 0,
    MAX_STEPS: 24,
    provider: null,
    controller: null,
    hooks: null,
    history: [],

    reset: function () {
      this.provider = null;
      this.steps = 0;
      this.history = [];
      if (this.controller) {
        try { this.controller.abort(); } catch (e) {}
      }
    },

    stop: function () {
      if (this.controller) {
        try { this.controller.abort(); } catch (e) {}
      }
    },

    isRunning: function () {
      return this.running;
    },

    _toolSummary: function (name, args) {
      if (name === 'write_file') return 'write_file ' + (args.path || '?') + ' · ' + String(args.content || '').split('\n').length + ' lines';
      if (name === 'edit_file') return 'edit_file ' + (args.path || '?');
      if (name === 'delete_file') return 'delete_file ' + (args.path || '?');
      if (name === 'read_file') return 'read_file ' + (args.path || '?');
      if (name === 'list_files') return 'list_files';
      return name;
    },

    _errorHint: function (err) {
      var msg = (err && err.message) || String(err);
      if (/API key not valid|API_KEY_INVALID|invalid x-api-key|authentication/i.test(msg)) {
        return msg + ' — ' + (App.lang === 'ar' ? 'المفتاح مش صح أو متوقف. افتح الإعدادات وحط مفتاح جديد.' : 'The key is wrong or disabled. Open settings and paste a fresh key.');
      }
      if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
        return msg + ' — ' + (App.lang === 'ar' ? 'المتصفح منع الطلب (CORS) أو الشبكة قطعت. جرّب مزوّد تاني من الإعدادات.' : 'The browser blocked the request (CORS) or the network dropped. Try another provider in settings.');
      }
      if (/quota|RESOURCE_EXHAUSTED|rate limit|429/i.test(msg)) {
        return msg + ' — ' + (App.lang === 'ar' ? 'وصلت لحد الاستخدام المجاني. استنى شوية أو غيّر الموديل.' : 'Free-tier limit reached. Wait a bit or switch models.');
      }
      return msg;
    },

    run: function (userText, files) {
      var self = this;
      if (this.running) return Promise.resolve();
      this.running = true;
      this.steps = 0;
      this.controller = new AbortController();
      var signal = this.controller.signal;
      var hooks = this.hooks;
      var settings = App.settings;

      if (!this.provider) this.provider = App.Providers.create(settings, SYSTEM);

      hooks.onState(true);

      var pending = null;
      var first = true;

      function loop() {
        if (signal.aborted) return Promise.resolve({ stopped: true });
        if (self.steps >= self.MAX_STEPS) {
          hooks.onLog({ kind: 'warn', text: App.t('maxSteps') });
          return Promise.resolve({ stopped: true });
        }
        self.steps += 1;
        hooks.onStep(self.steps);

        var turnOpts = { signal: signal };
        if (first) turnOpts.input = userText;
        else turnOpts.toolResults = pending;

        return self.provider
          .turn(turnOpts)
          .then(function (turn) {
            if (turn.text) hooks.onText(turn.text);
            if (!turn.calls || !turn.calls.length) return { done: true };
            pending = [];
            var chain = Promise.resolve();
            turn.calls.forEach(function (call) {
              chain = chain.then(function () {
                if (signal.aborted) return null;
                return self.runTool(call, files, signal).then(function (result) {
                  pending.push({ name: call.name, callId: call.callId, text: result.text });
                });
              });
            });
            return chain.then(function () {
              first = false;
              if (signal.aborted) return { stopped: true };
              return loop();
            });
          })
          .catch(function (err) {
            if (err && (err.name === 'AbortError' || signal.aborted)) return { stopped: true };
            hooks.onError(self._errorHint(err));
            return { error: true };
          });
      }

      return loop().then(function (outcome) {
        self.running = false;
        self.controller = null;
        hooks.onState(false, outcome);
        return outcome;
      });
    },

    runTool: function (call, files, signal) {
      var self = this;
      var hooks = this.hooks;
      var name = call.name;
      var args = call.args || {};

      hooks.onLog({ kind: 'tool', text: this._toolSummary(name, args), detail: name === 'write_file' || name === 'edit_file' ? args : null });

      var mutating = name === 'write_file' || name === 'edit_file' || name === 'delete_file';
      var approval = Promise.resolve(true);
      if (mutating && App.settings.review && hooks.onApproval) {
        approval = hooks.onApproval({
          tool: name,
          args: args,
          before: args.path != null && files[App.Tools.normalizePath(args.path).path] != null
            ? files[App.Tools.normalizePath(args.path).path]
            : null,
          after: name === 'write_file' ? args.content : null
        });
      }

      return approval.then(function (ok) {
        if (signal.aborted) return { text: 'stopped' };
        if (!ok) {
          hooks.onLog({ kind: 'warn', text: App.t('toolRejected') });
          return { text: 'The user rejected this change. Do not retry it as-is; ask what they want instead.' };
        }
        var result = App.Tools.execute(name, args, files);
        hooks.onLog({ kind: 'result', text: result.text });
        if (result.change) {
          hooks.onChange(result.change);
        }
        return result;
      });
    }
  };

  App.Agent = Agent;
  App.SYSTEM_PROMPT = SYSTEM;
})();
