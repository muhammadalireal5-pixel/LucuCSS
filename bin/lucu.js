#!/usr/bin/env node
'use strict';
/**
 * lucu CLI: compile .cute -> .css
 *   lucu [watch|min] [path] [-o out]   (run "lucu -h")
 */
const fs = require('fs');
const path = require('path');
const lucu = require('../lucu.js');

const args = process.argv.slice(2);
const HELP = `lucu - compile .cute to CSS

Usage
  lucu                  compile every .cute in this folder (writes .css next to it)
  lucu <file|folder>    compile that file or folder
  lucu watch [path]     rebuild whenever you save
  lucu min [path]       compile + minify (for production)

Options
  -o <path>   output file (for a file) or folder (for a folder)
  -w          same as "watch"
  -m          same as "min"
  --strict    exit 1 if there are warnings (CI)
  -h          show this help

Examples
  lucu watch site -o dist
  lucu min styles.cute -o styles.min.css
`;

if (args.includes('-h') || args.includes('--help')) { console.log(HELP); process.exit(0); }

let input = null, out = null;
const flags = new Set();
for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-o' || a === '--out') out = args[++i];
    else if (a === 'build') continue;
    else if (a === 'watch') flags.add('-w');
    else if (a === 'min') flags.add('-m');
    else if (a.startsWith('-')) flags.add(a);
    else input = a;
}
if (!input) input = '.';
if (!fs.existsSync(input)) { console.error('not found: ' + input); process.exit(1); }

const min = flags.has('-m') || flags.has('--min');
const watch = flags.has('-w') || flags.has('--watch');
const strict = flags.has('--strict');

function minify(css) {
    return css
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s*([{};,])\s*/g, '$1')
        .replace(/:\s+/g, ':')
        .replace(/;}/g, '}')
        .replace(/\s+/g, ' ')
        .trim() + '\n';
}

function listCute(p) {
    if (fs.statSync(p).isFile()) return [p];
    return fs.readdirSync(p, { withFileTypes: true }).flatMap(d => {
        const full = path.join(p, d.name);
        if (d.isDirectory()) return d.name === 'node_modules' ? [] : listCute(full);
        return d.name.endsWith('.cute') ? [full] : [];
    });
}

function outPathFor(file) {
    const isDir = fs.statSync(input).isDirectory();
    const name = file.replace(/\.cute$/, '.css');
    if (!out) return name;
    if (!isDir) return out;
    return path.join(out, path.relative(input, name));
}

let warnings = 0;
function build() {
    const files = listCute(input);
    if (!files.length) { console.error('no .cute files found'); process.exitCode = 1; return; }
    for (const f of files) {
        const t0 = Date.now();
        let css = lucu.compile(fs.readFileSync(f, 'utf8'), f, msg => { warnings++; console.warn('warn  ' + msg); });
        if (min) css = minify(css);
        const dest = outPathFor(f);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, css);
        console.log(`built ${f} -> ${dest} (${css.length} bytes, ${Date.now() - t0}ms)`);
    }
}

build();
if (strict && warnings && !watch) process.exit(1);

if (watch) {
    console.log('watching for changes... (Ctrl+C to stop)');
    let timer;
    const trigger = () => { clearTimeout(timer); timer = setTimeout(() => { try { build(); } catch (e) { console.error(e.message); } }, 80); };
    const target = fs.statSync(input).isDirectory() ? input : path.dirname(input);
    fs.watch(target, { recursive: true }, (_, name) => { if (name && name.endsWith('.cute')) trigger(); });
}
