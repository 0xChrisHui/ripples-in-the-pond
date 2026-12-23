# STATUS — 项目当前状态

> 给"人 + AI"共用的状态面板。每完成一个小闭环都要更新。

---

## 当前阶段

**P29 两次审查的集中优化（2026-12-22 已上线）**  全项目审查与前端审查共 71 项，逐项结论与上线记录见 [playbook/phase-29/01-results.md](playbook/phase-29/01-results.md)。生产库已执行迁移 070–072 并逐条读回，代码 `aaf19362` 已部署；线上页面、1 号唱片播放、CI 与后台任务检查通过。**待用户**：真机与真实钱包验证；文案与 U17、U18 按现状上线，想改随时改。**12-23 续**：U36 已补传 9 张唱片封面并核对；D23 查实两个 ETH 唱片后台任务从未登记，已改为并入每分钟入口；E02 严重漏洞 4 → 0。后两项已上线（`0004be8d`）：CI、线上页面、登录弹窗与 1 号唱片播放通过，两个 ETH 后台任务已按每 5 分钟自动运行。

**上次完成（/me 铸造丝滑化，2026-12-16，未提交）**  未登录合奏→登录→进 /me 要等约半分钟才出铸造按钮、6551 迟迟不能选、点铸造没反馈。①并行：`recordings-load.ts` 让列表读取与草稿上传同时进行，每条草稿传完立刻换成可铸造的行（直接带 `packWanted:false` 与本地曲目，不再等回读），全部传完才静默对账一次。②后台预传：`DraftAutoSync`（挂在 `Providers`）登录后/已登录用户录完一段就在后台上传并写进录音缓存，走到 /me 时按钮多半已就绪；`draft-sync.ts` 用进程内共享 Promise 去重，后台与 /me 撞同一草稿只传一次。③点击反馈：铸造按钮点击即转圈+按下态；`useMintScore` 以入队接口 201 为准立刻成功（不再固定等 5 秒，仅"结果未知"才保留 5 秒乐观+轮询）；入队后唱片区立刻出现"排队中"，待铸造行约 1.2 秒后移走；6551 勾选改为 `usePackIntent`（乐观、串行写库、最后一次点击为准），铸造按钮不再因写库变灰，点击时才等写库收尾。假网络计时验证：按钮出现 ≈1 次上传耗时；共享去重只发 1 次请求。tsc/build/行数线通过；`verify.sh` 仅余 `.local-archive` 的旧 lint 报错与 `self-mint`/`types` 两个已接受目录超限。**待用户真机验收**（登录态下未做浏览器实测）。

**上次完成（Score 播放提速 + 制作中页面可播放，2026-12-16）**  ①制作中的 Score 页面现在可点唱片试听（用数据库里的按键记录加入队时钉住的底曲/音效，只有声音、无池塘动画；播放中暂停状态轮询），已推送 `main`（`d5f424a`）。②播放慢的根因：#14/15/17/19/20/21 用到的底曲不在镜像里（404），只能整首约 8MB 从 Arweave 网关下载（单网关限时 5 秒）。已把全部 35 首底曲 + 33 个音效补传 Blob 镜像（`mirror-sync.ts --pool`，复查缺 0），新增 `--pool`/`--cover-limit N` 选项（N=0 不含封面）。③Score 封面池 600 张里镜像仅有少量，**按用户指示暂不补传**（不影响出声，只影响封面显示速度）；要补时用 `--pool --cover-limit 200`，会按发放顺序先传最先会用到的。

**待办（镜像）**  新增曲目/音效/封面时跑一次 `mirror-sync.ts --pool`（先检查再 `--apply`）；Score 新发行本身不再需要同步（素材都来自固定池，站内播放的乐谱读数据库）；Echo 发行后仍跑默认模式。凭据用 `vercel env pull` 取开发环境，只保留 `BLOB_STORE_ID`、`VERCEL_OIDC_TOKEN` 两项，用完即删。本机经代理访问 Arweave 网关常断连，失败项重跑即可；并发已降到 2 以免内存吃紧。代码改动（`scripts/p27`）尚未提交。

**上次完成（Score 铸造卡单抢修，2026-12-16）**  12/13 与 12/16 两单已铸出（主网 #18、#19），后续开包与回声空投正常。根因：`atomic/send.ts` 先存交易哈希再过广播预算检查，预算不足时交易没发出、哈希却留下，15 分钟后转人工并占住编号，堵住后面所有订单。已把 12/13 单撤回重发（只改该行），代码已修并推送 `main`；同时让确认阶段遇到 RPC 节点滞后时只等下一轮、不耗重试次数。回归测试 `scripts/p23/atomic/recovery.test.ts`。一周前的旧记录按用户指示不处理。

**上次完成（长曲合奏修复，2026-12-14）**  录制不再 60 秒/500 音符提前停止，保存接口同步放开（单次仍限 100KB）。新版永久解码器已上传 Arweave（`UqXOXIwB…`，双网关通过），生产活动解码器由 `08eb…` 切到 `86f6…`，旧队列/订单/快照仍锁旧版。生产读回校验改为允许多版本并存。`verify.sh` 仅剩 `src/lib/self-mint`、`src/types` 两个已接受的目录超限。

**上次完成（P27，2026-12-10）**  大陆播放丝滑化已上线。首页 35 首原曲改走同源 `/tracks/No.N.mp3`，预取收敛并在点播后取消；镜像传输中不再抢跑境外网关；Score 的 6 首底曲和 14 个封面补传 Blob，封面优先走同源 `/media`；香港节点启用 BBR、TLS 1.3、HTTP/2，模板已同步。用户手机真机验收：国内聆听丝滑。新增发行后同步脚本 `scripts/p27/mirror-sync.ts`。[计划](playbook/phase-27/00-cn-smooth-playback.md) · [验收](playbook/phase-27/02-verification.md)

**待办（P27 收尾）**  ①腾讯云控制台禁用并删除 E1 进程用过的子账号密钥。②香港服务器 `resolver` 追加 1.1.1.1、8.8.8.8（模板已改，线上未改）。③Echo 发行后运行 `mirror-sync.ts`，先检查再 `--apply`（Score 见上方“待办（镜像）”）。

**上次完成（P26，2026-11-22）**  恢复本机回环、Git Bash、隔离预览、PostgreSQL、开发链及测试登录。实际验收开包队列轮转、铸造转移对账、真实开包合约、OP 收藏、素材重试及浏览器专项。42 项有本地实现，本轮新增关闭 12 项，累计 37 项关闭、5 项待人工补验。全量本地校验退出 1，只有两处既有目录超限，H7 本地快照及 152 项合约测试通过。[收尾实测](playbook/phase-26/02-verification.md#2026-11-22-收尾实测)

**生产发布（P26，2026-11-22）**  065–069 已依序应用到生产，函数、权限和 H7 回读通过。已准备从远端 `main` 建立的独立发布副本。[生产发布记录](playbook/phase-26/02-verification.md#2026-11-22-生产发布)

**下一步（P26）**  推送已复验的 P26 发布副本并核对官网。R07 待真实扩展拒签及批准，R05、R10、R28、R30 待手机真机。[人工入口](playbook/phase-26/02-verification.md#人工验收入口)

**前序浏览器验收（P26，2026-11-21）**  隔离 Edge 验证核心交互。模拟钱包完成本机 Anvil 的 ETH 自付，隔离库订单及归档读回成功。开包模拟通过。全量校验因两处既有目录超限及 H7 生产回读待验退出 1。[浏览器验收证据](playbook/phase-26/02-verification.md#2026-11-21-浏览器与钱包隔离验收)

**前序验收（P26，2026-11-21）**  R03 安全升级通过本地验收。065–069 在独立 PostgreSQL 中顺序应用并通过专项。068 的已开始上传撤销问题已修复并复验。[隔离库验收](playbook/phase-26/02-verification.md#2026-11-21-postgresql-隔离验收)

**上次完成（当前）**：2026-11-14 三项 Vercel 轻量节省已上线main，功能提交 `cfe0422`，Vercel生产部署 `dpl_EDq1zxaTAeYDah5bamncGr8rzoVW` Ready且GitHub检查成功：制作页10/20/30秒退避且避免在途刷新重叠，资产包查询去重/隐藏暂停/切目标隔离；公开目录五分钟CDN缓存，完成海报一天共享缓存、处理中/失败private,no-store；Score/Echo无播放意图不取音频，首次点击保留AudioContext手势授权及永久资源校验。16专项、旧P14播放器/P15-I/制作轮询通过；完整verify仅self-mint9/types10两处旧超限，类型/Lint/全部业务Gate/686词条/build/Forge152通过。本地和官网桌面/390手机四组浏览点击前均零音频请求，播放/暂停/恢复通过，无页面异常；官网目录与海报读回CDN HIT，海报PNG正确。证据及截图 `reviews/evidence/vercel-light-savings/production/`。

**生产发布（P26，2026-11-22）**  065–069 已依序应用到生产，函数、权限和 H7 回读通过。远端 `main` 已更新为 `316b260`，官网确认服务于对应 Vercel 生产部署，健康接口与浏览器复验通过。[生产发布记录](playbook/phase-26/02-verification.md#2026-11-22-生产发布)

**下一步（P26）**  在官网进行手机真机验收，电脑使用隔离钱包入口。R07 待真实扩展拒签及批准，R05、R10、R28、R30 待手机真机。[人工入口](playbook/phase-26/02-verification.md#人工验收入口)

**前序浏览器验收（P26，2026-11-21）**  隔离 Edge 验证核心交互。模拟钱包完成本机 Anvil 的 ETH 自付，隔离库订单及归档读回成功。开包模拟通过。全量校验因两处既有目录超限及 H7 生产回读待验退出 1。[浏览器验收证据](playbook/phase-26/02-verification.md#2026-11-21-浏览器与钱包隔离验收)

**前序验收（P26，2026-11-21）**  R03 安全升级通过本地验收。065–069 在独立 PostgreSQL 中顺序应用并通过专项。068 的已开始上传撤销问题已修复并复验。[隔离库验收](playbook/phase-26/02-verification.md#2026-11-21-postgresql-隔离验收)

**上次完成（P25 上线复审整改，2026-11-21）**  P1 音频分段配置与 P2 切流失败判断随 `fc7a044` 推送 `main`，Vercel 正式部署 `dpl_FJQc6ptugfD4ErUKkkCeqCDpJknw` Ready。官网两页返回 200，五次音频分段及一次完整读取与 Blob 原件一致。专项 12+7 全过，全量验证仅两处已接受历史目录超限。11 月 23 日 04:00（北京时间）既有演练已补第二轮独立自动恢复验证，节点预检与排期读回通过，实测结果待演练。

**上次完成（P25 宣发清单第 14 项排期，2026-11-21）**  用户确认 11 月 23 日 04:00–04:30（北京时间）执行两轮生产故障切换。香港主机已启用一次性 systemd 定时器并读回 04:00。服务器预检通过，公网取证独立运行。HK1 的批准目标为长期 100 Mbps、公网按使用流量，待腾讯云控制台调档与读回。[执行记录](playbook/phase-25/02-execution-log.md#2026-11-21-演练排期和长期带宽决定)

**上次完成（P25 宣发清单第 14 项预检，2026-11-21）**  香港、两个 Vercel 入口和六个 Route 53 健康检查通过。两轮故障切换脚本及香港主机独立恢复定时器通过无故障预检。香港节点自检启用，磁盘 7%、inode 3%；正式域名 TLS 续期计划和 nginx 重载钩子已核对。[第 14 项执行记录](playbook/phase-25/02-execution-log.md#2026-11-21-宣发清单第-14-项)

**上次完成（P25 Step 9，2026-11-21 09:18，北京时间）**  已发布 Vercel 音频分段修复并完成官网校验。生产播放器已改用 `https://pond-ripple.xyz/media`，正式部署为 `dpl_AxmX66aKDozgKeQFthpN5kuex1uG`。官网 Score 和 Echo 浏览器播放、拖动继续播放以及单对象 404 回退通过。大陆和美国的同源音频拨测通过，香港与两个 Vercel 入口的下载内容均与原件一致。[执行记录](playbook/phase-25/02-execution-log.md)

**P25 大陆地理分流首小时通过（2026-11-21 09:02，北京时间）**  Route 53 变更 `C0076327XKWXQ9IEDXCG` 于 08:01 生效。最后一轮大陆三地走 HK1，美国两地走 Vercel，均为 HTTPS 200。六个健康探针正常，14 轮香港采样内记录 92 个请求（含探针）和 0 个 5xx。三个经过香港的客户端有各自的 Upstash 限流键。[P25 执行记录](playbook/phase-25/02-execution-log.md)

**上次完成（P25 Step 4、6、7、8 准备，2026-11-21）**  深圳和洛杉矶直查 `.xyz` 权威均确认已委派给 Route 53，Google 与 Cloudflare 公共 DNS 已返回新 NS。官网继续由 Vercel 提供服务，大陆和美国 HTTPS 复测通过。已发布 `/media` 回滚基线和香港回源认证部署。HK1 的正式 TLS、回源、缓存、音频和测试续期均通过。六个 Route 53 探针完成 200 → 503 → 200 演练。[P25 执行记录](playbook/phase-25/02-execution-log.md)

**托管区预配置（P25 Step 6，2026-11-21）**  Route 53 公网托管区 `Z061889517DC9IN56EYNM` 的根域 A 仍指向 Vercel。三条 CAA 和通配符已同步，四台新权威的 A 和通配符查询 16 次均通过。旧 Vercel DNS 记录保留。两位受限 IAM 用户的 17 个场景、31 项权限判定通过。[P25 执行记录](playbook/phase-25/02-execution-log.md)

**上次完成（P25，2026-11-21）**：腾讯云香港 `pond-p25-hk1`（`ins-7kdhrptu`，`43.162.216.205`）已加固、重启，nginx 验收通过。Let's Encrypt IP 证书启用后，重启后的 Windows 默认信任链下载、文件大小与 SHA-256 均通过。续期演练通过，首次实际续期待观察。电信和移动实测均在几秒内完成，用户决定跳过联通与重复测速。[P25 交接记录](playbook/phase-25/02-execution-log.md)

**夜间准备（P25，2026-11-21）**  HK1 的媒体回源已按 Range 分段区分缓存键。真实大文件、跨段和尾段通过。35 首原曲与 99 个公开镜像对象已预热，四个抽查请求命中缓存。Vercel 的直连修复候选也通过 6 项字节校验，正式发布和复验待后续窗口。[夜间执行记录](playbook/phase-25/02-execution-log.md)

**下一步（P25，等待排期窗口）**  11 月 22 日 08:06（北京时间）采集 24 小时数据，按 08:01:06.989 分流与 09:17:42.752 镜像切换分段解读。11 月 23 日演练后读取香港节点日志和 CloudWatch 历史。腾讯云控制台确认计费为按使用流量且无调档额外费用后，升到 100 Mbps 并复验播放和拖动。监控预算、告警联系人、腾讯云账单及首次正式续期待核实。

**上次完成（Vercel 节省）**：2026-11-14 三项 Vercel 轻量节省已上线main，功能提交 `cfe0422`，Vercel生产部署 `dpl_EDq1zxaTAeYDah5bamncGr8rzoVW` Ready且GitHub检查成功：制作页10/20/30秒退避且避免在途刷新重叠，资产包查询去重/隐藏暂停/切目标隔离；公开目录五分钟CDN缓存，完成海报一天共享缓存、处理中/失败private,no-store；Score/Echo无播放意图不取音频，首次点击保留AudioContext手势授权及永久资源校验。16专项、旧P14播放器/P15-I/制作轮询通过；完整verify仅self-mint9/types10两处旧超限，类型/Lint/全部业务Gate/686词条/build/Forge152通过。本地和官网桌面/390手机四组浏览点击前均零音频请求，播放/暂停/恢复通过，无页面异常；官网目录与海报读回CDN HIT，海报PNG正确。证据及截图 `reviews/evidence/vercel-light-savings/production/`。

**上次完成（文案线路，保留）**：2026-11-14 按用户指定将个人页唱片 pending 文案改为“正在铸造中”（英文 Minting），移除排队数量及顺序说明和对应中英词条；其他状态保持原样。用户授权改后直接 push。完整 verify 退出 1 仅为两处已接受的历史目录超限（self-mint 9/types 10）；类型、Lint、业务 Gate、686 词条、生产构建及 Forge 152/152 通过。证据 `reviews/evidence/mint-copy-20261114/verify.log`。

**主线整合记录**：此前全部工作区内容已用 4 个提交推送 main，远端核对为 `ab613f6`；包含 P24 连续推进、lens 面板优化、P23-C 原子发行合约及测试、P26 立项与审核/截图证据。验证见 `reviews/evidence/main-push-20261114/verify.log`。下方“未提交/待交付”为各线路当时记录，已统一收录；生产部署状态另行核实。

**下一步（Vercel 节省）**：三项节省已交付；观察上线后真实CPU与流量，不能把查询次数下降当作全站CPU降幅。自动忙闲切换cron明确不做，原每分钟任务保持；峰值前由用户升级Pro，之后按实际用量及套餐条件决定降级。手机尺寸模拟不替代真机音频权限验收。P23-C #12已验收，无需再铸测试；旧#11缓存未据此修复。

## P23-C 原子发行（2026-11-14，#12 真实发行与用户验收完成）

**上次完成（P23-C）**：2026-11-14 后台原子发行接线已完成：独立编号预留、资料先上传、arweave.net 完整验收、一笔交易 mint+URI、签名哈希先保存及链上恢复；P24连续推进保留。22专项、37队列回归、真实PostgreSQL隔离区8项、Forge152项通过。完整verify仅两处已接受历史目录超限，类型/Lint/业务Gate/build通过；证据 reviews/evidence/p23-atomic-live/。

**下一步（P23-C）**：#12 原订单已恢复，原NFT地址与编号保留；助手地址 `0x7cb59E953d59563EeF66314a583CEa18f703E714`。链上、Alchemy及用户Semi/官网验收完成，无需重铸；未改写旧#11永久资料。

## P24 待交付记录（保留）

**P24 第二阶段（2026-11-14，本地闭环完成，未提交/未上线）**：OP 唱片连续推进，保留每分钟 cron；改动在 `codex/p24-continuous-score`，方案及结果 `playbook/phase-24/03-continuous-score.md`。下列夜间发布为第一阶段历史，晨间验收仍保留。

**P24 上次完成（保留）**：持租约连续推进、每步读回、批内轮转、25秒启动预算/5秒余量/单单12步上限已接入；P24 37/37（新增17）、P14-J恢复4组、定向Lint通过。独立审查发现的订单错误日志缺口已红绿验证修复。完整 `bash scripts/verify.sh` 退出1仅为已接受的两处历史目录超限（self-mint 9/types 10）；类型、Lint（4个非本次文件警告）、全部业务Gate、687词条、生产构建、Forge139/139通过。证据 `reviews/evidence/p24-continuation/`。

**P24 后续（保留）**：停下交付，等用户审阅及下一步指令；提交、推送、部署和真实付费小批验收尚未执行。生产2–5分钟未实测；公平性仅批内轮转，跨批仍最早优先，硬中断可能等五分钟租约到期。共享工作区的另一任务lens样式/词典修改保留，不属于本次P24改动。

**2026-11-14 夜间任务（已上线，待晨间人工验收）**：P23、P24、P25 代码已全部整合并推送 `main`，业务代码收口至 `f007ec8`，发布记录 `22d8a29`。Vercel生产部署 `dpl_DsxtavrZLU4QsA6DmZHGZoSLLUJm` 已Ready并绑定 `pond-ripple.xyz`。P23/P25 实施使用 GPT-6.1 Sol 高，P24 使用 GPT-6 Astra 高；主对话工具不支持切换模型，保持当前会话统筹。本次按用户授权连续执行，逐文件停顿与复述取消。

**上次完成**：主代理亲跑整合后的 `bash scripts/verify.sh`，退出码 1 仅为两处已接受的历史目录超限（`src/lib/self-mint` 9、`src/types` 10）；类型、Lint、生产历史快照、686 词条、全部业务 Gate、生产构建、Forge 139/139 均通过。P24 20/20、P25 12/12、P23 新增真实源码回归 10/10 亲跑通过，P23 页面40/抽屉20/触摸5/既有4套浏览器门禁证据齐。P25 真实 Next/nginx 凭据隔离、Range/缓存合同与默认关闭构建已验证。**生产封面池已生效**：600 张全上传、双网关同哈希，经 ROLLBACK 演练后单事务替换旧100为新600，提交及独立读回顺序一致，无回滚。

**下一步**：用户按 [夜间验收表](reviews/2026-11-14-night-morning-report.md) 在官网统一验收；主代理已从正式域名实开桌面/手机作品页与详情抽屉、启动Score/Echo播放，无横向溢出或浏览器报错，发布后现有cron自然心跳已读回。P23-C 已排查但 Semi 旧封面仍未恢复，见调查报告；钱包收藏、资产包与真机手感留白天统一验收。P25 只有兼容代码和配置准备完成，香港/AWS/DNS/生产变量/大陆流量/音频镜像均未启用；当前无 `/media` 改写，不能称为同源镜像启用后的回滚基线。保留原一分钟 cron，失败通知需本人登录后台开启。既有 P19–P22/P14 遗留已关闭，不重新列作待办。

## 夜间任务开工前记录（历史，以本页顶部为准）

**P23 视觉维修（2026-11-14 定位改为“视觉维修”，总览 `playbook/phase-23/00-overview.md`）**：**2026-11-14 用户授权一次夜间任务跑完 B → A → D**（规则见总览 §3，报告写 `05-night-report.md`）。A 线 `/score` 作品页修复按 `02-score-page.md` 夜间执行；**B 线 Score 封面池**已生成 600 张 JPG（12 种风格 × 50，800px q85，轮转排序，全部校验唯一），生成器 `scripts/p23/cover-gen/`、池 `data/p23/cover-pool/`；Turbo 已充值（余额约 \$6.29）；夜间按 `03-cover-pool.md` §7 做 AI 目验 → 上传 → 读回 → 写生产库（先插新 600 再删旧 100，失败自动回滚）；**C 线 Semi 封面纯绿仍未解决、未排查**（更正 11-13 的误记）；**D 线 `/lens` 弹窗优化**按方案夜间执行（`04-lens-panel.md`：每链一张卡、去链接行、播放/收藏分主次、手机底部抽屉、对比度与字号收敛）。
**A 线（2026-11-13 立项，playbook 已备好，待开工）**：本地截图诊断出 19 个问题，根因级的一条是全站 P11 字体令牌自 P11 起失效（字体变量挂在 `<body>`，令牌定义在 `:root`，标题全部退成 16px 等宽字）；追加需求：手机双指缩放改为与滚轮一样整体切换音乐圆圈的层。方案与 Step 0–8 见 `playbook/phase-23/02-score-page.md`。

**P21 `/lens` 详情页（2026-11-06 收尾，已合入 main，推送 3d72976）**：顶栏“详情 / Details”指向 `/lens`；`/lens` 是首页别名（同场景切换，不开过渡事务，Canvas 与挂载 id 不变）。黑色遮罩 + 跟随光圈，光圈落在原曲球上显示 OP + ETH 链上信息面板与收藏键；只有点击播放才锁定（原曲与 #36），Esc / 点空白 / 再点“详情”两级退出；手机第一次轻点选中、第二次播放；`/lens?track=N` 只选中；站内无 `/tracks` 入口，手输 `/tracks` 仍可用。用户目验通过。未覆盖项与遗留见 `playbook/phase-21/00-overview.md` §10。

**P22 Score 资产包（2026-10-30 已上线并对所有用户开放，已合入 main）**：两条主网合约已部署（opener `0xa61f7fd863E255A0B96FfC53EfD5f1B974dB0941`、sounds `0x20dD346Ec1Fc763b5279a114DC4576e705B7D056`、tracks `0x8Ffb846ce8020eC519bc17235B704A62E0f7D7f2`），70 个素材已登记；生产库 migration 063 已执行；用户已用真实钱包验收 ETH Token #1 与 OP #5（链上与数据库均 opened）；`P22_ALLOWED_USER_IDS=*`。Semi 封面显示、已接受风险等遗留核查项（2026-11-13 用户确认已解决，不再跟踪）。详情见 TASKS 与 `playbook/phase-22/06-execution-log.md`。

**Phase**: **Phase 11 已完成并冻结；Phase 16 Ethereum Mainnet 核心主链路已完成，2026-10-02 上线收口 Review 通过。** 首枚 Token #1 的链上交易、正式订单、永久资源和公开播放一致。最终证据见 `reviews/2026-10-02-p16-mainnet-closeout-review.md`；`playbook/phase-16/05-minimal-loop.md` 保留为早期 Sepolia 施工记录，不代表当前仍未上线。

**首页第36特殊圆（2026-10-08，未提交待验收）**：白色正圆、半径×2、主动随机漂流/换层/隐现已在本地实现，类型检查、定向ESLint、3小时无头仿真（桌面/手机零越界、零NaN、10层全到达）和本地浏览器观察（移动、隐现不可点、播放日食同步变大）通过。等用户目验观感后再提交；方案记录 `docs/superpowers/plans/2026-10-08-special36.md`。

**P15-J 首页无感加载（2026-10-13，分支 feat/p19-seamless-loading，未合并未推送）**：Step 0–6 完成，加载期全程无文字、首帧即夜塘底色、单层 SceneCover 700ms 淡出、元素依次淡入、慢网 3s 涟漪；Step 5 实测无预加载收益故不做。视觉部分未目验，见 JOURNAL 2026-10-13。

**P19 中英双语（已收尾，2026-10-28）**：2026-10-14 完成并合入 main；2026-10-28 Codex 完整审查发现 5 项 P1 + 若干 P2/P3，全部已修并合入 main（5ec72b4），处置见 `reviews/2026-10-28-p19-i18n-review.md`。**修复后未做浏览器复测**（仅类型检查、ESLint、词典检查、两个脚本），线上需目验：EN 刷新 `/me`、ETH 铸造触发钱包拒绝后切语言、首次点 EN 时立刻点回 CN。：中文默认、右上角 CN/EN 切换，方案 C（服务端固定中文、浏览器按 cookie 切英文），库 `next-intl`。Step 0–6、8 已做完：CN/EN 已露出（桌面在顶栏、手机在菜单），全站主要页面已迁入词典（585 条；英文措辞（2026-11-13 用户确认已解决，不再跟踪）），英文界面文案（含艺术家名/简介/35 首手记的英文版）——审查前曾有残留（艺术家错误页姓名、铸造提示、旧录音缓存等），修复后以复测为准，切换不刷新、播放中不断音；静态路由与 prerender 清单与开工前一致。D0 用户选 A（英文用户刷新先见中文：不限速约 0.2–0.56s、Fast 4G 约 21.6s）。用户已验收 CN/EN 效果，决定 D2 全部翻译、D5 翻译：海报跟随语言（`?lang=en`），OG 图中英并列。**Step 7 仅剩 API 改错误码延后**：英文模式已在展示层拦截服务器中文原文，不阻塞。手记英文为艺术家认可版本（2026-10-28 确认）。验收说明见 `playbook/phase-19/02-acceptance.md`，对照表见 `01-review-table.md`。spike 分支已删除（用户 2026-10-14 同意）。`verify.sh` 有两项与 P19 无关的既有失败：`src/lib/self-mint`、`src/types` 目录超 8 文件；Production snapshot Gate 期望 12 条记录（未核实）。**P19 剩余（不阻塞收尾）**：API 改错误码（Step 7）、N7 Privy 弹窗语言，见 TASKS Later。

**P14-I 首页 #36 改为当前登录钱包自己的 Pond Echo（2026-10-21 开工，2026-10-28 上线；部署后复核（2026-11-13 用户确认已解决，不再跟踪），已关闭）**：无痕未登录即见 #36「Pond Echo · 456b—7708」，根因是首页无条件读公共接口 `/api/echo/featured`（写死 ECHO #1、走 CDN 公共缓存），属 P14-G §2.1 “固定代表 ECHO #1”的定案，本次由用户推翻。新规则：#36 只代表 `originWallet == 当前登录钱包` 的那一枚（链上 `tokenIdByOrigin`，与现持有人无关：转走仍显示、转入不显示）；未登录 / 没生成 / 空投未到账一律 35 球；登录后渐显、登出渐隐；新增私有接口 `/api/me/pond-echo/home`，下线公共 featured；GL 层改为追加/移除 #36、不重建 35 球。方案与步骤 I0–I6 见 `playbook/phase-14/95-i-personal-echo.md`，启动提示词见 `playbook/phase-14/96-i-launch-prompt.md`。本地 `.env.local` 是 OP Sepolia（合约 0x43E8…Ab38，2026-10-21 核对已有 3 枚，覆盖转走/转入/普通三种场景），主网 ECHO #1 本地不可见。Codex 0.163.0 已升级并实测可用（gpt-6.1-sol / gpt-6-astra）。**P14-I 进度**：Step 0 已提交（6933898）。I0 只读基线完成：`verify.sh` 仅“目录超 8 文件”失败（`src/lib/self-mint` 9、`src/types` 10，既有、与本任务无关），其余含 Production snapshot Gate、build、forge 93/93 全过；测试网 `tokenIdByOrigin` 实测 `0x4Fff…0F78→#1`（已转走）、`0xce8c…D2d1→#3`、`0x40F7…c7A9→#2`、小写地址同结果、新地址→null。`getEchoByOrigin` 耗时：无 Echo 约 0.2s；有 Echo 1.8–9s（主要是两网关 metadata quorum；脚本环境无 Next 数据缓存，dev/生产里 `force-cache` 命中后应只剩约 0.6s RPC，I1 实测再定是否加缓存）。**I1–I5 已完成并本地提交（2026-10-21，e23fefe…585d564，未推送）**：私有接口 `/api/me/pond-echo/home`（只按 origin 选、全部 `private, no-store`）、首页 `usePersonalEcho`（匿名零请求、按身份隔离、pending 30s 轮询 20 分钟、无 Echo 时回首页/聚焦可重查）、GL 追加/移除 #36 不重建 35 球（入场 1.5s、退场 1.35s、碰撞半径随 presence 渐变）、下线公共 `/api/echo/featured`。两轮 gpt-6-astra 只读审查共发现 7 项，4 项缺陷已修，其余见 JOURNAL 2026-10-21。最终 `verify.sh` 与基线一致：仅 `src/lib/self-mint`、`src/types` 目录超限两项既有失败，其余全过。**I6（2026-10-28）**：用户在本地 dev 用 SEMI 测试凭证登录目验六种状态，全部通过；唯一问题“#36 总在右下角浮现”（出生点原为确定性的“最空处”）已改为在不碰撞空位中随机，单测 40 次落在 7–9 个九宫格区域，待用户复看。`/api/music-catalog` 的 ECHO #1 样例按用户决定保留。**P14-I 下一步**：用户复看出生点后，决定是否推送 / 合并 / 部署（均需另行放行）。

**P14-J Echo 流水线恢复 + 已铸唱片补发（2026-10-28 完成上线，main 8ed9fee，Vercel 已部署）**：根因两条——①`ario.permagate.io` 下线，OP 铸造的“双网关校验”只认 arweave.net + 它，自 9/23 起 5 笔订单全失败（均未发链上交易）；②生产 `WALLET_RECIPE_MODE=observe`，空投处理器只观察不处理，`0xBEEC` 自 9/21 pending。修复：校验改为 arweave.net / ardrive.net / arweave.tokyo 三选二；“已上传未可读”不再耗尽重试（按当前资源自己的上传时间等待，最长约 2 小时）；补投 4 笔订单；Vercel 切 live；放行上线前老用户 `0x19da`、`0xFD86`（无 migration，对 D5 原规则的有意例外）。结果（收尾时点）：Echo #2–#6 已全部铸完（0xFD86、0x19da、0xBEEC、0x991b、0x414c），#1 为原有 0x456b，链上 totalSupply=6；补投 Score #5–#8 全部成功。**已关闭**：正式站登录目验（2026-11-13 用户确认已解决，不再跟踪）。已知未改：OP 队列串行、单张约 20 分钟（见 TASKS Later）。方案 `playbook/phase-14/97-j-echo-pipeline-recovery.md`。

**P20 池塘气泡与手记（2026-11-13 完结，已合入 main）**：气泡（Canvas 内、被水面折射、避让球、破水前放大再出水纹）与创作手记（载体泡、逐行淡入、悬停出框、切语言/播放/减弱动效撤下）、#36 默认态变淡（不透明度 0.85、亮度 0.75）均已落地。11-13 完成“气泡改造”六步（方案 `playbook/phase-20/10-bubble-revamp.md`）：①多组并发（同时 0–4 组、均值 1.5 的钟形分布）+ 落点择优；②上升横向位移收窄（`driftFrac` 0.17）；③观感（出生偏移、大泡更快、领头大泡、破前放大）；④手记层迁到首页交互层、z 低于球命中层，离开首页即卸载（手记收得到鼠标/触摸了）；⑤调参 localStorage 只在 `/test5` 读写，正式页面只用代码默认值；参数 81→36 项可调；空闲帧跳过。用户 `/test5` 目验后已采用定稿默认值（每串 5–8 泡、速度 ×2、整体 ×1.5 等），**`pondBubbles` 默认开**（`?pondBubbles=0` 可关），首页 `/` 与 `/test5` 观感一致；`/me`、`/artist` 水面因共用持久水面也会冒泡，手记只在首页。`/test5`（开发用，生产 404）= 首页外壳 + 气泡控制台；`?fakeEcho=1` 为开发用假 #36（生产恒无效）。实机目验（手机触摸手记、`/` 自然冒泡与手记、减弱动效、手记框性能）（2026-11-13 用户确认已解决，不再跟踪）；`/test4` 水塘不显示（根因未查，用 `/test5`）。实测平均组数 1.59（设定 1.5），1 组占比比目标少约 7 点，因默认值下每串更长，未补偿。另：11-13 曾试做 `/lens` 光圈亮度固定（三次提交 4583a86/1b3ef9b/0ee3b09），用户判定效果不对，已用 db2a3f3 整体撤销，该需求目前无方案。

**开工前安排（历史）**：P19–P22 与 P14-I/J 的遗留核查项用户已于 2026-11-13 确认全部解决，**不再跟踪、不再向用户提起**；**例外：Semi 封面纯绿**，2026-11-14 用户更正为仍未解决（归 P23-C，开工前暂不排查，最新夜间授权已允许排查）。当时 Now 只有 P23，P25 已立项待开工。**`verify.sh` 已接受基线**：`src/lib/self-mint`、`src/types` 目录超 8 文件和生产快照网络失败；历史数量断言已在本次任务以限定历史作品查询修正，未豁免内容错误。

**P14-I/J 历史（2026-10-28）**：P14-I 已上线（2026-10-28 main 8de3de5，Vercel 自动部署）。正式站匿名复核通过：首页 35 球、无 echo 请求、无 456b；新接口 401 + private,no-store；旧 `/api/echo/featured` 404。剩用户在正式站登录有 Echo 的钱包目验 #36 与耗时（TASKS 复核③）。其余并行线（P19 合入、P15-J 目验）见上方各段。

**ETH 收口（历史，2026-10-04）**：2026-10-04用户补款后，ETH与OP各35/35项目留存全部确认，unknown=0；ETH生产签发材料/政策与对账接线已完成，ETH领取入口及70项同源证明已发布：源码5dd2003、部署dpl_EjJNTBsSq2XBz1doAzxyb8RPEc3Y Ready，正式域名与受控对账HTTP检查通过。本轮ETH执行已收口。真实登录钱包完整点击路径未验；SEMI仍需实际环境，UI按用户指令延期，不要求现在验收。权威结果与十项表见 `reviews/evidence/parallel-2026-10/20261002-night-01/morning-summary.md`；下方旧阶段仅为历史。

**P16 上线收口（2026-10-02）✅**：Mainnet Token #1 的 order mapping、ScoreRedeemed、receipt、owner/tokenURI 与正式库 `success`、claim `consumed`、production snapshot revision 1 一致。17 项永久资源（6 项档案资源 + 实际使用的 11 个音效）逐一通过 bytes/SHA-256/MIME 核验，metadata/events/sounds 与 snapshot 一致，v3 package 和 snapshot digest 通过。正式页面进入 `playing/eclipse`，本次浏览器无 page/console error。保留两项非阻塞问题：Ethereum 凭证来源误标 OP、永久 metadata 的 Minted At 实为建单日期；私密 `/me` 仅核对数据与查询逻辑，未冒充登录目验或全钱包验收。

**P16 Playbook 优化（2026-09-24）✅**：本轮完成线收窄为 Sepolia 最小成熟闭环；冻结 Privy 单一钱包写入、orderId 链上真值、统一恢复、`053–057` migration 与 P11 集成红线。MetaMask 桌面和 imToken / WalletConnect 各一笔真实 mint、hash 漏报恢复、OP/邮箱/SEMI/P14 回归为阻塞 Gate；完整移动端/异常矩阵、压力循环、Google Fonts 本地化和 Ethereum Mainnet 延后。

**P16 M0–M5 本地实现（2026-09-24）✅**：已完成选择性迁移、EthereumScoreNFT、四链注册表、`053–057`、Privy 外部钱包登录与唯一发送路径、Score Package v3 永久资产、orderId 链上恢复、完整多链 verified snapshot、`/me` 弹窗与多链 Score 薄路由。保留 P15 permanent core、P11 Persistent Pond/路由事务/播放器和 P14 OP-only 边界；TypeScript、定向 ESLint、P16 三项专项 Gate 与 Forge 70/70 通过。未修改外部数据库、Privy 配置或链上状态。

**P16-F0 多链 Token 编号隔离（2026-09-26）✅**：新增并执行远端 migration `058`，Ethereum 自付 Token ID 改为按 `chainId + contract` 原子预留；Sepolia 9 张订单与 6 个链上 mapping 的最大编号均为 `#11`，计数器从 `#12` 续接。同集合并发取号为 `#1/#2`，另一集合可独立取得 `#1`，夹具已清理；旧 sequence 默认已移除，未注册集合拒绝建单。主网新合约可独立从 `#1` 开始。

**P16 Ethereum Mainnet 部署（2026-09-26）✅**：不可升级 EthereumScoreNFT 已部署至 `0xdeC99da00290d15f0742b0abd26e4Cd5d121f02A`，交易 `0x37b4cecbaabdb88b67c49a3df3b7937e3a25762efee1be1ff22e19d86cc0c753`、区块 `26060368`；Sourcify creation/runtime 均为 `exact_match`。正式库 `053–058` 已执行并登记，主网计数器从 `#1` 开始；Vercel Production 地址、RPC、角色与确认数已配置，外部钱包登录和 Ethereum 自付入口已切为 `live`。完整证据见 `reviews/evidence/p16-mainnet/README.md`。

**P11-J 收口（2026-09-24）✅**：三向 warm/cold、2 秒受控延迟、Back、快速反向、换目标、失败恢复、音频清理、单播放器与持久 Water Core/Canvas/WebGL Gate 已通过；TypeScript、定向 ESLint、production build、`scripts/verify.sh` 与 Forge 56/56 全绿。direct Score→Home 的 FBO `6→8` 是首页球层首次恢复时的一次性能力分配，不是逐次泄漏，未修改产品去迎合错误断言。Google Fonts 验证绕行已完全恢复，`app/layout.tsx` 与 HEAD 哈希一致。

**P11 最终体验修正（2026-09-24）✅**：修复 `/me → /score` 固定落在中部、Hero 遮罩和原生 View Transition 黑帧；Score 默认从顶部出现，唱片 Hero 透明、永久档案保留半透明阅读层。`/me` 返回后会按哈希去重、并发 2 路预热 verified `ripples.score-package.v3`；点击唱片约 0.5 秒内完成外壳换场，详情随后接管，快响应不人为延迟。用户已完成体感验收；TypeScript、定向 ESLint 与只读浏览器证据通过。

**P15-H 新发现（2026-09-21）**：2026-08-23 的本地声音变更不仅新增 `space + 3–8`，还替换了 `a–z` 全部 26 个 MP3；因此新 Permanent Core 必须是当前 33 音频的独立版本，旧 26 表继续原样服务历史真相。Score #1–#3 都钉住旧 decoder/旧 26 表；#2 明确缺 `space`，#2/#3 还必须按各自铸造时 Production deployment 证据判断已用字母是否需要兼容 override，不能只补 7 键后宣称完全对齐。

**P15-H0 真相盘点（2026-09-21）✅**：主网动态枚举到 #1–#4；#1 在新版声音 Production 前铸造，保持 legacy-26；GitHub/Vercel deployment 与链上时间证明 #2/#3/#4 录制时已是 current-33，因此分别恢复全部 10/18/2 个使用键。#4 已在复核时完成 tokenURI，现为 ready。当前 33 个本地 MP3 全为 44.1kHz 双声道；旧 26、四枚 ready Score 的 metadata/events/base/sounds/decoder 全部达到两网关同字节/MIME quorum。Blob 63/63 当前存在且完整可读，仅见一次立即恢复的 TLS 抖动，确认 Store 未挂、旧持久长冷却才是故障放大器。证据见 `reviews/2026-09-21-phase-15-h0-audit.md`。

**P15-H1 33 键单一注册表（2026-09-21）✅**：`src/lib/sound-set.ts` 现为允许键与本地路径的唯一真相；录音预载、键盘、保存 API、Score 永久事件解析和 P9 都从它派生。`current-33-v1` 版本账本冻结 33 个真实 MP3 的 path/hash/bytes/duration/MIME，旧 26 账本按固定 hash 防漂移；重复键、缺文件、hash 漂移、损坏 MP3 与 P9 缺口反例均被 Gate 拒绝。定向 TypeScript、ESLint 与 H1 Gate 通过。

**P15-H2/H3/H5/H6（2026-09-21）✅**：队列已实现 SoundSet/decoder/base 原子 pin、上传账本、mint 前 `ripples.score-package.v3` 闭包与 `finalizing_snapshot`；当前 33 音频、manifest、修正版 decoder `Yu9f…dOO0` 和 Score #1–#4 的 admin EIP-712 兼容证明均已永久上传并完成双网关读回。数字 Score 已改为 verified snapshot 内嵌 events/effective sounds，播放器采用 Blob 立即完整 GET + 1.2 秒 AR hedge，移除 Range 热探针与跨刷新长冷却。H7 已冻结 35/35 base 双网关身份、0 活跃旧队列与四枚可运行 snapshot 计划。

**P15-H4/H7/H8 发布封存（2026-09-21）✅**：`ripples-media` 已按精确 `media/<txid>` 补齐 37 个本轨对象（4 个原有对象复验、33 个新对象上传），全字节 hash/bytes/MIME readback 通过；远端 migration `052` 已执行，Permanent Core 注册表、35 首 base 身份与 Development/Preview/Production 各 4 枚 active snapshot 已读回。Preview `dpl_FTBGG1jF99PoTa4zDS1tuZsfif1m` READY，`/score/1–4` 均内嵌 bootstrap，#2 含真实 `space`；正式发布与 smoke 证据见 `reviews/2026-09-21-phase-15-h-completion-review.md`。

**P15-I0 基线（2026-09-21）✅**：正式域名同一独立浏览器完成 10 cold + 10 hot，四枚 Score 轮换且 20/20 有效、0 console/page error。cold 页面主体 p95 `2251.9ms`、整批资源 ready p95 `4353ms`、点击到预计首声 p95 `582ms`；hot 分别为 `1746ms`、`2609ms`、`573ms`。结论：3–5 秒主要发生在按钮可点击前，#3 冷样本最多出现 43 个音频资源请求，证明 ownerOf 等待与底曲/全部音效并发竞争是当前主瓶颈；证据为 `reviews/evidence/p15-i/i0-production-baseline.json`。

**P15-I1 ownerOf 解耦（2026-09-21）✅**：数字 Score 的服务端关键路径现只等 active verified snapshot；当前持有人改由短 CDN 缓存的只读 endpoint 在客户端独立补齐，只更新永久凭证中的单行。RPC 慢、失败或离页 abort 不再延迟播放器主体，也不改变 finalized 与永久播放身份。

**P15-I2/I3 启动闭包与播放意图（2026-09-21）✅**：HTML 预取底曲与前 8 秒使用音效；播放器完整校验该启动闭包后即可开播，其余音效以 4 路并发后台补齐，极慢时在事件前暂停而不漏音。`loading` 按钮现可记录或取消首次播放意图，AudioContext 仍只在用户手势中创建；资源到齐后自动解码排程，无需二次点击。定向测试覆盖 8 秒边界、后台资源不阻塞、单次 AudioContext 与排队自动播放。

**P15-I4 条件流式底曲（2026-09-21）✅**：I3 Preview 的点击到首声 cold p95 `3717ms`、hot p95 `2087ms`，按 Gate 进入 I4。底曲改从不可覆盖的 Verified Edge URL 直接流式播放，以媒体时钟驱动音效/P9；Edge 流失败时才下载、完整校验并解码永久底曲回退。I4 Preview `dpl_AeuctvwFSWz2Ejep2BQPxVMBDPzw` 20/20 有效、0 console/page error，cold 点击到首声 p95 `1775ms`、启动闭包 p95 `365ms`，达到冷播放 ≤2 秒；hot p95 `1814ms` 仍受 HKG Blob 首包延迟限制，未达到 500ms 进阶预算。页面加载静音预热实验因与启动闭包争抢连接、显著降低成功率而已独立回退，不进入发布。

**P15 发布后 review（2026-09-13）**：修复 P14 永久音频字段合入后遗留的 Track 公开合同漂移，首页与私人档案缓存会拒绝旧/损坏字段；`/me` 内存 owner、轮询回写和页面放行改用 `authSource + userId`，堵住同内部 ID 跨登录源的一帧串档窗口。修复提交 `21ec63a` 已快进 `main`，Vercel Preview/Production 成功；正式域名五页 200、tracks 35 首与三网关合同通过。TypeScript、定向 lint、P15 四组脚本、P14 播放器、Webpack production build 与 Foundry 56/56 已通过；详见 `reviews/2026-09-13-phase-15-post-release-review.md`。
**P15-G 镜像探针（2026-09-14）**：playbook 提交 `ea771b0` 冻结“永久曲谱真相 + Vercel 音频加速 + Arweave 自动回退”；实现提交 `c4a7b20` 与首轮预算修复 `d27f613` 加入真实对象 `Range: bytes=0-0` 严格探针、同 origin single-flight、`5m → 1h → 6h → 24h` 持久退避与 half-open 自动恢复。缓存命中零探针；404/哈希错误只回退单对象；只有服务级错误进入 origin 熔断；Range 成功只准入，完整镜像对象验证成功才清零失败等级。首轮保护版完整 `scripts/verify.sh` 通过（37 路由、Foundry 56/56），并部署到 Production；当时变量仍为空，安全直连 Arweave。
**P15-G Blob 配置（2026-09-14）**：Public Store `ripples-media`（HKG）已写入 63 个精确 `media/<txid>` 对象，总计 `13,457,452` bytes；范围为 Pond Echo 36 段、Score #1 永久音效 26 个与底曲 1 个。63/63 均完成 Arweave 原件与 Blob 副本全字节/SHA-256 核对，严格 Range 为 `206 + 1 byte + bytes 0-0/N`，CORS `*`、`audio/mpeg` 全通过。三环境镜像基址已配置；一次性 Preview 上传器及 8 个临时部署已删除，长效写 Token 已撤销，Store 恢复 `oidc (no static credentials)`。正式 P15 Preview `FCwnw7nDL1uwonxG1p6JfNCSjtnM` 构建 37 路由成功，公开路由最终响应均为 200，客户端 chunk 已命中 Blob 基址。
**P15-G 生产实测优化（2026-09-15）**：首轮 Production 的 Blob Range 真实 TTFB 约 `0.824–0.976s`，旧“探针 + 完整镜像共用 900ms”会安全回退，但几乎不给镜像完整 GET 机会，7.3MB 底曲尤其无法命中。首版竞速 Production 证明 800ms 抢跑会让 Arweave 在 Blob 探针完成前获胜，因此校准为 1.2 秒；第二轮发现 Vercel Blob 虽在网络层正确返回 Content-Range，却未用 CORS 暴露给页面 JS，最终运行时以 `206 + Length 1 + 音频类型 + 实际 1 byte` 准入，不可见 Range 由发布 Gate 严核，可见但错误仍拒绝。最终部署 `dpl_4XXpeA2Y9oKfsHK4czSbVH8N8bEC` READY 并指向正式域名；`/`、`/score/1`、`/echo/1`、`/api/tracks` 均 200。独立冷浏览器实证 Score 与 ECHO 都先发严格 Range、再发完整 Blob GET：Score 底曲 7,326,016 bytes，ECHO 首片 126,402 bytes；屏蔽 Blob 后 ECHO 四个首窗片段均从 ArDrive 返回 200/126,402 bytes。完整 `scripts/verify.sh` 通过（37 路由、Foundry 56/56），P15-G 封存。
**Phase 拆分（2026-06-04 新定）**：
  - **Phase 7**（已完结 ✅）= 修严重 BUG + Semi + 提速
  - **Phase 8**（已完结 ✅）= 水塘视觉重设计（首页星空 → 水塘）
  - **Phase 9** = 日食合奏按键动画（45 个候选经双轮键位集中筛选）
  - **Phase 10** = 分享转发（/score 加 X/微博/复制链接）+ 海报/link 下载 + 债务收口 + 后端 bug 修复（**2026-07-05 范围收窄**：原「组件升级/小球 36→35/特殊小球」已作废，详见 `playbook/phase-10/00-overview.md`）
  - **Phase 11** = 全局 UI 优化（/me / score / artist 重设计 + Claude Design）
  - **Phase 12** = OP Mainnet 上线准备与部署
  - **Phase 13** = Semi 音乐 NFT 生态合作
  - **Phase 14** = 钱包配方音乐 NFT 自动空投（首次 ScoreNFT mint 触发，终身一枚）
  - **Phase 15** = 全站丝滑体验与永久播放可靠性
  - **Phase 16** = 原生钱包 + 多链 / ETH Mainnet（往后排）
**P9 最终完成 Review**：`reviews/2026-09-05-phase-9-completion-review.md`（阶段结论：33 键 / 33 唯一音效 / 33 生产动画，0 个 P9 遗留项，正式封存。2026-09-01 的系统性 review 与 Fix Pack 清单只保留为历史输入，最终生产证据见 `reviews/2026-09-01-phase-9-v4-2-final-gate.md`。）
**P8 综合系统性 Review**：`reviews/2026-08-25-phase-8-consolidated-review.md`（汇总 Kimi K3 + Codex 并完成交叉验证；严格排除其他 Phase、媒体与 commit 收束。结论：0 个 P0、3 个 P1、7 个 P2。**3 个 P1、7 个 P2、死文件、文档契约、双树清单与自动浏览器回归均已完成**：专项代码与每步完整 `verify.sh` 全绿；Edge 实测四路由、fallback/context、wheel、拖拽取消、键盘、reduced-motion、横竖屏、DPR `2→1.5→2` 与 waterFx 连续切换全部通过。证据见 `reviews/2026-08-26-phase-8-browser-regression.md` 与 `reviews/2026-08-26-phase-8-dual-tree-inventory.md`。**2026-08-26 用户已确认 R3 与 L 线“活而不乱”最终目验通过，并明确让当前 `/test3` 替代首页；默认 `/` 已切为 GL 水塘，沙盒工具仅留 `/test3`/`/test4`，旧 SVG 由 `/v1` 保留。**原始 Kimi 报告保留在 `reviews/2026-08-25-phase-8-review.md`。）
**P7 Completion Review**: `reviews/2026-05-16-phase-7-completion-review.md`（commit `5a2211a`，结论：Phase 7 完结，deferred 项挂 Phase 10）
**P7 三方 review**：`reviews/2026-05-13-phase-7-playbook-review.md`（Claude 自审 + 2 个 Codex review，16 项必修已全部落地）
**Phase 6 Completion**: `reviews/2026-05-08-phase-6-completion-review.md`（含旧 10 项硬阻塞清单，已在 P7 Track A 里重新拆分归宿）
**P6 Smoke Test**: `reviews/2026-05-08-phase-6-completion-smoke-test.md`（16/19 通过 + 0 P0 + 0 P1）
**stakeholder 反馈**：艺术家 5 条反馈已收到（→ Phase 8）；投资人催 Semi demo（→ P7 Track B PoC-only）

**P9 正式封存（2026-09-05）**：v4.2 Review Fix Pack A+B+C、Track C 清理、首页同步和 Production 发布全部完成；生产注册表为 33 键/33 唯一音效/33 动画。`/` 与 `/test3` 共用演奏层，首页不显示 P9 状态浮窗，调参面板只留在 `/test3`。2026-09-05 再次完成静态审计和 `pond-ripple.xyz` 线上真实键盘冒烟，P9 遗留项为 0；后续反馈按独立热修处理，不再占阶段 Next。

**P12 完成（2026-09-01）**：7 天软启动窗口结束。本次只读终检确认 `/api/health` HTTP 200、DB/钱包正常、双队列无积压、manual review 为 0、`/score/1` HTTP 200，三份 OP Mainnet 合约均有字节码；最终记录见 `reviews/2026-08-23-phase-12-launch-review.md`。后续 health、cron、队列、余额与额度转为日常运维，不再占阶段待办。

**P11 当时状态（2026-09-05，历史）**：**代码与自动 Gate 已完成。** Track A、Track B B1–B5、Track C C0–C3、Track D D1–D3、Track E E0–E4 与 ARCHITECTURE v3/当时产品定位同步均已落地；C 的竞态、刷新反馈、坏封面与坏缓存已修，Artist stats API 已做到字段级局部容错且不再输出旧空投语义。Score 滚动热修已把生产 `/score/[id]` 的鼠标视差与滚轮景深解耦，纵向阅读页不再拦截滚轮；loading 同步补成可滚动的 Hero + 永久档案两屏结构。最终 `scripts/verify.sh` 全绿：TypeScript、ESLint、production build（34/34）与 Forge 42/42 全部通过；首页构建产物对 Score data/playback/ledger/session 的禁入模式仍为 0 命中。最终浏览器矩阵中 Artist 375/768/1024/1440 四视口与 `/me` 未登录边界通过，控制台 0 error。**当时未完成的只有用户本机滚动目验与外部动态证据**：Mainnet Token #1 的 ready Score cold-start reduced-motion 与日食黑盘复拍曾被 `arweave.net`、`ario.permagate.io` 同时失败阻塞；该瞬时外部状态不代表当前 resolver 候选或可用性。第二枚 Mainnet Token Gate 已 deferred，Sepolia #24 只作隔离 fixture。Artist 正式文案仍待用户以后替换，但不再阻塞代码完成。

**P11 正式发布（2026-09-06）**：发布提交 `2e55d65` 已推送 `main`，Vercel Production 成功。正式域名 `/`、`/artist`、`/me`、`/score/1` 均 HTTP 200；Artist 草稿标识、私人音乐档案、Score 分享入口与永久凭证均命中新版 SSR 内容。受保护 `/api/health` 使用 Bearer 验证为 DB/钱包正常、两队列 0 积压/0 失败。双 Arweave 网关恢复后的 Token #1 动态补证与 Artist 正式文案仍是开放项，不阻塞发布。

**P14 主网 live（2026-09-11，历史）**：P14-0/A/B/C/E/D、OP Sepolia E2E 与 F1–F7 主路径均已完成。真实新钱包 `0x456b...7708` 的 Score #3 位于区块 `156746674`，严格晚于 cutoff `156738598`；observe 固化唯一 eligible/pending 后，经用户 live Gate 自动生成 ECHO #1。metadata txid `E4JV...KU88`，mint tx `0x2680...68e8`，区块 `156759068`，全程 0 retry/0 error。链/DB/metadata/Score source 四方一致；40 个永久对象全部达到至少 2/3 网关 quorum，成功响应同字节；375/1440 两视口各完整播放 1–36 段并以 `4:29/4:29` ended，0 overflow、0 console/page error。终检 health 为 1 success / 2 excluded / 0 active / 0 failed / 0 manual review，alerts 空。证据见 `reviews/evidence/p14-f7/README.md`。**本次 live 已结束；2026-09-12 恢复后 Production 当前为 `observe`，后续切 live 仍按 P14-G7 Gate。用户登录原钱包后的 `/me#pond-echoes` 只剩一次私密会话人工目验。**

**P14-G 恢复（2026-09-12）**：生产旧 source cursor 曾因“读取失败按 0 + 普通覆盖写”退到 `5500`。G0–G2 已完成止血、测试库并发、生产 migration、86 万区块全链 0-diff、scoped cursor 初始化、source-only 部署及修复后 21/21 次观察。G3–G6 已把主网 ECHO #1 作为独立 featured 输入接入首页：正式域名 `/api/tracks` 精确 35，成功时 35+1、失败时 35+0；链上 tokenURI、永久 metadata/36 位 recipe/26 个唯一 clip/约 269.9 秒通过全字节 Gate。Production 浏览器矩阵、20 次普通播放、P9 33 键、ECHO 日食与自然 ended、375px/fallback、同一 WebGL context、30 分钟 31 样本与 0 mutation 全绿。合并版发布后 scoped source cursor 已追平到 safe head 7 blocks 内，source/P14 cron fresh、alerts 空；Production 保持 `observe`，不在 P15 收口中擅自切 `live`。

**P15 发布（2026-09-13）**：P15-0/A/B/C/D/E/F 全部完成；合并 P14-G 的 `2be3786` 已通过 Vercel Preview 与 Production。150 次真实 Link 与初始 300 次冷热直达有效，首页 glHealth 健康、Long Task max 58ms、CLS 0；Pond Echo 10 次 cold 预计首声 p95 433.7ms、10 次 hot p95 125.4ms，第 5 段排程通过。线上 5 个公开页面均 200，tracks 精确 35、Featured ECHO #1 为 36 位 recipe/26 个唯一 clip，P14/P15 双 marker 存在，授权 health 为 DB/wallet ok、队列 1 success/2 excluded/0 active/failed/manual、alerts 空。真实双账号、物理手机、人耳听音及未覆盖矩阵按用户决定转为非阻塞 review；E4–E5 新镜像因无获批供应商保持关闭。P15 草稿 SQL 在仓库顺延为 `051` 且 blob 不变；远端 history 仅在核清既有 `050` 归属后补记，不重放 SQL。详见 `reviews/2026-09-13-phase-15-final-review.md`。

**P14 日食视觉纠正（2026-09-17）**：撤销过宽的全场 `scenePresence` 淡出，改为背景专用 `eclipseMix` 与独立音乐圆焦点。日食只把水底贴图平滑换成黑色贴图，全部音乐圆按原方案退场；水波、高光、焦散、motes、petals、grain 与 P9 保持运行。P15 首屏 CSS fallback 先播放、WebGL 后恢复的 ECHO 焦点竞态已修复；代码提交 `c8e59d2` 已快进 `main`，Production `dpl_83R9rYQ1pU42GekUSudocQ79xtAi` READY。正式域名首页、35 首 API、ECHO #1 的 36 位配方/26 个唯一片段与黑色贴图均 200；线上 20 次播放、ECHO、33/33 P9、移动端、fallback 与同一 WebGL context Gate 全绿。

**P15 首屏原始圆二次修复（2026-09-17）**：线上逐帧确认闪现来源不是 WaterDistort 的 Canvas 帧，而是页面级 `z-10` CSS fallback 圆越过了被限制在 GL `z-0` 内的旧遮罩。首页现从首个客户端页面帧挂载 `z-25` 启动遮罩，并在场景就绪前不挂可聚焦的 DOM 圆；健康水面完成两帧合成或可用 fallback 明确接管后才撤罩，context lost→restore 仍会重新等待合成。TypeScript、定向 ESLint、文件/目录/危险代码 Gate 与 Foundry 56/56 通过；Webpack 已完成代码编译，本地末段仅因隔离工作树无 Supabase 环境变量停止，交由 Vercel 干净环境完成最终 Production Gate。

**P8-L 动态验收微调（2026-08-23）**：视差/流场上限微调已完成。真透明 R3 最终维修已完成浏览器自动复验：球网格改为挂载时绑定独立 FBO layer，水上实体主体最后覆盖湿背景，水下球保留水纹；完全出水球中心点击时涟漪只绕过主体，`alphaFlicker` 开启后主体覆盖仍稳定。**2026-08-26 用户最终目验确认 R3 与 L 线“活而不乱”合适，验收门已关闭。**

**P8-L 默认行为微调（2026-08-25）**：滚轮默认步长按用户输入 `0.`075 解释为 `0.075`，旧 `.025/.05/.1/.75` 存档自动迁移；生命感 10 项中除果冻感外全部默认开启。`/test3` 继续作为沙盒验收页。

**P8-L 滚轮丝滑缓动（2026-08-25）**：滚轮深度位移改为临界阻尼弹簧模型，开始和停止都经过连续加速/减速，保留 `0.075` 默认步长和现有生命感开关。

**P8-L 滚轮速度护栏（2026-08-25）**：在用户手动将 `SHIFT_SPRING` 调为 `0.1` 的基础上，新增最高速度限制，层级变化速度封顶为当前模型理论峰值的 60%。

**P8-L 滚轮输入/视觉速度脱钩（2026-08-25）**：最终改为独立速度制；`0.075` 只累计目标位置，画面以 `0.35 shift/秒` 为最高速度，并按独立加速度/刹车距离继续完成剩余移动。

**P8-L 滚轮运动参数面板化（2026-08-25）**：目标步长、最高速度、开始加速、停止减速均已进入 `/test3` 波纹/运动参数面板，提供宽范围实时调试并可保存。

**P8-L 滚轮去同步限速修复（2026-08-25）**：修复生命感“滚轮升降去同步”直接追 `shiftTarget`、绕过最高速度/加减速参数的问题；每球滞后现在跟随已限速的 `shift`。下一步：用户在 `/test3` 用最高速度 `0.02`、开始加速 `0.05`、停止减速 `0.05` 复验滚轮停止后是否继续缓慢完成移动。

**P8-L 滚轮与隐现默认值更新（2026-08-25）**：默认目标步长 `0.06`、最高速度 `2.5`、开始加速 `10`、停止减速 `0.05`、隐现深度偏置 `0`。已有 localStorage 参数仍优先，点击 `/test3` 面板“重置”即可使用这组默认值。

## 独立热修：历史 ScoreNFT 失败误显“上链中”（2026-08-22）

- **分支 / 工作树**：`codex/fix-stuck-score-mints` / `E:\Projects\nft-music-stuck-score-mints`，与 P12 主工作树隔离。
- **上次完成**：`/api/me/score-nfts` 返回真实队列状态；失败记录显示“上链失败”，不再可点击进入假等待页；轮询只关注未失败的待处理记录。热修 commit `8ce2514` 已于 2026-08-22 快进合入 `main`，Vercel 生产部署成功，`pond-ripple.xyz` 已加载新版前端资源。
- **根因补充**：7 月 23 日记录本身已是 `failed`；本次真实 smoke 已成功在旧测试合约铸出 tokenId 24，但数据库与旧合约时代的 tokenId 24 撞唯一约束后转为 `failed`。
- **验证**：`scripts/verify.sh` 全绿（TypeScript、lint、硬线扫描、生产构建、Foundry 24 tests）。
- **下一步**：测试网历史链数据如何清理或按合约地址隔离，另行确认后执行；当前未改生产数据库。

---

## P12 执行进度（部署阶段已完成，更新至 2026-08-24）

**Phase 12 部署阶段已完成**：主网合约、生产环境、数据库、cron 和真实铸造均已闭环。P12 与 P8/P9 解耦，后续视觉和音效改动不会改变已铸造 NFT 或主网合约。

**主网部署结果**：MaterialNFT `0x03504aeb95EbE3DC8c427b7b147f873F9948a299`、ScoreNFT `0xAc3F7471A4e1f5952b4c8f56521af46d6c20A4AA`、MintOrchestrator `0x406519962cDD1673D30fEcC13c4B6f7Af87Ba1dA`；三份源码均通过 OP Etherscan 验证，Material URI 已冻结。

**生产验收结果**：Vercel 三环境已切 Chain ID 10；4 个生产 cron 已恢复，空投保持关闭；数据库已切主网游标；Material #24/#7/#34 与 Score #1 真实铸造成功；`/score/1` 页面、OG、metadata 和浏览器播放正常。deployer 已退权、转回余额并销毁一次性私钥。

**已完成（本会话 2026-07-19，分支 `feat/p12-mainnet-prep`，`verify.sh` 全绿 / forge 42 tests）**：
- **A track（音效/解码器）✅ 全完成**：解码器数量无关化 + 音效表 v2 三格式兼容 + postMessage v1 + 两网关有界重试；用户验收「月下档案唱片」UI及旧格式 / v2 / Demo / 重试版播放。2026-08-22 新 Turbo 钱包充值 0.0009 Base ETH；decoder `NMCj...Zmb0`（23362 bytes）与 v2 表 `NQsg..._kl8`（2558 bytes / 26 sounds）上传成功，双网关 SHA-256 一致；本地 + Vercel Development/Preview/Production txid 已切，新钱包 JWK 已切 Production/Preview，并用原线上部署重建到 `dpl_Gc9G...ctKh`。**2026-08-23 真实 smoke `Ripples #26` 通过**：OP Sepolia mint + setTokenURI 均 success，链上 `tokenURI=ar://C2fL...S1PI`；metadata 的 animation_url 精确钉入新 decoder / events / base / v2 sounds，15 events / 26 sounds；metadata、decoder、base、sounds 双网关 200 且哈希一致。新 events 在主网关 200、备用网关尚传播 404，由已验收的双网关 fallback 吸收，不阻塞。
- **B track（合约主网化）代码、B-1 回归与 B5 admin 演练均完成**：CT-1~15 全落 + CT-11 编译器 pin + B4 runbook；2026-08-23 新 admin 在 OP Sepolia 完成 grantRole / revokeRole 演练。Optimism Mainnet Alchemy App `Ripples OP Mainnet`（ID `w609pakm9kk1b07g`）已由官方 CLI 创建并实测 chainId=10；Etherscan V2 key 已创建，OP Mainnet 源码/验证状态接口实测可用。**主网 RPC 与合约验证凭证均已就绪**。
- **关键决策**：Foundry 阻塞解除；admin = 独立普通钱包(≠热钱包，存本地，靠 Claude 操作)；合约不可升级但可重部署（详 `docs/JOURNAL.md` 2026-07-19；memory `project_p12_admin_wallet`）。

**🔥 生产铸造管道已在主网实证**：此前的队列状态机、mint_events、tokenId 写入和 operator-lock 修复已随生产部署运行；Score #1 已完整走通主网 mint → setTokenURI → chain event → 公开页播放。

**历史部署序列（已归档，不再是当前下一步）**：
1. ✅ **B-1 测试网回归**（2026-07-23 完成）：3 合约重部署（Material `0xe335..13c0` / Score `0xE0fA..DB23` / Orch `0x970b..01FA`）+ 角色 6/6 + 幂等键链上拒绝 + CT-7/8 链上全验 + 两通路 e2e 全通（乐谱 tokenId 24 归户）。揪出并修复 3 个管道真 bug（op-lock 裸 500 / tokenId 写入吞错 / **mint_events 部分索引 upsert 必挂——现存生产 main，随 P12 合并即修**）+ D-0 清表实证。详见 `reviews/phase-6-deprecated-contracts.md` 2026-07-23 补记。
2. **C 施工 ✅**：CRON_SECRET / Turbo 永久上传 / operator 0.01 ETH / 告警 / 快照恢复演练 / C7-C10 / 主网 Alchemy / Etherscan key / **C6 六服务额度盘点全部完成**。C6 结论：六项维持免费档；Alchemy 0.92%、Supabase 349 行、Upstash 56 keys，均无临界风险。部署日前 24h 重跑 C5。
3. **A-1 解码器 ✅ 全完成**：UI / 三组参数 / 网关重试 / 永久上传 / 三环境切换 / `Ripples #26` 真实 smoke 全过。
4. **B5 admin 签名演练 ✅ 完成（2026-08-23）**：测试网 funding `0x51f1...be48`；既有 admin 授权新 admin `0x0466...1947`；新 admin 签 grant `0x3ae2...efa7`、revoke `0x42ce...1424`；清理后临时 MINTER_ROLE=false、Orchestrator MINTER_ROLE=true。
5. **D-1/T-1 ✅**：曲名 1-35 / 三钱包充值 / admin 备份与演练 / 349 行新快照 / 主网凭证 / 额度盘点 / 35 份 MaterialNFT 永久 metadata 全完成。
6. **D2 主网上线 ✅ 完成（2026-08-23）**：冻结后快照 `C:\Users\Hui\ripples-backups\20260823-135447`（14 表 / 349 行 / 0 失败）；OP Mainnet 三合约部署、Etherscan 验证、权限收敛、Material URI 冻结完成；链衍生数据已清零并把游标设为 `155933187`；Vercel 三环境与 `main@71872d8` 已切主网；4 个 cron 已恢复，airdrop 保持关闭。真实 smoke：Material #24/#7/#34 全部 success，Score #1 mint + setTokenURI success，`/score/1` 页面、OG、metadata 与浏览器播放全部通过。
7. **deployer 收口 ✅**：剩余 `0.000098861219548476 ETH` 已转回 operator（tx `0x1b7b...ef00`），只留约 `0.000000999038 ETH` 尘埃；13 项角色/冻结状态复核全绿；一次性 `deployer-wallet.json` 已销毁，admin 备份仍在。
8. **D4 软启动观察 ✅ 完成（2026-09-01）**：观察窗超过 7 天且无 P0；终检 health、双队列、公开页与合约字节码通过。E 性能继续作为日常优化项，不阻塞阶段关闭。

**当前权威下一步**：将当前 P16 分支合入 `main` 后执行 P16-F Ethereum Mainnet Gate：部署主网 ScoreNFT、显式注册 `(chainId 1, contract, next_token_id 1)`、配置生产环境并完成第一枚低成本真实 mint。主网部署前不得复用 Sepolia 编号，也不得在未注册计数器时开放入口。

---

## 当前进度（⚠ 以下为 P8 era 历史记录，P12 口径以上方「P12 执行进度」块为准）

**做到哪**：Phase 6 v2 完结 + Phase 7 启动准备 commit `346d526` 完成。**2026-05-14 A1 已提交 `e0084db`**：chain 配置单一来源完成。**B1 已完整完成**：`.env.local` + `.env.example` 已加 `SEMI_API_URL=https://semi-production.fly.dev`（commit `65516d0`）；**B1-vercel 用户 2026-05-15 已在 Vercel 三环境添加完成**。**C1 Lighthouse baseline 已产出**：`reviews/2026-05-14-phase-7-perf-baseline.md`。**Track C 全套（C1-C9）已收口**（详见上一轮验证）。**2026-05-15 A2 已上链 + Vercel + 归档**：AirdropNFT v2 部署 OP Sepolia `0xC5923BEc5C79a203b0cf4ab7c82567c8E20eEF65`。**2026-05-15 Track D D1-D3 已完成**：LoginModal 默认 Semi + 邮箱直跳 Privy；SemiLogin 两阶段深色布局 + 6 格 PinInput；`/me` 顶栏按 `authSource` 切「← 首页」/「↗ 社区钱包」。verify.sh 全绿。**D4 剩余**：用户本机浏览器 7 步实测确认。**2026-05-16 A3+A12+A8 score queue 状态机修复包已 commit `a48f4de` + push + 端到端真实数据验证通过**（migration 032 加 mint/uri_attempted_at + token_id partial unique；route 去掉 status CAS；steps-mint/set-uri 三刀盖戳；A8 Resend fire-and-forget；/api/health 加 scoreQueueManualReview）。验证副产物：发现 Vercel `NEXT_PUBLIC_SCORE_NFT_ADDRESS` 被错配为 AirdropNFT 地址，已修；两个历史 NFT（tokenId 21/22）经手动数据修复 → cron 自动跑完 setTokenURI。**2026-05-16 A6.1+A6.2 完成**：tracks 表 INSERT week 6-15（migration 033）+ sphere-config 5→15 + SphereNode badge 双位数适配 + 10 首 mp3 上 Arweave 回写 arweave_url（week 6-15 全部就绪）。verify.sh 全绿。

**下一步** —— Phase 8 并行冲刺进行中（2026-06-12，跑法一）：
  - **Wave 0 已完成**（主会话串行）：8-B S1 涟漪总线升级（`--pond-*` token / `POND_TILT_RATIO` 机位 store / `MOON_ANCHOR` / bgRipples+sphereRipple 椭圆化+减速曲线 / 三级优先涟漪调度器 / `.ripple-once` class / `hoverRipple` flag）+ F0 /test 面板分组折叠+3 预设+机位 slider + 并行基建（`effects/ambient/pond/`、`forces/`、`hooks/pond/`、`sphere/` 子目录方案 + effects-config/pond-effects.css 五 lane 标记区块）。verify.sh 全绿（含生产构建）。
  - **Wave 1 已完成并全部合并入 main**（5 条 lane → 35 个新 flag，桌面/移动默认全 false）：A 球体线（waterRipple/waterDrop/bobbing/dropShimmer/sphereSheen）/ B 环境线（caustics/filmGrain/pondLights/drops/pondShadow/skyReflection/moonPath/pondEdge/rain）/ C 物理线（springBack/viscous/breeze，flow 未批跳过）/ D 音频线（audioPulse/beatRipple/echoRipple/playWaves/bubbles/lightFollow + reduced-motion）/ E 编排线（waterWake/dragWake/waterMoon/groupWave/navPond/tide/clickSplash/cursorRing；splashIntro 留 Wave 2）。verify.sh 全绿（tsc+lint+生产构建）。
    - **合并踩坑记录**：worktree 全部从 Wave 0 之前的 `375af33` 检出 → B/D/E 自行并入 Wave 0（干净合并），A/C 未并入（主会话手工集成：checkout 干净文件 + 把特性嫁接到 Wave 0 的 SphereNode/EffectsPanel）。
    - **结构性拆分**（撞 220 行/8 文件硬线自决）：effects-config → 拆 config/effects-presets + config/effects-meta；pond-effects.css → 拆 pond-effects-motion.css；Archipelago 氛围挂载 → 抽 AmbientLayers.tsx；新建 config//forces//sphere//hooks-pond//ambient-pond/ 子目录。
    - **待 Wave 2**：splashIntro 入场编排（依赖已合并的 bobbing 内层 g）；S8/F9 默认值删减拍板 + 移动端最小水塘集；真机 FPS 压测（单球四层滤镜）。
  - **Wave 2 待办**：splashIntro + 用户 /test 集中验收 + S8/F9 默认值拍板 + 真机压测。
  - **P8-G 已立项（2026-06-12，取代旧 P8-W gate）**：/test1 GL 渲染层 spike。`three` + `@react-three/fiber` + `@react-three/drei` 已批进白名单并登记 STACK.md（G3 才实际装包）；路线 G1-G7：/test1 克隆 / → 默认关 1 点透视（仅 /test1，页面级 override，不动共享代码）→ GL 球 instanced + DOM 命中层 → 高度场水面（深色基调 + 月光 specular，不加背景图）→ 滚轮水位三态（水上/贴面/水下，与 zoom fx 互斥）→ 对比验收拍板去留。playbook：`playbook/phase-8/99-archive-g-gl-water-spike.md`。与 Wave 2 零文件冲突可并行。**G1-G3 已完成（2026-06-12）**：/test1 克隆 / + 默认关透视（`?perspective=1` 可临回）+ GL 基调层骨架（装 three^0.184/R3F^9.6/drei^10.7，PondGL 走 dynamic ssr:false，artDir deep|black 两档，glBase=0 回 G2 现状）；首页 First Load JS +89B≈零增量，verify.sh 全绿。**G4 已完成**（commit `744b64d`：GL 球 instanced + DOM 命中层 + 方向A止血 + TunePanel）。**G5 已完成**（commit `eb5e11d`：程序化水面——原 ping-pong 在本环境跑不起来→改解析式；+视觉控制台+背景图）。**G6-1 已实现**（`water-level.ts` 水位 store + 滚轮缓动 + wheelMode 互斥 + 球淡出覆盖 + 右缘水位指示；工作树，含 matRef 修 uniform 通道）。**2026-06-14 方向再拍板**：水面从"叠层/滤镜"改为**动态扭曲**（对标 sirxemic/jquery.ripples 全屏扭曲 + 水位为全局变量 + 鼠标交互）→ **2026-06-14 重组为 G/H/I 三线**（G 地基✅ / H 水面子系统[全屏动态扭曲] / I 去SVG+全新组件；收口线并入 I、原 G7 去留拍板取消），G6-1 淡出覆盖降级兜底。**H1–H3 已完成（2026-06-14）**：H1 RTT+ping-pong spike 跑通（commit `a8b8adb`，离屏渲染在本环境可行 + 波纹参数面板 spike）→ H2 扭曲水面整合进真场景（`7bd678c`，全屏折射真实塘，接管渲染循环）→ H3 水位深度遮罩（`1210c4c`，球的位置/半径/深度当 uniform 数组逐像素算水上清晰/水下扭、滚轮升降、防鬼影；离屏 z 图+换材质方案在 R3F+InstancedMesh 不稳已弃）。**H4 ✅**（涟漪交互全集 `191d34a`：sim 单滴→`uDrops[12]` 数组 + `ripple-feed.ts` 拖球尾迹/穿越溅起/单帧>6 合并限流/常驻微波；浏览器验收通过）。**H5 ✅**（对象运动模型 `2065e25` + 修复 `9892be1`：`sphere-motion.ts` 公式契约 `depth=f(time,waterLevel,nodeAttrs,params)` + 球自驱浮沉[自漂+播放浮出焦点] + 动态深度 `node.displayZ`；验收修了 DOM/GL 水上判定阈值统一、水下球可点可见、自漂幅度；ScenePanel 加「球浮沉」开关）。**H6 ✅ = H 线总验收完成**（A `baddee8`：参数板布局[调色+波纹/运动同栏堆叠不重叠]+运动参数板[浮沉幅度/频率/焦点露出]+reduced-motion+遮罩调试开关；B `a170029`：高折射色斑修复 高度场 Nearest→Linear 双线性平滑）。规格 v1 逐条过：主体全达；**deferred 4 项**：pinch + 性能降级参数(分辨率/DPR)→移动端那拍 / 默认水位滑块→按需 / 每实例 min/max+种子→I 线一起。**H 线全完**。**I 线进行中**：I1 ✅（去 SVG：/test1 卸 Archipelago + 停后台 sim + GlNav 切组 `7469ae4`）+ I2 ✅（GL 日蚀 `add5a2f`：播放球叠日蚀焦点 + 其他球完全隐去；新 `GlEclipse.tsx` 移植 SVG EclipseLayer 视觉、DOM overlay 不被折射、点击穿透暂停）。I3 ⏸ 暂缓（新组件待用户定）。**2026-06-16 方向拍板：GL 替换 SVG 首页**→ 新立 **J 线（生产化迁移）`playbook/phase-8/85-j-migration.md`**：**J1 ✅**（WebGL 兜底 `4abc882`+修复 `967b66a`：无 WebGL/崩了/context lost 铺 CSS 夜塘不白屏 + 修「切球/强制兜底重挂 Canvas 漏 context 丢球」→ Canvas 全程只挂一次）/ **J2 ✅ 代码完成**（resize/转屏对齐 `723419a` 桌面已验[相机每帧跟随 sizeRef + resizeGlSim 等比缩放节点/锚点]；触控 `911b702` 双指捏合控水位 + 触控拖点**待真机验**——用户触控板非触屏，挂 push 后手机验）/ **J3 ✅ 机制就位**（自动降配 `eb59ab3`+日志 `58dce2e`：AutoDpr 低 FPS 降 DPR/滞回，桌面已确认触发 fire；DPR 减 GPU 像素、CPU 节流救不回，真效果验真机）/ **J4 ✅**（加载提示+失败重试+预热 `efe1dd2`：use-gl-sim res.ok+error+retry + GlLoading「唤醒水塘…」/失败重试 + 音频预热）。**J 线本期 J1–J4 全完 ✅ = GL 沙盒「生产级靠谱」**。deferred 已铸造记号/生产化清理/手感定稿/正式替换+删 SVG（红线：换稳前 SVG 不删、共享 sphere-config 不删）。**J 线本期已 push**。**K 线（水塘视觉/手感深化）— K1–K12 全部实现 ✅（2026-06-18；均在 /test1 沙盒、ScenePanel 开关门控、默认关=现状、红线全守、verify 用 tsc+eslint）**:K1 涟漪正圆(高度场按屏幕比例建格→屏上正方格 + 9 点各向同性拉普拉斯) / K2 划水路径插值(按位移触发、连点成线) / K3 深度三层模型(修 R4:扭曲水面下水下球保持可见、靠折射体现深度) / K4 浮出球投影(远光源软影、水面感扭碎,4 模式:暗影/挡月光/反光晕/接触影) / K5 月光焦散(流动网纹) / K6 水面缩放(镜像平铺无真空回弹、滴水位置 inverse-zoom 对齐、降水位不变亮) / K7 /test2 参考水实验页(球全显+调色板) / K8 漂浮微光层(自缩放=K6 参照) / K9 睡莲水生植物 / K10 可见塘底「亮底」(mix 替换暗底、亮度阈值护球,5 套差异化花纹:暗矿/亮沙/虹彩/莲花/星河,style 选择按钮) / K11 月光倒影(被涟漪扭碎、随缩放) / K12 水位标尺柱(礁石圆钝巨石/水晶柱、一点透视、水线随水位移动)。**跨切修复**:播放时其他球"暗斑"(合成球遮罩随淡出原地淡出、不缩半径)、月光均匀眷顾水上水下(moonGate)。新组件在 `src/components/pond-gl/decor/`(FloatingMotes/WaterPlants/WaterColumns)+ 花纹库 `shaders/pond-floor-shaders.ts`;参数全进 RippleSpikePanel、开关进 ScenePanel。playbook 收口线已到 K1–K12。**下一步 = 用户逐开关浏览器验收 + 调美/拍板（K4 投影留哪个模式、各塘底配色浓度等）→ 定稿后挑选入生产（J 线迁移上首页，红线:换稳前不删共享 SVG/sphere-config）**。**待真机验清单**:J2 触控 + J3 降配真效果。见 `playbook/phase-8/80-i-desvg-components.md` + `85-j-migration.md`；总伞 `70-g-gl-water.md`。
（过程教训：I2 前用户只提问+表达不满那轮，Claude 擅自改 dim 违"无指令不行动"+猜反方向，已强化 memory `feedback_no_action_without_order`。）**已知挂 H6**：折射调很高时 256² 高度场块状梯度把球色打散成色斑（待 512²/梯度平滑）。
  - **P8-L 已立项（2026-06-30）→ 需求打磨定稿（2026-07-05）**：水塘生命感深化（无序而和谐）。原 L2/L3/L4 重定义为 **10 个独立模块**（用户 5 条需求 + 5 条追加提案全采纳）：L0 基建（每球种子+全局呼吸包络）/ L2 运动线（滚轮去同步[幅度差+时滞差两参数] / 视差去同步 / 流场游移 / 偶发颤动）/ L3 形态线（能量球边缘[三角函数双向调制+虚化] / 扰动激励 / 果冻感）/ L4 涟漪耦合（wake 连续扰动水下球，复用花瓣 CPU 场）/ L5 呈现线（透明度时隐时现 / 光晕呼吸）。全部独立 flag 默认 false + 参数进 RippleSpikePanel「生命感」组；沙盒 = **/test3**（/test1 冻结基线不碰）。L1（20 首音乐）另行规划。playbook：`playbook/phase-8/95-l-life-sense.md` ✅ 已建。**2026-07-05 用户拍板：K 线验收/J 线迁移/Wave 2 等收尾项先冻结，收尾方案将重新设计；当前工作 = L 线。** **2026-07-05 L 线全部实现 ✅**（L0a 脚手架 + L0b 管道重构 + L2 运动[滚轮去同步·两参/视差去同步/流场游移/偶发颤动] + L3 形态[能量球边缘/扰动激励/果冻感] + L4 尾波扰球 + L5 呈现[隐现/光晕呼吸]；参数进新建 `life/LifePanel`（非 RippleSpikePanel，原稿口径修正）；10 flag 默认 false=像素级现状；逐文件 tsc+eslint 全绿；`life/` 5 文件 + `spheres/` 8 文件、各文件≤220；**下一步 = 用户逐开关浏览器验收 ⏸ + 和谐压测拍板**）。
  - 执行手册：`playbook/phase-8/01-parallel-guide.md`；新 flag 桌面/移动默认全 false（沙盒铁律）。

**Track 依赖图（修订）**：
- A3+A12 → 阻塞 A14/A15（cron 状态机改完才能稳定 polling）；不再阻塞 C1
- C3 → 必须先于 A14/A15（polling 契约）
- C1 baseline → 已完成；C8 修后对照必须复用同样 4 页 × desktop/mobile × 2 次口径
- B4a 不再硬等 A1（接受临时硬编码 chain 配置做冒烟，A1 完成后重测 10 分钟）

**A6 范围（2026-05-16 实际完成版）**：A6 = "15 曲 arweave_url 上链"（原设计 20 曲，艺术家给 10 首新曲 No.6-15 + 原 5 首 = 15）。A 组 5 球→15 球；SphereNode badge 双位数适配。剩余曲目挪 Phase 10 / 运营长期。

**用户说"开始 A1"** → AI 进 A1 概念简报 → slow mode 实施。

**Phase 8-16 计划（2026-06-04 新定）**:
  - Phase 8 = 水塘视觉重设计（首页从星空改水塘，含 P8-L 生命感深化）
  - Phase 9 = 按键动画 WebGL 重设计（26 个按键水塘风格）
  - Phase 10 = 分享转发 + 海报/link 下载 + 债务收口 + 后端 bug 修复（2026-07-05 收窄，原组件/小球/特殊球作废）
  - Phase 11 = 全局 UI 优化（/me / score / artist 重设计 + Claude Design）
  - Phase 12 = OP Mainnet 上线准备与部署
  - Phase 13 = Semi 音乐 NFT 生态合作
  - Phase 14 = 钱包配方音乐 NFT 自动空投（首次 ScoreNFT mint 触发，终身一枚）
  - Phase 15 = 全站丝滑体验与永久播放可靠性
  - Phase 16 = 原生钱包 + 多链 / ETH Mainnet（往后排）
  - 详细 roadmap：`playbook/roadmap-P8-P16.md` + `playbook/phase-8/00-overview.md`

**已实质完成的步骤**：
- Phase 7 Track A：A1 ✅ / A2 ✅ / A3+A12+A8 ✅ / A6（15 曲）✅ / A4 ✅ / A14 ✅ / A15 ✅ / A9 ✅ / A10 ✅ / A13 ✅ / A16 ✅（TTL 120s + Lua heartbeat 能力；heartbeat 接入长 cron step 挂 P10） / A17 ✅（2026-05-16 工程修复完结）/ A5 暂挂 P10 / A7 挂 P10
- Phase 7 Track B（**全部 ✅** 2026-05-15）：B1 SEMI_API_URL env 三环境同步 ✅ / B2 SemiLogin + LoginModal 两 tab ✅ / B3 useAuth 双源化 + 4 caller 改 openLoginModal ✅ / B4a 用户线下 7 步实测 ✅ / B4b 投资人 demo 协调 ✅ / review 整合 ✅（claude 自审 + codex 2 条 P1 落地：useAuth ready 双源 + SEMI-DEMO-SCRIPT 步骤 6 校验方式）
- Phase 6 Track A：A0 operator 锁 ✅ / A1 ScoreNFT cron durable lease ✅ / A2 failure_kind ✅ / A3 sync cursor 事务性 ✅ / A4 草稿原子化 ✅ / A5 P7 / A6 决策冻结
- Track B（Phase 6）：B1 cache 隔离 ✅ / B2 Bug A/B 由 B8 数据流重设实质收口 + Bug C 5/6 修 ✅ / B3 草稿铸造 + 5/8 实测 ✅ / B5 #7 ✅ #9 ✅ #8 废弃（HomeJam 已 dead-code）/ B6 ✅ / B7 待 / B4 删
- Phase 7 Track C：C1 Lighthouse baseline ✅（修前）/ C2 四个体感目标 + ROI 准则 ✅ / C3 split ✅ / C5 loading UI ✅ / C6 font swap/preload ✅ / C7 loading.tsx ✅ / C8 对比报告 ✅（downgraded-accepted）/ C9a /me 并行 + section error ✅ / C9b /score events 按需 fetch + cache() ✅
- Track C（Phase 6 历史）：C1/C2/C3/C4 ✅
- Phase 7 Track D：D1 LoginModal 默认 Semi + 邮箱直跳 Privy ✅ / D2 SemiLogin 两阶段布局 + 6 格 PinInput ✅ / D3 /me 顶栏社区钱包外链 ✅ / D4 verify.sh ✅ + 浏览器 7 步实测 ✅（commit `5a2211a` 后已补确认）
- Track E：E1 health mintQueue ✅ / E2 Semi P7 / E3 依赖 E2 P7 / E4 废弃（B8 P3 删 decoder iframe）/ E5 本次 ✅

**剩余**: Phase 6 v2（B7 冒烟半天 + completion review 半天 = **1 天**）→ Phase 7（OP 主网 + UI 深度重设计 + 音阶系统 + 监控 + 退出准备）

### Pre-tester gate 完成清单（2026-04-26）

- ✅ **G0** 运营就绪 — /api/ping + /api/health + cron 5/5 + Vercel env 14 项 + 真实账号收藏 smoke
- ✅ **B1** NFT localStorage 按 userId 隔离（commit `c749b67`）
- ✅ **E1** /api/health 暴露 mintQueue 失败/卡住聚合（commit `f0725df`）
- ✅ **A2** mint_queue failure_kind 分类重试（commit `8074d18`，migration 021）
- ✅ **G0 阻塞修复** useFavorite 改回乐观 UI（commit `931f45f`，部分反转 Phase 5 严格 review 1019dcb）
- ✅ memory/ 拆 feedback/ + project/ 子目录（root 9 → 3 entries 解 8 文件硬线）

### 主网承诺边界（Phase 6 D5 → Phase 7 用）

**主网首版包含**：Privy 邮箱登录 / 浏览 + 播放 108 曲 / 素材收藏 → MaterialNFT / 合奏录制 + 草稿 / 草稿 → ScoreNFT（B3 接通后）/ 已铸造乐谱回放 + 分享卡 / 个人页（"我铸造的"语义）/ 艺术家页

**主网首版不包含**：空投（D1 = 不做）/ Semi 社区钱包登录（✅ **已落地 P7 Track B+D**，主网 Semi 策略见 Phase 10）

**主网首版不允许**：airdrop cron 定时运行 / airdrop trigger 端点对外暴露

### Phase 5 交付物（2026-04-25 收口）

- 域名：`pond-ripple.xyz`（Vercel 代管）
- 部署：Vercel Hobby（免费）+ cron-job.org（免费外部触发，5 个 job）
- API：/api/ping 公开 / /api/health 鉴权 / 404 + error 页 / cron 鉴权迁移到 Authorization header
- Arweave：Turbo 钱包环境变量化（TURBO_WALLET_JWK）
- 限流：middleware + Upstash Redis ✅ 线上验证 20/30 并发 → 20 次 429（2026-04-25 确认正常工作）
- Review 修复 commit `1bb1b05`：post-send rollback × 2 + markSuccess 改序 + 并发 CAS + 日志观测 + LoginButton + check-balance 状态枚举
- 第二轮严格 CTO review 修复（本次 commit）：material mint 稳定 idempotencyKey 防并发 + useFavorite 改悲观回退 UI
- 冒烟测试文档：`reviews/2026-04-24-phase-5-s5-smoke-test.md`（bug #6 部分已修订为误判）
- 完成 review：`reviews/2026-04-24-phase-5-completion-review.md`（Codex 出）
- 严格 CTO review：`reviews/2026-04-25-phase-5-strict-cto-review.md`（Codex 第二轮，含 Phase 6 前置 bug 清单）
- Phase 1-4 回看 CTO review：`reviews/2026-04-25-phase-1-4-strict-cto-review.md`（新增 tester 前 P1 风险 + Phase 6 前置 P0 清单）

### 续做指南（下次会话第一件事读这段）

**Phase 3 链上产物（OP Sepolia，Phase 6 Track C 重部署后 v2）**：
- ScoreNFT v2 `0x1C478F9F5b66302A35a0178e07df67BA343c832F`（setTokenURI 仅首写一次，2026-04-25 部署）
- Orchestrator v2 `0x8A6Dd0Ecf108797358CC369bC6F263D2C89BC3a8`（删 TBA 开关，2026-04-25 部署）
- v1 旧合约归档：`reviews/phase-6-deprecated-contracts.md`（前端不展示 v1 上的 tokenId 1/2）
- v1 历史实测 mint tx 仍永久可查：`0x596b723038108ea58a051fb9450c917c4df394914dc9b6d1a86d9b09b4ac4f73`

**Arweave 静态产物（上链一次永不变）**：
- decoder (S4): `FWy1XA-B8MvRAgsNgMfDSUBiXXjHNpK1A_fHWjsUAXg`
- sounds map (S5.b): `fVpKvspVhusgUdn1FQr8j61jreFRZGKmiK3CyR0WO_8`
- 26 音效索引: `data/sounds-ar-map.json`
- 100 封面索引: `data/cover-arweave-map.json`
- decoder record: `data/decoder-ar.json`

**实测 Ripples #2 的完整 metadata** （S6 可以参考）：
- metadata JSON: `https://ario.permagate.io/pXWRtrzzJeYdAXeMVVPm_X0GstBe_NPQIErwwlzrs60`
- image（封面 001）: `https://ario.permagate.io/K0NAVlE00l6RhefjO7lZKqrG_HTSM9DglDhCC7UnhIo`
- animation_url（decoder + events）格式验证通过

**.env.local Phase 3 新增字段（5 个，已配，注释见文件内）**：
`NEXT_PUBLIC_SCORE_NFT_ADDRESS` / `NEXT_PUBLIC_ORCHESTRATOR_ADDRESS` /
`SCORE_DECODER_AR_TX_ID` / `SOUNDS_MAP_AR_TX_ID` / `TURBO_WALLET_PATH`
（可选：`ADMIN_TOKEN` 用于 `/api/cron/queue-status`，未来测观测性端点时加）

**Turbo 钱包**: `0xdE788249e747FB54c19e7B7F9baE85B631B9Fba8`（Base），余额约 3.3T winc。
补 credits 流程见 `.env.local` 里 `TURBO_WALLET_PATH` 上方的注释。

**DB schema**: `supabase/migrations/phase-0-2/` (001-006) + `supabase/migrations/phase-3/` (007-011) 全部在 Supabase 执行完毕。migrations 按 Phase 子目录组织，执行顺序见 `supabase/migrations/README.md`。

**Phase 3B 产物**：
- `system_kv` 表：存 `last_synced_block`，当前 cursor ≈ 42091300
- `chain_events` 表：已同步 tokenId 2 的 Transfer
- `sync-chain-events` cron：Alchemy Free 限 10 区块/请求，分批循环（50 批 × 10 = 500 区块/次）

**Phase 3.1 稳定性修复（Codex Review 驱动）**：
- F1: 原子 claim（RPC `claim_score_queue_job` + FOR UPDATE SKIP LOCKED + CAS 推进）
- F2: mint_events 幂等（UNIQUE score_queue_id + upsert）
- F3: metadata external_url 用 `NEXT_PUBLIC_APP_URL` 环境变量
- F4: 底曲缺失 fail fast（去掉 demo fallback）
- F5-F7: promise catch + topics 防御检查 + UUID 校验
- **延后项**：F8 不需要（/me = "我铸造的"）、F9 链上灾备延后到主网前

**Phase 4A 认证底座（S0-S2 已完成，S3 挂起）**：
- `src/lib/auth/jwt.ts` — signJwt / verifyJwt / revokeJwt（RS256 自签 JWT）
- `src/lib/auth/middleware.ts` — authenticateRequest（先 Privy 后 JWT 双通道）
- `src/lib/semi-client.ts` — Semi API 客户端（发短信/验证/拿用户），等 OAuth 方案后可能要改
- `app/api/auth/community/route.ts` — 验证码 → JWT 交换 + evm_address 合并
- `app/api/auth/community/send-code/route.ts` — 转发短信请求
- `supabase/migrations/phase-4/` — 015 jwt_blacklist + 016 auth_identities + 017 privy_nullable
- 6 个 API 已全部迁移到统一中间件（Privy 用户体验不变）
- **.env.local 已配**：`JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY`
- **.env.local 待配**：`SEMI_API_URL`（等 Semi OAuth 方案）

**Phase 4C 空投产物（OP Sepolia）**：
- AirdropNFT `0xa6Aa896b222bB522bA5c8fcC6bD8e59e3f5de56B`
  - name: `"Ripples in the Pond Airdrop (Testnet)"`，symbol: `RIPA`
  - 部署 tx: `0xc8a0a0ad52ba7e3bbda24f22b8a5e6e12f5b14fdae24e8eca89e0e4e90188b3c`
  - minter = operator `0x40d36fd4A855D5D23E0F04b7fD89285F2eDe116b`
- DB 表：`airdrop_rounds` + `airdrop_recipients`（018-019 已执行）
- **S3 挂起原因**：Semi 团队在设计 OAuth 开放登录，现有 API 不确定是否对外开放。等他们方案出来后续做 S3（前端登录按钮 + useAuth 兼容）。续做时只需改 `semi-client.ts` + 新建前端组件。

**长期生效的决策补丁（别忘）**：
- ARWEAVE_GATEWAYS 缩到 2 个：`arweave.net` + `ario.permagate.io`
- Tailwind v4 `globals.css` 用 `@source not` 显式排除非源码目录（contracts / data / scripts / ...）
- ESET 拦部分 Web3 域名，本机 CORS 测试只是 smoke，真验证延到 S7
- **OpenSea 已永久停 testnet**，硬门槛改用 Etherscan + 直接 fetch Arweave 替代方案
- 用户默认 **PowerShell**，命令优先"加进 `.env.local` + 直接跑"模式
- `app/api/` 硬线豁免缺失：hook 只认 `src/app/api/`，当前 app/api/ 接近 8 上限，新 route 考虑复用现有子目录（见 S5.c 放 `cron/queue-status/`）

## 上次成功验证

- 验证: **P9 最终收尾、证据复验与阶段封存完成**
- 时间: 2026-09-05
- 改动: 建立 P9 唯一最终入口与 completion review；历史 playbook/review 标注为归档；刷新可复现静态审计、生产截图和真实键盘冒烟证据。
- 验证证据: 33 键/33 唯一音效/33 动画、20 个独立效果/13 个日食效果、月光写入 0；生产 `/`、`/test3`、`/api/ping` 均为 HTTP 200，K 键成功触发 FX11，非日食状态 A 键按契约拒绝，首页无 P9 浮窗与调参面板。
- 下一步: **P9 无下一步；项目继续以 P11 的 Decoder-first 架构同步授权为唯一 Now。**

- 验证: **工作树堆积收口 + P12 最终关闭 + P11 playbook 迁移完成**
- 时间: 2026-09-01
- 改动: `references/` 改为纯本地素材库并从 Git 索引移除；Phase 13 未完成 PRD、P9 过程证据和本地工具记忆归档到忽略目录；补齐 P10 Track F 索引；P12 完成七天软启动终检；P11 盘点与 A–F playbook 迁入当前主线。
- 验证证据: 生产 `/api/health` Bearer 请求 200、`/score/1` 200、三份主网合约字节码非空；`git diff --check` 与完整 `scripts/verify.sh` 通过。
- 下一步: **取得 Decoder-first 架构同步授权后进入 P11-A；未授权前不修改 `docs/ARCHITECTURE.md`。**

- 验证: **P14 七轨详细 Playbook 与连续施工 Gate 完成**
- 时间: 2026-09-05
- 改动: 在 `playbook/phase-14/` 建齐 P14-0/A/B/C/E/D/F 七条详细施工轨，逐步写明范围、前置、状态机、异常分类、测试矩阵、Arweave/测试网/主网权限门与第二天验收证据；永久依赖顺序修正为先 E 共创并冻结视觉/Decoder，再 D 上传 metadata。同步 STATUS/TASKS/JOURNAL/LEARNING；未修改业务代码、合约、数据库或外部资源。
- 验证证据: `public/the36` 只读确认 36 个 MP3（A–Z + 0–9）、36 个 SHA-256 均不同；`git diff --check` 通过；完整 `scripts/verify.sh` 全绿（TypeScript、ESLint 0 error / 3 个既有 warning、生产构建 34/34、Forge 42/42）。
- 下一步: **只执行 P14-0 产品/合约/权限决策 Gate；未拍板前不写业务代码。P14-E0 仍必须与用户共同讨论视觉。**

- 验证: **P14 v2 规划冻结与路线文档同步**
- 时间: 2026-09-05
- 改动: 新建 P14 标准 overview，冻结首次 ScoreNFT 触发、终身一枚且可转让、36 位地址配方、Arweave 永久素材和首页聆听入口；同步 STATUS/TASKS/roadmap，并纠正 P13/P14/P15 旧编号错位。
- 验证证据: 完整 `scripts/verify.sh` 全绿（TypeScript、ESLint 0 error / 3 个既有 warning、生产构建 34/34、Forge 42/42）；本闭环未修改功能代码、合约、数据库或部署配置。
- 下一步: **P14 保持在 P14-0，不写代码；正式启动时先拍板产品名、播放器/视觉形态、碎片衔接和合约参数。当前项目执行仍先完成 P11 用户目验与外部补证。**

- 验证: **P11 Score 纵向滚动热修**
- 时间: 2026-09-05
- 改动: Score 页面保留精细指针视差，但关闭共享水塘的滚轮接管；loading 补齐 Hero 与永久档案两屏真实结构，加载期间也有纵向阅读空间。
- 验证证据: 完整 `scripts/verify.sh` 全绿（TypeScript、ESLint 0 error、生产构建 34/34、Forge 42/42）；独立 Edge 在 PondGL `healthy` 下实测 Hero 滚轮 `scrollY 0→650`，档案区 `843→1493`，连续纵向滚动恢复。
- 下一步: **用户硬刷新 `/score/1`，连续滚动加载态、Hero 与永久档案区做最终体感确认。**

- 验证: **P11 Track B/E 工程基线与 Score 日食层级修复收口**
- 时间: 2026-09-02
- 改动: 生产 `/score/[id]` 的永久播放、单节点水塘、唱片↔日食、分享/凭证、OG/海报、全局音频互斥与 P11 全局表面完成；E045 将日食/P9 放进 Score 专属 `z=35` 无变换层，位于 hero 之上、交互 UI 之下。
- 验证证据: 完整 `scripts/verify.sh` 全绿（TypeScript、ESLint 0 error、生产构建 34/34、Forge 42/42）；静态 Gate 15/15、Audio/网关定测通过；首页 18 个入口 chunk 共 2,449,474 bytes，Score 禁入模式 0 命中。黑盘最终复拍被 Arweave 双网关瞬时失败阻塞，失败 JSON 已留档，不能冒充视觉通过。
- 下一步: **取得 C2/C3 最小越界授权与 Artist 真实内容；公网资源恢复后复拍黑盘并完成 F2–F5 浏览器矩阵。**

- 验证: **P11-B1 永久数据联合 + B2 路由播放会话目标验证完成**
- 时间: 2026-09-02
- 改动: `/score` 数据源新增 ready/processing/failed 联合、双网关有界永久 manifest 解析与链上回落；新增独立 Web Audio/P9 会话，支持加载、暂停续播、结束、重播与销毁，并在销毁时清空 Score 专属 P9 运行态。
- 验证证据: OP Mainnet Token #1 永久输入与 35 条事件验证通过；隔离 OP Sepolia #24 ready、损坏 metadata failure 均保留身份/凭证；假 AudioContext 生命周期与 flat/v1/v2 sounds map 全绿；两线 `tsc`、定向 ESLint 均通过。
- 下一步: **迁移生产 `/score/[id]`，随后执行 B4 完整 Gate。**

- 验证: **P11-B0 ARCHITECTURE v3 同步门关闭**
- 时间: 2026-09-02
- 改动: 经用户明确授权，将已铸 Token 的永久 manifest 主次关系、Score 单节点 PondGL、路由级 Web Audio/P9 隔离、设备 capability、fallback 与首页首包边界局部同步到架构真值。
- 验证证据: 完整 `scripts/verify.sh` 全绿；生产构建 34/34、Forge 42/42，无新增依赖或运行时代码。
- 下一步: **并行执行 P11-B1/B2，再迁移生产 Score。**

- 验证: **P11-A1.3 + A2 + A3 代码与真值收口**
- 时间: 2026-09-02
- 改动: `/score-lab/1` 接入 35 条 Token #1 永久 Events、P11 tokens、五个原语、首屏分享、完整永久凭证与 Decoder；事件音效/P9 统一到同一 Player 时钟，并保留无 WebGL/事件异常降级。
- 验证证据: Arweave/DB Events 35 条、13 键、0 未映射且 SHA-256 一致；完整 `scripts/verify.sh` 全绿（生产构建 34/34、Forge 42/42）。自动 Edge 因 PondGL health 在四种夹具中均未 healthy，G7 动态矩阵未通过且已如实留档。
- 下一步: **可见浏览器关闭 G7；明确授权 ARCH v3 同步后进入 P11-B。**

- 验证: **P11-A1.2 唱片 ↔ 日食沙盒与 G6 完成**
- 时间: 2026-09-01
- 改动: `/score-lab/1` 用真实 Token #1 封面建立 idle 静态唱片，播放时切换同锚点日食；fine pointer 保留探索，coarse pointer 在沙盒捕获层阻断鼠标式输入；继续只重演真实 `V×6`，生产 `/score` 与共享渲染 API 未修改。
- 验证证据: 完整 `scripts/verify.sh` 全绿（生产构建 34/34、Forge 42/42）；生产 Edge CDP 15/15 通过，375/1440、reduced-motion、Canvas 稳定、4.2 秒余韵、停止/重播、路由往返与 0 context loss 均留档于 `reviews/evidence/p11-score-single-sphere/`。
- 下一步: **Stop A1 用户目验；批准后执行 A1.3/G7，批准前不进入 A2 或生产 `/score`。**

- 验证: **P11 v3 作品水塘 playbook 完成同步**
- 时间: 2026-09-01
- 改动: 重写 P11 总览、Track A/B/E/F；冻结 idle 静态唱片 → playing 日食、桌面 fine-pointer 可探索、手机/coarse-pointer 只播放、首屏分享、同页完整凭证、P9 G5→G6→G7 与单 PondGL/路由会话护栏；未修改生产 `/score` 或架构文件。
- 验证证据: 完整 `scripts/verify.sh` 全绿；TypeScript、代码硬线、目录上限和危险扫描通过，ESLint 0 error / 3 个既有 P9 warning，生产构建 34/34 页面成功，Forge 42/42 通过。
- 下一步: **执行 P11-A1.2 沙盒状态合同；通过后在生产施工前停于架构同步门。**

- 验证: **P11-A1 漂浮唱片盒动态方向样板完成**
- 时间: 2026-09-01
- 改动: 新建 `references/visual-prototypes/p11-score-floating-record-case.html`；首屏复用现有水域背景资产，以 Token #1 永久封面作为漂浮唱片盒，点击后打开日食，并用真实 35 条 Events 时间线预演 eclipse/motes/petals/water/scene 五类 P9 通道；分享提升到首屏。
- 验证证据: 375×844 与 1440×1000 的 ready/playing 四态实拍通过；两档均无横向溢出且分享可见，事件数组 35/35、真实合约与永久资源引用保留；完整 `scripts/verify.sh` 全绿，生产构建 33/33 页面成功，Forge 42/42 通过。
- 下一步: **用户点击唱片盒目验动态方向；通过前不进入 A2，不改 playbook 或生产路由。**

- 验证: **P11-A1 暖黑黄铜 Score 配色样板完成**
- 时间: 2026-09-01
- 改动: 新建 `references/visual-prototypes/p11-score-warm-brass.html`，在相同 Token #1 内容和响应式版式上将冷淡蓝替换为暖墨黑、骨白、氧化黄铜与低饱和鼠尾草链接色；原样板和生产 `/score` 均未修改。
- 验证证据: 375×2500 与 1440×2050 Edge 实拍通过；143 行、无旧淡蓝残留、真实合约地址保留；完整 `scripts/verify.sh` 全绿，生产构建 33/33 页面成功，Forge 42/42 通过。
- 下一步: **用户目验暖色样板，拍板配色和分享入口层级；确认前不进入 P11-A2。**

- 验证: **36-AU 参考音频乱码文件名修复完成**
- 时间: 2026-09-01
- 改动: 将目录 `闊抽2` 恢复为 `音频2`，并同步恢复“大号”“工作室大钢琴”“呼吸声音”三组 `.wav` / `.pkf` 配对文件名；未修改任何音频内容。
- 验证证据: 35 个文件重命名前后 SHA-256 全部一致；18 个 WAV、17 个 PKF 数量不变；完整 `scripts/verify.sh` 通过，生产构建成功，Forge 42/42 通过。
- 下一步: **仍按当前权威计划等待用户说“继续，开始 P11-A0”；本次参考素材整理不改变 Phase 11 进度。**

- 验证: **P11 Playbook v2 与公开回放架构完成对齐**
- 时间: 2026-09-01
- 改动: 重写 `playbook/phase-11/` 总览与 A–F 六轨；锁定 `/score/[id]` 站内原生唱片 + 路由级 Web Audio、metadata 永久输入、首屏摘要 + 凭证账本、80/20 视觉合同和 `/artist` 文字肖像；同步架构、盘点、任务、学习与决策记录，删除已被推翻的 Decoder-first P11 决策。
- 验证证据: 完整 `scripts/verify.sh` 通过；TypeScript、代码硬线、目录上限和危险扫描通过，ESLint 0 error / 3 个既有 P9 warning，生产构建 33/33 页面成功，Forge 42/42 通过。
- 下一步: **等待用户说“继续，开始 P11-A0”；先核验真实 Token #1 数据并制作 375px / 1440px 高保真样板，不改生产路由。**

- 验证: **P9 三方系统性 review 最终交叉审查完成**
- 时间: 2026-09-01
- 改动: 保留 DeepSeek/Kimi 原报告，新建最终稿并逐项回到当前代码裁决；确认 E/R 当前实现不是回退，补出 6 个无效参数、R 缓存生命周期、reduced-motion、全局重音冷却与最终浏览器证据缺口。
- 验证证据: 当前静态审计、33 音频哈希、参数引用/retrigger reachability、P9 全消费者链路；完整 `scripts/verify.sh` 通过，生产构建成功，Forge 42/42 通过。
- 下一步: **等待用户授权执行 P9 Review Fix Pack A+B。**

- 验证: **P9 默认参数收束 + F/K 共用 24 色完成**
- 时间: 2026-09-01
- 改动: GL 球亮度、E、3、Y 默认值按用户数值更新；7/H 已与目标一致所以保持；F 改为读取 K 同源的 `P9_PALETTE_24` 与平滑插值，删除失效的独立色相跨度参数。
- 验证证据: 定向 TypeScript / ESLint 通过；完整 `scripts/verify.sh` 通过，生产构建成功，Forge 42/42 通过。
- 下一步: **用户在 `/test3` 分别重置 GL 调色与 P9 v4 参数，再继续目验。**

- 验证: **E 候选正式化 + R 复用 P 喷射完成**
- 时间: 2026-09-01
- 改动: FX05 正式改为 E 键“引力透镜轨道”并移除 `[ ] \\` 预演层；FX18 改为 R 键“花瓣原地炸裂”，以真实花瓣位置驱动 P 同款微光喷射，旧镁条燃烧绘制与参数已移除。
- 验证证据: 静态审计 33 active / E→FX05 / R→FX18 / 月光写入 0；`/test3` HTTP 200；完整 `scripts/verify.sh` 通过，生产构建成功，Forge 42/42 通过。
- 下一步: **用户目验正式 E 与新版 R。**

- 验证: **P/R 生命周期修正 + E 三候选预演完成**
- 时间: 2026-09-01
- 改动: P 按单片花瓣管理吞没、休眠与随机异地重生；R 改为局部镁条燃烧；`[ ] \\` 增加三个只在 `/test3` 生效的 E 候选，正式 E 与 33 键映射保持不变。
- 验证证据: 定向 TypeScript / ESLint 通过；代码文件与目录硬线通过；完整 `scripts/verify.sh` 通过，生产构建成功，Forge 42/42 通过。
- 下一步: **用户目验 P、R，并在 `[ ] \\` 三个 E 候选中拍板。**

- 验证: **P9 v4.1 目验后定向精修完成，进入 Stop V4.1**
- 时间: 2026-08-31
- 改动: E/R 默认提升 `7.5×`、F 直接染色、X 专属渐入渐出、P 遮盖事件触发并以 2× 尺寸/亮度喷射、T 巨浪与隐藏音乐球的补光/折射取样隔离。
- 验证证据: E 实测 `scale(1)→1.25+` 且有强光扩散，F 出现高饱和动态色，T 五浪无白底回闪，X 双时点形成渐变，P 三阶段截图齐全；浏览器 0 异常；完整 `scripts/verify.sh` 与 Forge 42/42 全通过。详见 `reviews/2026-08-31-phase-9-v4-1.md`。
- 下一步: **Stop V4.1 用户继续目验；未授权前不进入 Track C、不物理清理历史实现、不提升生产。**

- 验证: **P9 v4 F0–F6 全部完成，进入 Stop V4**
- 时间: 2026-08-31
- 改动: 33 键/33 音效/33 动画一一映射、20/13 日食门控、速度冲量连击、多批并行、F/J/M/N/R/T 等第四轮修改、调参 v4 迁移与播放后焦点释放全部落地。
- 验证证据: WAV/MP3 各 33 个且哈希唯一；静态审计 45 历史 / 33 active / 月光写入 0 / 水面白名单 T/U/V；浏览器无音乐 20/13、日食 33/33、A/Y 回落重按跳变量 0、B 六批、Space 六前线、56.52 fps、0 控制台异常；`scripts/verify.sh` 全通过。详见 `reviews/2026-08-31-phase-9-v4.md`。
- 下一步: **Stop V4 用户第四轮集中目验；未授权前不进入 Track C、不物理清理历史实现、不提升生产。**

- 验证: **P9 v3 R0–R6 全部完成，进入 Stop R**
- 时间: 2026-08-28
- 改动: 五类重触发策略、42 键第三轮重做、基础场景四项修复、第一组 12 色、K/P 24 色、参数真值与 v3 存储迁移全部落地。
- 验证证据: 浏览器 42/42、B 六批并行、A 衰退重按跳变量 `-0.0391`、三枚无视觉键静默、前台 60.28 fps、0 控制台异常；静态审计 45 个唯一编号 / 42 可演奏 / 月光写入 0 / 水波白名单 3；隔离损坏的 `.next` 后 `scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、Forge 42/42）。详见 `reviews/2026-08-28-phase-9-v3.md`。
- 下一步: **Stop R 用户第三轮集中审阅；未授权前不进入 Track C、不提升生产。**

- 验证: **P9 第三版连击与物质因果 Playbook 冻结**
- 时间: 2026-08-27
- 改动: 新建 `playbook/phase-9/02-v3-retrigger-and-material-clarity.md`，登记第三轮全部反馈、五项拍板、五类重触发策略、基础场景修复、45 键状态表与 R0–R6 验收门。
- 验证证据: FX01–FX45 状态表 45/45、无漏号重复；`git diff --check` 通过；`scripts/verify.sh` 全通过（TypeScript、ESLint 0 error、生产构建、forge 42/42）。
- 下一步: **等待用户“开始 P9 v3”，从 R0 真值审计开始；本轮没有修改动画源码。**

- 验证: **P9 v2 V0–V5 全部完成，进入 Stop V**
- 时间: 2026-08-26
- 改动: 家族共享 Mixer、月光/水波白名单、两层调参、43 个可演奏效果重做；Shift+R 按用户选择正式采用 A「微光群落聚散」。
- 验证证据: 可见 Edge 前台 43/43、桌面与 390×844 均 60 fps、reduced-motion 命中、0 context loss、0 控制台错误、最长余韵后堆内存回落；`scripts/verify.sh` 全通过（构建 + forge 42/42）。详见 `reviews/2026-08-26-phase-9-v2.md`。
- 下一步: **Stop V 用户集中审阅；逐键决定冻结 / 微调 / 删除，未授权前不进入 Track C。**

- 验证: **P9 第二版共享状态优化 Playbook 冻结**
- 时间: 2026-08-26
- 改动: 新建 `playbook/phase-9/01-v2-shared-state-optimization.md`，完整登记 45 键反馈、五项拍板、共享 Mixer、月光/水波白名单、两层参数面板与 V0–V5 验收。
- 验证证据: `git diff --check` 通过；`scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）。
- 下一步: **等待用户“开始 P9 v2”，从 V0 冻结基线与 registry 状态开始。**

- 验证: **P9 Track A 45 个按键动画候选完成**
- 时间: 2026-08-26
- 改动: `/test3` 新增 FX01–45 共享 registry/runtime，并接入现有日食、微光、花瓣、水面和场景消费者；大小写只切视觉候选，音频仍走小写键。
- 验证证据: Edge 扫描 45/45；压力输入、最长尾恢复、reduced-motion、全屏冷却与 390×844 移动端退化均有证据；`scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）。
- 下一步: **Stop A → 用户在 `/test3` 做 Track B 集中审阅，给候选标记保留 / 微调 / 重做 / 删除。**

- 验证: **视觉原型与音频母版退出 `public/`**
- 时间: 2026-08-26
- 改动: `public/visual-prototypes/` 迁入 `references/visual-prototypes/`；两套 33 个 WAV 与第 36 首 Logic 工程迁入 `references/audio/`；`public/sounds/` 只保留运行时使用的 33 个 MP3。
- 验证证据: 文件计数完整（视觉 26、编号 WAV 33、键位 WAV 33、Logic 工程 7）；`scripts/verify.sh` 全通过（TypeScript、ESLint、生产构建、forge 42/42）。
- 下一步: **按用户指令收尾 P12 当前未提交文档；不混入 Semi 登录、Phase 9 或 Phase 13。**

- 验证: **P8-L 用户保存的生命感参数已同步为代码默认值**
- 时间: 2026-08-25
- 改动: `DEFAULT_LIFE_TUNING` 已同步 `/test3` 保存的 25 项参数；当前 LifePanel 滑块范围全部覆盖这些默认值，localStorage 仍优先保留用户后续保存。
- 验证证据: `scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）；`http://localhost:3000/test3` 返回 200。
- 下一步: **用户硬刷新 `/test3`，点击“重置”确认面板显示这组定稿值；之后可继续浏览器视觉验收。**

- 验证: **P8-L 滚轮与生命感默认行为微调**
- 时间: 2026-08-25
- 改动: `scrollStep` 默认值改为 `0.075`，滑块上限恢复为 `0.2`；9 个生命感模块默认开启，`jelly` 保持关闭；旧滚轮默认存档自动迁移。
- 验证证据: `scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）。
- 下一步: **用户硬刷新 `/test3`，观察一次滚轮跨深度和生命感叠加后的整体观感。**

- 验证: **P8-L 滚轮默认值修正为 0.075**
- 时间: 2026-08-25
- 改动: 按用户更正，将滚轮默认步长从 `0.75` 改为 `0.075`；已保存的 `0.75` 会自动迁移到 `0.075`。
- 验证证据: `scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）。
- 下一步: **用户硬刷新 `/test3`，确认滚轮步幅恢复为细步长。**

- 验证: **P8-L 滚轮位移改为丝滑加减速**
- 时间: 2026-08-25
- 改动: `pointer-fx.ts` 用临界阻尼速度模型替换每帧直接追目标的位置插值；滚轮目标、步长和生命感参数不变。
- 验证证据: `scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）。
- 下一步: **用户硬刷新 `/test3`，连续滚动并观察启动、减速和停下是否自然。**

- 验证: **P8-L 滚轮层级变化最高速度限制为 60%**
- 时间: 2026-08-25
- 改动: `pointer-fx.ts` 保留用户设定的 `SHIFT_SPRING = 0.1`，新增 `SHIFT_SPEED_RATIO = 0.6`，只限制 `shiftVelocity` 峰值，不改变最终目标位置。
- 验证证据: `scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）。
- 下一步: **用户硬刷新 `/test3`，连续滚轮观察层级变化速度是否足够柔和。**

- 验证: **P8-L 滚轮输入步长与视觉移动速度脱钩**
- 时间: 2026-08-25
- 改动: `pointer-fx.ts` 由独立 `shift` 单位/秒速度推进目标；滚轮停止后仍继续移动，`0.075` 不再决定画面速度。
- 验证证据: `scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）。
- 下一步: **用户硬刷新 `/test3`，滚轮输入 1 秒后松开，观察层级是否继续丝滑完成。**

- 验证: **P8-L 滚轮最高速度与加减速参数面板化**
- 时间: 2026-08-25
- 改动: `RippleSpikePanel` 新增滚轮目标步长、最高速度、开始加速、停止减速 4 个滑块；`pointer-fx.ts` 每帧读取 store，保存/重置均生效。
- 验证证据: `scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）。
- 下一步: **用户硬刷新 `/test3`，在“波纹/运动参数”面板中调试 4 个滚轮参数。**

- 验证: **P8-L 真透明 R3 最终维修：水上实体球严格覆盖水面**
- 时间: 2026-08-24
- 改动: 修复 `InstancedMesh` 异步挂载后未进入球体 layer 的根因；水上/水下真实 FBO 恢复分流，水上主体强制实体 alpha，光晕保留透明，水下球继续接受折射和受限水光。
- 验证证据: Edge 1920×1080 将点击中心放在最大水上球内部，0.45s/1.10s/1.95s 连拍确认涟漪绕过主体；`waterDbg=1` 混合水位红/绿分流，完全出水及 `alphaFlicker=1` 均为纯绿主体且无蓝色 Alpha 失配；`scripts/verify.sh` 全通过（TypeScript、ESLint、硬线、生产构建、forge 42/42）。
- 下一步: **用户在 `/test3` 按 `111221.mp4` 同款滚轮浮出 + 点击动作最终目验**；若仍失败，按 R3 止损线回退，不再增加 R4。

- 验证: **P9 `/test3` 首枚 WebGL 按键动画：R「深层压力花」**
- 时间: 2026-08-23
- 改动: 新建 `key-fx/` 事件总线、压力花 shader 与 R3F 渲染层；`R` 按键按其高能量、约 210ms 攻击特征生成冷玉三层等深线和月金内核，并进入现有 WaterDistort 合成。reduced-motion 下禁用。
- 验证证据: `scripts/verify.sh` 全通过（TypeScript、ESLint、文件/目录硬线、生产构建、forge 42/42）；Edge 1440×900 触发 `R` 实拍确认动画可见、受水体合成且不遮 UI。
- 下一步: **用户在本地 `/test3` 按 `R` 试听/目验压力花**；通过后再按音频频谱挑下一种动画家族，不批量复制同一效果。

- 验证: **P8-G H 线全完（H4–H6）+ I 线 I1/I2 落地**——/test1 成干净 GL 水塘页（涟漪交互全集 + 球自驱浮沉 + 波纹/运动参数板 + 去 SVG + GL 日蚀），逐步浏览器验收通过
- 时间: 2026-06-15
- 改动:
  - **H4** `water/ripple-feed.ts`：sim 单滴→`uDrops[12]` 多滴；拖球尾迹 / 穿越溅起 / 单帧>6 合并限流 / 常驻微波（`191d34a`）
  - **H5** `spheres/sphere-motion.ts`：公式契约 `depth=f(time,waterLevel,nodeAttrs,params)` + 球自驱浮沉（自漂 + 播放浮出焦点）+ 动态深度 `node.displayZ`（`2065e25`+`9892be1`：统一 DOM/GL 水上判定阈值、水下球可点）
  - **H6** 参数板布局（调色+波纹/运动同栏不重叠）+ 运动参数 + reduced-motion + 遮罩开关（`baddee8`）；色斑修复 Nearest→Linear（`a170029`）；折射重做 位移∝梯度+clamp 消麻点破洞（`b93f065`）
  - **I1** 去 SVG：卸 Archipelago + 停后台 d3 sim + 移除 SvgAnimationLayer/BackgroundRipples + `overlay/GlNav.tsx` 切组（`7469ae4`）
  - **I2** `overlay/GlEclipse.tsx`：播放球叠日蚀焦点（移植 SVG EclipseLayer 视觉，DOM overlay 不被折射）+ 其他球完全隐去（`add5a2f`）
- 验证证据: 本会话每步 tsc + eslint 全绿（逐文件）；用户浏览器逐步验收（拖尾/溅起/浮沉/播放浮出/日蚀/切组/折射平滑/无麻点）。⚠ 未跑 `next build`——dev 在 3001 跑着，build/dev 共用 `.next` 会互踩（见 memory）
- 下一步: **I3 新组件首批（⏸ 暂缓，2026-06-15 用户未定首批组件，先收口）**——待用户定鱼/贴图/新动效等逐个；做法见 `playbook/phase-8/80-i-desvg-components.md` I3（挂 H5 运动框架 + 控制台开关 + 逐个浏览器验收）

### 上一轮成功验证（2026-05-15 Phase 7 Track B，保留）

- 验证: **Phase 7 Track B B2 + B3 落地**（Semi 社区钱包前端接入：SemiLogin + LoginModal 两 tab + useAuth 双源化）
- 时间: 2026-05-15
- 改动:
  - **新建 store** `src/lib/auth/client-jwt.ts`：localStorage key `ripples_auth_jwt`（D-B5 契约），atob 解 JWT payload，自校验 `exp` 过期即清；pub/sub `subscribeSemiJwt` + 跨 tab `storage` 事件同步
  - **新建组件** `src/components/auth/SemiLogin.tsx`：状态机 phone → code，60s 倒计时，宽松手机号校验 `^\+?[0-9]{5,15}$`，错误分类 4 类（手机格式 / 60s 重发 / 验证码错 401 / 网络错）；登录成功 `setSemiJwt(token)` + onSuccess 关 modal
  - **新建组件** `src/components/auth/LoginModal.tsx`：全站单例 modal（useSyncExternalStore + module 级 isOpen），两 tab Privy / Semi；Privy tab 内放"用邮箱登录"按钮，点击 close modal + 调 `privy.login()` 让 Privy 原生 modal 接管
  - **改写** `src/hooks/useAuth.ts`：Privy authenticated 优先，否则读 Semi JWT；新增 `authSource: 'privy' | 'semi' | null` + `openLoginModal`；`logout` 双源都清（含 nft-cache）；`getAccessToken` 双源返对应 token；useSyncExternalStore 订阅 client-jwt 实现 rerender 同步
  - **挂载 modal** `src/components/Providers.tsx` 末尾加 `<LoginModal />`
  - **caller 改 openLoginModal**（4 处）：`LoginButton.tsx` / `MintButton.tsx` / `useFavorite.ts` / `app/me/page.tsx`；保留 `login` 字段做兼容（旧 caller 若直接调仍弹 Privy 原生 modal）
  - **文档** 新建 `docs/SEMI-DEMO-SCRIPT.md`（B4b 投资人 demo 话术 + B4a 7 步实测脚本 + 边界场景验证清单 + 现场踩坑预案）
  - **后端 100% 复用**（不动）：`/api/auth/community/send-code` + `/api/auth/community` + `semi-client.ts` + `jwt.ts` + `middleware.ts`（Privy 后 JWT 双通道已就绪）
- 验证证据: TS 0 errors / ESLint 通过（仅 3 项 pre-existing warning：comet-system / use-layer-wave / FXPanel）/ npm run build 全 28 路由生成完成（路由数量不变，纯前端组件）/ scripts/verify.sh 全绿
- 待办（用户线下做）:
  - **B4a 端到端实测**：按 `docs/SEMI-DEMO-SCRIPT.md §一` 走 7 步，需 Semi APP 注册的手机号 + OP Sepolia operator 有 ETH；问题反馈后我再迭代
  - **B4b 投资人 demo 协调**：约时间窗 + demo 前 1 小时本地预演 + 现场截图归档到 `reviews/2026-05-XX-semi-demo-screenshots/`
  - **A1 完结后回归 smoke**：本次未触碰 operator-wallet.ts（按 D-B7 约束），A1 收口后跑步骤 5-6 重测 10min
- 减项（明示）:
  - **401 自动 logout 全 caller 覆盖** 未做：当前各 caller 自行 catch error，遇到 JWT 失效 user 看到 toast 但不会自动登出；JWT 过期本地由 useAuth 60s 兜底检查 + storage event 自动清，**前端自检覆盖了 D-B5 verify 标准里"过期自登出"那条**；后端 jwt_blacklist 撤销 → 下次 401 不自动 logout，挂 P10 主网前补 fetch wrapper

### 上一轮成功验证（保留）

- 验证: **Phase 7 Track A A2 AirdropNFT v2 重部署**（加 `_uriSet` 防 MINTER 私钥泄露后改 metadata）
- 时间: 2026-05-15
- 改动:
  - **合约层**：`contracts/src/AirdropNFT.sol` 加 7 行 `_uriSet` mapping + setTokenURI `require(!_uriSet[tokenId])` + 标 `_uriSet[tokenId]=true`（与 ScoreNFT v2 对齐）；`contracts/test/AirdropNFT.t.sol` 加 `testSetTokenURIOnlyOnce`（首次成功 → 二次 revert `"AirdropNFT: URI already set"` → URI 保持首次值）
  - **链上部署**：OP Sepolia 新 v2 `0xC5923BEc5C79a203b0cf4ab7c82567c8E20eEF65`，部署 tx `0xe05fafc3ccd3c9df4301f16fc4fa1d2cdf32d96d89e68bd59b49d1b674c37f06`，broadcast 记录在 `contracts/broadcast/DeployAirdropNFT.s.sol/11155420/run-latest.json`；v1 `0xa6Aa896b222bB522bA5c8fcC6bD8e59e3f5de56B` 永久弃用
  - **Vercel env**：`NEXT_PUBLIC_AIRDROP_NFT_ADDRESS` Production / Preview / Development 三环境同步新地址 + manual redeploy（不带 Build Cache）
  - **本地 `.env.local`**：替换为新 v2（顺手清理一个未文档化的谜地址 `0xf8e269818A...`，详 JOURNAL 2026-05-15 A2 段）
  - **归档**：`reviews/phase-6-deprecated-contracts.md` 加 2026-05-15 段（v1→v2 对照表 + 原子流程证明）
- 验证证据: forge test --match-contract AirdropNFTTest 7/7 通过（原 6 + 新 1）/ bash scripts/verify.sh 全绿（TS / ESLint / 行数 / build 28 路由）/ Vercel build 通过 / pond-ripple.xyz 正常打开
- 待办（用户线下做）:
  - cron-job.org `process-airdrop` 保持 Inactive（D1 决策主网首版不上空投）
  - 主网部署日：AIRDROP_ENABLED 仍保持 unset

### 上上轮成功验证（保留）

- 验证: **Phase 7 Track C C9a + C9b 落地**（`/me` 内容区 + `/score/[id]` 详情页首屏轻量化）
- 时间: 2026-05-15
- 改动:
  - **C9a `/me` 内容区**：`app/me/page.tsx` 三个 fetch（`fetchMyScoreNFTs` / `fetchMyNFTs` / `fetchMyScores`）改并行触发（之前 scores 串在 saveScore loop 后 await，最坏 N×saveScore 叠加）；每个 fetch catch + finally，单失败不阻塞其他；ScoreNftSection / DraftSection 加 `error?: boolean` prop，失败显示红色错误条；EmptyState 在错误态下不显示
  - **C9b R1** `src/data/score-source.ts` `getScoreById` 加 React `cache()` 包装：metadata + page 同 request 内只跑一次 DB 链路（8 → 4 个 roundtrip）
  - **C9b R2** `score-source.ts` `pending_scores` 改 SELECT `event_count`（migration 031 generated column）替代 `events_data.length`；删 `ScorePageData.events` 字段，首屏 HTML 不再阻塞大 JSON
  - **C9b R3** 新建 `src/data/score-events-source.ts`（双兼容路由解析 + 拉 events_data）+ 公开 endpoint `app/api/scores/[id]/events/route.ts`（middleware 已注释 `/api/scores/*` 公开只读）；`ScorePlayer.tsx` 改为挂载时 fetch events，三态：loading（按钮 disabled + "加载中…"）/ error（红条 + "请稍后刷新"）/ ready
- 验证证据: TS 0 errors / ESLint 通过（仅 3 项 pre-existing warning）/ npm run build 全 28 路由生成完成（新增 `/api/scores/[id]/events`）；用户本地浏览器实测 `/me` 进入体感 + `/score/[id]` 首屏速度 + ScorePlayer 三态切换 + 双兼容路由（数字 tokenId / queue.id UUID）通过

### 上上上轮成功验证（保留）

- 验证: **strict CTO review "现在就修" 6 项落地**（测试网立即修补，避免等 Phase 7）
- 时间: 2026-05-08
- 改动:
  - **P0-3** AirdropNFT cron 入口加 `AIRDROP_ENABLED` env 硬开关（`process-airdrop/route.ts`）— 主网 Vercel 不设此 env，CRON_SECRET 即使泄露也只返 disabled
  - **P1-3** OwnedScoreNFT 加 `queueId: string` 字段（`src/types/jam.ts` + `score-nfts/route.ts` + `ScoreNftSection.tsx`）— React key 用 queueId 永不冲突
  - **P1-8** score_nft_queue catch 路径补 `failure_kind`（migration 030 加列 + `process-score-queue/route.ts` failed 时按 isCritical 分流 manual_review / safe_retry，与 mint_queue 对称）
  - **P1-9** /api/health oldestAgeSeconds 改用 `created_at`（`health/route.ts`）— 入队时刻不被 cron retry 重写，告警可信
  - **P1-10** /api/cron/queue-status 改 Bearer-only（`queue-status/route.ts` 复用 `verifyAdminToken`）— query token 进浏览器历史风险消除，runbook / 运维脚本需同步改 curl -H 'Authorization: Bearer …'
  - **P1-19** /api/me/score-nfts 35s → ms 级（migration 031 pending_scores 加 `event_count` generated column + `score-nfts/route.ts` SELECT 改用 event_count，不再拉整个 jsonb 算 length）
- 验证证据: TS 0 errors / ESLint 通过（仅 3 项 pre-existing warning）/ npm run build 全 27 路由生成完成（含 process-airdrop / queue-status / score-nfts / health 4 个改动 endpoint）
- 待办（用户线下做）:
  - 在 Supabase Dashboard 执行 migration 030 + 031（顺序执行，建表 + 加列）
  - 测试网 Vercel 加环境变量 `AIRDROP_ENABLED=true`（保持现有空投行为）；主网部署时**不设**此 env
  - 运维脚本 / runbook 把 `/api/cron/queue-status?token=…` 改成 `curl -H 'Authorization: Bearer $ADMIN_TOKEN'`

### 上上上上轮成功验证（保留）

- 验证: **B8 P3 端到端实测 + B6 demo 5 球 arweave_url 上链回写**（草稿铸造主链路全通）
- 时间: 2026-05-08
- 改动:
  - **B8 P3** 路由 `[tokenId]` → `[id]` 双兼容（数字按 token_id / UUID 按 queue.id）+ ScorePlayer 改前端 inline（PlayerProvider.toggle + useEventsPlayback 替代 Arweave decoder iframe）+ score-fallback.ts 删除（noop 残留）+ score-source.ts allSettled / cover try-catch / token_id .order().limit(1) 防御
  - **B6 demo arweave_url** 跑 `scripts/arweave/upload-tracks.ts` 上 5 个 mp3 到 Arweave + 回写 tracks.arweave_url（解锁草稿铸造，原 P7 task 提前消化）
  - **B4 删除** PlayerProvider loadingRef 早已实施（commit 38f7f37 前），playbook + STATUS + TASKS 同步清掉
- 验证证据: queue 778a2904 走完 5 步状态机 → token_id=12 上链 + tx_hash 0xea5b... + uri_tx_hash 0x5ddb... + metadata Arweave bJeCGDtZ... + ScoreNFT 详情页前端 inline 播放正常（底曲 + events 时序触发音效）
- 副产品 / 待办:
  - cron lease 5 分钟 × 5 步 = 25 分钟问题（线上 cron 实际节奏 vs STATUS 文案不一致）
  - /score/[id] 返回链接应回 /me 而非 /（用户提需求）
  - Resend 邮件告警 P3 commit 提了未做 → 主网前必做
  - Agent review 13 finding：5 项本次合入修，8 项挂 P7

### 上上上上上轮成功验证（保留）

- 验证: B2 Bug C 主链路双根因修复（cron 4-28~5-6 全 fail 修通到 minting_onchain 上链）
- 时间: 2026-05-06
- 改动: 本地 turbo-wallet.json 删 purpose 中文行（编码错误致 JSON.parse 崩 position 256）/ Vercel 加 NEXT_PUBLIC_SCORE_NFT_ADDRESS 删拼错版 / DELETE 8 条 failed row
- 验证证据: 新铸造 row 走完前 3 步 token_id=2 上链（events_ar_tx_id + tx_hash 都有），第 4 步业务 throw（D 组无 arweave_url 是独立 P7 问题，**已在 5/8 解锁**）

## 当前阻塞

- 无（Phase 4A S3 Semi 前端挂起不算阻塞，Phase 5 走 Privy-only 已绕过）
- tester 邀请文案 + 反馈收集渠道（微信群 / 表单）由用户主导准备，不算代码阻塞

## 🎯 主网承诺边界（Phase 6 产品决策冻结 @ 2026-04-25）

**主网首版包含**：
- Privy 邮箱登录（Phase 0-1 就绪）
- 浏览 + 播放 108 首曲目（Phase 1）
- 素材收藏 → MaterialNFT 铸造（Phase 0-1）
- 合奏录制 + 草稿保存（Phase 2）
- 草稿 → ScoreNFT 铸造（Phase 6 B3 接通）
- 已铸造乐谱公开回放 + 分享卡（Phase 3）
- 个人页（"我铸造的"语义，Phase 6 A6 冻结）
- 艺术家页（Phase 4B）

**主网首版不包含**（Phase 6 D1/E2 决策）：
- **空投 NFT**（D1=不做）— cron-job.org 停用 process-airdrop 定时，合约保留不触发
- **Semi 社区钱包登录**（✅ **已落地 P7 Track B+D**，主网 Semi 策略见 Phase 10）— Phase 4A S0-S2 后端可复用，前端未接

**主网首版不允许**：
- airdrop cron 定时运行（代码保留，调度器不配置）
- airdrop trigger 管理端点对外暴露（`/api/airdrop/trigger` 只接受 Bearer token）

**前端关闭的入口**：
- /artist 页不显示空投进度标记（或显示为"运营内部"）
- /me 无草稿上链按钮之前路径关闭（Phase 6 B3 接通前）

## 🚀 Phase 7 执行范围（历史归档，2026-05-16 完结）

Phase 7 不再是 UI 翻修候选清单，而是三 Track 并行：
- **Track A**：修严重 BUG（A1 起点，含 A6 20 曲 arweave_url 全量上链）
- **Track B**：Semi 社区钱包前端接入 PoC-only（B1 起点）
- **Track C**：全站提速（C1 Lighthouse baseline 起点）

旧 Phase 7 UI 翻修候选已分流：艺术家反馈 5 条 + Claude Design + /me /score /artist 深度重设计 → Phase 8；按键动画 + 音效系统扩展 26→50 → Phase 9；主网部署 / Resend / CRON_SECRET / operator 主网 ETH → Phase 10。

> ⚠️ **本段为 2026-05-13 历史分流，已被后续路线图覆盖**：P14 已于 2026-09-05 重写为钱包配方音乐 NFT 自动空投；P15 同日改为全站丝滑体验与永久播放可靠性，原音效扩展退回未排期。当前权威以顶部 Phase 拆分表及 P14/P15 playbook 为准。

## 📌 悬空 TODO（不在 step 内但要追踪）

- **5 首正式曲名上架**（艺术家未给）
  - B6 已用纯数字 `1~5` 占位（Modak 气球字 badge 内嵌右下角）
  - 等艺术家给正式曲名后跑 `UPDATE tracks SET title='<正式名>' WHERE week=N`（每首一行 SQL）
  - 注意：链上已铸造的 NFT metadata 不可改，正式曲名只影响 UPDATE 之后新铸的
  - 来源：033 log 用户原话 "曲名的话，我要找艺术家的强化一下"
- **Vercel ISR 缓存等待**：生产部署后 /api/tracks 仍返旧数据最多 5 分钟（revalidate=300），等自然刷新或手动 redeploy
- **B7 Q3 答案**（启动 B7 时回答）：smoke test 清单来源（沿用 P5 / 新建 P6）
- **Pre-existing lint 错误 2 处**（`comet-system.tsx:40` + `use-layer-wave.ts:37` ref-during-render）
  - 来源 commit `cd882aa` v82 archipelago refactor，与 B6 无关
  - verify.sh 会失败但 build 通过；视后续工作中是否顺手修
- **/score/[id] 返回链接改 /me**（2026-05-08 B8 实测发现）
  - 现状：`app/score/[id]/page.tsx` 的 ← Ripples in the Pond 链接到 `/`
  - 期望：从唱片详情页返回应回到 /me（用户的"我的唱片"列表）
  - 一行修改，B7 端到端冒烟前顺手改
- **/api/me/scores 仍联 events_data**（2026-05-08 B8 实测，约 35s 慢；/api/me/score-nfts 已在本轮 P1-19 修）
  - 现状：/api/me/scores 联 `events_data` 给草稿前端 inline 播放用（DraftCard ▶ 按钮按 events.time 触发音效）
  - events_data 是必要数据不可省，但首屏可拆：先返主信息（id / track / seq / event_count）+ 草稿播放时单独 fetch events
  - 影响：草稿数 100+ 时 /me 首屏慢；P7 优化（仿 B8 P2 split）
- **.env.local 有重复 CRON_SECRET 定义**（2026-05-08 B8 实测发现）
  - 第二行 `CRON_SECRET=RIPStheworld` 覆盖第一行 hex value
  - 顺手清理（保留第二行或选其一），不影响线上 vercel
- **cron lease 5 分钟 × 5 步 = 25 分钟问题**（2026-05-08 B8 实测发现）
  - 设计：Phase 6 A1 durable lease 防 cron timeout race
  - 副作用：每条 row 走完 5 步 ≈ 25 分钟（远超 STATUS.md 文案"约 5 分钟"）
  - 选项：① 终态外推进步骤时一并清 lease ② cron 频率 1min → 30s ③ 保留设计但更新文档
  - B7 端到端冒烟前需决策（影响实测耗时）
- **score_nft_queue.token_id 缺 unique index**（2026-05-08 B8 P3 review 发现）
  - 根因：B8 后 token_id 路径成为兼容入口（getScoreByTokenId），但表没 partial unique index
  - 已加代码侧防御：`.order().limit(1)` 取最新行（避免双行命中 PGRST116 静默 404）
  - 主网前补 migration：`CREATE UNIQUE INDEX uq_score_queue_token_id ON score_nft_queue(token_id) WHERE token_id IS NOT NULL`
  - 前置：先确认现有数据无 token_id 重复
- **OwnedScoreNFT.id 仍是双语义路由 ID**（P7 brand type 候选）
  - 现状：本轮 P1-3 已加 `queueId: string` 给 React key 用；但 `id` 字段仍承担"路由用"职责（已上链=token 数字字符串，未上链=queue UUID）
  - 余下风险：caller 把 `id` 当 UUID 传 RPC 会 invalid uuid（已上链时）；语义判断 `id === '123'` 不可靠
  - P7 拆法：brand type `ScoreRouteId` 或拆 `route: { kind: 'token', tokenId } | { kind: 'queue', queueId }`
- **Resend 邮件告警延后 → 主网前必做**（2026-05-08 B8 P3 commit message 提了但未实施）
  - 测试网 + 当前用户量靠人工巡查 supabase 队列 + /api/health mintQueue 字段兜底
  - 主网前必做（生产环境失败必须有 alert 通道）
  - 触发场景：cron 失败 retry 耗尽 / Turbo 钱包余额低 / queue stuck > 阈值
- **score-source events 大 JSON 加载体验**（2026-05-08 B8 P3 review 发现）
  - 现状：/score/[id] SSR 拉完整 events_data（几十/几百音符 × 大 JSON），首屏慢
  - 远期：events 拆 client fetch（page.tsx 先出基础信息，events 单独 endpoint），仿 B8 P2 split
  - 当前 ScorePlayer 已用 Promise.allSettled + cover 降级保护，单页崩溃概率低

## 备注

- 仓库/代号 `ripples-in-the-pond`（本地文件夹仍是 `nft-music`）
- 链：OP Mainnet（生产）/ OP Sepolia（测试）；Arweave credits 走 Base L2
- Next.js 16.1.6 + React 19；Windows + PowerShell 主 + Git Bash 辅（Claude 用）
- 学习模式 slow mode；用户自称小白，命令必须给完整路径
- 文件硬线 220 行 / 目录 8 文件
- 决策日志 `docs/JOURNAL.md` / 文档地图 `docs/INDEX.md`
- memory 系统: `C:\Users\Hui\.claude\projects\E--Projects-nft-music\memory\` 已积累 7 条长期偏好/约束
