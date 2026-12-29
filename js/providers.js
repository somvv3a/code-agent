/* Code Agent — model providers.
   Every provider exposes the same two methods:
     reset()
     turn({ input, toolResults, signal }) -> { text, calls: [{ name, args, callId }] }
   so the agent loop never knows which model it is driving. */
(function () {
  var App = (window.App = window.App || {});

  function ApiError(message, status, body) {
    var e = new Error(message);
    e.name = 'ApiError';
    e.status = status;
    e.body = body;
    return e;
  }

  function postJSON(url, body, headers, signal) {
    return fetch(url, {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}),
      body: JSON.stringify(body),
      signal: signal
    }).then(function (res) {
      return res.text().then(function (raw) {
        var data = null;
        try { data = raw ? JSON.parse(raw) : null; } catch (e) { /* not JSON */ }
        if (!res.ok) {
          var errObj = Array.isArray(data) ? (data[0] && data[0].error) : (data && data.error);
          var msg = (errObj && (errObj.message || errObj.type)) || raw || ('HTTP ' + res.status);
          throw ApiError('HTTP ' + res.status + ': ' + String(msg).replace(/\s+/g, ' ').slice(0, 400), res.status, data);
        }
        return data;
      });
    }, function (err) {
      // network / CORS failure: keep the browser's own words, they are the clue
      throw ApiError('Network error: ' + ((err && err.message) || String(err)), 0, null);
    });
  }

  function parseArgs(a) {
    if (a == null) return {};
    if (typeof a === 'string') {
      try { return JSON.parse(a); } catch (e) { return {}; }
    }
    return a;
  }

  /* ------------------------------------------------------------------ *
   * Google Gemini — models.generateContent (documented REST surface)
   * POST /v1beta/models/{model}:generateContent
   * body: { contents, systemInstruction, tools:[{functionDeclarations}], generationConfig }
   * reply: candidates[0].content.parts[] -> { text } | { functionCall:{ name, args } }
   * ------------------------------------------------------------------ */
  function GeminiProvider(cfg) {
    this.cfg = cfg;
    this.contents = [];
  }

  GeminiProvider.prototype.reset = function () {
    this.contents = [];
  };

  GeminiProvider.prototype.turn = function (opts) {
    var self = this;

    if (opts.input != null) {
      this.contents.push({ role: 'user', parts: [{ text: String(opts.input) }] });
    }
    if (opts.toolResults && opts.toolResults.length) {
      this.contents.push({
        role: 'user',
        parts: opts.toolResults.map(function (r) {
          return { functionResponse: { name: r.name, response: { result: r.text } } };
        })
      });
    }

    var base = (this.cfg.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
    var model = (this.cfg.model || 'gemini-3-flash-preview').replace(/^models\//, '');
    var url = base + '/models/' + encodeURIComponent(model) + ':generateContent';

    var body = {
      contents: this.contents,
      generationConfig: { temperature: 0.4, maxOutputTokens: 32768 }
    };
    if (this.cfg.system) body.systemInstruction = { parts: [{ text: this.cfg.system }] };
    body.tools = [{ functionDeclarations: App.Tools.toGeminiDeclarations() }];

    return postJSON(url, body, { 'x-goog-api-key': this.cfg.apiKey }, opts.signal).then(function (data) {
      if (!data) throw ApiError('Empty response body from Gemini', 0, null);

      var cand = (data.candidates || [])[0];
      if (!cand) {
        var blocked = data.promptFeedback && (data.promptFeedback.blockReason || data.promptFeedback.blockReasonMessage);
        throw ApiError(
          'Gemini returned no candidates' + (blocked ? ' (blocked: ' + blocked + ')' : ''),
          0,
          data
        );
      }

      var parts = (cand.content && cand.content.parts) || [];
      // keep the model turn in history exactly as returned, so the next call is valid
      if (parts.length) self.contents.push({ role: 'model', parts: parts });

      var texts = [];
      var calls = [];
      parts.forEach(function (p, i) {
        if (p && p.text && !p.thought) texts.push(p.text);
        if (p && p.functionCall) {
          calls.push({
            name: p.functionCall.name,
            args: parseArgs(p.functionCall.args),
            callId: 'fc_' + Date.now() + '_' + i
          });
        }
      });

      if (!texts.length && !calls.length) {
        var why = cand.finishReason ? ' (finishReason: ' + cand.finishReason + ')' : '';
        throw ApiError('Gemini returned no text and no tool call' + why, 0, data);
      }

      return { text: texts.join('\n').trim(), calls: calls };
    });
  };

  /* ------------------------------------------------------------------ *
   * Anthropic — Messages API with tool use
   * ------------------------------------------------------------------ */
  function AnthropicProvider(cfg) {
    this.cfg = cfg;
    this.messages = [];
  }

  AnthropicProvider.prototype.reset = function () {
    this.messages = [];
  };

  AnthropicProvider.prototype.turn = function (opts) {
    var self = this;
    if (opts.input != null) this.messages.push({ role: 'user', content: String(opts.input) });
    if (opts.toolResults && opts.toolResults.length) {
      this.messages.push({
        role: 'user',
        content: opts.toolResults.map(function (r) {
          return { type: 'tool_result', tool_use_id: r.callId, content: r.text };
        })
      });
    }
    var body = {
      model: this.cfg.model,
      max_tokens: 8000,
      system: this.cfg.system,
      tools: App.Tools.toAnthropicTools(),
      messages: this.messages
    };
    var url = (this.cfg.baseUrl || 'https://api.anthropic.com/v1').replace(/\/+$/, '') + '/messages';
    var headers = {
      'x-api-key': this.cfg.apiKey,
      'anthropic-version': '2023-06-01',
      // lets the browser call the API directly instead of needing a proxy
      'anthropic-dangerous-direct-browser-access': 'true'
    };
    return postJSON(url, body, headers, opts.signal).then(function (data) {
      var blocks = (data && data.content) || [];
      if (!blocks.length) throw ApiError('Anthropic returned an empty message', 0, data);
      self.messages.push({ role: 'assistant', content: blocks });
      var texts = [], calls = [];
      blocks.forEach(function (b) {
        if (b.type === 'text') texts.push(b.text);
        if (b.type === 'tool_use') calls.push({ name: b.name, args: parseArgs(b.input), callId: b.id });
      });
      return { text: texts.join('\n').trim(), calls: calls };
    });
  };

  /* ------------------------------------------------------------------ *
   * OpenAI-compatible — /chat/completions with function calling
   * (OpenAI, OpenRouter, Groq, Together, a local Ollama gateway, …)
   * ------------------------------------------------------------------ */
  function OpenAIProvider(cfg) {
    this.cfg = cfg;
    this.messages = [];
  }

  OpenAIProvider.prototype.reset = function () {
    this.messages = [];
  };

  OpenAIProvider.prototype.turn = function (opts) {
    var self = this;
    if (opts.input != null) this.messages.push({ role: 'user', content: String(opts.input) });
    if (opts.toolResults && opts.toolResults.length) {
      opts.toolResults.forEach(function (r) {
        self.messages.push({ role: 'tool', tool_call_id: r.callId, content: r.text });
      });
    }
    var body = {
      model: this.cfg.model,
      messages: [{ role: 'system', content: this.cfg.system }].concat(this.messages),
      tools: App.Tools.toOpenAITools(),
      tool_choice: 'auto'
    };
    var base = (this.cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    var url = /\/chat\/completions$/.test(base) ? base : base + '/chat/completions';
    var headers = { Authorization: 'Bearer ' + this.cfg.apiKey };
    return postJSON(url, body, headers, opts.signal).then(function (data) {
      var msg = data && data.choices && data.choices[0] && data.choices[0].message;
      if (!msg) throw ApiError('Unexpected response shape from the API', 0, data);
      self.messages.push(msg);
      var calls = (msg.tool_calls || []).map(function (tc) {
        return { name: tc.function && tc.function.name, args: parseArgs(tc.function && tc.function.arguments), callId: tc.id };
      });
      return { text: (msg.content || '').trim(), calls: calls };
    });
  };

  function create(settings, system) {
    var cfg = {
      apiKey: settings.apiKey,
      model: settings.model,
      baseUrl: settings.baseUrl,
      system: system
    };
    if (settings.provider === 'anthropic') return new AnthropicProvider(cfg);
    if (settings.provider === 'openai') return new OpenAIProvider(cfg);
    return new GeminiProvider(cfg);
  }

  App.Providers = {
    create: create,
    Gemini: GeminiProvider,
    Anthropic: AnthropicProvider,
    OpenAI: OpenAIProvider,
    defaults: {
      gemini: { model: 'gemini-3-flash-preview', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
      anthropic: { model: 'claude-sonnet-5-6', baseUrl: 'https://api.anthropic.com/v1' },
      openai: { model: '', baseUrl: 'https://api.openai.com/v1' }
    }
  };
})();
