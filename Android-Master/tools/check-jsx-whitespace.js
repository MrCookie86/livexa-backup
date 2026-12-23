const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const EXTENSIONS = new Set(['.tsx', '.ts', '.jsx', '.js']);
const IGNORE = new Set(['node_modules', '.expo', 'build']);
const IGNORE_FILE_PATTERNS = [/\.backup\./i, /\.before-/i, /\.current-/i, /\.ast-diagnostic-/i];

let found = [];

function scan(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (IGNORE.has(name)) continue;

    const full = path.join(dir, name);
    const stat = fs.statSync(full);

    if (stat.isDirectory()) {
      scan(full);
      continue;
    }

    if (!EXTENSIONS.has(path.extname(name))) continue;
    if (IGNORE_FILE_PATTERNS.some(pattern => pattern.test(name))) continue;

    const text = fs.readFileSync(full, 'utf8');
    const count = [...text].filter(c => c === '\u00A0').length;

    if (count > 0) {
      found.push({
        file: path.relative(ROOT, full),
        count
      });
    }
  }
}

scan(ROOT);

if (found.length) {
  console.error('\n❌ JSX whitespace guard FAILED');
  for (const item of found) {
    console.error(`  ${item.file}: ${item.count} NBSP`);
  }
  process.exit(1);
}

console.log('✅ JSX whitespace guard PASSED — 0 NBSP found.');
