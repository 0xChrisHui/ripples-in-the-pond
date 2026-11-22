const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');

const user = '26000000-0000-0000-0000-000000000001';
const contract = '0x' + 'a'.repeat(40);
const wallet = '0x' + '0'.repeat(39) + '1';
const order = (index) => '0x' + index.toString(16).padStart(64, '0');
const draft = (index) => '26010000-0000-0000-0000-' + String(index).padStart(12, '0');
const asService = (query) => 'set role service_role; ' + query;
const capture = (promise) => promise.then((result) => ({ result }), (error) => ({ error }));

function prepare(index, orderId = order(index)) {
  return `select order_id, token_id, claim_version, status from public.prepare_score_self_mint_order(
    '${user}', '${draft(index)}', 11155111, '${contract}', '${wallet}', '${orderId}');`;
}

async function waitFor(sql, names, condition) {
  const quoted = names.map((name) => `'${name}'`).join(',');
  const query = `select count(*) from pg_stat_activity
    where application_name in (${quoted}) and ${condition}`;
  const deadline = Date.now() + 12800;
  while (Date.now() < deadline) {
    if (Number(await sql(query)) === names.length) return;
    await delay(75);
  }
  assert.fail(`未观测到 PostgreSQL 并发会话等待 ${names.join(', ')}`);
}

async function testAuthorization(sql) {
  await sql(asService(prepare(1)));
  await sql(`update public.score_self_mint_orders set status = 'ready_to_sign',
    events_upload_state = 'verified', events_ar_tx_id = repeat('E',43), events_sha256 = repeat('e',64),
    events_bytes = 1, events_mime = 'application/json', events_verified_at = now(),
    package_upload_state = 'verified', package_ar_tx_id = repeat('P',43), package_sha256 = repeat('f',64),
    package_bytes = 1, package_mime = 'application/json', package_verified_at = now(),
    metadata_upload_state = 'verified', metadata_ar_tx_id = repeat('M',43), metadata_sha256 = repeat('a',64),
    metadata_bytes = 1, metadata_mime = 'application/json', metadata_verified_at = now(),
    token_uri = 'ar://' || repeat('M',43) where order_id = '${order(1)}';`);
  const oldest = Number(await sql('select floor(extract(epoch from now()))::bigint')) + 600;
  const latest = oldest + 600;
  const authorize = (deadline, digest) => `select voucher_deadline from public.issue_score_self_mint_authorization(
    '${user}', '${order(1)}', '${order(digest)}', '${order(0xbc)}', ${deadline}, '${contract}');`;

  const oldName = 'p26-065-earlier';
  const newName = 'p26-065-later';
  const early = capture(sql(asService(`begin; select pg_sleep(3); ${authorize(oldest, 0xaa)} commit;`), oldName));
  let late;
  try {
    await waitFor(sql, [oldName], "wait_event = 'PgSleep'");
    late = capture(sql(asService(`begin; ${authorize(latest, 0xbb)} select pg_sleep(7); commit;`), newName));
    await waitFor(sql, [newName], "wait_event = 'PgSleep'");
    await waitFor(sql, [oldName], "wait_event_type = 'Lock'");
    const winner = await late;
    const loser = await early;
    assert.ifError(winner.error);
    assert.equal(winner.result, String(latest));
    assert.match(loser.error?.message ?? '', /P0001: ORDER_NOT_AUTHORIZABLE/);
    assert.equal(await sql(`select voucher_deadline, typed_data_digest
      from public.score_self_mint_orders where order_id='${order(1)}'`),
    `${latest}|${order(0xbb)}`);
  } finally {
    await Promise.all([early, late]);
  }
  console.log('通过 065 / R01：先发请求在行锁等待后被拒，截止时间和摘要均保留后发请求的值。');
}

async function testQuota(sql) {
  for (const index of [2,3,4]) await sql(asService(prepare(index)));
  const baseline = await sql(`select count(*) from public.score_self_mint_orders where user_id='${user}'`);
  assert.equal(baseline, '4');
  const firstName = 'p26-067-first';
  const leader = capture(sql(asService(`begin; ${prepare(5)} select pg_sleep(7); commit;`), firstName));
  let contenders = [];
  try {
    await waitFor(sql, [firstName], "wait_event = 'PgSleep'");
    const indexes = [6,7,8];
    const names = indexes.map((index) => `p26-067-draft-${index}`);
    contenders = indexes.map((index, slot) => capture(sql(asService(prepare(index)), names[slot])));
    await waitFor(sql, names, "wait_event_type = 'Lock' and wait_event = 'advisory'");
    const winner = await leader;
    assert.ifError(winner.error);
    assert.equal(winner.result, `${order(5)}|104|1|preparing_assets`);
    for (const contender of await Promise.all(contenders)) {
      assert.match(contender.error?.message ?? '', /P0001: RATE_LIMITED/);
    }
    assert.equal(await sql(asService(prepare(5, order(0xff)))), winner.result);
    assert.equal(await sql(`select
      (select count(*) from public.score_self_mint_orders where user_id='${user}'),
      (select count(*) from public.score_mint_claims where user_id='${user}'),
      (select next_token_id from public.score_self_mint_token_counters where score_contract='${contract}'),
      (select usage_count from public.score_covers where ar_tx_id=repeat('C',43));`), '5|5|105|5');
  } finally {
    await Promise.all([leader, ...contenders]);
  }
  console.log('通过 067 / R16：4 笔基线订单，4 份不同草稿并发；1 笔成功、3 笔限流；重试返回原订单，无多余占用或编号分配。');
}

async function runConcurrency(sql) {
  const failures = [];
  for (const runCase of [testAuthorization, testQuota]) {
    try {
      await runCase(sql);
    } catch (error) {
      failures.push(`${runCase.name}：${error.message}`);
    }
  }
  assert.equal(failures.length, 0, failures.join('\n'));
}

async function raceEcho(sql, index, startFirst) {
  const job = '26068000-0000-0000-0000-' + String(index).padStart(12, '0');
  const owner = '26068000-0000-0000-0000-000000000010';
  const hash = String(index).repeat(64);
  const ledger = await sql(asService(`select ledger_id from public.claim_wallet_recipe_metadata_upload(
    '${job}', '${owner}', '${hash}') where claimed;`));
  assert.match(ledger, /^[0-9a-f-]{36}$/);
  const invoke = (start) => `select public.${start
    ? 'start_wallet_recipe_metadata_upload' : 'cancel_unstarted_wallet_recipe_upload'}(
    '${ledger}', '${job}', '${owner}', '${hash}');`;
  const leaderName = `p26-068-${index}-leader`;
  const followerName = `p26-068-${index}-follower`;
  const leader = capture(sql(asService(`begin; ${invoke(startFirst)} select pg_sleep(6); commit;`), leaderName));
  let follower;
  try {
    await waitFor(sql, [leaderName], "wait_event = 'PgSleep'");
    follower = capture(sql(asService(invoke(!startFirst)), followerName));
    await waitFor(sql, [followerName], "wait_event_type = 'Lock'");
    const [first, second] = await Promise.all([leader, follower]);
    assert.ifError(first.error);
    assert.ifError(second.error);
    assert.equal(first.result, 't');
    assert.equal(second.result, 'f');
    assert.equal(await sql(`select q.metadata_upload_state, count(l.id), count(l.upload_started_at)
      from public.wallet_recipe_queue q left join public.arweave_upload_ledger l on l.queue_id=q.id
      where q.id='${job}' group by q.metadata_upload_state;`), startFirst ? 'uploading|1|1' : 'none|0|0');
  } finally {
    await Promise.all([leader, follower]);
  }
}

async function runEchoConcurrency(sql) {
  await raceEcho(sql, 4, true);
  await raceEcho(sql, 6, false);
  console.log('通过 068 并发：开始先获锁时撤销失败，撤销先获锁时开始失败；两次都观测到后续会话锁等待。');
}

module.exports = { runConcurrency, runEchoConcurrency };
