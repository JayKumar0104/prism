// PRISM lab runtime: a small template engine on top of React.
//
// The lab's view lives in an HTML <template>. Inside it:
//   {{ path }}                       inserts a value returned by renderVals() (dotted lookup only)
//   attr="{{ path }}"                passes the raw value (numbers, functions, objects)
//   attr="text {{ path }} text"      builds a string (used for inline styles)
//   onClick="{{ fn }}"               event handlers (React camelCase names, case-insensitive here)
//   <sc-if value="{{ cond }}">       renders children when cond is truthy
//   <sc-for list="{{ items }}" as="item">   repeats children; {{ item.x }} and {{ $index }} in scope
// The logic is a class extending PrismRuntime.Component with a renderVals() method that returns
// everything the template needs. State, setState and lifecycle methods are React's.
//
// Build: npm install && npm run build   (writes ../prism-runtime.js)
import React from 'react';
import { createRoot } from 'react-dom/client';

const EVENTS = {};
['Click', 'PointerDown', 'PointerUp', 'PointerMove', 'KeyDown', 'Change', 'Input', 'Toggle'].forEach((n) => { EVENTS['on' + n.toLowerCase()] = 'on' + n; });
const RENAME = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', 'xlink:href': 'xlinkHref' };

function lookup(vals, path, scope) {
  path = path.trim();
  if (path === 'true') return true;
  if (path === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
  const parts = path.split('.');
  let cur = parts[0] in scope ? scope : vals;
  for (const p of parts) { if (cur == null) return undefined; cur = cur[p]; }
  return cur;
}

function interp(str, vals, scope) {
  const whole = str.match(/^\s*\{\{([^}]+)\}\}\s*$/);
  if (whole) return lookup(vals, whole[1], scope);
  return str.replace(/\{\{([^}]+)\}\}/g, (_, p) => { const v = lookup(vals, p, scope); return v == null ? '' : String(v); });
}

function styleObj(s) {
  const o = {};
  String(s).split(';').forEach((decl) => {
    const i = decl.indexOf(':'); if (i < 0) return;
    const k = decl.slice(0, i).trim(); const v = decl.slice(i + 1).trim(); if (!k) return;
    const key = k.startsWith('--') ? k : k.replace(/^-webkit-/, 'Webkit-').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    o[key] = v.replace(/!important/, '').trim();
  });
  return o;
}

function build(node, vals, scope) {
  if (node.nodeType === 3) {
    const t = node.nodeValue;
    return t.includes('{{') ? interp(t, vals, scope) : t;
  }
  if (node.nodeType !== 1) return null;
  const tag = node.localName;
  if (tag === 'sc-if') {
    return interp(node.getAttribute('value'), vals, scope) ? React.createElement(React.Fragment, null, ...kids(node, vals, scope)) : null;
  }
  if (tag === 'sc-for') {
    const list = interp(node.getAttribute('list'), vals, scope) || [];
    const as = node.getAttribute('as');
    return list.map((it, i) => React.createElement(React.Fragment, { key: i }, ...kids(node, vals, Object.assign({}, scope, { [as]: it, $index: i }))));
  }
  const props = {};
  for (const a of Array.from(node.attributes)) {
    let n = a.name; const raw = a.value;
    if (n.startsWith('hint-')) continue;
    const v = raw.includes('{{') ? interp(raw, vals, scope) : raw;
    if (EVENTS[n]) { props[EVENTS[n]] = v; continue; }
    if (n === 'style') { props.style = styleObj(v); continue; }
    if (n === 'ref') { if (typeof v === 'function') props.ref = v; continue; }
    props[RENAME[n] || n] = v;
  }
  return React.createElement(tag, props, ...kids(node, vals, scope));
}

function kids(node, vals, scope) { return Array.from(node.childNodes).map((c) => build(c, vals, scope)); }

class Component extends React.Component {
  render() {
    return React.createElement(React.Fragment, null, ...kids(this.constructor.template, this.renderVals(), {}));
  }
}

function mount(target, template, ComponentClass, props) {
  ComponentClass.template = template.content || template;
  createRoot(target).render(React.createElement(ComponentClass, props || {}));
}

window.PrismRuntime = { Component, mount, React };
