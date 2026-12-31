'use strict';

// The front end needs the lookup keys, but only Pages needs the MP3 hashes.
const {createHash} = require('node:crypto');

module.exports = function mobileVoices(bank) {
  if (bank?.web !== true || !bank.local || !Object.hasOwn(bank.local, 'share')) {
    throw new Error('Expected a web recording index with a share sample');
  }
  const keys = [], ids = new Map(), aliases = [], hashes = [];
  for (const [key, file] of Object.entries(bank.local)) {
    const match = /^audio\/([a-f0-9]{2})\/([a-f0-9]{24})\.mp3$/.exec(file);
    if (!match || !match[2].startsWith(match[1]) || !key || key.includes('\n')) {
      throw new Error('Invalid web recording: ' + key);
    }
    // Multiple spellings of the same recording should share one cache entry.
    if (ids.has(file)) {
      aliases.push([key, ids.get(file)]);
      continue;
    }
    ids.set(file, keys.length);
    keys.push(key);
    hashes.push(Buffer.from(match[2], 'hex'));
  }
  const table = Buffer.concat(hashes);
  // Changing any file or its ordinal must invalidate immutable short URLs.
  const version = createHash('sha256').update(table).digest('hex').slice(0, 16);
  const prefix = 'audio/' + version + '/';
  const sample = prefix + ids.get(bank.local.share) + '.mp3';
  const meta = {web: bank.web, rows: bank.rows, variants: bank.variants};
  const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
  const client = `
  (function () {
    const bank = ${json(meta)};
    const local = bank.local = Object.create(null);
    function add(key, id) { local[key] = '${prefix}' + id + '.mp3'; }
    ${json(keys.join('\n'))}.split('\\n').forEach(add);
    ${json(aliases)}.forEach(pair => add(pair[0], pair[1]));
    window.AUCTION_VOICES = bank;
  })();
  `;
  // A 12-byte hash occupies exactly 16 base64 characters, without padding.
  // Decode only the requested hash, never the entire table on a cold start.
  const worker = String.raw`
const clipHashes = '${table.toString('base64')}';
function expandClip(pathname) {
  const hit = /^\/audio\/${version}\/(0|[1-9]\d*)\.mp3$/.exec(pathname);
  if (!hit) return pathname;
  const start = Number(hit[1]) * 16;
  if (start >= clipHashes.length) return pathname;
  const bytes = atob(clipHashes.slice(start, start + 16));
  let hash = '';
  for (let i = 0; i < bytes.length; i++) hash += bytes.charCodeAt(i).toString(16).padStart(2, '0');
  return '/audio/' + hash.slice(0, 2) + '/' + hash + '.mp3';
}
`;
  return {client, worker, sample};
};
