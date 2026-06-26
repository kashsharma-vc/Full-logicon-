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
      if (c.includes('localStorage') && !p.includes('storage.ts')) {
        let rel = path.relative(path.dirname(p), path.join(dir, 'utils', 'storage.ts')).replace(/\\/g, '/');
        if (!rel.startsWith('.')) rel = './' + rel;
        rel = rel.replace('.ts', '');
        
        let needsImport = true;
        if (c.includes(`from '${rel}'`)) {
          c = c.replace(`import { safeSessionStorage } from '${rel}';`, `import { safeSessionStorage, safeLocalStorage } from '${rel}';`);
          needsImport = false;
        }
        
        if (needsImport) {
          c = `import { safeLocalStorage } from '${rel}';\n` + c;
        }
        
        c = c.replace(/localStorage/g, 'safeLocalStorage');
        fs.writeFileSync(p, c);
      }
    }
  });
}

walk(dir);
console.log('Replaced localStorage with safeLocalStorage successfully.');
