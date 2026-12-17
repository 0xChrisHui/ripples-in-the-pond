'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useAuth } from '@/src/hooks/useAuth';
import { ScoreMintRefusal, mintScore, fetchMyScores } from '@/src/data/jam-source';
import type { MintScoreResponse } from '@/src/types/jam';

export type MintScoreState = 'idle' | 'queued' | 'success' | 'error';

// 仅"请求结果未知"（网络中断/5xx）时才用：先乐观显示成功，再轮询确认
const OPTIMISTIC_SUCCESS_MS = 5_000;
// A15: 成功后轮询确认草稿消失，超时则回滚到 error
const ROLLBACK_POLL_MS = 8_000;
const ROLLBACK_TIMEOUT_MS = 60_000;

/**
 * 乐观草稿铸造 hook（A15 加失败回滚）
 *
 * 状态机：
 *   idle    → 默认 / 回滚后可重试
 *   queued  → 点击后立刻进入（按钮马上给反馈），等入队接口返回
 *   success → 入队接口返回 201 的瞬间（不再固定等 5 秒）；`queued` 带回队列信息
 *   error   → 被拒绝 / 无登录凭证 / 结果未知且 60s 内草稿未从 /api/me/scores 消失
 *
 * 入队接口失败但不是明确拒绝（网络抖动、5xx）时，请求可能已生效：
 * 沿用旧逻辑，5 秒后乐观转成功并轮询确认，超时回滚。
 */
export function useMintScore() {
  const { getAccessToken } = useAuth();
  const [state, setState] = useState<MintScoreState>('idle');
  const [refusal, setRefusal] = useState<ScoreMintRefusal | null>(null);
  const [queued, setQueued] = useState<MintScoreResponse | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const startRollbackPoll = useCallback((pendingScoreId: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    const deadline = Date.now() + ROLLBACK_TIMEOUT_MS;
    pollRef.current = setInterval(async () => {
      if (Date.now() > deadline) {
        clearInterval(pollRef.current!);
        pollRef.current = null;
        setState('error');
        return;
      }
      const token = await getAccessToken();
      if (!token) return;
      try {
        const scores = await fetchMyScores(token);
        const stillExists = scores.some((s) => s.id === pendingScoreId);
        if (!stillExists) {
          clearInterval(pollRef.current!);
          pollRef.current = null;
          // state 保持 'success'，草稿已确认入队
        }
      } catch {
        // 网络抖动，继续轮询
      }
    }, ROLLBACK_POLL_MS);
  }, [getAccessToken]);

  const mint = useCallback(async (pendingScoreId: string) => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    if (timerRef.current) clearTimeout(timerRef.current);
    setRefusal(null);
    setQueued(null);
    setState('queued');
    try {
      const token = await getAccessToken();
      if (!token) {
        console.error('[mintScore] 无法获取 token', { pendingScoreId, ts: new Date().toISOString() });
        setState('error');
        return;
      }
      const response = await mintScore(token, pendingScoreId);
      setQueued(response);
      setState('success');
    } catch (err) {
      if (err instanceof ScoreMintRefusal) {
        setRefusal(err);
        setState('error');
        return;
      }
      console.error('[mintScore] 铸造请求失败（前端乐观成功，轮询兜底）', {
        pendingScoreId, err, ts: new Date().toISOString(),
      });
      timerRef.current = setTimeout(() => {
        setState('success');
        startRollbackPoll(pendingScoreId);
      }, OPTIMISTIC_SUCCESS_MS);
    }
  }, [getAccessToken, startRollbackPoll]);

  return { state, mint, refusal, queued };
}
