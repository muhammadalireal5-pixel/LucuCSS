// Page behaviour: syntax highlighting + playground. (Styling is all in site.cute.)
(function () {
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const span = (cls, s) => `<span class="${cls}">${s}</span>`;

    function hlCute(src) {
        return src.split('\n').map(line => {
            const m = line.match(/^(\s*)(.*)$/);
            const ind = m[1], t = m[2];
            if (!t) return line;
            const vars = s => esc(s).replace(/\$([\w-]+)/g, x => span('v', x));
            if (t.startsWith('//')) return ind + span('c', esc(t));
            if (t.startsWith('@')) return ind + span('a', esc(t));
            if (t.endsWith(':')) return ind + span('s', vars(t));
            const sp = t.search(/\s/);
            return sp < 0 ? ind + vars(t) : ind + span('p', vars(t.slice(0, sp))) + vars(t.slice(sp));
        }).join('\n');
    }

    function hlCss(src) {
        return src.split('\n').map(line => {
            const e = esc(line);
            if (/\{\s*$/.test(line) && !/^\s+\S+:\s/.test(line)) return span('s', e);
            const m = e.match(/^(\s*)([\w-]+|--[\w-]+)(:)(.*)$/);
            if (m) return m[1] + span('p', m[2]) + m[3] + m[4].replace(/var\(--[\w-]+\)/g, x => span('v', x));
            return e;
        }).join('\n');
    }

    function hlShell(src) {
        return esc(src).replace(/(--[\w-]+)/g, x => span('v', x)).replace(/^(node)/gm, x => span('p', x));
    }

    function highlight(pre) {
        const lang = pre.getAttribute('data-lang');
        const raw = pre.textContent;
        pre.innerHTML = lang === 'cute' ? hlCute(raw)
            : lang === 'css' ? hlCss(raw)
            : lang === 'shell' ? hlShell(raw)
            : esc(raw);
    }

    document.querySelectorAll('pre[data-lang]').forEach(p => { if (p.id !== 'pg-out') highlight(p); });

    // ---------------- playground ----------------
    const DEFAULT = `$brand #e8546b
$ink   #1d1a17

body:
    font-family system-ui, sans-serif
    margin 0
    padding 24px
    bg #faf8f5
    color $ink

    theme == "dark":
        bg #14120f
        color #f1ece4

.card:
    bg white
    round 16px
    padding 20px
    box-shadow 0 8px 24px rgba(0,0,0,.08)

    theme == "dark":
        bg #1d1a17

    h3:
        margin 0 0 6px

.btn:
    bg $brand
    color white
    border none
    round 999px
    py 8px
    px 18px
    cursor pointer
    transition transform .15s ease

    &:hover:
        transform scale(1.06)

    &:active:
        transform scale(.95)
`;

    const src = document.getElementById('pg-src');
    const frame = document.getElementById('pg-frame');
    const out = document.getElementById('pg-out');
    const warnBox = document.getElementById('pg-warn');
    const themeBtn = document.getElementById('pg-theme');
    if (!src) return;

    let theme = 'light';
    src.value = DEFAULT;

    const PAGE = '<h3>Hello, lucu</h3><div class="card"><h3>A small card</h3><p>Edit the stylesheet on the left; the buttons only show your styles.</p><button class="btn">Hover or press me</button></div>';

    function run() {
        const warns = [];
        const css = lucu.compile(src.value, 'playground', m => warns.push(m));
        out.innerHTML = hlCss(css);
        warnBox.textContent = warns.join('\n');
        frame.srcdoc = `<!DOCTYPE html><html data-lucu-theme="${theme}"><head><style>${css}</style></head><body>${PAGE}</body></html>`;
    }

    let t;
    src.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 150); });
    src.addEventListener('keydown', e => {
        if (e.key === 'Tab') {
            e.preventDefault();
            const s = src.selectionStart;
            src.setRangeText('    ', s, src.selectionEnd, 'end');
            src.dispatchEvent(new Event('input'));
        }
    });
    themeBtn.addEventListener('click', () => {
        theme = theme === 'light' ? 'dark' : 'light';
        themeBtn.textContent = 'theme: ' + theme;
        frame.contentDocument.documentElement.setAttribute('data-lucu-theme', theme);
    });

    run();
})();
