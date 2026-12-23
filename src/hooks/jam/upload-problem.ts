/** 录音没传上去的原因；只有 failed 值得再试。 */
export type UploadProblem = 'tooLarge' | 'expired' | 'rejected' | 'failed';

function statusOf(error: unknown): number | null {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' ? status : null;
}

/** 断网、超时、服务器故障才自动重试；其余 4xx 换多少次都是同样结果。 */
export function shouldRetryUpload(error: unknown): boolean {
  const status = statusOf(error);
  return status === null || status === 408 || status >= 500;
}

export function uploadProblem(error: unknown): UploadProblem {
  if (statusOf(error) !== 400) return 'failed';
  const message = error instanceof Error ? error.message : '';
  if (/100\s*KB/i.test(message)) return 'tooLarge';
  return message.includes('过期') ? 'expired' : 'rejected';
}
