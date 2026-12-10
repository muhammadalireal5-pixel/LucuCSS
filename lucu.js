/**
 * LucuCSS runtime  (.cute  ->  real CSS, in the browser)
 *
 * Compiles indentation-based .cute files into plain CSS and injects it as <style>.
 * Works with Live Server / any static host. No build step, no Python.
 *
 * Features
 *   $variables           $brand #6c5ce7   ->  --brand + var(--brand)
 *   nesting + &          &:hover:  .child:
 *   state conditions     theme == "dark":   (driven by <html data-lucu-theme="dark">)
 *   @media shortcuts     @media mobile:   @media (max-width 600px):
 *   @mixin / @use        reusable declaration groups
 *   @keyframes, @font-face, @supports, @container
 *   shorthands           bg, px, py, mx, my, size, round
 *   comments             //  or  "# " (hash + space)
 *   <style type="text/lucu"> for inline sources (also works on file://)
 */
(function (root) {
    'use strict';

    const PREFIX = 'data-lucu-';

    const SHORTHANDS = {
        bg: p => ['background', p],
        px: p => [['padding-left', p], ['padding-right', p]],
        py: p => [['padding-top', p], ['padding-bottom', p]],
        mx: p => [['margin-left', p], ['margin-right', p]],
        my: p => [['margin-top', p], ['margin-bottom', p]],
        size: p => [['width', p], ['height', p]],
        round: p => ['border-radius', p],
    };

    const MEDIA_WORDS = {
        mobile: '(max-width: 640px)',
        tablet: '(max-width: 1024px)',
        desktop: '(min-width: 1025px)',
        dark: '(prefers-color-scheme: dark)',
        light: '(prefers-color-scheme: light)',
        'reduced-motion': '(prefers-reduced-motion: reduce)',
    };

    // ---------------------------------------------------------------- parsing
    function parse(text, file, warn) {
        const rootNode = { kind: 'root', children: [], indent: -1 };
        const stack = [rootNode];
        text.split(/\r?\n/).forEach((raw, i) => {
            const lineNo = i + 1;
            const line = raw.replace(/\t/g, '    ');
            const t = line.trim();
            if (!t || t.startsWith('//') || t === '#' || t.startsWith('# ')) return;

            const indent = line.length - line.trimStart().length;
            while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
            const parent = stack[stack.length - 1];

            if (t.endsWith(':')) {
                const node = { kind: 'block', text: t.slice(0, -1).trim(), children: [], indent, line: lineNo };
                parent.children.push(node);
                stack.push(node);
            } else {
                if (parent.kind === 'root' && !t.startsWith('$') && !t.startsWith('@')) {
                    warn(`${file}:${lineNo} declaration outside a block: "${t}"`);
                    return;
                }
                parent.children.push({ kind: 'decl', text: t.replace(/;$/, ''), line: lineNo });
            }
        });
        return rootNode;
    }

    // --------------------------------------------------------------- helpers
    const subVars = v => v.replace(/\$([\w-]+)/g, 'var(--$1)');

    function declToCss(text) {
        // "color red"  |  "color: red"  |  "$brand #fff"
        const m = text.match(/^(\S+?):?\s+(.+)$/);
        if (!m) return [[text, '']];
        let [, prop, val] = m;
        val = subVars(val.trim());
        if (prop.startsWith('$')) return [['--' + prop.slice(1), val]];
        const sh = SHORTHANDS[prop];
        if (sh) {
            const r = sh(val);
            return Array.isArray(r[0]) ? r : [r];
        }
        return [[prop, val]];
    }

    function splitCommas(s) {
        const out = []; let depth = 0, cur = '';
        for (const ch of s) {
            if (ch === '(' || ch === '[') depth++;
            if (ch === ')' || ch === ']') depth--;
            if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
        }
        if (cur.trim()) out.push(cur.trim());
        return out;
    }

    function resolveSelectors(parents, text) {
        const parts = splitCommas(text);
        const base = parents.length ? parents : [''];
        const out = [];
        for (const p of base) for (const t of parts) {
            if (t.includes('&')) out.push(t.replace(/&/g, p));
            else out.push(p ? p + ' ' + t : t);
        }
        return out;
    }

    // "theme == 'dark' and size != small"  ->  attribute selector chain
    function parseCondition(text) {
        const parts = text.split(/\s+and\s+/);
        let guard = '';
        for (const p of parts) {
            const m = p.match(/^([\w-]+)\s*(==|!=)\s*["']?([^"']+?)["']?$/);
            if (!m) return null;
            const sel = `[${PREFIX}${m[1]}="${m[3]}"]`;
            guard += m[2] === '==' ? sel : `:not(${sel})`;
        }
        return guard;
    }

    function withGuard(sel, guard) {
        if (!guard) return sel;
        const m = sel.match(/^(html|:root)(?![\w-])([\s\S]*)$/);
        return m ? ':root' + guard + m[2] : ':root' + guard + ' ' + sel;
    }

    function mediaQuery(q) {
        q = q.trim();
        const words = q.split(/\s+/);
        if (words.every(w => MEDIA_WORDS[w] || w === 'and')) {
            return words.map(w => MEDIA_WORDS[w] || 'and').join(' ');
        }
        return q.replace(/\(\s*([\w-]+)\s+(?![<>=])([^():]+?)\s*\)/g, '($1: $2)');
    }

    const indentBlock = s => s.split('\n').map(l => (l ? '  ' + l : l)).join('\n');

    // -------------------------------------------------------------- compiling
    function compile(text, file = 'inline', warn = console.warn) {
        const tree = parse(text, file, warn);
        const mixins = {};

        for (const n of tree.children) {
            if (n.kind === 'block' && n.text.startsWith('@mixin')) {
                mixins[n.text.slice(6).trim()] = n;
            }
        }

        function collectDecls(node, seen = []) {
            const out = [];
            for (const c of node.children) {
                if (c.kind !== 'decl') continue;
                if (c.text.startsWith('@use')) {
                    const name = c.text.slice(4).trim();
                    if (!mixins[name]) warn(`${file}:${c.line} unknown mixin "${name}"`);
                    else if (seen.includes(name)) warn(`${file}:${c.line} mixin "${name}" is recursive`);
                    else out.push(...collectDecls(mixins[name], [...seen, name]));
                } else out.push(...declToCss(c.text));
            }
            return out;
        }

        const fmt = decls => decls.map(([p, v]) => `  ${p}: ${v};`).join('\n');

        function body(node, selectors, guard, out) {
            const decls = collectDecls(node);
            if (selectors.length && decls.length) {
                out.push(`${selectors.map(s => withGuard(s, guard)).join(',\n')} {\n${fmt(decls)}\n}`);
            }
            for (const c of node.children) {
                if (c.kind !== 'block') continue;
                const t = c.text;

                if (t.startsWith('@mixin')) continue;

                if (/^@(media|supports|container|layer)\b/.test(t)) {
                    const at = t.match(/^@([\w-]+)\s*(.*)$/);
                    const query = at[1] === 'media' ? mediaQuery(at[2]) : at[2];
                    const inner = [];
                    body(c, selectors, guard, inner);
                    if (inner.length) out.push(`@${at[1]} ${query} {\n${indentBlock(inner.join('\n\n'))}\n}`);
                } else if (/^@(keyframes|font-face|property)\b/.test(t)) {
                    out.push(rawAt(c));
                } else if (t.startsWith('@')) {
                    warn(`${file}:${c.line} unknown at-rule "${t}"`);
                } else {
                    const cond = parseCondition(t);
                    if (cond !== null) {
                        if (!selectors.length) warn(`${file}:${c.line} condition "${t}" outside a selector`);
                        body(c, selectors, guard + cond, out);
                    } else {
                        body(c, resolveSelectors(selectors, t), guard, out);
                    }
                }
            }
        }

        function rawAt(node) {
            const inner = [];
            const decls = collectDecls(node);
            if (decls.length) inner.push(fmt(decls));
            for (const c of node.children) {
                if (c.kind === 'block') {
                    inner.push(`${c.text} {\n${fmt(collectDecls(c))}\n}`);
                }
            }
            return `${node.text.startsWith('@') ? node.text : '@' + node.text} {\n${indentBlock(inner.join('\n'))}\n}`;
        }

        const out = [];
        const rootVars = collectDecls(tree);
        if (rootVars.length) out.push(`:root {\n${fmt(rootVars)}\n}`);
        body(tree, [], '', out);
        return out.join('\n\n') + '\n';
    }

    // ---------------------------------------------------------------- runtime
    const lucu = {
        compile,

        get(key) {
            return document.documentElement.getAttribute(PREFIX + key);
        },

        set(key, value, opts = {}) {
            document.documentElement.setAttribute(PREFIX + key, value);
            if (opts.persist) {
                try { localStorage.setItem('lucu:' + key, value); } catch (e) { /* private mode */ }
            }
            document.dispatchEvent(new CustomEvent('lucu:change', { detail: { key, value } }));
        },

        // lucu.toggle('theme', 'light', 'dark')
        toggle(key, a, b, opts) {
            this.set(key, this.get(key) === a ? b : a, opts);
        },

        restore(keys) {
            for (const key of keys) {
                try {
                    const v = localStorage.getItem('lucu:' + key);
                    if (v !== null) document.documentElement.setAttribute(PREFIX + key, v);
                } catch (e) { /* ignore */ }
            }
        },

        async init() {
            const sources = [];
            document.querySelectorAll('link[rel="stylesheet/lucu"], style[type="text/lucu"]').forEach(el => {
                if (el.tagName === 'LINK') sources.push({ el, name: el.getAttribute('href') });
                else sources.push({ el, name: 'inline', text: el.textContent });
            });

            // <html data-lucu-persist="theme"> restores saved state
            const persist = document.documentElement.getAttribute('data-lucu-persist');
            if (persist) this.restore(persist.split(',').map(s => s.trim()));

            await Promise.all(sources.map(async s => {
                if (s.text !== undefined) return;
                try {
                    const r = await fetch(s.name);
                    if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
                    s.text = await r.text();
                } catch (e) {
                    console.error(`[lucu] could not load ${s.name}: ${e.message}` +
                        (location.protocol === 'file:' ? ' (file:// blocks fetch; use Live Server or <style type="text/lucu">)' : ''));
                    s.text = '';
                }
            }));

            for (const s of sources) {
                const style = document.createElement('style');
                style.setAttribute('data-lucu-src', s.name);
                style.textContent = compile(s.text, s.name);
                s.el.after(style);
            }
            document.documentElement.setAttribute('data-lucu-ready', '');
            document.dispatchEvent(new CustomEvent('lucu:ready'));
        },
    };

    // declarative state:  <button data-lucu-set="theme:dark">   <button data-lucu-toggle="theme:light,dark">
    function wireActions() {
        document.addEventListener('click', e => {
            const setEl = e.target.closest('[data-lucu-set]');
            if (setEl) {
                const [k, v] = setEl.getAttribute('data-lucu-set').split(':');
                lucu.set(k.trim(), v.trim(), { persist: true });
            }
            const togEl = e.target.closest('[data-lucu-toggle]');
            if (togEl) {
                const [k, vals] = togEl.getAttribute('data-lucu-toggle').split(':');
                const [a, b] = vals.split(',').map(s => s.trim());
                lucu.toggle(k.trim(), a, b, { persist: true });
            }
        });
    }

    if (typeof module !== 'undefined' && module.exports) module.exports = lucu;
    if (typeof document !== 'undefined') {
        root.lucu = lucu;
        wireActions();
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => lucu.init());
        else lucu.init();
    }
})(typeof window !== 'undefined' ? window : globalThis);
