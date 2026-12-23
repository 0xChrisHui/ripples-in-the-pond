// P29 前端修复的纯规则：收藏结果与隔离、报错文案选择、归档计数、录音大小与上传失败分类、播放器外部中断。
// 运行：npx tsx --test scripts/ui/frontend-fixes/pure-rules.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { favoriteKey, favoriteOutcome, readFavorite, statusAfter } from '../../../src/hooks/favorite/outcome';
import { isUserRejection, pickServerText } from '../../../src/i18n/server-text/pick';
import { archiveCount, type ArchiveSlice } from '../../../src/hooks/me/archive-state';
import { DRAFT_BODY_LIMIT, draftTooLarge, recordingRoom } from '../../../src/hooks/jam/draft-size';
import { shouldRetryUpload, uploadProblem } from '../../../src/hooks/jam/upload-problem';

test('409 只有 alreadyMinted 算收藏成功，needsReview 与其他失败都不显示成功', () => {
  assert.equal(statusAfter(favoriteOutcome(200, null)), 'success');
  assert.equal(statusAfter(favoriteOutcome(409, { alreadyMinted: true })), 'success');
  assert.equal(statusAfter(favoriteOutcome(409, { alreadyMinted: false, needsReview: true })), 'review');
  for (const [status, body] of [[409, null], [409, {}], [400, {}], [401, null], [429, {}], [500, 'x']] as const) {
    assert.equal(statusAfter(favoriteOutcome(status, body)), 'failed');
  }
});

test('收藏状态按用户和曲目隔离', () => {
  const map = { [favoriteKey('u1', 'a')]: 'success' as const };
  assert.equal(readFavorite(map, 'u1', 'a'), 'success');
  assert.equal(readFavorite(map, 'u1', 'b'), 'idle');
  assert.equal(readFavorite(map, 'u2', 'a'), 'idle');
  assert.equal(readFavorite(map, null, 'a'), 'idle');
});

test('中文界面不露英文技术原文，拒签单独一句，英文界面不露中文', () => {
  const pick = (serverText: string | null, locale: 'zh' | 'en' = 'zh') =>
    pickServerText({ locale, serverText, fallback: '词典文案', rejected: '已取消' });
  assert.equal(pick('验证码发送太频繁'), '验证码发送太频繁');
  assert.equal(pick('ETH 余额不足以支付当前保守 Gas 估算'), 'ETH 余额不足以支付当前保守 Gas 估算');
  assert.equal(pick('Pond Echo 永久音频暂时读不到'), 'Pond Echo 永久音频暂时读不到');
  for (const raw of [null, '', 'Failed to fetch', 'HTTP 500', '读取失败：Failed to fetch',
    '交易已广播 0x1234567890abcdef', 'TypeError：网络错误']) assert.equal(pick(raw), '词典文案');
  assert.equal(pick('User rejected the request.\nDetails: MetaMask Tx Signature'), '已取消');
  assert.equal(pick('User denied transaction signature', 'en'), '已取消');
  assert.equal(pick('验证码发送太频繁', 'en'), '词典文案');
});

test('钱包拒签可从多层错误里认出', () => {
  assert.equal(isUserRejection({ message: 'x', cause: { cause: { code: 4001 } } }), true);
  assert.equal(isUserRejection(new Error('insufficient funds')), false);
  assert.equal(isUserRejection(null), false);
});

test('档案读取失败时数量未知，不显示 0；读到过空列表才是 0', () => {
  const slice = (patch: Partial<ArchiveSlice<number>>): ArchiveSlice<number> =>
    ({ items: [], phase: 'idle', error: null, resolved: false, ...patch });
  const failed = slice({ phase: 'error', error: '读取失败' });
  assert.equal(archiveCount(failed), null);
  assert.equal(archiveCount(slice({ phase: 'ready', resolved: true })), 0);
  const cached = slice({ phase: 'error', error: '读取失败', items: [1, 2], resolved: true });
  assert.equal(archiveCount(cached), 2);
});

test('录音接近和超过 100KB 时分别提示，超限草稿本机就能判断', () => {
  assert.equal(recordingRoom(0), 'ok');
  assert.equal(recordingRoom(DRAFT_BODY_LIMIT * 0.9), 'near');
  assert.equal(recordingRoom(DRAFT_BODY_LIMIT), 'over');
  const draft = (count: number) => ({ clientDraftId: 'draft-0001', trackId: 'track', createdAt: new Date(0).toISOString(),
    eventsData: Array.from({ length: count }, (_, index) => ({ key: 'a', time: 100_000 + index, duration: 50 })) });
  assert.equal(draftTooLarge(draft(100)), false);
  assert.equal(draftTooLarge(draft(3000)), true);
});

test('上传失败：400 不重试并给出原因，断网与 5xx 才重试', () => {
  const failure = (status: number, message = '') => Object.assign(new Error(message), { status });
  assert.equal(shouldRetryUpload(new TypeError('Failed to fetch')), true);
  assert.equal(shouldRetryUpload(failure(503)), true);
  for (const status of [400, 401, 429]) assert.equal(shouldRetryUpload(failure(status)), false);
  assert.equal(uploadProblem(failure(400, '请求体超过 100KB 限制')), 'tooLarge');
  assert.equal(uploadProblem(failure(400, '草稿已过期（超过 24 小时）')), 'expired');
  assert.equal(uploadProblem(failure(400, '缺少必填字段')), 'rejected');
  assert.equal(uploadProblem(failure(500)), 'failed');
});
