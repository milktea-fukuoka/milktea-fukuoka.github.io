/* milk tea — small page renderer (template + state) */
(function () {
  function get(scope, path) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    var parts = path.split('.'), v = scope;
    for (var i = 0; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  var RE = /\{\{([^}]+)\}\}/g;
  function interp(str, scope) {
    return str.replace(RE, function (_, p) { var v = get(scope, p); return v == null ? '' : String(v); });
  }
  function proc(node, scope, out) {
    if (node.nodeType === 3) { out.appendChild(document.createTextNode(interp(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    if (node.tagName === 'TEMPLATE' && node.hasAttribute('data-for')) {
      var m = (node.getAttribute('data-for') || '').match(/\{\{([^}]+)\}\}/);
      var list = m ? get(scope, m[1]) : null, as = node.getAttribute('data-as');
      (list || []).forEach(function (item, i) {
        var s = Object.create(scope); s[as] = item; s.$index = i;
        node.content.childNodes.forEach(function (c) { proc(c, s, out); });
      });
      return;
    }
    if (node.tagName === 'TEMPLATE' && node.hasAttribute('data-if')) {
      var mm = (node.getAttribute('data-if') || '').match(/\{\{([^}]+)\}\}/);
      if (mm && get(scope, mm[1])) node.content.childNodes.forEach(function (c) { proc(c, scope, out); });
      return;
    }
    var el = node.namespaceURI === 'http://www.w3.org/2000/svg' ? document.createElementNS(node.namespaceURI, node.localName) : document.createElement(node.localName);
    var valueAfter = null;
    for (var a = 0; a < node.attributes.length; a++) {
      var at = node.attributes[a], name = at.name, val = at.value;
      if (/^hint-/.test(name)) continue;
      var whole = val.match(/^\s*\{\{([^}]+)\}\}\s*$/);
      if (/^on[a-z]+$/i.test(name) && whole) {
        var fn = get(scope, whole[1]);
        if (typeof fn === 'function') el.addEventListener(name.slice(2).toLowerCase(), fn);
        continue;
      }
      var v = interp(val, scope);
      if (name === 'value' && node.tagName === 'SELECT') { valueAfter = v; continue; }
      el.setAttribute(name, v);
    }
    var kids = node.tagName === 'TEMPLATE' ? node.content.childNodes : node.childNodes;
    kids.forEach(function (c) { proc(c, scope, el); });
    if (valueAfter !== null) el.value = valueAfter;
    out.appendChild(el);
  }
  window.DCLogic = function (props) { this.props = props || {}; this.state = {}; };
  window.DCLogic.prototype.setState = function (p) {
    var self = this;
    Object.assign(this.state, typeof p === 'function' ? p(this.state) : p);
    if (!this._q) { this._q = true; Promise.resolve().then(function () { self._q = false; self._render(); }); }
  };
  window.startPage = function (Component) {
    var tpl = document.getElementById('tpl'), app = document.getElementById('app');
    var c = new Component({});
    c._render = function () {
      var frag = document.createDocumentFragment(); var vals = c.renderVals() || {};
      tpl.content.childNodes.forEach(function (n) { proc(n, vals, frag); });
      app.replaceChildren(frag);
    };
    c._render();
    if (c.componentDidMount) c.componentDidMount();
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  };
})();
