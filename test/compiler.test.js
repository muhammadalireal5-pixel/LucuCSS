'use strict';
// Run with: npm test   (uses Node's built-in test runner, no dependencies)
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const lucu = require('../lucu.js');

// compile and collect warnings; normalise whitespace so tests don't depend on formatting
function build(src) {
    const warnings = [];
    const css = lucu.compile(src, 'test.cute', m => warnings.push(m));
    return { css, flat: css.replace(/\s+/g, ' ').trim(), warnings };
}

test('basic rule, kebab props kept, colon optional', () => {
    const { flat } = build('.a:\n    color red\n    margin-top: 4px\n');
    assert.equal(flat, '.a { color: red; margin-top: 4px; }');
});

test('values keep spaces, commas and parentheses', () => {
    const { flat } = build('.a:\n    box-shadow 0 1px 2px rgba(0,0,0,.1), 0 2px 4px red\n');
    assert.match(flat, /box-shadow: 0 1px 2px rgba\(0,0,0,\.1\), 0 2px 4px red;/);
});

test('nesting makes descendant selectors', () => {
    const { flat } = build('.a:\n    color red\n    .b:\n        color blue\n');
    assert.match(flat, /\.a \.b \{ color: blue; \}/);
});

test('& attaches pseudo-classes and modifiers', () => {
    const { flat } = build('.a:\n    &:hover:\n        color red\n    &.on:\n        color blue\n');
    assert.match(flat, /\.a:hover \{ color: red; \}/);
    assert.match(flat, /\.a\.on \{ color: blue; \}/);
});

test('comma selectors multiply with parents', () => {
    const { flat } = build('.a, .b:\n    .c, .d:\n        color red\n');
    assert.match(flat, /\.a \.c,\s*\.a \.d,\s*\.b \.c,\s*\.b \.d \{/);
});

test('variables become custom properties and var()', () => {
    const { flat } = build('$brand #fff\n.a:\n    color $brand\n');
    assert.match(flat, /:root \{ --brand: #fff; \}/);
    assert.match(flat, /\.a \{ color: var\(--brand\); \}/);
});

test('state condition compiles to an attribute selector', () => {
    const { flat } = build('.a:\n    color red\n    theme == "dark":\n        color white\n');
    assert.match(flat, /:root\[data-lucu-theme="dark"\] \.a \{ color: white; \}/);
});

test('!= and "and" conditions combine', () => {
    const { flat } = build('.a:\n    theme == dark and size != small:\n        color red\n');
    assert.match(flat, /:root\[data-lucu-theme="dark"\]:not\(\[data-lucu-size="small"\]\) \.a/);
});

test('condition on :root can override variables', () => {
    const { flat } = build(':root:\n    theme == "dark":\n        $bg #000\n');
    assert.match(flat, /:root\[data-lucu-theme="dark"\] \{ --bg: #000; \}/);
});

test('@media shortcuts and (prop value) syntax', () => {
    assert.match(build('.a:\n    @media mobile:\n        color red\n').flat, /@media \(max-width: 640px\) \{ \.a \{ color: red; \} \}/);
    assert.match(build('.a:\n    @media (min-width 600px) and (max-width 900px):\n        color red\n').flat,
        /@media \(min-width: 600px\) and \(max-width: 900px\)/);
});

test('modern range media syntax is left alone', () => {
    assert.match(build('.a:\n    @media (width >= 600px):\n        color red\n').flat, /@media \(width >= 600px\)/);
});

test('@mixin / @use expands declarations', () => {
    const { flat, warnings } = build('@mixin m:\n    display flex\n    gap 4px\n.a:\n    @use m\n    color red\n');
    assert.match(flat, /\.a \{ display: flex; gap: 4px; color: red; \}/);
    assert.deepEqual(warnings, []);
});

test('unknown mixin warns with file:line', () => {
    const { warnings } = build('.a:\n    @use nope\n');
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /test\.cute:2 unknown mixin "nope"/);
});

test('recursive mixin warns instead of hanging', () => {
    const { warnings } = build('@mixin a:\n    @use a\n.x:\n    @use a\n');
    assert.ok(warnings.some(w => /recursive/.test(w)));
});

test('@keyframes', () => {
    const { flat } = build('@keyframes spin:\n    from:\n        opacity 0\n    to:\n        opacity 1\n');
    assert.match(flat, /@keyframes spin \{ from \{ opacity: 0; \} to \{ opacity: 1; \} \}/);
});

test('shorthands expand', () => {
    const { flat } = build('.a:\n    bg red\n    px 4px\n    size 10px\n    round 3px\n');
    assert.match(flat, /background: red;/);
    assert.match(flat, /padding-left: 4px; padding-right: 4px;/);
    assert.match(flat, /width: 10px; height: 10px;/);
    assert.match(flat, /border-radius: 3px;/);
});

test('comments: // and "# " are ignored, #id selectors are not', () => {
    const { flat, warnings } = build('// hi\n# hi too\n#app:\n    color red\n');
    assert.equal(flat, '#app { color: red; }');
    assert.deepEqual(warnings, []);
});

test('tabs and CRLF line endings work', () => {
    const { flat } = build('.a:\r\n\tcolor red\r\n');
    assert.equal(flat, '.a { color: red; }');
});

test('declaration outside a block warns', () => {
    const { warnings } = build('color red\n');
    assert.match(warnings[0], /outside a block/);
});

test('unknown at-rule warns', () => {
    const { warnings } = build('.a:\n    @bogus x:\n        color red\n');
    assert.match(warnings[0], /unknown at-rule/);
});

test('empty input compiles to empty output', () => {
    assert.equal(build('').flat, '');
});

test('CLI: compiles a file, minifies, and --strict fails on warnings', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lucu-'));
    const cli = path.join(__dirname, '..', 'bin', 'lucu.js');
    try {
        fs.writeFileSync(path.join(dir, 'a.cute'), '.a:\n    color red\n');
        execFileSync(process.execPath, [cli, 'min', path.join(dir, 'a.cute')], { stdio: 'pipe' });
        assert.equal(fs.readFileSync(path.join(dir, 'a.css'), 'utf8'), '.a{color:red}\n');

        fs.writeFileSync(path.join(dir, 'b.cute'), '.b:\n    @use missing\n');
        assert.throws(() => execFileSync(process.execPath, [cli, path.join(dir, 'b.cute'), '--strict'], { stdio: 'pipe' }));
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
