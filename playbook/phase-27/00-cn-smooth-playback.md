# Phase 27 — 大陆播放丝滑化（上线前一版优化）

> 制定：2026-12-09。来源：与用户对 P25 上线后"首页音乐球大陆手机卡顿"的排查讨论。
> 状态：**计划已定，未开工**。执行进程请先读 AGENTS.md、STATUS.md、TASKS.md、docs/CONVENTIONS.md §1-§3、docs/STACK.md，再读本文件。
> 背景文档：[P25 总览](../phase-25/00-overview.md)、[P25 执行日志](../phase-25/02-execution-log.md)。

---

## 1. 目标与验收线

大陆用户（电信、移动、联通，Chrome、微信内打开）在同一部手机、同一个 Wi‑Fi 上：

- 首页点任意音乐球，**3 秒内出声**，连续听 60 秒**零停顿**，拖到中段能续播；
- 打开 `/score/<id>`、`/echo/<id>`：封面能显示，首次点播 3 秒内出声，播放中零停顿；
- 浏览器网络面板里，播放期间**没有**对 `ardrive.net`、`arweave.*` 的音频请求（故障备用除外）。

"和海外完全一样"做不到（动态函数在美东 `iad1`、Privy 与钱包是第三方、DNS 命中非 100%），验收只认上面三条。

## 2. 已核实的事实（2026-12-09，不用重测）

1. **首页选源错误**：`/api/tracks` 经 `src/lib/track-contract.ts` 的 `exposeTrack()` 把 `audio_url` 换成 Arweave 网关；`src/components/player/track-audio.ts:15` 要求 `audio_url === 同源地址`，对 35 首永远不成立，同源副本从不进入候选。实际顺序 `ardrive.net → arweave.tokyo → arweave.net`，每个源最多等 5 秒。
2. **首页预取也是网关地址**：`src/components/archipelago/Archipelago.tsx` 约 64–85 行与 `src/components/pond-gl/spheres/use-gl-sim.ts` 约 178–183 行，6 并发、对整组歌各取 300 KiB，播放时不取消。
3. **大陆实测（Globalping，8 个探针）**：`arweave.net` 全部 TCP 超时（被解析到 Facebook IP）；`ardrive.net` 先 302 到每首歌独立子域名、服务器在德国；`arweave.tokyo` 首包 0.4–3 秒；香港节点 `/tracks/No.1.mp3` 返回 206，首包 45–380 ms。
4. **香港 DNS 命中**：阿里、114、百度解析器 95–100%；Google 95%；Cloudflare 1.1.1.1 仅约 5%（回落 Vercel，已接受）。
5. **Score / Echo 音频**：镜像基址已是 `https://pond-ripple.xyz/media`，镜像排第一；但 `src/features/permanent-media/resolver.ts:16` 的 `DEFAULT_MIRROR_FALLBACK_DELAY_MS = 1_200`，镜像 1.2 秒内未**完成整个下载**就并行抢跑三个网关，每次都是完整下载加哈希，Score 开场音效并发 4，会和主路径抢带宽。
6. **Blob 镜像无自动同步**：代码里没有 Blob 写入，只有 `scripts/p15-h/edge/` 的手动工具；11-21 盘点为 99 个对象。之后新铸造的 Score / Echo 资源**可能不在 Blob**，会 404 后退回网关（**未核实，见 B1**）。
7. **封面仍直连网关**：Score 封面 `src/data/score/snapshot-contract.ts:169` 写死 `https://arweave.net/<id>`；Echo 封面 `src/data/echo/source.ts:70` 用元数据取数时第一个成功的网关。旧版 Score 的永久 JSON（`resource-loader.ts` 的 `fetchPermanentJson`）不走镜像。
8. **香港节点协议层**：`ops/hk-edge/nginx.conf.template` 没有 `http2`；线上 nginx 1.22.1、实测仅协商 TLS 1.2。是否开启 BBR **未验证**（没有 SSH 密钥在本机）。
9. 首页原曲 `/tracks/No.N.mp3?v=<sha256>` 在曲目页已验证可用，35 首的大小和 SHA‑256 已与发布清单逐首一致；香港对该路径按 1 MB 分片缓存、30 天。

## 3. 总原则

- **播放不依赖 Arweave**：`ar://` 引用留在 NFT 元数据里当永久凭据，播放走同源（经香港），网关只作故障备用。
- **首页走同源 `/tracks/No.N.mp3`，不要直连 Blob 域名**（`*.public.blob.vercel-storage.com` 在大陆同样跨境、不经香港）。
- 不新增 npm 依赖；不改合约；不加 migration；单文件 ≤220 行、单层目录 ≤8 文件；不碰 `/test1`。
- 工作区有约 78 个他人未提交改动，**在其上改，不还原、不 stash、不 `git add src`**，只 add 自己改的具体文件。
- 本地 `.env.local` 连生产库，本地验收只读；dev 要显式带 `HTTPS_PROXY=127.0.0.1:7897`、`NODE_USE_ENV_PROXY=1`；dev 开着时不跑 build 或 verify。
- 本地 commit 可以做，**push、部署、改 Vercel 环境变量、写 Blob、改香港节点与 Route 53 都要用户放行**（见 §6 闸门）。
- 提交信息用中文，末尾加 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`。

## 4. 工作包（泳道）

优先级：**P0 上线前必须**，P1 上线前尽量，P2 上线后。

### Lane A（P0，代码）首页选源与预取

范围：`src/components/player/track-audio.ts`、`track-preload.ts`、`Archipelago.tsx`、`pond-gl/spheres/use-gl-sim.ts`，必要时复用 `src/features/home-pond/audio-prewarm.ts`（现仅 test3 使用）。

1. `getTrackAudioSources`：去掉 `track.audio_url === local` 判断，`originalStreamSource(track.id, track.arweave_url)` 有值就放第一位（该函数自己校验 id、ref、路径、哈希）；备用网关里去掉 `arweave.net` 的首发位置；**不依赖 `audio_url` 的值**，使浏览器里 `tracks-cache.ts` 存的旧数据刷新后也生效。
2. 预取改取 `getTrackAudioSources(t)[0]`，数量收敛到 2–4 首；用户点播后取消其余预取（`PlayerProvider.subscribe` 的 `onBeforePlay` / `onPlayStart` 或预取模块自带取消）。
3. 不改 `ARWEAVE_AUDIO_GATEWAYS` 的全局定义，不改 `src/features/permanent-media/`，不改 Score、Echo、#36 的次序。
4. 可选：给带 `?v=` 的 `/tracks/No.<n>.mp3` 加 `Cache-Control: public, max-age=31536000, immutable`（`next.config.ts` 的 headers，只匹配带 `v` 参数的路径；香港用 `proxy_ignore_headers`，只影响浏览器端复听）。没把握就不做并写明原因。
5. 测试：给 `getTrackAudioSources` 补单测（35 首首选同源；非原曲不受影响；`arweave.net` 不在首发位）；预取单测（URL 为同源、点播后取消）；定向类型检查。
6. 本地目验：dev 打开首页点一个球，网络面板里音频请求发往本机 `/tracks/No.N.mp3?v=...`，无 `ardrive.net`、`arweave.*`，点播后无新预取。可用无头 Edge 做门禁，但它只有约 2.8 fps，测不了自然事件。

### Lane B（P0，只读审计，可与 A 并行）资源覆盖核查

目标：弄清 Score / Echo / 封面 / 旧版清单里有多少资源**不在** Blob，仍会走境外网关。

1. **B1 音频覆盖**：从生产库只读列出所有已发行 Score（`score_snapshots` 的 base、sounds、events、compat 引用）和 Echo（clip manifest、各 clip）的 txid；对每个请求 `https://pond-ripple.xyz/media/<txid>` 的 HEAD 与 `Range: bytes=0-0`，汇总 200/206/404 数量与缺失清单。
2. **B2 封面覆盖**：同样检查所有 Score 封面 `cover_ar_tx_id`、Echo 的 `imageTxId` 是否在 Blob；若 `/media` 目前只放音频（`audio/mpeg`），记录封面是否需要新的 MIME 与路径规则（`vercel.json`、`next.config.ts` 的 rewrite 与香港 `location` 都只匹配 43 位 txid，需确认图片能否复用）。
3. **B3 旧版 Score 清单**：统计仍走 `fetchPermanentJson` 的旧 Score 数量。
4. 产物：`playbook/phase-27/01-coverage-report.md`（缺口表、数量、建议补传清单）。**只读，不写 Blob、不写库。** 执行时注意：本地 `.env.local` 是生产库。

### Lane C（P1，代码，**需用户批准改 permanent-media 红线**）抢跑策略

问题：镜像 1.2 秒没完成整个下载就抢跑网关。大陆链路下 1 MB 以上文件常超过 1.2 秒，抢跑的请求只会抢带宽。

1. 先读 `src/features/permanent-media/race/attempt.ts`、`resolver.ts`、`health.ts` 与现有测试，判断改法：**优先"镜像已收到响应头则不抢跑，只在没有响应头、报错或 404 时才启动网关"**，其次才是简单加长延迟。
2. 保持：哈希校验、单对象 404 只回退该对象、冷却逻辑、`mirrorFallbackDelayMs` 可注入。
3. 补单测：镜像慢但在传输中时不启动网关；镜像 404 / 5xx / 无响应时仍按原延迟启动；海外行为不退化。
4. 这是 P25 红线（"不改 permanent-media 抢跑与健康判断"）之外的改动，**动手前必须得到用户明确批准**。批准后请派一个独立审查（见 §5）。

### Lane D（P1，代码+写 Blob，**需用户放行**）封面与旧清单同源化

依赖 Lane B 的结果。

1. 缺的封面与音频先补传到 Blob（沿用 `scripts/p15-h/edge/` 的工具；补传前给出清单与总字节数，**等用户放行再写 Blob**），上传后逐个校验大小与 SHA‑256。
2. 代码：Score 封面（`snapshot-contract.ts:169`）、Echo 封面（`echo/source.ts:70`）改为优先同源 `/media/<txid>`，图片加载失败时回退原网关；加图片 `onError` 回退，避免空白。
3. 旧版 Score 的 `fetchPermanentJson` 加镜像优先候选（不改合同校验）。
4. 若 B2 结论是封面不适合复用 `/media`，改为在 `next.config.ts`、`vercel.json` 与香港 nginx 里新增精确匹配的 `/cover/<txid>`，并同步 `edge-check.sh`，此时这一条升级为 P2，上线前先靠 Lane A、C、E。

### Lane E（P0 检查 + P1 改动，**需用户放行动香港节点**）香港节点协议层

1. **E1 只读检查（P0）**：请用户或持有 SSH 的进程执行并贴回结果：
   - `nginx -V 2>&1 | head -3`（版本、OpenSSL、是否含 `http_v2_module`、`http_slice_module`）
   - `sysctl net.ipv4.tcp_congestion_control net.core.default_qdisc`
   - `ss -ti dst <某个大陆测试 IP>` 或 `ss -s`（看重传）
   - 腾讯云控制台：HK1 的线路类型（普通 BGP / 精品 BGP）、当前带宽、近 7 天晚高峰出带宽曲线。
2. **E2 改动（P1）**：在 `ops/hk-edge/nginx.conf.template`（经 `render.py`）里为 443 开启 `http2`，`ssl_protocols TLSv1.2 TLSv1.3`，`ssl_session_cache shared`、`ssl_session_timeout`；若 BBR 未开则按 Debian 12 方式启用（`net.core.default_qdisc=fq`、`net.ipv4.tcp_congestion_control=bbr`），`sendfile on; tcp_nopush on;` 对缓存命中的大文件。
3. 同步 `ops/hk-edge/README.md`、`scripts/p25/nginx.integration.mjs` 和 `edge-check.sh`（加入 h2、TLS 1.3 断言）。**不得**破坏 R3（slice、缓存键、`proxy_cache_lock`、不开 `background_update`）与 R4（回源 TLS 验证）。
4. 上线方式：本地 `nginx -t` 与集成测试通过 → 用户放行 → `nginx -t && systemctl reload pond-edge` → `edge-check.sh` 全绿 → 回滚方案是还原上一份渲染配置并 reload。
5. 线路升级（精品 BGP/CN2）是另一项成本决策，**列入 P2**，等真机数据再定。

### Lane F（P2）自动同步与低码率版本

1. 新铸造的 Score / Echo 资源在铸造队列完成后自动镜像到 Blob（设计先行，涉及 cron 与 Blob 凭据，需单独评审）。
2. 128 kbps AAC / Opus 衍生流式版（或 HLS）：仅当 Lane A、C、E 上线后，同一部手机的同一份 Wi‑Fi 下直链原曲仍持续卡顿才做；HLS 需新增 `hls.js` 依赖，须用户批准 STACK.md；必须保留原曲 MP3 与 NFT 引用不变。
3. 对 Score、Echo 的开场做首包优化：只等第一个音效就开始，其余后台加载。

### Lane G（P0，验证）验证脚本与真机协议

1. **G1 拨测脚本**：在 `scripts/p27/` 写可重复的 Globalping 脚本（大陆探针）：对首页 `/tracks/No.N.mp3` Range、`/media/<txid>`、封面路径各测首包与状态；输出到 `playbook/phase-27/02-verification.md`。本次会话里的脚本思路：POST `https://api.globalping.io/v1/measurements`，`type:http`，`locations:[{country:"CN"}]`，`Range: bytes=0-307199`。
2. **G2 回归**：`bash scripts/verify.sh` 只允许出现既有的两处目录超限（`src/lib/self-mint` 9 文件、`src/types` 10 文件）；P25 专项（`scripts/p25/`）全绿。
3. **G3 用户真机验收**（用户做，进程出清单）：同一部手机、同一个 Wi‑Fi、Chrome，依次执行：①直接打开 `/tracks/No.1.mp3` 听 1 分钟；②首页点 1 号球；③`/score/<id>` 与 `/echo/<id>` 各点播并拖动；④记录运营商、浏览器、有无出声延迟、停顿次数。先听直链是对照：直链也卡说明瓶颈在香港到手机的吞吐，下一步进 Lane F，而不是继续改选源。

## 5. 并行与审查安排

- **可并行**：A、B、E1、G1 互不依赖，同时开工。C 等用户批准；D 等 B 的结论和用户放行；E2 等 E1 的结论和用户放行。
- 建议派多个子代理（Opus）：A 与 B 各一个、E1 一个；C 完成后再派**一个**独立审查者复核 `permanent-media` 的 diff（不把你的结论告诉它，只给代码）。其余步骤用一次实现、自审、快检查即可，不做重型审查。
- A 和 C 都会碰到工作区里的他人改动文件，派子代理时必须明确"不得还原他人改动"。

## 6. 闸门（必须等用户放行）

| 动作 | 所属 |
|---|---|
| push、部署、合并 main | 所有 |
| 改 `permanent-media` 抢跑逻辑（P25 红线） | C |
| 写 Vercel Blob、补传封面或音频 | D |
| 改香港节点配置并 reload、改 sysctl | E2 |
| 改 Vercel 环境变量、Route 53、带宽档位 | 不在本阶段 |
| 新增 npm 依赖（如 `hls.js`） | F |

## 7. 建议执行顺序（尽快上线）

1. 第 0 步（并行）：A、B1–B3、E1、G1。
2. 第 1 步：A 完成 → 本地验证 → 本地 commit → 请用户放行 push 与部署（**这一步单独就能解决首页问题，建议最先上线**）。
3. 第 2 步：B 报告出来 → 用户决定 C、D 是否做；E1 结果出来 → 用户决定 E2。
4. 第 3 步：C、D、E2 各自完成、验证、请求放行。
5. 第 4 步：用户真机验收（G3）；通过则收尾，不通过则按直链对照结果进 Lane F 或线路升级。
6. 收尾：写 `02-verification.md`，更新 STATUS.md、TASKS.md、`playbook/phase-25/02-execution-log.md` 末尾追加一条；教训类内容（例如"exposeTrack 会覆盖 audio_url 导致同源判断失效"）写 docs/ERRORS.md，不要写进本文件。

## 8. 回滚

- A、C、D 的代码改动：各自独立 commit，可单独 revert；D 补传的 Blob 对象只增不删。
- E2：还原上一份渲染配置并 reload；`/media` 改写永久保留（P25 §3.2）。
- 任何一项导致线上异常：先回到上一个 Vercel 生产部署，再排查。

## 9. 不在本阶段

登录、钱包、Privy、WalletConnect 的大陆体验；动态函数区域（`iad1`）迁移；ICP 备案与大陆 CDN；香港节点第二台机器；Supabase 区域。
