# P26 本地验收记录

当前结果见 [收尾实测](#2026-11-22-收尾实测)和 [维修清单](01-review-backlog.md)。前序证据见 [R03 本地验收](#2026-11-21-r03-lint-兼容与本地验收)、[065–069 PostgreSQL 隔离验收](#2026-11-21-postgresql-隔离验收)和 [浏览器与钱包验收](#2026-11-21-浏览器与钱包隔离验收)。

首轮记录（2026-11-21，北京时间）。用户授权连续推进 A–D。42 项均已复核，41 项已写入本地工作区，R03 等待可用的 npm 依赖源。逐项位置和验证边界见 [维修清单](01-review-backlog.md)。

## 本地检查

| 检查 | 结果 |
|---|---|
| TypeScript 全仓类型 | 通过 |
| ESLint 全仓 | 通过，0 错误，4 条既有警告 |
| P26 离线回归与 Score 缩放 | 10 项通过，覆盖释放授权检查、订单轮转、铸造事件、录音试听、尾音、充值对账和钩子 |
| Foundry 合约 | 152 项通过 |
| 业务 Gate | P15 H1–H6、H7 快照规划和 P15-I 通过。H3 的兼容账本在工作区允许的临时目录复验通过 |
| 交互及文案 | P21 lens geometry、lens hover、4 项路由转场、P22 开包规则和 687 个双语键通过 |
| P22 测试脚本 | OP 主网链 ID 在读取 RPC 及钱包之前被拒绝 |
| 文件约束 | 改动的代码文件未超行。仍有原有目录 `src/lib/self-mint` 9 个文件、`src/types` 10 个文件 |

## 待验证

| 范围 | 当前结果 |
|---|---|
| R03 Next.js | 锁定版本仍为 16.1.6。npm registry 的 DNS 返回 `ENOTFOUND`，离线缓存无受支持的修补包。[官方安全公告](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36) |
| `bash scripts/verify.sh` | Git Bash 在启动阶段以 `0xC0000142` 退出，分项转用 PowerShell 执行 |
| 生产构建 | `next-intl` 所用 SWC Windows 原生组件拒绝沙箱默认缓存以及工作区内试用的自定义缓存路径 |
| H7 生产只读检查 | 当前环境无法解析生产 Supabase 主机 |
| R01、R11、R15、R16、R34 | 新迁移需要在隔离 PostgreSQL 验证，包括首版到第二版修订、同用户并发配额、空投事务及上传占用回收 |
| 浏览器、钱包和发布 | 运行时验收及发布仍待完成。R25 改动属于新的 decoder 源码，既有 Arweave 文件不可变 |

本次运行没有发起真实钱包交易，也未写入生产数据库。数据库相关代码和五个迁移需要一起验收。

## 2026-11-21 R03 本地复验

- npm 官方源已可访问。Next.js 和 `eslint-config-next` 已精确锁定到 16.4.6，图像优化所用的 `sharp` 已升至 0.35.5。核对了 npm 官方完整性校验值、锁文件和本机安装版本。[11 月安全公告](https://nextjs.org/blog/november-2026-security-release) · [图像优化安全公告](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw)
- `npx tsc --noEmit` 和 `npm run build` 均通过。构建使用 Next.js 16.4.6 Turbopack，并完成 69 个静态页面的生成。
- `npm run lint` 报出 20 个错误和 4 条警告。同步升级 ESLint 配置带入 `eslint-plugin-react-hooks` 7.1.1，报错涉及 effect 内同步更新状态、渲染时使用 ref 和不可变性。
- `bash scripts/verify.sh` 本次正常启动，整体退出 1。除 Lint 外，两处已知目录文件数超限，H7 生产回读按本地验收范围留待后续。152 项 Foundry 测试通过。
- `npm audit --omit=dev` 未列出 `next` 或 `sharp`，其余依赖仍有告警。R03 安全版本已安装，本地验收待 Lint 通过。

## 2026-11-21 R03 Lint 兼容与本地验收

按用户确认恢复原有 Lint 基线。清单、锁文件和本机安装核对一致，Next.js 为 16.4.6，Next.js 使用的 sharp 为 0.35.5，eslint-config-next 为 16.1.6。锁文件中的 React Hooks 插件恢复为 7.0.1。新版规则在 13 个文件报告的 20 个错误留待单独处理。

| 命令 | 退出码 | 实测结果 |
|---|---:|---|
| `npm run lint` | 0 | 0 错误，4 条既有警告 |
| `npx tsc --noEmit` | 0 | 全仓类型检查通过 |
| `npm run build` | 0 | Next.js 16.4.6 Turbopack 构建通过，生成 69 个静态页面。构建提示 middleware 命名已弃用 |
| `bash scripts/verify.sh` | 1 | 类型、Lint、生产构建和 152 项 Foundry 测试通过。目录超限与 H7 生产回读导致脚本退出 1 |

- 已知目录超限为 `src/lib/self-mint` 9 个文件和 `src/types` 10 个文件，上限为 8。
- H7 本地快照检查通过。生产回读按上次口径未加载生产凭据，回读命令在 `缺少 NEXT_PUBLIC_SUPABASE_URL` 处退出，生产库未连接。
- R03 本地专项验收完成。P26 隔离数据库迁移、浏览器和钱包验收、H7 生产回读及发布仍待安排。

## 2026-11-21 PostgreSQL 隔离验收

仅监听 `127.0.0.1:55426` 的独立 PostgreSQL 17.12 实例。核对 `pond_p26_isolated` 数据库、`p26_owner`、地址、端口和独立数据目录后，从空库按项目顺序执行 62 个历史迁移（至 P23 的 064），再依次应用 065–069。测试用隔离库中的合成数据，结束后停止实例。[完整 SQL 与并发输出](../../reviews/evidence/p26-postgres/isolated.log) · [复跑入口](../../scripts/p26/postgres/run.cjs)

| 迁移 | 结果 | 实测 |
|---|---|---|
| 065 / R01 | 通过 | 旧请求先发后写，在真实 PostgreSQL 行锁上等待并被拒绝。截止时间和签发摘要保留新值。 |
| 066 / R15 | 通过 | 首版和第二版依次发布，同版重放返回原记录，旧版重放与直接回退指针均被拒绝。独立连接读回活动修订为 2。 |
| 067 / R16 | 通过 | 已占 4 笔时并发提交 4 份不同草稿。1 笔成功、3 笔按用户锁串行限流。重试返回原订单，未额外消耗封面、编号或占用。 |
| 068 / R34 | 修复后通过 | 未开始占用撤销同时删除账本并恢复队列，随后可重新领取。错误或过期租约、已开始无交易编号、已取得交易编号和历史占用均不能撤销。两种并发锁顺序均只有先取得锁的操作成功。 |
| 069 / R11 | 通过 | 选取最新持有人并去重，两名接收者和 ready 轮次一起提交。在两条名单已写入且轮次仍为 draft 时注入更新失败，轮次和名单全部回滚。空名单被拒绝。 |

原版 068 的隔离测试模拟进入外部上传而尚未取得交易编号时的账本状态，撤销返回 `true`。断言 `started upload must refuse cancellation before txid is known` 以 SQLSTATE `P0004` 失败，`psql` 退出 3。修复后的 068 持久化上传开始时间并锁定同一队列行，现有未完成占用保守标作已开始。Echo worker 取得开始许可后才调用外部上传。首轮测试夹具误用周次 1–8，历史种子只有 6–35，已改为独立种入 8 首测试曲目并从空库重放。[原失败输出](../../reviews/evidence/p26-postgres/068-before.log) · [原失败 SQL](../../reviews/evidence/p26-postgres/068-before.sql)

专项 SQL 与并发测试退出 0。`node --test scripts/p26/regressions.cjs` 共 8 项通过，P14 钱包配方流水线离线检查通过。

修复后的 `bash scripts/verify.sh` 按本地口径退出 1。类型、Lint（0 错误、4 条既有警告）、生产构建及 152 项合约测试通过。`src/lib/self-mint` 有 9 个文件、`src/types` 有 10 个文件。H7 本地快照通过，生产回读命令因未加载 `NEXT_PUBLIC_SUPABASE_URL` 退出，生产库未连接。[项目校验日志](../../reviews/evidence/p26-postgres/verify.log)

浏览器、钱包、H7 生产回读以及正式迁移和发布留待后续。发布时先应用 068，再运行调用新 RPC 的 Echo worker。

## 2026-11-21 浏览器与钱包隔离验收

Windows Edge 实际打开 Next.js 本地预览。PostgREST 连接 `127.0.0.1:55426` 的 `pond_p26_browser` 隔离库，从已应用 065–069 的 `pond_p26_isolated` 创建。测试登录由本地 Privy 适配器完成。浏览器屏蔽外部 HTTPS，音频及永久资源校验使用本地夹具，测试副本独立于工作区的生产环境文件。

| 条目 | 结果 | 实测及证据 |
|---|---|---|
| R05、R06 录音 | Edge 实测通过 | 同曲夹具中甲按 a→b 触发音源，切换乙后只触发 d。通过浏览器派发可见性事件后底轨停止，c/e 未再触发。同一文档离开 `/me` 后也停止。两条录音来自隔离库，测试层对齐两条响应的曲目 ID，原始按键事件及实际音频节点保留。[录音日志](../../reviews/evidence/p26-browser/recordings-recheck.log) · [离页截图](../../reviews/evidence/p26-browser/recording-leave.png) |
| R07、R19 ETH 开包 | 模拟钱包及模拟开包 API 通过 | 拒绝返回 4001，待签订单继续显示入口。重试沿用原订单和凭证。详情及操作面板共用一次初始读取，模拟确认后同步显示状态及素材。[开包日志](../../reviews/evidence/p26-browser/pack-preview.log) · [拒签](../../reviews/evidence/p26-browser/pack-rejected.png) · [模拟开包成功](../../reviews/evidence/p26-browser/pack-opened.png) |
| R08 真实曲目标识 | Edge 与隔离库通过 | 30 条正式测试曲目对应首页 30 个不同的 DOM 身份。旧版 `/v1` SVG 也显示 30 个球，曲名与隔离库逐一一致。[首页日志](../../reviews/evidence/p26-browser/interaction-keys.log) · [旧版日志](../../reviews/evidence/p26-browser/legacy.log) |
| R17 弹窗 | Edge 实测通过 | 异步订单内容出现后获得焦点。Tab 和 Shift+Tab 环绕，Escape 关闭并还原触发按钮焦点。[钱包日志](../../reviews/evidence/p26-browser/wallet-gateway.log) |
| R18 与 ETH 自付订单 | Edge、模拟钱包、本机 Anvil 与隔离库通过 | 从链上零余额补足后，在同一弹窗重新估算并启用铸造。拒签清除发送标记，重试复用订单。模拟 EIP-1193 转发第二次提交到 Anvil，实际成功收据、详情 API、弹窗与归档一致。[钱包日志和完整交易哈希](../../reviews/evidence/p26-browser/wallet-gateway.log) · [最终页面](../../reviews/evidence/p26-browser/wallet-success.png) |
| R20 开包选项 | Edge 与隔离库通过 | 真实保存、删除开包意图，分别重载后恢复对应勾选状态。[录音日志](../../reviews/evidence/p26-browser/recordings-recheck.log) |
| R21 分享 | Edge 实测通过 | 核对分享 URL、`_blank`、`noopener` 与复制反馈，模拟 `window.open` 返回空值时仍停在当前乐谱。[页面日志](../../reviews/evidence/p26-browser/visual-tail-final.log) · [截图](../../reviews/evidence/p26-browser/score-share.png) |
| R22 视口变化 | Edge 实测通过 | 播放时从桌面切到 393×852，再切回 900×720，检查播放锚点落在视口内和页面保持播放。[页面日志](../../reviews/evidence/p26-browser/visual-tail-final.log) · [手机视口截图](../../reviews/evidence/p26-browser/score-mobile.png) |
| R23 快照坐标 | Edge 与隔离库通过 | 短链接 `/score/1` 和 OP Sepolia 长链接分别读到各自的快照题名。[页面日志](../../reviews/evidence/p26-browser/visual-tail-final.log) |
| R24 流式尾音 | Edge 实测通过 | 实际 HTML 底轨结束后 Web Audio 继续推进，尾音暂停保持进度，恢复后播完，重播回到起点。Headless 使用测试启动参数允许自动播放。[页面日志](../../reviews/evidence/p26-browser/visual-tail-final.log) · [截图](../../reviews/evidence/p26-browser/score-playback.png) |
| R28 详情触摸 | Edge 手机视口通过 | 同一页面先派发真实浏览器触摸输入拖动 36px，确认未激活，再轻点球，确认 URL 写回曲号。Lens 夹具对齐隔离库和曲目目录的 ID。[触摸日志](../../reviews/evidence/p26-browser/interaction-keys.log) · [截图](../../reviews/evidence/p26-browser/lens-touch.png) |
| R29 音乐球键盘激活 | Edge 实测通过 | 无焦点 `click(detail=0)` 写回曲号 19，再以原生 Enter 激活另一球，写回曲号 22。Enter 前单独聚焦不改曲号。[键盘日志](../../reviews/evidence/p26-browser/interaction-keys.log) |
| R30 低帧率降清晰度 | Edge 实测通过 | 本地 `/test3` 在可见页人为减慢浏览器动画帧。WebGL 实测 5fps 时 DPR 从 2 降到 1.5。真机后台恢复待验。[旧版和低帧率日志](../../reviews/evidence/p26-browser/legacy.log) |
| R39 首声错误样本 | 修复脚本后通过 | Edge 注入播放错误。冷、热两轮均进入 `error`，有效样本为 0。测量脚本按预期退出 1，验证器退出 0。[修复前](../../reviews/evidence/p26-browser/first-sound-before.json) · [修复后](../../reviews/evidence/p26-browser/first-sound-error.json) · [验证输出](../../reviews/evidence/p26-browser/first-sound-recheck.log) |
| R42 原型复制 | Edge 实测通过 | 隔离原型使用异步剪贴板适配器，验证成功提示与拒绝后的完整文本回显。[页面日志](../../reviews/evidence/p26-browser/interaction-keys.log) · [截图](../../reviews/evidence/p26-browser/prototype-copy.png) |

实际交易只广播到 `127.0.0.1:55430` 的 Anvil，链 ID `11155111`。最终测试订单在真实隔离库达到 `success`，成功收据 `0xfd49fb7b9a0a10608a4848078d63532bdcddd8511fd7e66fb4d4279f7dbc5ce2`。首笔测试收据成功后停在 `SNAPSHOT_PENDING`，弹窗正确显示等待永久资源。补齐本地资源及哈希后，用独立测试订单完整复验。[首笔等待证据](../../reviews/evidence/p26-browser/wallet-preview.log) · [最终复验](../../reviews/evidence/p26-browser/wallet-gateway.log) · [数据库独立查证](../../reviews/evidence/p26-browser/order-db-readback.log)

首次全量构建遇到 Edge 配置目录锁。P26 浏览器入口改用系统临时目录和独立调试端口，生产构建复跑退出 0。R39 初次读取了通用 `main`，故障样本停在等待状态。改为读取带播放状态的唱片页 `main` 后重验。R28/R29 首轮夹具用历史迁移生成的曲目 ID，和 Lens 曲目目录不一致。对齐夹具 ID 后补上原生 Enter 的 CDP 参数，通过复验。本轮修复范围为验收工具。[生产构建日志](../../reviews/evidence/p26-browser/build-recheck.log) · [Lens 首轮失败](../../reviews/evidence/p26-browser/interaction-final.log) · [复验](../../reviews/evidence/p26-browser/interaction-keys.log)

专项入口见 [P26 浏览器脚本](../../scripts/p26/browser/)。本机测试副本在 `.tmp/pond-p26-browser-uat`，隔离库和本地链夹具在 `D:/Temp/Hui/pond-p26-browser-tools`。钱包脚本通过 `P26_LOCAL_DATA` 读取测试配置，应用和钱包 RPC 均限定 `127.0.0.1`。离线 Node 回归 15 项、TSX 回归 8 项均通过。[Node](../../reviews/evidence/p26-browser/offline-node.log) · [TSX](../../reviews/evidence/p26-browser/offline-tsx.log)

`bash scripts/verify.sh` 最终实测退出 `1`。类型检查、Lint（0 错误、4 条既有警告）、本地专项、生产构建和 152 项 Forge 测试通过。两处既有目录超限仍为 `src/lib/self-mint` 9 个文件及 `src/types` 10 个文件。H7 本地快照计划通过，生产回读按本地口径未加载生产凭据，命令报告 `缺少 NEXT_PUBLIC_SUPABASE_URL` 后退出，生产库未连接。[完整校验日志](../../reviews/evidence/p26-browser/verify.log)

仓库默认忽略 `scripts/**`，对本轮脚本显式运行 `eslint --no-ignore` 退出 0，`node --check` 和 `git diff --check` 也通过。测试完成后停止了本地预览、隔离库及 Anvil 进程，保留夹具和证据。[工具 Lint](../../reviews/evidence/p26-browser/targeted-lint-recheck.log)

后续用隔离 Privy 测试应用和真实浏览器钱包扩展复测拒签、批准及开包真实合约。手机真机补验音频权限、系统级后台切换、触摸缩放与旧版 GL。R09 的 SVG 延迟导入卸载竞态、R13/R33 的 OP 收藏对账、R25 的独立永久 decoder 浏览器、R26/R31 的旧版 GL 资源和力缓存、R27 的 P9 重放、R32 的着色器及 R35 的完整首枚 Echo 资产流程仍待专项。H7 生产库回读、正式迁移和部署留待后续授权。

## 2026-11-21 收尾离线专项

本轮从 18 项已关闭、24 项待补验开始。新增关闭 R12、R14、R36、R37、R38、R40、R41。累计 25 项关闭、17 项待补验，42 项均已有本地实现。此次只追加验收工具和记录。

| 验证 | 结果 |
|---|---|
| P26 Node 专项 | `node --test scripts/p26/closeout.mjs scripts/p26/visual-closeout.mjs scripts/p26/regressions.cjs` 退出 0，18 项通过。[专项日志](../../reviews/evidence/p26-closeout/offline.log) |
| 其他离线验收 | 永久 decoder v3 和 4 项转场回归通过。R35 的审计脚本通过 `node --check`，完整浏览器运行待验。 |
| 类型、Lint、合约、本地快照 | `tsc --noEmit`、`npm run lint`、H7 本地快照及 `forge test --offline` 均退出 0。Lint 为 0 错误、4 条既有警告，Forge 为 152 项全过。 |
| `bash scripts/verify.sh` | 退出 1。Git Bash 在执行脚本前报 `NtCreateDirectoryObject` / `0xC0000022`。本轮无全量结果。前一轮已生成 69 个静态页；本轮未重跑生产构建。另独立重数确认历史目录超限仍为 `src/lib/self-mint` 9 个文件、`src/types` 10 个文件。 |

R02、R04、R09、R10、R25、R26、R27 和 R31 有离线证据，保留各自的环境验收。R05、R07、R19、R28、R30 沿用前轮的部分通过结果。R13、R32、R33、R35 仍需后续专项。本会话中 Node 可绑定 `127.0.0.1` 的临时端口，客户端连接该端口返回 `EACCES`，隔离应用、浏览器、数据库和开发链接续验收需要可用的本机回环。待恢复环境后按 [收尾计划](03-closeout-plan.md) 继续。未连接生产库，未执行正式迁移或部署。

## 2026-11-22 收尾实测

从 25 项关闭开始，本轮新增关闭 R02、R04、R09、R13、R19、R25、R26、R27、R31、R32、R33、R35。累计 **37 项关闭，5 项待人工补验，42 项均有本地实现**。

Node 回环、Git Bash、预览和测试登录已恢复。PostgreSQL 17.12 数据库为 `127.0.0.1:55426/pond_p26_browser`，PostgREST 经 `127.0.0.1:55429`。主预览为 `127.0.0.1:3127`，ETH Anvil 为 `127.0.0.1:55430`（11155111），素材重试 Anvil 为 `127.0.0.1:55432`（11155420）。OP SBT 和 Echo 用独立预览 `127.0.0.1:3128` 与本机 Anvil `127.0.0.1:55433`，后者仅在本机复现 chain ID 10 的应用门禁。测试配置与 Redis HTTP 协议适配器留在 `.tmp/`。链上写入使用预置 Anvil 账户。生产库、公开链、Vercel、正式迁移和 Git 远端均未操作。[主环境核对](../../reviews/evidence/p26-closeout/environment-recheck.log) · [OP/Echo 环境核对](../../reviews/evidence/p26-closeout/op-echo-fixture.log)

| 条目 | 实测与退出码 | 证据 |
|---|---|---|
| R02 | 0。实际 cron 两次 HTTP 200。首轮 5 笔等待，次轮第六笔因换手而终止。PostgreSQL 时间戳和状态逐笔读回。 | [日志](../../reviews/evidence/p26-closeout/r02-isolated.log) |
| R04 | 0。实际授权、发送登记、铸造、转移、对账。转移后库仍保留原铸造接收人、交易及区块。 | [日志](../../reviews/evidence/p26-closeout/r04-isolated-live.log) |
| R05、R06、R20 | 0。重跑录音用例，覆盖同曲录音切换、音效顺序、隐藏事件、同文档离页和勾选意图恢复。R05 真机系统后台待验。 | [录音复测](../../reviews/evidence/p26-closeout/recordings-restored.log) |
| R07、R19 | 0。Edge 初始一次状态查询，模拟拒签后无提交且可继续，真实凭证再次签发仍对应原订单。Anvil 真实开包后，同页显示两项余额，cron 与 PostgreSQL 都确认 `opened`。R07 的实际扩展待验。 | [日志](../../reviews/evidence/p26-closeout/r07-r19-real-pack-recheck.log) · [开包截图](../../reviews/evidence/p26-closeout/r19-local-open.png) |
| R09 | 0。控制动态模块返回，真实站内离页后放行。一切注册取消，正常挂载的按键能创建 SVG 动画。 | [日志](../../reviews/evidence/p26-closeout/r09-browser-confirm.log) |
| R10 | 0。向 Edge 中实际 D3 绑定发送鼠标事件，平移后 30 球隐藏，Escape 后全部恢复。手机双指手感待验。 | [日志](../../reviews/evidence/p26-closeout/r10-browser-geometry.log) |
| R12 | 0。隔离健康路由 HTTP 200，实际空队列返回 `scoreQueue: {}`。原离线测试覆盖非空及异常。 | [健康响应](../../reviews/evidence/p26-closeout/r12-health-live.log) |
| R13 | 0。实际原曲页提交一次。两个 cron 周期发送并确认本地 SBT，库存档匹配。保持同一页，状态经 `pending` 自动变为已收藏。 | [日志](../../reviews/evidence/p26-closeout/r13-op-track6.log) · [已收藏截图](../../reviews/evidence/p26-closeout/r13-op-done.png) |
| R25 | 0。Edge 运行独立 v3 播放器并核对资源摘要。真实解码 2 秒底轨、4 秒音效，播放总时长和实际结束点均为 4700ms。 | [日志](../../reviews/evidence/p26-closeout/r25-decoder-final.log) |
| R26 | 0。Edge 的 Three.js 实例中，水面开关关闭和站内卸载均释放仿真、合成两组已挂载几何体及材质。 | [日志](../../reviews/evidence/p26-closeout/r26-browser-final.log) |
| R27 | 0。同一 Score 播完重播，FX13 两次被接受，声部种子不同，两轮共用的 25 个微光消费者均重新提交。 | [日志](../../reviews/evidence/p26-closeout/r27-browser-media.log) · [重播截图](../../reviews/evidence/p26-closeout/r27-p9-replay.png) |
| R28 | 0。Edge 手机视口双指缩放触发实际手势通知，未误选曲目。随后轻点选择曲号 21。真机仍待验。 | [日志](../../reviews/evidence/p26-closeout/r28-pinch.log) |
| R31 | 0。Edge 在新旧 GL 各做竖屏和横屏视口变化，30 个球在更新后锚点上获得的双轴聚类速度均为零。 | [日志](../../reviews/evidence/p26-closeout/r31-browser-confirm.log) |
| R32 | 0。原 GLSL 在 Edge WebGL 逐像素采样。阈值下 14,913 个样本没有星点，阈值上 980 个样本有星点，6,559 个无星点样本仍有邻域光晕。 | [日志](../../reviews/evidence/p26-closeout/r32-browser.log) |
| R33 | 0。真实回滚后队列哈希及发送时间清空，重试增至 1。原订单重新发送，成功回执、事件、状态和 1 份链上余额匹配。未发送可回队，未知继续进入人工核查。 | [日志](../../reviews/evidence/p26-closeout/r33-isolated-success.log) |
| R35 | 0。实际首枚审计脚本跑完两个视口各 36 段、零浏览器错误，按预期删除中间结果。 | [完整报告](../../reviews/evidence/p26-closeout/r35-recheck/browser-audit.json) · [脚本退出](../../reviews/evidence/p26-closeout/r35-echo-recheck.log) · [清理读回](../../reviews/evidence/p26-closeout/r35-cleanup-final.log) |
| R14、R36–R38、R40、R41 等 | 0。复跑 18 项离线专项。 | [日志](../../reviews/evidence/p26-closeout/offline-20261122.log) |

复跑入口留在本机 `.tmp/`。以工作区为当前目录，`p26-chain-cases.cjs` 的参数为 `rotation`、`originalRecipient`、`materialRetry`，真实开包使用 `p26-pack-browser.mjs`，R13 使用 `p26-r13-browser.mjs`，R25 使用 `p26-decoder-browser.mjs`，R09/R10/R26/R31/R32 使用 `p26-legacy-closeout.mjs` 和对应小写编号，R27 使用 `p26-r27-browser.mjs`。R35 运行仓库原 `scripts/p14/mainnet/audit-first-token.mjs`，`--base` 为本地 3128，`--token-id 1`，合约、原始钱包和持有人取自 OP/Echo 环境核对日志。链上数据用专属测试编号，只读日志保留了交易坐标，重跑写入型用例需使用新夹具或重置对应的隔离链和隔离库。

最初的失败证据保留在同一目录。预览字体从本机先前构建产物供给。R33 首次重发缺 Redis，R35 初次播完时共用的状态请求也因此返回 500。补齐本机 Redis 协议和提交标记写入后复跑。R13 首次用了隔离库缺失的曲号 1，换成存在的曲号 6。验收用 Edge 连接等待值提高到 25 秒，已有浏览器工具的默认等待值保留 4 秒。

### 全量校验

Git Bash 正常启动。通过标准输入运行 `scripts/verify.sh` 的原内容，并将 H7 生产回读命令临时换成跳过提示。仓库脚本保持原样。整体退出 **1**，失败项为两个既有目录超限，`src/lib/self-mint` 9 个文件、`src/types` 10 个文件，上限均为 8。类型、ESLint（0 错误、4 条既有警告）、各业务 Gate、H7 本地快照、687 个双语键、文件行数、危险代码扫描、生产构建（69 个静态页面）和 Forge 152 项均通过。H7 生产回读待授权。浏览器工具语法和定向 Lint 也通过。[全量日志](../../reviews/evidence/p26-closeout/verify-20261122.log) · [工具检查](../../reviews/evidence/p26-closeout/browser-tools-check.log)

### 人工验收入口

- **R07 电脑扩展**。打开 `http://127.0.0.1:3127/score/11155111/0x5fbdb2315678afecb367f032d93f642f64180aa3/263008/pack?wallet=extension`。使用独立测试钱包 `0x90F79bf6EB2c4f870365E785982E1f101E93b906`，本机导入资料位于 `.tmp/p26-wallet-import.json`。RPC 为 `http://127.0.0.1:55430`，链 ID 为 `11155111`。应用会核对扩展返回的合约字节。第一次拒签，提示取消且仍有继续按钮。第二次批准，同页显示已开通和各一份原曲、音效。之后核对新订单的 Anvil 回执及库状态。[待签入口核对](../../reviews/evidence/p26-closeout/manual-wallet-ready.log)
- **R05、R30 手机首次播放与系统后台**。手机使用同一 Wi-Fi 打开本轮交付的局域网入口，进入 `/me` 轻点「P26 录音甲」试听，切到系统后台，预期声音停止。返回后再主动试听应能正常播放。再打开 `/test3?autoDegrade=1`，后台恢复后仍可操作。
- **R10、R28 手机手势**。通过同一入口打开 `/v1`，双指缩放再平移，视口外球消失，反向移动后重新出现。打开 `/lens` 重做双指动作，预期没有误选，随后轻点一首曲目应打开对应详情。

局域网入口只监听指定网卡 `192.168.1.243:3131`，转发到仅监听回环的隔离构建 `127.0.0.1:3130`。开发预览经代理时浏览器停在初始页，改用单独构建后，Edge 393px 手机视口通过局域网入口进入 `/me` 并实际开始播放。隔离构建对局域网 HTTP 补了预览渲染所用的 UUID。入口 302、业务场景 HTTP 200、未获准会话返回 403、Cron 路径不转发。手机实际能否连到该网卡需由真机确认。[入口检查](../../reviews/evidence/p26-closeout/manual-entry-final.log) · [局域网实际初播](../../reviews/evidence/p26-closeout/phone-browser-built.log)

## 2026-11-22 生产只读核对

用户授权检查，通过后直接推送 `main`。生产项目从历史发布记录和 Supabase 项目名交叉确认，H7 从独立的生产环境配置读取。仓库 Supabase CLI 的项目链接指向旧测试项目，生产 SQL 检查显式指定了已核对的生产项目。

- H7 正式回读退出 0，33 键 Core、35 首原曲底轨、三环境各四枚历史快照通过。旧唱片活跃队列为 0。[H7 日志](../../reviews/evidence/p26-closeout/h7-production-20261122.log)
- 生产 schema 缺 065 的截止时间保护、066 的独立快照更新、067 的用户锁、068 的列与两条 RPC，以及 069 的空投发布 RPC。应用已有直接调用新 RPC 的路径。发布条件未通过，`main` 远端保持在 `fc7a044`。正式迁移待授权。[只读查询结果](../../reviews/evidence/p26-closeout/production-readiness-20261122.json)
## 2026-11-22 生产发布

- 迁移前生成生产快照，14 张表共 891 行，导出 0 失败。另保留三个被替换函数的定义与权限。
- 065–069 已按顺序在生产应用。逐条核对函数与仓库 SQL 一致、068 新增列类型正确，以及新 RPC 仅授予服务端角色。迁移后 H7 回读退出 0。 [迁移回读](../../reviews/evidence/p26-closeout/production-migrations-20261122.json) · [H7 日志](../../reviews/evidence/p26-closeout/h7-production-after-p26.log)
- 从远端 `main` 复制出独立发布工作树。P26 专项 18 项退出 0。首次发布副本构建受 Windows 依赖目录链接影响，按锁文件重新独立安装后构建退出 0，生成 69 个静态页面。[构建复验](../../reviews/evidence/p26-closeout/release-candidate-build.log)
- 发布副本用独立依赖复跑全量脚本，退出 1。唯一失败为两处既有目录上限，`src/lib/self-mint` 9 个文件和 `src/types` 10 个文件，远端基线计数相同。类型、Lint、业务 Gate、H7 本地快照、生产构建和 Forge 152 项通过。[发布副本全量日志](../../reviews/evidence/p26-closeout/release-candidate-verify-final.log)
