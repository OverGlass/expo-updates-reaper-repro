// Make U1, U2 or U3 the live update. Its createdAt is the time you run this command,
// so publishing U1, then U2, then U3 gives them increasing commit times.
// Usage: node server/publish.js U2    (or `node server/publish.js none` to unpublish all)
const fs = require('fs');
const path = require('path');

const update = process.argv[2];
const STATE_FILE = path.join(__dirname, 'state.json');

if (update === 'none') {
  fs.rmSync(STATE_FILE, { force: true });
  console.log('Nothing published.');
  process.exit(0);
}
if (!/^U[123]$/.test(update || '')) {
  console.error('Usage: node server/publish.js <U1|U2|U3|none>');
  process.exit(1);
}
if (!fs.existsSync(path.join(__dirname, '..', 'dist', update, 'metadata.json'))) {
  console.error(`dist/${update} is missing: run npm run export-updates first.`);
  process.exit(1);
}

let state = { active: null, publishedAt: {} };
try {
  state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
} catch {}
state.active = update;
state.publishedAt[update] = new Date().toISOString();
fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n');
console.log(`Published ${update} (createdAt ${state.publishedAt[update]}).`);
