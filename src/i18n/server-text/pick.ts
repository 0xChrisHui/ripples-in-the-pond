import type { Locale } from '../locale';

const HAN = /[\u4e00-\u9fff]/;
/** 站内固定的英文专名，出现在中文句子里不算技术原文。 */
const PRODUCT_NAMES = /Ripples in the Pond|Pond Echo|Arweave|Ethereum|Optimism|OP Mainnet|SEMI|MetaMask/gi;
/** 连续两个以上英文单词、长十六进制、网址、XxxError：都是给工程师看的。 */
const TECHNICAL = /[A-Za-z][A-Za-z'’]*\s+[A-Za-z][A-Za-z'’]+|0x[0-9a-f]{8,}|https?:\/\/|[A-Za-z]+Error\b/i;
const REJECTED = /user (?:rejected|denied|cancell?ed)|rejected the request|denied transaction/i;

/** 用户自己在钱包里点了取消；钱包错误可能包了好几层。 */
export function isUserRejection(error: unknown): boolean {
  let current = error;
  for (let depth = 0; depth < 6 && current; depth += 1) {
    if (typeof current === 'string') return REJECTED.test(current);
    if (typeof current !== 'object') return false;
    const value = current as { code?: unknown; message?: unknown; cause?: unknown };
    if (value.code === 4001 || value.code === '4001') return true;
    if (typeof value.message === 'string' && REJECTED.test(value.message)) return true;
    current = value.cause;
  }
  return false;
}

/** 报错原文能不能直接给中文用户看：必须是中文，且不带英文技术尾巴。 */
export function isReadableServerText(text: string): boolean {
  return HAN.test(text) && !TECHNICAL.test(text.replace(PRODUCT_NAMES, ''));
}

/** 选要显示的报错：拒签单独一句；中文模式只用看得懂的中文原文；其余一律用词典文案。 */
export function pickServerText(input: {
  locale: Locale; serverText: string | null | undefined; fallback: string; rejected: string;
}): string {
  const text = input.serverText?.trim();
  if (!text) return input.fallback;
  if (isUserRejection(text)) return input.rejected;
  return input.locale === 'zh' && isReadableServerText(text) ? text : input.fallback;
}
