type ErrorLink = { name?: string; cause?: unknown };

const OUTAGE_ERRORS = new Set(['HttpRequestError', 'TimeoutError', 'WebSocketRequestError',
  'LimitExceededRpcError', 'InternalRpcError', 'ResourceUnavailableRpcError']);

/** 节点连不上、超时或被限流：说明“没查到结果”，不能当成“链上没有这笔交易”。 */
export function isRpcOutage(error: unknown): boolean {
  for (let link = error as ErrorLink | undefined, depth = 0; link && depth < 8; link = link.cause as ErrorLink | undefined, depth++) {
    if (OUTAGE_ERRORS.has(link.name ?? '')) return true;
  }
  return false;
}
