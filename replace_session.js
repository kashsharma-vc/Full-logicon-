const fs = require('fs');
const path = require('path');

const dir = 'c:\\field-senses-app-main\\frontend\\src';

function walk(d) {
  fs.readdirSync(d).forEach(f => {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) {
      walk(p);
    } else if (p.endsWith('.ts') || p.endsWith('.tsx')) {
      let c = fs.readFileSync(p, 'utf-8');
      if (c.includes('sessionStorage') && !p.includes('storage.ts')) {
        let rel = path.relative(path.dirname(p), path.join(dir, 'utils', 'storage.ts')).replace(/\\/g, '/');
        if (!rel.startsWith('.')) rel = './' + rel;
        rel = rel.replace('.ts', '');
        c = 'import { safeSessionStorage } from \'' + rel + '\';\n' + c.replace(/sessionStorage/g, 'safeSessionStorage');
        fs.writeFileSync(p, c);
      }
    }
  });
}

walk(dir);
console.log('Replaced sessionStorage with safeSessionStorage successfully.');
