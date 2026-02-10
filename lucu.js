/**
 * lucuCSS Runtime Engine
 * Extension: .cute
 */
const lucu = {
    state: {},
    rules: {},

    // 1. Initialize: Find all <link rel="stylesheet/lucu"> and compile them
    async init() {
        const links = document.querySelectorAll('link[rel="stylesheet/lucu"]');
        for (const link of links) {
            const href = link.getAttribute('href');
            if (href) {
                try {
                    const response = await fetch(href);
                    if (response.ok) {
                        const text = await response.text();
                        this.parse(text);
                    } else {
                        console.error(`Failed to load LucuCSS file: ${href}`);
                    }
                } catch (e) {
                    console.error(`Error loading LucuCSS file: ${href}`, e);
                }
            }
        }
        this.apply();
    },

    // 2. Parser: Compile .cute text to JSON rules
    parse(text) {
        const lines = text.split('\n');
        let currentSelector = null;
        let currentCondition = null;

        for (const line of lines) {
            const stripped = line.trim();
            if (!stripped || stripped.startsWith("#")) continue;

            // Count indent: finding the first non-space character
            const indentMatch = line.match(/^\s*/);
            const indent = indentMatch ? indentMatch[0].length : 0;

            // Level 0: Selector (.box:)
            if (indent === 0 && stripped.endsWith(":")) {
                currentSelector = stripped.slice(0, -1);
                this.rules[currentSelector] = { "__base__": {} }; //base is js name we can put any
                currentCondition = null;
            }
            // Level 1: Condition (user_choice == "happy":)
            else if (indent > 0 && stripped.endsWith(":")) {
                currentCondition = stripped.slice(0, -1);
                if (!this.rules[currentSelector][currentCondition]) {
                    this.rules[currentSelector][currentCondition] = {};
                }
            }
            // Level 1/2: Properties
            else {
                const parts = stripped.split(/ (.+)/); // Split only on first space
                if (parts.length >= 2) {
                    const prop = parts[0];
                    const val = parts[1];
                    // Convert kebab-case to camelCase
                    const jsProp = prop.replace(/-([a-z])/g, (g) => g[1].toUpperCase());

                    const targetBlock = currentCondition || "__base__";
                    if (this.rules[currentSelector] && this.rules[currentSelector][targetBlock]) {
                        this.rules[currentSelector][targetBlock][jsProp] = val;
                    }
                }
            }
        }
    },

    // 3. Set a variable and trigger a style update
    set(varName, value) {
        this.state[varName] = value;
        this.apply();
    },

    // 4. The logic-to-CSS mapper
    apply() {
        for (let selector in this.rules) {
            const elements = document.querySelectorAll(selector);
            elements.forEach(el => {
                const conditions = this.rules[selector];

                // 1. Apply base styles (always)
                if (conditions["__base__"]) {
                    Object.assign(el.style, conditions["__base__"]);
                }

                // 2. Apply conditional styles
                for (let condString in conditions) {
                    if (condString === "__base__") continue;

                    // Simple Regex Parser for the condition string
                    const match = condString.match(/(\w+)\s*==\s*['"]?(\w+)['"]?/);
                    if (match) {
                        const [_, key, target] = match;

                        if (this.state[key] === target) {
                            Object.assign(el.style, conditions[condString]);
                        }
                    }
                }
            });
        }
    }
};

// Auto-init when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    lucu.init();
});