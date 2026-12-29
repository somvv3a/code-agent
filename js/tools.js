/* Code Agent — the tool set the model can call, and their executor.
   Five small tools, the same idea the strong open-source agents use:
   read, list, write, edit (search/replace), delete. Nothing else. */
(function () {
  var App = (window.App = window.App || {});

  var LIMITS = { maxFiles: 80, maxFileBytes: 200000, maxPathLength: 120 };

  var specs = [
    {
      name: 'write_file',
      description:
        'Create a file or replace its whole content. Use this for new files and full rewrites. Path is relative, e.g. index.html or css/style.css.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative file path, e.g. index.html' },
          content: { type: 'string', description: 'The complete file content' }
        },
        required: ['path', 'content']
      }
    },
    {
      name: 'edit_file',
      description:
        'Replace one exact snippet inside an existing file. `find` must appear exactly once in the file, character for character. Use this for small targeted changes instead of rewriting the whole file.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative file path' },
          find: { type: 'string', description: 'The exact existing text to replace (must be unique)' },
          replace: { type: 'string', description: 'The new text that takes its place' }
        },
        required: ['path', 'find', 'replace']
      }
    },
    {
      name: 'read_file',
      description: 'Read one file so you can see its current content before editing it.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Relative file path' } },
        required: ['path']
      }
    },
    {
      name: 'list_files',
      description: 'List every file in the project with its size. Call this first when you are unsure what exists.',
      parameters: { type: 'object', properties: {} }
    },
    {
      name: 'delete_file',
      description: 'Delete one file from the project.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Relative file path' } },
        required: ['path']
      }
    }
  ];

  function toGeminiDeclarations() {
    return specs.map(function (s) {
      return { name: s.name, description: s.description, parameters: s.parameters };
    });
  }
  function toAnthropicTools() {
    return specs.map(function (s) {
      return { name: s.name, description: s.description, input_schema: s.parameters };
    });
  }
  function toOpenAITools() {
    return specs.map(function (s) {
      return { type: 'function', function: { name: s.name, description: s.description, parameters: s.parameters } };
    });
  }

  function normalizePath(raw) {
    var p = String(raw == null ? '' : raw).trim();
    p = p.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
    if (!p) return { error: 'path is empty' };
    if (p.indexOf('..') !== -1) return { error: 'path must stay inside the project (no ..)' };
    if (p.length > LIMITS.maxPathLength) return { error: 'path is too long' };
    if (!/^[A-Za-z0-9._\-\/]+$/.test(p)) return { error: 'path may only contain letters, numbers, dot, dash, underscore and slash' };
    return { path: p };
  }

  function fileList(project) {
    return Object.keys(project).sort(function (a, b) {
      return a.localeCompare(b);
    });
  }

  /**
   * Execute one tool call.
   * project: plain object path -> content (mutated in place)
   * returns { text, change } where change describes what happened for the UI
   */
  function execute(name, args, project) {
    args = args || {};
    try {
      if (name === 'list_files') {
        var names = fileList(project);
        if (!names.length) return { text: 'The project is empty. Create index.html first.' };
        return {
          text: names.map(function (p) { return p + ' (' + project[p].length + ' chars)'; }).join('\n')
        };
      }

      var np = normalizePath(args.path);
      if (np.error) return { text: 'Error: ' + np.error };
      var path = np.path;

      if (name === 'read_file') {
        if (project[path] == null) {
          return { text: 'Error: ' + path + ' does not exist. Files: ' + (fileList(project).join(', ') || '(none)') };
        }
        return { text: project[path] === '' ? '(file is empty)' : project[path] };
      }

      if (name === 'write_file') {
        if (typeof args.content !== 'string') return { text: 'Error: content must be a string' };
        if (args.content.length > LIMITS.maxFileBytes) return { text: 'Error: file is too large (over ' + LIMITS.maxFileBytes + ' characters). Split it.' };
        if (project[path] == null && fileList(project).length >= LIMITS.maxFiles) {
          return { text: 'Error: too many files (' + LIMITS.maxFiles + ' max)' };
        }
        var before = project[path] == null ? null : project[path];
        if (before === args.content) {
          return { text: path + ' already has exactly this content, nothing changed' };
        }
        project[path] = args.content;
        return {
          text: (before == null ? 'Created ' : 'Updated ') + path + ' (' + args.content.split('\n').length + ' lines)',
          change: { type: before == null ? 'create' : 'write', path: path, before: before, after: args.content }
        };
      }

      if (name === 'edit_file') {
        if (project[path] == null) return { text: 'Error: ' + path + ' does not exist. Use write_file to create it.' };
        if (typeof args.find !== 'string' || !args.find) return { text: 'Error: find must be a non-empty string' };
        if (typeof args.replace !== 'string') return { text: 'Error: replace must be a string' };
        var src = project[path];
        var at = src.indexOf(args.find);
        if (at === -1) return { text: 'Error: that text was not found in ' + path + '. Read the file again and copy the exact snippet.' };
        if (src.indexOf(args.find, at + 1) !== -1) {
          return { text: 'Error: that text appears more than once in ' + path + '. Include more surrounding lines so it is unique.' };
        }
        var updated = src.slice(0, at) + args.replace + src.slice(at + args.find.length);
        if (updated.length > LIMITS.maxFileBytes) return { text: 'Error: file would be too large' };
        project[path] = updated;
        return {
          text: 'Edited ' + path,
          change: { type: 'edit', path: path, before: src, after: updated }
        };
      }

      if (name === 'delete_file') {
        if (project[path] == null) return { text: 'Error: ' + path + ' does not exist' };
        var gone = project[path];
        delete project[path];
        return { text: 'Deleted ' + path, change: { type: 'delete', path: path, before: gone, after: null } };
      }

      return { text: 'Error: unknown tool "' + name + '"' };
    } catch (err) {
      return { text: 'Error: ' + (err && err.message ? err.message : String(err)) };
    }
  }

  App.Tools = {
    specs: specs,
    execute: execute,
    normalizePath: normalizePath,
    toGeminiDeclarations: toGeminiDeclarations,
    toAnthropicTools: toAnthropicTools,
    toOpenAITools: toOpenAITools,
    LIMITS: LIMITS
  };
})();
