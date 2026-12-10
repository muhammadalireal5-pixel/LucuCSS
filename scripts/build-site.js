'use strict';
// Builds the deployable site into dist/: site/* at the root, plus lucu.js.
// site/index.html loads "../lucu.js"; at the web root that URL resolves to /lucu.js, so it works both locally and deployed.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');

fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(root, 'site'), dist, { recursive: true });
fs.copyFileSync(path.join(root, 'lucu.js'), path.join(dist, 'lucu.js'));
console.log('site built -> dist/');
