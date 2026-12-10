# LucuCSS

Python-style, whitespace-sensitive CSS. No braces, no semicolons. `lucu.js` compiles `.cute` files to **real CSS** in the browser, so `:hover`, media queries, animations and the normal cascade all just work.

## Quick start

```html
<html data-lucu-theme="light" data-lucu-persist="theme">
<head>
    <link rel="stylesheet/lucu" href="styles.cute">
    <script src="lucu.js"></script>
</head>
```

Open with VS Code **Live Server** (or any static host). Saving a `.cute` file reloads the page. No Python/Node server needed.
Opening via `file://` blocks `fetch`; use an inline `<style type="text/lucu">…</style>` block there.

## Syntax

```
// comment   (also "# " with a space; "#id:" is a selector)

$brand #6c5ce7                  // variable -> --brand, used as $brand
$radius 16px

@mixin center:                  // reusable declarations
    display flex
    align-items center

.card:
    @use center
    bg $brand                   // shorthands: bg px py mx my size round
    round $radius

    &:hover:                    // nesting with &
        transform translateY(-2px)

    .title:                     // descendant: .card .title
        font-size 1.2rem

    @media mobile:              // mobile | tablet | desktop | dark | light | reduced-motion
        padding 12px            // or @media (max-width 600px):

    theme == "dark":            // state condition
        bg #222
```

Also supported: `@keyframes`, `@font-face`, `@supports`, `@container`, `prop: value` (colon optional), comma selectors, `and` / `!=` in conditions.

## State (themes, modes, anything)

State lives in attributes on `<html>` (`data-lucu-<name>`), so conditions compile to plain selectors and the browser re-styles instantly.

```html
<button data-lucu-toggle="theme:light,dark">Toggle</button>
<button data-lucu-set="theme:dark">Dark</button>
```

```js
lucu.set('theme', 'dark', { persist: true });
lucu.toggle('theme', 'light', 'dark');
lucu.get('theme');
```

`data-lucu-persist="theme"` on `<html>` restores saved values on load. Events: `lucu:ready`, `lucu:change`.
Variables can change per state: put `$name value` lines inside a `theme == "dark":` block under `:root:` (see `site/site.cute`).

## CLI (precompile for production)

```
lucu                 # compile every .cute in this folder
lucu watch           # rebuild on save
lucu min             # compile + minify for production
lucu site -o dist    # a specific file/folder, custom output
```

Run `lucu -h` for the full list. Without installing, use `node bin/lucu.js ...` or `npm run dev` / `npm run build`. After `npm link` the bare `lucu` command works everywhere. Ship the `.css` with a normal `<link rel="stylesheet">`; `lucu.js` is then only needed for state toggling.

## Landing page

`site/index.html` is the project site, styled entirely with `site/site.cute`, with a live playground. Open it with Live Server from the repo root.

### Hosting it

It is fully static. `npm run build:site` copies `site/` and `lucu.js` into `dist/`. On Netlify, connect the repo and it picks up `netlify.toml` (build `node scripts/build-site.js`, publish `dist`). Cloudflare Pages and GitHub Pages work the same way: publish `dist/`.

## Debugging

`lucu.compile(text)` returns the generated CSS; the output is also visible in the injected `<style data-lucu-src>` tags. Warnings show `file:line`.

## Testing

```
npm test
```

Uses Node's built-in test runner (Node 18+), no dependencies. Covers the compiler (nesting, state, variables, mixins, media, keyframes, warnings) and the CLI.

## Honest assessment

LucuCSS is an early project (v0.2). Here is where it is strong and where it is not.

### Positives

- **Readable.** Indentation as structure, no braces or semicolons. Pleasant for beginners and for small stylesheets.
- **Real CSS output.** `:hover`, media queries, `@keyframes` and the cascade work because the output is standard CSS, not inline styles.
- **State in the stylesheet.** `theme == "dark":` replaces JavaScript class toggling. State is one attribute on `<html>`, so switching is cheap and instant.
- **No lock-in.** You can compile to `.css` and drop LucuCSS at any time.
- **No build step in development.** Link a script and a file, use Live Server.
- **Tiny and dependency-free.** One file for the compiler, one for the CLI.
- **Helpful warnings.** Unknown mixins and misplaced declarations report `file:line`.

### Negatives

- **Native CSS has caught up.** Nesting, custom properties and `:has()` exist in plain CSS now. The syntax alone is a small win; the state system is the real differentiator.
- **No editor support yet.** No syntax highlighting, autocomplete or linting for `.cute`. This hurts daily use more than anything else.
- **Runtime compilation costs something.** The stylesheet is fetched and compiled in the browser, causing a possible flash of unstyled content and an extra request. Precompile with the CLI for production.
- **State is global.** State lives on `<html>`, so you cannot scope a condition to one component without extra work.
- **Only equality conditions.** `==`, `!=` and `and`. No `or`, no comparisons like `>`, no computed values.
- **Variables are CSS custom properties.** Great for colors and sizes, but you cannot use them inside media query conditions, and there is no compile-time math.
- **Loose indentation checking.** A wrongly indented line can silently become a property instead of raising an error.
- **No source maps.** DevTools shows the compiled CSS, not the `.cute` line.
- **Tiny ecosystem.** No plugins, no community, no framework integrations. Sass, Tailwind and plain CSS are far better supported.
- **Not battle-tested.** Tested by a small suite and a demo site, not by real projects. Expect rough edges and possible syntax changes before 1.0.
- **Needs HTTP for external files.** `fetch` is blocked on `file://`. Use Live Server, a static host, or an inline `<style type="text/lucu">`.

### Use it when

- Small to mid-size sites, prototypes, demos, teaching, personal projects.
- You want theme or mode switching without writing JavaScript.
- You like the syntax and are fine owning an early-stage tool.

### Skip it when

- Your team relies on existing CSS tooling, linters or a design-system pipeline.
- You need editor support, source maps or a large community today.
- You need guaranteed stability: the syntax may still change.

## Roadmap

Roughly in priority order. None of this is promised.

1. **VS Code extension:** syntax highlighting, then diagnostics from the compiler.
2. **Stricter parser:** error on bad indentation, unknown properties and unclosed values.
3. **Scoped state:** conditions that apply to a subtree, not only `<html>`.
4. **Source maps** so DevTools points to `.cute` lines.
5. **`lucu init`** to scaffold a starter project, and `@import` to split files.
6. **More conditions:** `or`, comparisons, and media-query-aware variables.
7. **Bundler plugins** (Vite and others) so production builds need no manual CLI step.
8. **Docs site growth:** a full syntax reference and examples gallery.

## Contributing

Issues and ideas are welcome. Run `npm test` before sending changes and add a test for new syntax.

## License

MIT. See [LICENSE](LICENSE).
