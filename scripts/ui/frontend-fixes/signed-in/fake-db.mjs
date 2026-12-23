// 本机假数据库：只回答唱片页要读的几张表，拒绝一切写入。配合 SERVER_SUPABASE_URL 使用，不接触生产库。
import { createServer } from 'node:http';
import { SCORES, OWNER, TRACKS, EVENTS } from './fixtures.mjs';

const TRACK = TRACKS[3];
const sent = `0x${'ab'.repeat(32)}`;
const queue = Object.values(SCORES).map(({ id, status, failure, playable }) => ({
  id, status, failure_kind: failure ?? null, token_id: null, token_uri: null, tx_hash: status === 'setting_uri' ? sent : null,
  uri_tx_hash: null, created_at: new Date(Date.now() - 9 * 60_000).toISOString(),
  cover_ar_tx_id: 'jZhRDHcWg-huJsYyma-Nk_ak2Fw_cgwEULQO5ApZUAI', user_id: 'u1', pending_score_id: 'p1', track_id: TRACK.id,
  base_ar_tx_id: playable ? 'jZhRDHcWg-huJsYyma-Nk_ak2Fw_cgwEULQO5ApZUAI' : null,
  base_sha256: playable ? 'a'.repeat(64) : null, base_bytes: playable ? 700_000 : null,
  sounds_map_ar_tx_id: playable ? '-93vQHgv6u7csNm4ImhDh48NU8Ys3ZGk4KRQAB0l4mg' : null,
}));
const tables = { score_nft_queue: queue, tracks: TRACKS, users: [{ id: 'u1', evm_address: OWNER }],
  pending_scores: [{ id: 'p1', event_count: EVENTS.length, events_data: EVENTS }] };

createServer((request, response) => {
  const url = new URL(request.url, 'http://x');
  const reply = (code, body) => { response.writeHead(code, { 'content-type': 'application/json' }); response.end(JSON.stringify(body)); };
  if (request.method !== 'GET' && request.method !== 'HEAD') { console.log('拒绝写入', request.method, url.pathname); reply(405, { message: '假数据库只读' }); return; }
  let rows = tables[url.pathname.split('/').pop()] ?? [];
  for (const [column, filter] of url.searchParams) {
    if (filter.startsWith('eq.')) rows = rows.filter((row) => String(row[column]) === filter.slice(3));
  }
  if (!request.headers.accept?.includes('pgrst.object')) reply(200, rows);
  else if (rows.length === 1) reply(200, rows[0]);
  else reply(406, { code: 'PGRST116', message: 'no rows', details: 'The result contains 0 rows' });
}).listen(54999, '127.0.0.1', () => console.log('fake db ready'));
