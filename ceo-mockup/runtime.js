/* Tiny runtime that renders a Design Component template in the browser:
   {{holes}}, <sc-for>, <sc-if>, onClick/onChange handlers and setState. */
(function () {
  var tplEl = document.getElementById('dc-template');
  var logicEl = document.getElementById('dc-logic');
  var root = document.getElementById('dc-root');
  var handlers = [];
  window.__dcH = handlers;
  window.__dcSilent = 0;

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (s) {
    var next = typeof s === 'function' ? s(this.state) : s;
    for (var k in next) this.state[k] = next[k];
    if (!window.__dcSilent) render();
  };
  DCLogic.prototype.forceUpdate = function () { render(); };

  var Comp = new Function('DCLogic', logicEl.textContent + '\n;return Component;')(DCLogic);
  var comp = new Comp({});

  function resolve(path, scope) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    var parts = path.split('.');
    var v = scope;
    for (var i = 0; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function truthy(v) { return !!v && v !== 'false'; }

  function holes(s, scope) {
    s = s.replace(/(\s)(on[A-Z]\w*)="\{\{\s*([\w.$]+)\s*\}\}"/g, function (m, sp, ev, p) {
      var f = resolve(p, scope);
      if (typeof f !== 'function') return '';
      handlers.push(f);
      var id = handlers.length - 1;
      if (ev === 'onChange') return sp + 'oninput="__dcSilent=1;__dcH[' + id + '](event);__dcSilent=0"';
      return sp + ev.toLowerCase() + '="__dcH[' + id + '](event)"';
    });
    return s.replace(/\{\{\s*([\w.$]+)\s*\}\}/g, function (m, p) {
      var v = resolve(p, scope);
      return v == null || typeof v === 'function' ? '' : esc(v);
    });
  }

  function expand(s, scope) {
    s = s.replace(/<sc-if value="\{\{\s*([\w.]+)\s*\}\}"[^>]*>([\s\S]*?)<\/sc-if>/g, function (m, cond, inner) {
      return truthy(resolve(cond, scope)) ? inner : '';
    });
    s = s.replace(/<sc-for list="\{\{\s*([\w.]+)\s*\}\}" as="(\w+)"[^>]*>([\s\S]*?)<\/sc-for>/g, function (m, list, as, inner) {
      var items = resolve(list, scope) || [];
      return items.map(function (it, i) {
        var sc = Object.assign({}, scope); sc[as] = it; sc.$index = i;
        return holes(inner, sc);
      }).join('');
    });
    return holes(s, scope);
  }

  function render() {
    handlers.length = 0;
    var vals = comp.renderVals() || {};
    var html = expand(tplEl.textContent, vals)
      .replace(/\sdisabled="false"/g, '')
      .replace(/<textarea([^>]*?)\svalue="([^"]*)"([^>]*)><\/textarea>/g, '<textarea$1$3>$2</textarea>');
    root.innerHTML = html;
  }
  render();
})();
