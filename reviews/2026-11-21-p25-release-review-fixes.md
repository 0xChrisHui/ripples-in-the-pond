# P25 上线复审收尾

- P1：将已在线上验证的 `vercel.json` 纳入主线。仅针对精确的 `/media/<txid>` 路径设置 Vercel CDN `no-store`，让 Git 构建带上分段修复。香港分段缓存仍由节点配置管理。
- P2：首小时每轮按累计请求、5xx 的差量判断。采样区间至少 3 次 5xx 且错误率达到 5% 时记为异常；沿用连续两轮异常回滚，健康采样清零。计数因日志轮转下降或不一致时，该轮不计作健康，下一轮用新计数作基准。

切流执行文件保存在本机原运维目录。以后重新准备切流时，将 `ops/hk-edge/rollout/assert-rollout-errors.ps1` 放到执行脚本旁，通过 `. (Join-Path $PSScriptRoot 'assert-rollout-errors.ps1')` 加载。每轮读取指标后先保存旧采样、更新当前基准，再在现有监控的 `try` 内调用 `Assert-P25RolloutErrors -Previous $previous -Current $node`。在异常计数清零之前执行，异常才能进入原有回滚处理。11 月 21 日的切流窗口已结束，既有结果保留。

本地回归运行 `powershell -NoProfile -File scripts/p25/rollout/errors.test.ps1`。生产回查使用同一媒体对象的跨段 Range 与完整内容，回滚版本仍须保留 `/media`。

本轮七项错误率回归和 P25 原有 12 项专项通过。对实际切流循环执行离线采样，确认一次健康采样清零、连续两次超阈值进入已有回滚处理。`bash scripts/verify.sh` 的类型、Lint、业务检查、生产构建及 152 项合约测试通过，退出码 1 仅来自已接受的 `src/lib/self-mint` 和 `src/types` 两处历史目录超限。
