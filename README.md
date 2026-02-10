# LucuCSS

LucuCSS is a modern, lightweight, whitespace-sensitive alternative to CSS that brings logic and state management directly into your stylesheets. It compiles in the browser at runtime, allowing for dynamic theming and interactive styles without the need for complex build tools or preprocessors.

## 🌟 Features

-   **Whitespace Sensitive:** No more curly braces `{}` or semicolons `;`. Clean, Python-like syntax.
-   **Built-in State Management:** Define conditional styles based on state variables directly in your CSS.
-   **Runtime Compilation:** Just link your `.cute` file, and `lucu.js` handles the rest.
-   **Zero Build Step:** Edit your files and refresh the browser.

## 🚀 Quick Start

1.  Include `lucu.js` in your HTML.
2.  Create a `.cute` file and link it with `rel="stylesheet/lucu"`.

```html
<link rel="stylesheet/lucu" href="styles.cute">
<script src="lucu.js"></script>
```

## 🆚 Syntax Comparison

### Standard CSS

```css
.button {
    background-color: blue;
    color: white;
    padding: 10px 20px;
}

.button.dark-mode {
    background-color: navy;
}
```

### LucuCSS (.cute)

```yaml
.button:
    background-color blue
    color white
    padding 10px 20px
    
    # Conditional logic based on state
    theme == "dark":
        background-color navy
```

## 💡 How it Works

LucuCSS maps whitespace-indented blocks to CSS rules. It also introduces a state system.

### State Management

In your JavaScript, you can update the state:

```javascript
lucu.set('theme', 'dark');
```

In your `.cute` file, you react to this state:

```yaml
.container:
    background-color white
    
    theme == "dark":
        background-color #333
        color white
```

## 📝 Pros

1.  **Readability:** The syntax is much cleaner and easier to scan.
2.  **Less Boilerplate:** removes the need for repetitive punctuation.
3.  **Logic Separation:** Keep your style logic (like theming) within the style file, rather than toggling classes in JavaScript endlessly.
4.  **Developer Experience:** Great for rapid prototyping and simple projects where setting up a bundler is overkill.

## ⚠️ Limitations & Development Status

> [!WARNING]
> This project is currently in **active development**. Features and syntax may change.

-   **Server Requirement:** Due to browser security restrictions (CORS), you cannot open HTML files directly (`file://`). You must serve them using a local server.
    -   Python: `python3 -m http.server`
    -   Node: `npx http-server`
-   **No Production Optimization:** Styles are parsed at runtime, which is not as performant as pre-compiled CSS.
