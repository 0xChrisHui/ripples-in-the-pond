# TASKS — 任务看板

> Now / Next / Later / Done / Blocked
> 一次只允许 1 件事在 Now，AI 完成一件就移到 Done 并提拔下一件到 Now。

> 2026-11-14 主线提交说明：用户已授权“都 push to main”；本次统一收录当前工作区 P24、lens、P23-C 合约、P26 文档与审核证据。下文未提交/待交付为各线路的历史交付记录；后续以 STATUS 顶部为准。P23-C 后续后台/生产切换及 #12 真实新铸均已完成，用户确认Semi与/score正常。

---

## 🎯 Now（最多 1 件，AI 正在做的）

P26 小问题维修。42 项有本地实现，37 项关闭。R05、R07、R10、R28、R30 待真实扩展和手机真机验收，隔离入口已核对。[P26 收尾实测](playbook/phase-26/02-verification.md#2026-11-22-收尾实测)

## ✅ 本次完成

### P27 大陆播放丝滑化（2026-12-10，已上线）

- [x] A 首页选源改同源并收敛预取；C 镜像传输中不抢跑境外网关；D 封面同源化，缺失的 6 首底曲和 14 个封面已补传 Blob（20/20 逐项核验）。
- [x] E 香港节点 BBR、TLS 1.3、HTTP/2、sendfile 已上线，模板与线上同步。
- [x] F1 发行后 Blob 镜像同步脚本及运维手册；生产检查缺口 0。
- [x] 用户手机真机验收：国内聆听丝滑。完整校验仅两处既有目录超限。
- [ ] 待用户：禁用腾讯云子账号密钥；香港服务器 resolver 追加公共备用。
- 未做：F2 低码率版、F3 Score 开场优化、铸造队列自动同步 Blob（需新增依赖与读写令牌，待发行频率上来再定）。
### P25 上线复审整改（2026-11-21）

- [x] P1 生产音频分段修复纳入 Git，P2 首小时 5xx 判断接入本机切流脚本。提交 `fc7a044` 已上线，官网分段和完整内容复核通过。
- [x] 已将独立恢复的实测加入 11 月 23 日 04:00 原演练，节点已安装并读回。实际恢复结果等原窗口取证。

### P25 Route 53 托管区预配置（2026-11-21）

- [x] 新公网托管区 `Z061889517DC9IN56EYNM` 已填入 Vercel 根域 A、三条 CAA 及通配符，AWS 状态为 `INSYNC`。
- [x] 大陆和美国探针直接验证四台新权威服务器。公网正式域名仍由 Vercel 提供权威解析，HTTPS 200。
- [x] 确认 `_domainconnect` 属于 Vercel，核对迁移记录、现行 NS/DS。建立两套受限 IAM，17 个场景、31 项权限判定通过。
- [x] 上级域权威和 Google、Cloudflare 公共 DNS 已返回四台 Route 53 NS。委派生效后的大陆和美国 HTTPS 复测通过。
- [x] `/media` 回滚基线已发布，样本完整下载、Range 与 SHA-256 通过。香港证书、续期演练、回源、缓存和 Route 53 独立健康检查通过。
- [x] 六个独立健康探针都完成 200 → 503 → 200，分流及回滚请求通过 AWS CLI 本地参数校验。
- [x] 已验证本机计划任务可无人值守读取 AWS、检查 HK1 并完成大陆与海外 HTTPS 拨测。
- [x] 修复香港媒体回源的跨段缓存，完整预热 35 首原曲与 99 个公开镜像对象，跨段下载和缓存抽查通过。计划任务加入跨段预检后已恢复。
- [x] Vercel 直连修复候选通过四段、重复段与完整下载共 6 项校验。
- [x] Route 53 大陆地理分流已生效。大陆和海外的实网 HTTPS、Score 和 Echo 页面，以及香港客户端的独立限流键已抽查。
- [x] 首小时通过。香港侧 14 轮采样的 92 个请求（含探针）中无 5xx，最后一轮大陆三地及美国两地均返回 HTTPS 200。
- [x] Vercel 分段修复已发布。官网两类播放器的播放、拖动及单对象 404 回退通过，生产镜像指向官网 `/media`。
- [ ] 2026-11-22 08:06 采集 24 小时数据，按镜像发布时间区分结果。大陆手机真机播放和拖动待验。[P25 执行记录](playbook/phase-25/02-execution-log.md)

### P25 香港节点交接（2026-11-21）

- [x] 节点已加固、重启，nginx 验收通过。测速地址使用公众可信 IP 证书，重启后通过 Windows 默认信任链完整下载，大小与 SHA-256 一致。
- [x] 用户实测电信和移动均在几秒内下载完成，本轮跳过联通及重复测速。
- [ ] 观察首次实际自动续期，补齐预算告警、无密钥基础镜像和生产只读基线记录。
- 生产加速已生效。见 [P25 执行记录](playbook/phase-25/02-execution-log.md)。

### Vercel 三项轻量节省（2026-11-14，已上线）

- [x] 状态查询：退避、在途去重、隐藏暂停/恢复补查及切目标隔离。
- [x] 公开目录/完成海报缓存，处理中/失败海报禁止共享缓存。
- [x] Score/Echo按播放意图取音频，保留手机音频授权、原引擎默认合同及完整校验。
- [x] 16专项、原播放器/即时播放/轮询合同、完整verify（仅两处旧目录超限）及四组本地真实浏览器通过。
- [x] 功能提交cfe0422已推送main、Vercel Ready及GitHub成功；官网桌面/手机尺寸四组播放、暂停/恢复、点击前零音频请求通过，公开目录及海报CDN HIT，PNG正确。
- 自动忙闲调度不在本轮范围；未改cron、合约、依赖、生产变量或付费套餐。
- 方案 `docs/superpowers/plans/2026-11-14-vercel-light-savings.md`，证据 `reviews/evidence/vercel-light-savings/`。

### P23-C 已完成：#12 原子发行、Semi 与官网验收

- [x] 后台接线、部署、两层授权、生产模式切换及旧入口撤权。
- [x] 正式接口标识、合约代码、权限与新旧入口模拟；未真实铸造，下一编号 #12。
- [x] #12 等待故障修复上线；同笔URI、生产播放快照及Alchemy图片均核验，用户确认Semi和/score正常。旧#11缓存未在本次恢复。
- 报告：`reviews/2026-11-14-p23-order12-recovery.md`；生产初次切换见 `reviews/2026-11-14-p23-atomic-production.md`。当前无后续待执行项，等待用户下一项指令。

## 待启动（保留）

### P25 计划演练（等待执行窗口）

P25 宣发清单第 14 项。两轮生产故障演练已排在 11 月 23 日 04:00–04:30（北京时间）。用户已选长期 100 Mbps，等控制台调档和读回。监控预算与通知联系人待补。[执行记录](playbook/phase-25/02-execution-log.md#2026-11-21-演练排期和长期带宽决定)

### P26 小问题维修（2026-11-21）

- [x] 42 项复核、42 项本地实现，逐项回填维修记录。
- [x] R03 依赖安全升级并完成本地验收，Lint、类型检查和生产构建均通过。
- [x] 065–069 隔离 PostgreSQL 验收，含并发和事务回滚。
- [x] 隔离 Edge 核心交互、ETH 自付本地链、开包模拟及本地校验。
- [x] 收尾离线专项 18 项通过，新增关闭 7 项，累计关闭 25 项。
- [x] 收尾隔离链、数据库和浏览器专项，新增关闭 R02、R04、R09、R13、R19、R25–R27、R31–R33、R35。
- [x] 复跑全量本地校验，退出 1，失败项为两处既有目录超限。H7 本地快照、构建和 Forge 152 项通过。[全量日志](reviews/evidence/p26-closeout/verify-20261122.log)
- [ ] 集中补验真实钱包扩展 R07，以及手机首次播放与后台、双指缩放和平移 R05、R10、R28、R30。
- [x] H7 生产库只读回读通过。生产 schema 核对发现 065–069 待应用，推送条件尚未满足。[生产核对](playbook/phase-26/02-verification.md#2026-11-22-生产只读核对)
- [x] 065–069 正式迁移与逐条读回通过，迁移后 H7 回读通过。[生产发布记录](playbook/phase-26/02-verification.md#2026-11-22-生产发布)
- [x] 推送 `316b260` 到 `main` 并核对官网生产部署、健康接口和浏览器。[生产发布记录](playbook/phase-26/02-verification.md#2026-11-22-生产发布)
- [P26 维修清单](playbook/phase-26/01-review-backlog.md) · [验收记录](playbook/phase-26/02-verification.md) · [收尾计划](playbook/phase-26/03-closeout-plan.md)。

## 待交付（保留，不占当前 Now）

### P23-C 原子发行第一闭环（2026-11-14，本地合约完成）

- [x] 保留现有NFT/订单账本的原子发行入口，编号校验、权限及整笔回滚；13项专项、Forge152/152、独立审查完成。
- [x] 完整verify退出1仅为既有两处目录超限，其他检查及构建通过；已停止，无旁支维修。
- [ ] 用户继续后接后台流程；部署/授权/生产切换与Semi验收未执行，不算发行流程已上线。
- 方案与证据：`playbook/phase-23/06-atomic-score-issuance.md`、`reviews/evidence/p23-atomic/verify.log`；当前工作区，无新工作区，无提交。

### P24 第二阶段：OP 唱片连续推进（2026-11-14，本地完成，待交付确认）

- [x] 用户授权记录并开始；保留 cron-job.org 每分钟调度；P24 既有 20 项测试通过。
- [x] 在一次调用内按预算、租约与最新状态连续推进；P24 37/37、P14-J恢复4组通过，独立审查日志问题已修。
- [x] 完整检查：仅两处已接受历史目录超限失败；类型/Lint/业务Gate/构建/Forge139通过。本地改动未提交、未上线。
- [ ] 用户审阅后决定提交/发布及真实小批验收；尚无生产耗时结论。
- 设计及范围：`playbook/phase-24/03-continuous-score.md`。

## 待人工验收（保留既有记录）

### P23 / P24 / P25 夜间发布与晨间统一验收（2026-11-14）

- [x] P23-A：恢复字体、重排作品页与凭证、完善播放/制作状态与访客入口；40项页面门禁及中英桌面/手机代表截图齐。
- [x] P23-D：每链一卡、对比度/字号/球色联系、同DOM手机抽屉；20项专项、既有4套lens门禁、5项触摸回归通过。
- [x] P23-B：600张全上传与双网关同哈希；生产旧100→新600经事务试跑后一次提交，独立读回集合与顺序一致，无回滚。
- [x] P23-C：完成证据排查，定位Alchemy空图与Semi补全障碍；**未恢复旧Semi显示**，未改永久metadata或外部仓库。报告 `reviews/2026-11-14-p23-semi-cover-investigation.md`。
- [x] P23最终审查：取消旧收藏意图并保留已发hash；播放/归位转屏连续，新增10项真实源码红绿回归通过。
- [x] P24：批量队列/全钱包串行安全/限流/排队反馈/告警已整合，20项专项通过；保留每分钟一次任务。
- [x] P25：可信IP、精确同源媒体改写、凭据隔离、香港模板/脚本/运维手册准备完成，12项专项、真实Next/nginx合同通过；**加速尚未启用**。
- [x] 主代理完整整合验证：类型/Lint/生产快照/686词条/build/Forge139通过；仅两处既有目录超限，按已接受基线放行。
- [x] 主代理已推送main（发布记录22d8a29）、Vercel Ready、官网桌面/手机打开与Score/Echo实际播放通过；原定时器发布后自然心跳核实。晨间验收表 `reviews/2026-11-14-night-morning-report.md`。
- [ ] 用户晨间：验作品页/手机抽屉与双指；真实OP/ETH收藏、资产包和小批并发；登录Semi核对旧封面。
- [ ] 用户白天：cron-job.org现有任务开启失败通知，核对P22独立调度与后台额度。P25 最新进度见上方交接。故障及带宽演练已批准，待正式节点上线后安排。

执行与边界：`playbook/phase-23/05-night-report.md`、`playbook/phase-24/02-execution-log.md`、`playbook/phase-25/02-execution-log.md`、`ops/hk-edge/README.md`。当前状态与下一步以 STATUS 顶部为准。

## ✅ 最近完成：P22 Score 资产包（2026-10-30 已上线并对所有用户开放；用户已验收 ETH #1 与 OP #5）

- 方案 `playbook/phase-22/00-overview.md`；执行与证据 `06-execution-log.md`、`07-mainnet-runbook.md`；安全自查 `reviews/2026-10-30-p22-contract-security-review.md`。
- [x] 三个合约已部署并读回核对：以太坊主网与 OP 主网，地址相同（opener `0xa61f…0941`、sounds `0x20dD…D056`、tracks `0x8Ffb…D7f2`）；70 个素材已登记；素材 metadata 已上传 Arweave。
- [x] 生产库 migration 063 已执行（先在事务里试跑并回滚验证，再正式执行）；Vercel 生产环境变量已配；`main` 已部署（5eb62cc）；cron 逻辑嵌入 `process-mint-queue` 空闲分支，另有独立入口 `/api/cron/process-score-pack`。
- [x] 内测开关 `P22_ALLOWED_USER_IDS` 已改为 `*`（全员开放）；要收回就改回具体用户 id 并重新部署。
- [x] 用户验收：钱包 `0x991b…1c63` 开通了 ETH Token #1（tx `0x5136c4b0…`，11 音效+背景音乐 #17）与 OP #5（tx `0x7f96e789…`，12 音效+背景音乐 #27），状态接口与数据库订单均已对账为 opened。
- 备忘（非待办）：OP #1（旧音效）开包会被拒绝，属预期；OP 代付每日全局 200 / 每人 3。已接受风险（2026-11-13 用户确认已解决，不再跟踪）。注：Semi 封面纯绿**不在此列**，2026-11-14 用户更正为仍未解决，归入 P23-C

## ✅ 最近完成：P14-J Echo 流水线恢复 + 已铸唱片补发 #36（2026-10-28 完成上线并全部铸完，分支 feat/p14-j；2026-11-13 用户确认目验完成，已关闭）

- 方案 `playbook/phase-14/97-j-echo-pipeline-recovery.md`；J-A、J-B 均按用户“全部按建议”落地。
- [x] J-A0 只读核实：生产 `WALLET_RECIPE_MODE=observe`；运营钱包 OP 余额 0.0101 ETH、Turbo 约 0.54 credit 够用；5 笔失败订单 events 在三家网关 5/5×3/3 一致
- [x] J-A1 网关校验改三选二（arweave.net / ardrive.net / arweave.tokyo）+ OP 队列“已上传未可读”不计次等待（退避、最长约 2 小时，按当前不可读资源自己的上传时间计）+ 4 组离线测试 + 对 5 笔失败订单只读联调 5/5 通过；一轮 Codex 只读审查的 3 项阻塞已修（f633838 + 返工）；本地提交，未推送
- [x] J-A2 上线修复（2026-10-28 用户“go”：verify.sh 与基线一致 → 推 main 8ed9fee → Vercel Ready → 站点/新接口/cron 正常）
- [x] J-A3 补投失败订单：19bd7235（0x991b）→ OP Score #5 成功（链上持有人与 tokenURI 已核）；5b0064f2、511ed2ca、167d6699 已补投、流水线处理中；f345bc2c 保持 failed
- [x] J-A4 Vercel 生产 WALLET_RECIPE_MODE=live（vercel env update 读回确认 → redeploy 到 pond-ripple.xyz）：0xBEEC 自 9/21 的 pending 开始处理，Score #5 被自动发现登记
- [x] J-B 放行 0x19da、0xFD86（无 migration，CAS 单条 UPDATE）。收尾时点（2026-10-28）：Echo #2 0xFD86、#3 0x19da、#4 0xBEEC、#5 0x991b 均已 success（#1 为原有 0x456b）；补投 Score：#5 0x991b、#6 0x19da 成功，0xBEEC 第二张在最后的元数据步骤
- [x] **后续核验 ①**（2026-10-28 09:11 完成）：167d6699（0x414c）success → OP Score #8；0x414c Echo #6。补投订单全部成功：Score #5 0x991b、#6 0x19da、#7 0xBEEC、#8 0x414c。链上核对：Pond Echoes totalSupply=6（#1–#6），0xFD86/0x19da/0x991b/0x414c 的 tokenIdByOrigin 与持有人均为本人
- [x] **后续核验 ②（用户）**（2026-11-13 用户确认已解决，不再跟踪）：在正式站登录 0x991b / 0xBEEC / 0x19da / 0xFD86 任一，看首页 #36 渐显与 /me 的 Echo；`/echo/<id>` 可播放

## ✅ 最近完成：P14-I 首页 #36 = 当前登录钱包自己的 Pond Echo（2026-10-21 开工，分支 feat/p14-i；已上线，2026-11-13 复核由用户确认完成，已关闭）

- 方案 `playbook/phase-14/95-i-personal-echo.md`；启动提示词 `playbook/phase-14/96-i-launch-prompt.md`。
- [x] Step 0 提交文档基线（95/96 与台账登记，6933898）
- [x] I0 只读基线（verify.sh 基线仅目录超限两项既有失败；测试网 3 枚 Echo 与期望一致）
- [x] I1 私有接口 `/api/me/pond-echo/home` + 队列读取抽共享函数
- [x] I2 首页 `usePersonalEcho()` 替换公共 featured 请求（I6 目验通过）
- [x] I3 追加/移除 #36 不重建 35 球 + 渐显渐隐（gpt-6-astra；入场 1.5s / 退场 1.35s；I6 目验通过；出生点 I6 后改为空位中随机）
- [x] I4 空投未到账 pending 轮询（30s / 上限 20 分钟 / 聚焦复查；fake timer 单测通过，不写库）
- [x] I5 下线 `/api/echo/featured`、清理脚本与文案、同步文档（两轮只读审查发现的 4 个缺陷已修；verify.sh 仅既有目录超限两项）
- [x] I6 用户目验六种状态（2026-10-28 用户：全部通过；唯一问题“#36 总在右下角浮现”已改为空位中随机，待用户复看一眼）
- [x] 全量 Codex 审查（2026-10-28，`reviews/2026-10-28-p14-i-codex-review.md`）应修项：出生点无空位回退（e9958f9）、冷却期唤醒补查与接口分支/身份隔离测试（4f6ffe3）、台账收尾；凭证隔离与黑名单问题记 Later
- [x] 推送 / 部署（2026-10-28 用户“确认推送”：verify.sh 与基线一致后 `feat/p14-i` 快进推到 main 8de3de5，Vercel 约 3 分钟上线；复核①②通过：无头匿名首页 35 球、0 个 echo 请求、无 456b / Pond Echo 文字，新接口 401 + private,no-store，旧 featured 404 且 CDN MISS）
- [x] 部署后复核③（2026-11-13 用户确认已解决，不再跟踪）：用户在正式站登录有 Echo 的钱包，看 #36 渐显与接口耗时。原清单：部署后复核清单：①正式域名无痕首页不再出现 456b—7708、无 pond-echo 请求；②旧 `/api/echo/featured` 的 CDN 残留（原缓存 1 天 + stale 7 天）——确认返回 404 或已不可取，残留只可能是旧 ECHO #1；③登录有 Echo 的钱包看接口耗时

## ✅ 最近完成：P21 `/lens` 详情页（2026-11-06 收尾，已合入 main，推送 3d72976）

- [x] 方案与执行记录 `playbook/phase-21/00-overview.md`（§9 语义表与决定，§10 验收结果与遗留）。
- [x] 代码层 Step 0–7 全部完成；用户目验通过。Codex 两轮审查的 2 条 P2 与 1 条 P1 已修复（`reviews/2026-10-31-p21-codex-review.md`）。
- [x] 范围：未改合约、数据库、API，未新增依赖；`/tracks` 页面保留，仅站内入口移除。
- [ ] 遗留（不阻塞）：#36 播放门禁；去 `/me` 卸载门禁；“再点详情”退出与登录弹窗优先门禁；首页像素基线；手机遮罩性能与首屏资源逐字节对比；登录用户收藏键真实点击。

## ✅ 最近完成：ETH/OP 留存与领取入口（2026-10-04）

- ETH/OP留存70/70全部确认；ETH领取配置与真实证明已正式发布，源码5dd2003，生产HTTP与受控对账检查通过。真实登录钱包完整点击未验，SEMI实际环境与延期UI仍是后续事项，不索要当前UI验收。

## ✅ 最近完成：P20 池塘气泡与手记（2026-11-13 完结，已合入 main）

- [x] Step 0–6 + `/test5` 调参页；#36 默认态定稿（0.85 / 0.75）；气泡改造六步（多组并发、横向位移、观感、手记层迁移、存储隔离/精简/空闲跳过）；用户目验后采用定稿默认值，`pondBubbles` 默认开（D6 已决）
- [x] 实机目验（手机触摸手记、`/` 自然冒泡与手记、减弱动效、手记框性能 N5、Gate B 生产外壳逐路由）（2026-11-13 用户确认已解决，不再跟踪）
- [ ] 决定是否删除开发假 #36（`?fakeEcho=1`，仅开发环境）
- [ ] 查 `/test4` 水塘不显示（独立挂载，场景就绪卡 false；P20 未依赖它）
- [ ] `/lens` 光圈亮度固定：11-13 三次尝试均被用户否决并撤销（db2a3f3），如要再做须先定方案与目标亮度，且先目验再 push
- [x] `src/lib/music-catalog/data/readable/artist-notes.zh.md`（11-13 随 1b3ef9b 提交）保留：它是 `artist-notes.json` 的中文只读导出，代码无引用，不影响网站（2026-11-13 用户确认已解决，不再跟踪）

## ✅ 最近完成：P19 中英双语（2026-10-14 完成；2026-10-28 审查修复已合入 main，P19 收尾）

- Step 0–6、8 完成；D2（艺术家内容含手记英文）、D5（海报/OG 图）已按用户指示补做；仅 API 改错误码延后。详见 `playbook/phase-19/02-acceptance.md`。
- [x] 用户验收：CN/EN 效果（2026-10-14 “看了还不错”）
- [x] 英文措辞（585 条）不再审；艺术家手记英文已是艺术家认可版本（2026-10-28 确认）（2026-11-13 用户确认已解决，不再跟踪）
- [x] D2、D5 已定并完成；spike 分支已删
- [x] 已合入 main（2026-11-13 核实：审查基准 e7e9df9 与三批修复提交均在 main，P19 分支已删）

## ✅ 最近完成：P15-J 首页无感加载（2026-10-13，已合入 main，待用户目验）

- Step 0–6 已合入 main（分支名与旧提交信息仍为 p19，不改写历史）；结果与测量表见 docs/JOURNAL.md。
- [ ] 用户目验：首帧底色无色差、淡入顺序、慢网涟漪观感、减弱动效

## ✅ 最近完成：四线整合与真实部署（2026-10-03）

- P15-X、P14-H共享接线已合入发布树；日食焦点反馈循环已修复，真实runtime联合回归通过。
- 35首手记、曲目页、SEMI导出同一注册表；当前revision见晨间包，70项新双链部署资料ready。
- 生产迁移059–062、两份合集JSON和两链新合约均已真实完成并核验；OP/ETH均35/35留存完成，两个入口均已发布；费用和真实验收边界见晨间包。
- 当前网站部署dpl_EjJNTBsSq2XBz1doAzxyb8RPEc3Y Ready，正式域名与受控对账检查通过；3115仍为此前本地产物，不代表最新发行配置。
- 原用户脏工作区77条status与K0备份一致，暂存区空；现有P16/旧OP/Score/Echo行为保留。

## ✅ 最近完成：Phase 16 Ethereum Mainnet（2026-10-02）

- **Phase 16：主网上线收口通过**（证据：`reviews/2026-10-02-p16-mainnet-closeout-review.md`）
  - [x] Phase 11 最终体验修正、收口并合入 `main@f24f5bd`
  - [x] 优化 P16 为 Sepolia 最小成熟闭环，冻结 M0–M6 唯一顺序
  - [x] 完成 M0 定向审查、选择性迁移清单与架构边界同步
  - [x] 完成 M1–M5 本地代码、静态 Gate、P16 专项验证与 Forge 70/70
  - [x] 执行 `058`，按 chain + contract 隔离 Token ID；Sepolia 从 `#12` 续接，主网新集合可从 `#1` 开始
  - [x] 将当前 P16 分支合入 `main`
  - [x] 部署 Ethereum Mainnet ScoreNFT，注册主网计数器并配置生产环境
  - [x] 将正式前端 Ethereum 网络切到 Mainnet 并开放钱包登录与自付铸造
  - [x] 完成第一枚主网 mint 与链、库、metadata、公开页面播放核验；私密 `/me` 目验边界见开放项

## ⏳ Later / 开放项

- **`/score` 未铸造也可播放（2026-10-28 用户提及，意图未澄清，自 P14-J 移来）**：若为需求再单独立项；不阻塞。

- **P22 收尾遗留（2026-10-31 用户决定暂缓）**：①给 pauser `0x2E37…65eD` 转少量 ETH（以太坊约 0.003、OP 约 0.0003），否则应急暂停发不出交易；并把桌面 `p22-mainnet-keys.json` 移到 `C:/Users/Hui/.ripples-secrets/` 离线备份；②在 Semi 钱包确认 OP #5 / ETH #1 展示正常（P22-F 回归项，未验）；③实测一次 OP 铸造时勾选“同时开通资产包”的自动开包（意图→cron，唯一没真实验证的路径）；④Alchemy 旧 App（泄露过 key 的那个）确认新 App 有流量后删除；Vercel 里 Preview/Development 的旧 `ALCHEMY_RPC_URL` 条目是遗留；⑤清理本地：`E:/p22-audit-src`、桌面 `alchemy-server.txt`、`p22-mainnet-keys.json` 里的 deployer。已知并接受：ETH 订单收口未等确认数；status 请求失败时前端沿用旧状态。

- **新 Score 封面设计（2026-10-30 用户提出；2026-11-14 已并入 P23-B，图已生成，见 Now）**：日食版音乐圆圈，每张图的差异在圆圈周边的白色波浪（线条+色块，要更丰富）。现有封面是 `scripts/arweave/generate-covers.ts` 的 100 张 SVG 池（Semi 钱包封面显示纯绿，**仍未解决**，见 P23-C）；封面不在合约里，换封面不改合约，但已铸 Score 不能改，改封面池要写生产库（用户 Gate）；生成器另有左边缘起笔折角的小瑕疵。P22 素材图暂用旧版波浪封面（去编号、PNG），见 `playbook/phase-22/06-execution-log.md`。

- **OP 铸造队列吞吐（2026-10-28，P14-J 期间实测，待用户决定是否立项）**：process-score-queue 由 cron-job.org 每分钟触发、每次只推进一个订单的一步，且严格按创建时间一次只处理最老的一单；全局运营钱包锁还与 Echo 铸造互抢（日志可见 operator_busy）。实测单张 Score 约 20 分钟（理论最快约 6 分钟），20 人同时铸造最后一人约等 2–7 小时。改进方向：①每次触发连推多步（单步仅约 15 秒、额度 30 秒）；②不发链上交易的步骤（上传、打包、快照）不占钱包锁、可并行；③界面显示“前面还有 N 位”。现网铸造量极低（两个月 4 人），暂不紧迫。

- **测试登录凭证隔离（2026-10-28，P14-I 全量审查）**：本地按 SEMI 格式签的测试凭证与生产共用 issuer/audience，若本地签名密钥与生产相同则在正式站同样有效。改为独立测试密钥 + 生产拒收的 audience、有效期 ≤45 分钟、只存内存；需要提前作废时写对应环境 `jwt_blacklist` 并读回核验。
- **JWT 黑名单查询出错时放行（基线问题，2026-10-28 审查发现）**：`src/lib/auth/jwt.ts` 只看 data 不看 error，数据库异常时已撤销凭证可能通过；撤销写入也未检查错误。改为查询失败即拒绝、写入后读回。动认证主链路，单独处理。
- **本地只读验收模式拦截个人 Echo 接口（2026-10-28）**：`LOCAL_REVIEW_ONLY=1` 时 `/api/me/pond-echo/home` 被 middleware 拦截，登录后看不到 #36；不能简单放行（Privy 鉴权可能补写用户记录），需设计受限的只读验收路径。

- **Privy SDK 补版本（2026-10-28 用户定：不换服务商，单独开小阶段）**：①后端 `@privy-io/server-auth`（在用 1.32.5）已被官方标记废弃，迁到 `@privy-io/node`（npm 2026-10-26 仍在发版）——优先，废弃包不再有安全修复；②前端 `@privy-io/react-auth` 3.20.0 → 最新（2026-10-21 为 3.51.0），回归登录 / 外部钱包 / 自付铸造。动认证主链路，不混进其他阶段；涉及 STACK 登记需用户批准。不换服务商的理由：邮箱用户的 Score/Echo 在 Privy 托管内嵌钱包上，换商要迁私钥。

- **P19 英文手记回流（已完成，2026-10-21 提交 e7e9df9）**：35 首手记英文已改为艺术家确认版。注意 `catalog.v1.json` 的 revision 含手记文字且被铸造订单校验，不能改，英文手记另存是对的（N6 已查清，见 JOURNAL）。
- **P19 Step 7 剩余：API 改错误码**：服务器接口目前返回中文原文，应改为错误码由前端按语言展示；英文模式已在展示层拦截，暂不阻塞。
- **P19 N7 Privy 弹窗语言**：类型里有 `intl.textLocalization`，未接入、未实测，需实测能否随 CN/EN 切换。
- **`scripts/ui/tracks-experience.test.ts` 重写**：P19 之前就已过期（断言的 `data-track-position` 早已不存在，`/tracks` 舞台 HTML 是客户端加载，静态渲染读不到）；需用 packages 之外的方式（如浏览器实测脚本）补，不装新依赖。
- **`verify.sh` 已接受基线（2026-11-13 用户：不用管）**：`src/lib/self-mint`（9）、`src/types`（10）超 8 文件；线上 snapshot Gate 因网络失败。只有这两项失败 = 视为通过，不阻塞任何阶段；出现其他失败才停。
- **首页 Fast 4G 水面就绪 46–49 秒原因未查**：P15-J 记录为 26–28 秒；怀疑采样器每帧算样式、每 2 秒截图、可见后持续渲染，未验证，与 P19 无关。
- **P16 两项非阻塞标签已本地修正**：作品凭证来源统一显示“链上合约”；新订单永久 metadata 将建单日标为 `Prepared At`，已冻结 Token #1 保留原文。详见收口 Review 的 P2-1/P2-2。
- **P16 私密档案补证（非阻塞）**：正式数据与 `/me` 查询逻辑已核对；原钱包本人确认待铸造项消失、Token #1 出现在“我的唱片”。本次未使用用户登录会话。
- **P16 扩展钱包矩阵（非主网编号阻塞项）**：补 imToken / WalletConnect 真实 mint 与 Phantom/OKX 入口 smoke。
- **P11-J 扩展 review（非阻塞）**：20+ 压力循环、全能力组合矩阵、重复 offline/context-loss/no-WebGL、J5 全视口动态对比度与证据美化。P16 M0 只完成会触碰接口的定向 review。
- **P11-I/J 人工验收与交付决定**：真实账号/日食目验、真实档案行恢复；决定 ARCHITECTURE D-5、合并、部署与 Edge profile/worktree 清理。
- **P15-I5 发布与复测封存**：P15-I0–I4 已完成；本轨结束后另行处理，当前不推送或部署。
- **P14 live 观察与私密目验**：保持两项每分钟 cron，完成首枚 Pond Echo 上线后的 24h/7d 只读观察；原钱包本人补 `/me#pond-echoes` 私密档案目验。
- **Phase 11 外部动态证据补档**（不阻塞，2026-09-05 历史条件）：代码与自动 Gate 已完成；当时因 `arweave.net` 与 `ario.permagate.io` 瞬时同时失败，未补 Mainnet Token #1 ready Score 的 cold-start reduced-motion 与日食黑盘复拍。该历史状态不代表当前三候选 resolver；Artist 正式文案以后替换，第二枚 Mainnet Token Gate 已 deferred，Sepolia #24 仅作隔离历史 fixture。

## 📚 历史状态（非 Now）

- **Phase 14 主网 live ✅**（2026-09-11）：cutoff 后真实 Score #3 自动触发 ECHO #1；链、数据库、metadata、永久资源和双视口 36/36 长播均通过，当前只剩观察窗口与私密登录目验。

- **Phase 8 首页迁移 ✅**（2026-08-26）：R3 与 L 线“活而不乱”最终目验通过；当前 `/test3` 已替代默认首页，生产路由隐藏调参/诊断工具，`/v1` 保留旧 SVG 版本。完整 `verify.sh` 与三路由烟测全绿。

- **Phase 12 已完结 ✅**（2026-09-01）：OP Mainnet 上线、七天软启动与最终只读健康复核均完成；health、cron、双队列、余额和额度转为日常运维观察。

- **近期完成**：工作树堆积已在 `codex/worktree-cleanup` 干净分支收束；`references/` 全部本地化，Phase 13 半成品 PRD 与 P9 过程证据归档；P10 Track F 索引补齐；P12 最终 Review 和 P11-0 文档落盘。

- **（历史·2026-07-05 冻结）Phase 8-L**：Wave 0+1 已合并入 main（35 个新 flag 默认 false）。两条待办线由用户定先后：
  - ① **Wave 2 收口**：splashIntro + /test 集中验收 + S8/F9 默认值拍板 + 真机压测
  - ② **P8-G /test1 GL 渲染层 spike**（2026-06-12 立项，**进行中**）：**G1-G5 ✅**（克隆+关透视+GL 基调骨架 / G4 GL 球 instanced+DOM 命中层+TunePanel `744b64d` / G5 程序化水面+视觉控制台 `eb5e11d`）；**G6-1 已实现**（水位 store+滚轮缓动+wheelMode 互斥+球淡出覆盖+水位指示，工作树）。**2026-06-14 方向再拍板 + 重组 G/H/I 三线**（水面改"动态扭曲"对标 jquery.ripples + 水位全局变量 + 鼠标交互；G 地基✅ / H 水面子系统 / I 去SVG+全新组件，G7 拍板取消、收口并入 I）。**H1–H6 ✅ = H 线全完**（RTT spike `a8b8adb` / 扭曲整合真场景 `7bd678c` / 水位深度遮罩 `1210c4c` / 涟漪交互全集 `191d34a` / 对象运动模型 `2065e25`+`9892be1` / H6 总验收[参数板布局+运动参数+reduced-motion+色斑修复 Nearest→Linear] `baddee8`+`a170029`）。规格 v1 主体全达；deferred 4 项（pinch/性能降级参数→移动端、默认水位滑块→按需、每实例 min/max+种子→I 线）。**I 线**：I1 ✅（去 SVG/卸 Archipelago+停 sim+GlNav `7469ae4`）+ I2 ✅（GL 日蚀 `add5a2f`）+ I3 ⏸ 暂缓（新组件待用户定）。**方向已定：GL 替换 SVG 首页**→ 新立 **J 线（生产化迁移）`playbook/phase-8/85-j-migration.md`**：**J1 ✅**（WebGL 兜底 `4abc882`+`967b66a`：不白屏 + Canvas 只挂一次防泄漏）/ **J2 ✅ 代码完成**（resize 对齐 `723419a` 桌面已验 / 触控 pinch+拖点 `911b702` 待真机验）/ **J3 ✅ 机制就位**（自动降配 `eb59ab3`+`58dce2e`：低 FPS 降 DPR/滞回，桌面确认 fire；真效果验真机）/ **J4 ✅**（加载提示+重试+预热 `efe1dd2`）。**J 线本期 J1–J4 全完 ✅ = GL 沙盒生产级靠谱**。deferred 已铸造记号/生产化/定稿/正式替换+删 SVG。**J 线本期已 push**。**K 线（水塘视觉/手感深化）— K1–K12 全部实现 ✅**（2026-06-18，`playbook/phase-8/90-k-visual-deepening.md`；均在 /test1 沙盒、ScenePanel 开关门控、默认关=现状、红线全守、verify=tsc+eslint）：K1 涟漪正圆（按屏比建格+9点拉普拉斯）/K2 划水路径插值/K3 深度三层模型（修 R4 水下球可见）/K4 浮出球投影（远光源软影，4 模式）/K5 月光焦散/K6 水面缩放（镜像平铺无真空）/K7 /test2 参考页/K8 漂浮微光/K9 睡莲/K10 可见塘底「亮底」（5 套花纹 暗矿/亮沙/虹彩/莲花/星河）/K11 月光倒影/K12 水位标尺柱（礁石/水晶，一点透视）。修复：播放暗斑（逐球遮罩原地淡出）+ 月光均匀眷顾水上水下。新组件 `pond-gl/decor/` + 花纹库 `pond-gl/shaders/pond-floor-shaders.ts`，参数进 RippleSpikePanel、开关进 ScenePanel。~~下一步 = 用户逐开关浏览器验收/调美拍板 → 定稿挑选入生产（J 线迁移上首页）~~ **2026-07-05 用户拍板：K 线验收 / J 线迁移 deferred / Wave 2 等收尾项冻结，收尾方案之后重新设计**。待真机验（同冻结）：J2 触控 + J3 降配真效果。旧版见 `70-g-gl-water.md` / `74-h-water-surface.md` / `80-i-desvg-components.md` / `85-j-migration.md` + `90-k-visual-deepening.md`。**当前 Now = P8-L 线（水塘生命感深化，沙盒 /test3）**：需求打磨定稿 2026-07-05，10 模块 spec 见 `playbook/phase-8/95-l-life-sense.md`（L0 基建 → L2 运动线[滚轮去同步·两参数/视差去同步/流场游移/偶发颤动] → L4 wake 扰球 → L5 呈现线[透明度隐现/光晕呼吸] → L3 形态线[能量球边缘/扰动激励/果冻感]；10 flag 默认 false + 参数进**新建 `life/LifePanel`**[非 RippleSpikePanel，原稿口径已修正]「生命感」5 组滑块）。**2026-07-05 L 线全部实现 ✅**（L0a 脚手架 + L0b 管道重构[per-node 深度/投影通道 + 拆 `spheres/sphere-frame.ts`] + L2/L3/L4/L5 十模块；新增 `life/`[life-core/life-tuning/LifePanel/flow-field/wake-field] 5 文件；10 flag 默认 false=像素级现状；逐文件 tsc+eslint 全绿、各文件≤220、`life/`5+`spheres/`8 文件硬线内；因账号 session rate-limit subagent 跑不动 → L0b 起主会话直接实现）。**下一步 = 用户逐开关浏览器验收 ⏸**（拖球命中对称专项 + 播放/hover 恒亮 + reduced-motion 静止 + 和谐压测）→ 拍板各幅度上限（L3-3 果冻感不过可弃）

---

## ⏭ Phase 7 启动序列（2026-05-13 重定，已完结归档）

Phase 7 playbook（已完结归档）：`playbook/phase-7/overview.md` + 3 个 track 子文档（覆盖重写，三方 review 整合）

### Track A — 修严重 BUG（10-11 天 / 14 有效 step）
- [x] A1 chain 配置抽单一来源（🔥 MEGA P0，Track A 起点）
- [x] A2 AirdropNFT v2 加 `_uriSet` + 重新部署 OP Sepolia `0xC5923BEc...EF65`（2026-05-15）
- [x] A3+A12 score queue 状态机修复包（2026-05-16 commit `a48f4de`：双 mint 防御 mint/uri_attempted_at 窗口 + lease 25min 根因 status CAS 删除 + A8 Resend manual_review 邮件接入）
- [x] A8 Resend manual_review 告警（顺手并入 A3+A12，commit `a48f4de`）
- [x] A4 MAINNET-RUNBOOK grantRole 验收命令（§3.3.2 五项 cast call hasRole 验收块）
- [ ] A5 换 Turbo wallet（恢复 generate-eth-wallet.ts + 新 EOA + 充值）
- [x] A6 **15 曲** arweave_url 上链（2026-05-16；艺术家给 10 首新曲 No.6-15 + 原 5 首 = 15）
  - A6.0 资产盘点（tracks 表只有 5 行，B+C 靠前端循环 → 改为 INSERT）
  - A6.1 tracks INSERT week 6-15（migration 033）+ sphere-config 5→15 + SphereNode badge 双位数
  - A6.2 10 首 mp3 上 Arweave + arweave_url 回写（week 6-15 全部 OK）
- [x] A9 vercel-env-sync 脚本（scripts/vercel-env-sync.ts + npm run env-sync）
- [x] A10 /score 链上灾备 UI 降级壳（FallbackShell + 顺手修返回链接 /→/me）
- [x] A13 useEventsPlayback 首播 decode 时序（decodeReady + triggerDecode 拆分）
- [x] A14 ScoreCard 提交时间 + auto-polling 2min（useScoreNftPolling hook）
- [x] A15 useMintScore 失败回滚（60s 轮询确认入队，超时 → error 态 + 重试按钮）
- [x] A16 operator-lock TTL 30s→120s + Lua heartbeat + 生产 fail-closed
- [x] A17 mint_events upsert 补 error 检查 + throw
- [audit] A11 ✅ 已修 commit `0d75a93`（仅 curl audit）
- [audit] A18 ✅ 已修 commit `0d75a93`（仅 grep audit）
- [挂 P10] A7 operator wallet 主网 ETH 充值
- [挂 P10] A5 换 Turbo wallet（测试网暂挂；主网前硬门槛）
- [挂 P10] A16 heartbeat 接入长 cron step（当前 TTL 120s + Lua 能力已实现）
- [挂 P10 / 运营] A6 剩余 88 曲（艺术家长期补曲，不阻塞 P7）

### Track B — Semi 社区钱包前端接入（2-3 天 / 5 step，PoC-only）
- [x] B1 SEMI_API_URL env 同步（local + .env.example commit `65516d0`；Vercel 三环境 2026-05-15 已添加）
- [x] B2 SemiLogin 组件 + LoginModal 两 tab（2026-05-15）
- [x] B3 useAuth hook 双源化（Privy / JWT）+ 4 caller 改 openLoginModal + Providers 挂 modal（2026-05-15）
- [x] B4a 端到端技术冒烟（用户 2026-05-15 线下走完 7 步确认）
- [x] B4b 投资人 demo 协调（用户 2026-05-15 确认搞定）
- [x] Track B review 整合（claude 自审 `reviews/2026-05-15-phase-7-track-b-review.md` + codex `reviews/2026-05-15-phase-7-track-b-codex-review.md`；codex 2 条 P2→P1 已落地：useAuth ready 双源 + SEMI-DEMO-SCRIPT 步骤 6 改 DevTools/Etherscan 校验）

### Track C — 全站提速（约 3-4 天 / 7 step）
- [x] C1 Lighthouse baseline（修前 baseline 已产出：`reviews/2026-05-14-phase-7-perf-baseline.md`）
- [x] C2 四个体感目标 + ROI 准则（2026-05-15 已吸收进 playbook，不再单独阻塞）
- [x] C3 /api/me/scores 拆 split（A14/A15 前置；`light=1` 首屏不拉 events_data，DraftCard 播放按需拉 events）
- [x] C5 首页慢网占位 + spinner + 重试（LoadingState + RetryButton；命中 / 0.8s 反馈）
- [x] C6 字体加载温和优化（5 个 next/font 显式 display swap + preload；不做激进字体裁剪）
- [x] C7 路由 transition + loading.tsx 骨架（/me、/artist、/score/[id]，命中唱片 1s 反馈）
- [x] C8 Lighthouse + 手动体感对比报告 + 重测 buffer（2026-05-15 报告：`reviews/2026-05-15-phase-7-perf-completion.md`；未达标项 downgraded-accepted，后续归 A10/P8/P10）
- [x] C9a `/me` 内容区首屏轻量化（三 fetch 并行；ScoreNftSection + DraftSection 加 error 态；单 section 失败不阻塞其他；本地实测通过）
- [x] C9b `/score/[id]` 详情页首屏轻量化（`getScoreById` 加 React `cache()` dedupe；首屏 SELECT `event_count` 替代 `events_data`；新增公开 endpoint `/api/scores/[id]/events` + ScorePlayer 改挂载时 fetch；本地实测通过）

### Track D — 登录 UI 抄社区钱包 + Semi 默认 + /me 跳社区钱包按钮（1.3 天 / 4 step）
- [x] D1 LoginModal 重设计：移除 tab，默认 Semi，底部邮箱直跳 Privy（2026-05-15）
- [x] D2 SemiLogin 两阶段布局 + PinInput 6 格验证码（2026-05-15）
- [x] D3 /me 顶栏条件按钮（2026-05-15）
- [x] D4 verify.sh 全绿 + 浏览器 7 步实测确认 ✅（commit `5a2211a` 后已补）

### Track 依赖图（2026-05-13 修订）

```
A1 ─────────────► (Track A 内部 A2 / A3+A12 / A4 / A5 / A6 / ...)
A3+A12 ─────────► A14 ─► A15
B1 ─► B2 ─► B3 ─► B4a ─► B4b
                  ↑
                  └─ 临时硬编码 chain，A1 完结后重测 10 分钟
C3 ─────────────► A14 ─► A15（polling 契约）
C1（修前 baseline）─► C2（四个体感目标 + ROI，已完成）─► C3-C7 ─► C8（修后对照）
```

**A1 / B1 / C1 是 3 个 Track 起点，完全独立可并行**。C1 跑两次（修前 baseline + 修后对照报告），不再卡 A3+A12。B4a 接受临时硬编码 chain 做冒烟，A1 完成后重测一次。

---

## ✅ Phase 6 v2 历史归档（已完结，2026-05-08）

Phase 6 v2 playbook：`playbook/phase-6/overview.md`（已完结，仅保留追溯）

### 步骤 0：v2 缩减 doc 改写 ✅ 完成（2026-05-03）

- [x] track-b-ui-redesign.md 重写（13→7 step，删 B2.0-B2.5 流水线，加 B6+B7）
- [x] overview.md 时间线 5-6 周→3-5 天 + 完结标准加 B7 / P7 候选
- [x] STATUS.md 当前阶段 + 进度 + Phase 7 候选清单 + 悬空 TODO
- [x] JOURNAL.md 加 2026-05-03 段（v2 缩减决策 + 艺术家反馈 5 条）
- [x] ARCHITECTURE.md §11 Phase 6/7 描述同步

### 步骤 1：B6 实施 ✅ 完成（2026-05-04）

- [x] migration 027（tracks 加 published）+ migration 028（5 行循环 + 安全 DELETE 加 score_queue_id IS NULL 过滤）
- [x] 用户复制 5 个 mp3 → `public/tracks/No.1.mp3 ~ No.5.mp3`
- [x] Modak 气球字引入 layout.tsx + body className
- [x] SphereNode 删下方 label，加内嵌数字 badge（位置 0.55r,0.55r / 字号 1.26r / fill rgba 白 0.32→hover 0.55）
- [x] sphere-config 加 getGroupTargetCount 抽象（A=5 / B=C=36），SphereCanvas + Archipelago + nav 都用
- [x] mock-tracks 5 行补 published（TS 类型完整性）
- [x] /api/tracks + /api/tracks/[id] SELECT 加 published
- [x] 浏览器验证：5 球 / 36 球 + 数字 badge 稳定显示

### 步骤 2：B2 修 /me /score /artist ✅ 实质收口（2026-05-08）

Bug A/B 由 B8 数据流重设解决（不是单点修补，是整体重设）：
- [x] **Bug A** "录制铸造不更新" → B8 P1 5s 乐观成功 + P2 唱片对齐 DB（commit 63c807a / 38f7f37）
- [x] **Bug B** "录制上传中卡住" → B8 P1 mint_score_enqueue RPC 不再标 expired + P2 草稿入队即消失（commit 397defe / 63c807a）
- [x] **Bug C** 主链路 5/6 双根因修复（wallet purpose 中文 / Vercel env typo）
- [x] **B8 P3** 路由双兼容 + ScorePlayer 前端 inline + 端到端实测 token_id=12（2026-05-08）

剩余在 B7 端到端冒烟时若发现新 bug 再起新 step。

### 步骤 3：B5 前端韧性 ✅ 实质完成（2026-05-08 audit 发现）

- [x] **#7** tracks ISR + degraded header + Archipelago 占位（`app/api/tracks/route.ts:15` + `Archipelago.tsx:133`）
- [x] **#9** localStorage 损坏自愈（`src/lib/draft-store.ts` isValidDraft + try/catch）
- [废弃] **#8** 移动端首帧 — HomeJam 已 dead-code，主页改用 Archipelago，原 step 失效；移动端体验挂 Phase 8 UI 重设计

### 步骤 4：B3 草稿铸造 ✅ 实质完成（2026-05-08 audit + 5/8 实测验证）

- [x] `src/data/jam-source.ts` mintScore 函数已实施
- [x] `src/hooks/useMintScore.ts` hook 已实施
- [x] `src/components/me/DraftCard.tsx` 铸造按钮 + 4 态显示（idle/queued/success/上传中）
- [x] 端到端实测：queue 778a2904 → token_id=12（commit `40cf61d` JOURNAL 5/8 段）

### 步骤 5：Track A 剩余 + D2 + E4 + E5 ✅ 实质完成（2026-05-08 audit）

- [x] **A0** operator 锁（`src/lib/chain/operator-lock.ts`，3 个 cron 入口都包装）
- [x] **A1** ScoreNFT cron durable lease + uri_tx_hash 拆步（migration 024 + steps-set-uri.ts）
- [x] **A3** sync-chain-events cursor 事务性（`sync-chain-events/route.ts:55+`，注释明确"Phase 6 A3"）
- [x] **A4** 草稿保存原子化（migration 025 `save_score_atomic` RPC + score/save/route.ts:101）
- [挂 P10] **A5** /score/[id] 链上灾备 — B8 P3 删 score-fallback.ts noop 残留，灾备方案待 P10 重新设计
- [x] **D2** admin Bearer 鉴权（`/api/airdrop/trigger` `verifyAdminToken`，注释"Phase 6 D2 改"）
- [废弃] **E4** Decoder 多网关 fallback — B8 P3 删 decoder iframe，详情页改前端 inline 播放，E4 设计目标已不存在；OpenSea 端单网关风险接受（主网用 ario.permagate.io）
- [x] **E5** 文档口径对齐（本次 commit）

### 步骤 6：B7 端到端冒烟 ✅ 完成（2026-05-08）

- [x] 19 项 smoke 清单 16/19 通过 + 0 P0 + 0 P1
- [x] 产出 `reviews/2026-05-08-phase-6-completion-smoke-test.md`
- [x] 产出 `reviews/2026-05-08-phase-6-completion-review.md`
- [x] Phase 6 v2 完结，进入 Phase 7 范围重定

### 历史完成（v1 阶段，保留追溯）

#### 历史步骤 0：产品决策冻结 ✅ 完成（2026-04-25）

- [x] **A6** — `/me` 语义 = **"我铸造的"（保持现状）**
- [x] **D1** — 主网**不做空投**（D2 admin header 仍做，D3-D5 挂起）
- [x] **E2** — Semi 登录 ✅ **已落地 P7 Track B+D**（主网 Semi 策略见 Phase 10）

决策详情：`docs/JOURNAL.md` 2026-04-25 收尾段落
findings 状态更新：`reviews/phase-6-findings-tracker.md`（7 项 deferred-justified/downgraded-accepted）

#### 历史步骤 1：Track C 合约重部署 ✅ 完成（2026-04-25）

- [x] C1 ScoreNFT setTokenURI 防覆盖 + 重部署 → ScoreNFT v2 `0x1C47...832F`
- [x] C2 Deploy 脚本参数化 admin/minter + `docs/MAINNET-RUNBOOK.md`
- [x] C3 DeployOrchestrator 去测试 mint + 新建 `TestMintOrchestrator.s.sol`
- [x] C4 TBA 开关删除 + 重部署 Orchestrator → Orchestrator v2 `0x8A6D...C3a8`
- 代码 commit `086167d` + 链上 broadcast 记录 + 归档 `reviews/phase-6-deprecated-contracts.md`
- **待办**：Vercel env 同步 + Redeploy + cron-job.org 5/5 在 v2 下 ≥ 5 分钟全绿（task #7）

#### 历史步骤 2：Pre-tester Gate ✅ 完成（2026-04-26）

- [x] **G0** 运营就绪检查 — /api/ping + /api/health + cron 5/5 + 14 项 env + 真实 smoke
- [x] **A2** material failed 分类重试（`failure_kind: safe_retry / manual_review`，commit `8074d18` + migration 021）
- [x] **B1** NFT localStorage 按 userId 隔离（commit `c749b67`）
- [x] **E1** `/api/health` 暴露 mintQueue { failed / stuck / oldestAgeSeconds }（commit `f0725df`）
- 附加修复：useFavorite 改回乐观 UI（commit `931f45f`，G0 第 5 项暴露的体验问题）
- 附加：memory 拆 feedback/ + project/ 子目录（解 8 文件硬线）

✅ 限定范围 tester 可以放人

---

## ✅ Phase 6 并行 tracks 历史归档

2026-05-08 audit + B7 冒烟 + completion review 后，Phase 6 v2 已完结。Phase 6 的 A/B/C/D/E track 仅作追溯，不再作为当前 Next。

---

## ⏭⏭⏭ 之后（2026-06-04 新定，九段拆分）

- **Phase 7（已完结 ✅，2026-05-16）** — 修严重 BUG + Semi 社区钱包 + 全站提速
- **Phase 8（已完成）** — 水塘视觉重设计（首页从星空改水塘）
- **Phase 9** — 按键动画优化
- **Phase 10** — 分享转发（/score 加 X/微博/复制链接）+ 海报/link 下载 + 债务收口 + 后端 bug 修复（**2026-07-05 收窄**：原「组件升级/小球 36→35/特殊球/5 大球」作废；playbook `playbook/phase-10/00-overview.md`）
- **Phase 11** — 全局 UI 优化（/me / score / artist 重设计 + Claude Design）
- **Phase 12** — OP Mainnet 上线准备与部署
- **Phase 13** — Semi 音乐 NFT 生态合作（待你和社区商量后定）
- **Phase 14（非阻塞观察）** — 首枚 ECHO #1、P14-G 索引恢复、首页第 36 枚访客与 G7 稳定前缀修复已交付；后续 observe/live 窗口及原钱包档案目验作为 review 保留（`playbook/phase-14/80-g-recovery-track36-eclipse.md`）
- **Phase 15 + P15-G（已完结 ✅）** — P14-G 最终交付、全站性能/可靠性、63 个 Blob 高速副本、自动切源、Preview/Production 与线上真实播放回归全部完成（`reviews/2026-09-13-phase-15-final-review.md`、`playbook/phase-15/80-g-mirror-probe.md`）
- **Phase 16 核心主线已完成 ✅** — 原生钱包 + Ethereum Mainnet 自付铸造；扩展钱包与非阻塞修正见开放项。
- **未排期** — 音效系统扩展（原 P15：26→50 与输入键/音效 id 解耦；待以后重新编号）

### Phase 14 最终交付与观察看板（2026-09-13）

- [x] v2 核心规则：首次 Score mint、终身一枚、可转让、不补历史、36 位 recipe、独立 ERC-721。
- [x] 详细 playbook：`P14-0 → A → B → C → E → D → F` 七轨、异常矩阵、测试网/主网双 Gate。
- [x] 本地素材预盘点：`public/the36` 实为 36 个不同 MP3（A–Z + 0–9），不是 35 个。
- [x] P14-0 产品/合约/权限决策表。
- [x] P14-A 36 段时长/hash/Arweave 永久冻结。
- [x] P14-B recipe v1 与 metadata/data schema。
- [x] P14-C 新合约与 durable queue 地基。
- [x] P14-E 视觉、播放器、封面与永久 Decoder。
- [x] P14-D 独立发现器与自动空投；Score 成功路径保持独立。
- [x] P14-F7 主路径：真实 Score #3 触发 ECHO #1；live 状态机、永久性四方对账与 375/1440 完整 36/36 长播通过。
- [x] P14-G0：生产切 `off`、两个 cron 停止、旧观察暂停；三次稳定读回与事故快照完成。
- [x] P14-G1：scoped cursor/CAS、全链恢复工具、瞬时 DB 超时有界重试与 CAS 回读已完成。
- [x] P14-G2：migration 050 测试库并发与生产 read-back、ScoreNFT 全链 0-diff、scoped cursor 初始化完成；修复后 source 21/21 次成功且首末相隔 20 分钟。
- [x] P14-G3：只读核验 `/echo/1` 的 ECHO #1 链上 tokenURI、永久 metadata、36 位 recipe 与 clips，并以独立 featured 输入接入首页；不读取/新增 `tracks.week=36`。
- [x] P14-G4/G5：把已有水中访客与日食原型从 Track/PlayerProvider 假设改接 ECHO #1 + WalletRecipePlayerEngine；保留相对水位路径、有界 FBO 涟漪与纯黑日食，不产生录制/上传。
- [x] P14-G6：Production 35+1/35+0、36 段自然 ended、日食/P9、375px/fallback、30 分钟性能与零副作用 Gate 全绿。
- [x] P14-G5 日食视觉纠正：水底贴图平滑切黑，音乐圆按原方案退场，水波与 P9 保留；本地完整 Gate 已通过并进入 `main` 发布。
- [x] P14-G7 代码修复：discovery 只消费 source 已完成落库与 CAS 的稳定前缀，fresh 小幅 lag 只作 telemetry，真实失败返回非 200。
- [ ] P14-G7/F8 观察与私密目验：合并版发布后核对 mode/cron，并完成剩余 observe/live、24h/7d 与原钱包 `/me#pond-echoes` 目验；按用户决定不阻塞 P15 发布。

> 2026-09-13 合并版终检：Production 为 `observe`，source/P14 cron fresh，scoped source lag 7 blocks，队列 1 success / 2 excluded / 0 active / 0 failed / 0 manual review，alerts 空。后续切 `live` 仍须按 P14 观察 Gate，不得删除队列、回退 cutoff 或重传未知上传。

### Phase 8 Scope（当前任务）

**核心**：首页视觉从星空改水塘，水塘/涟漪/水面/漂浮感。

**不在 P8 范围**（已分流）：
- 小球数量 36→35 → P10
- 5 个背景大球 → P10
- 按键动画 → P9
- 全局 UI 重设计 → P11
- 音效扩展 → 未排期（原 P15 已被全站性能新方案取代）

详细 roadmap：`playbook/roadmap-P8-P16.md`；P8 playbook：`playbook/phase-8/00-overview.md`

延后项清单：`reviews/phase-0-deferred.md` + `reviews/phase-1-deferred.md` + `reviews/2026-04-24-phase-5-s5-smoke-test.md`

**主网前必做**（统一进 Phase 10 起点清单）：
- Deploy 脚本 admin/minter 分离 + save draft 事务化（见 `reviews/2026-04-10-phase-2.5-completion-review.md`）
- **Turbo credits 监控的阈值告警**
- AirdropNFT metadata 补完（Phase 4 Review P1）
- 换 CRON_SECRET（5/8 strict review 调试时在聊天泄露）
- A7 operator wallet 主网 ETH 充值
- A8 Resend 告警真接 cron + 基础设施
- 9 项 strict review P1（详 `reviews/2026-05-13-phase-7-playbook-review.md` 末尾"不在 P7 范围"段）→ 统一挂 Phase 10
- A3 长期方案：idempotency key + simulateContract（替换 P7 短期防重发方案）

---

## 🚧 Blocked

- **Phase 11 ready Score 最后两项动态证据（2026-09-05 历史）** — 当时 `arweave.net` 与 `ario.permagate.io` 瞬时同时失败，cold-start reduced-motion 与日食黑盘未复拍；代码、自动 Gate 与非音频浏览器矩阵已完成。当前 resolver 已采用不同的三候选顺序，此历史项不再描述当前网关状态。
- **Phase 4A S3** — 前端登录按钮 + useAuth 兼容 + 端到端验证
  - **阻塞原因**：Semi 团队在设计 OAuth 开放登录，现有 API 不确定对外开放
  - **已完成的前置**：S0 JWT 基础设施 ✅ / S1 双验证中间件 ✅ / S2 后端登录端点 ✅
  - **续做时要改的**：`src/lib/semi-client.ts`（适配 OAuth 流程）+ 新建前端登录组件
  - **解除条件**：Semi 团队提供 OAuth 文档或确认现有 API 可用

---

## ✅ Done

- **[P15-H Permanent Core + Verified Edge]** ✅ 完成（2026-09-21）— H0–H8 全部闭合：33 键单一注册表与永久 SoundSet、新 decoder/package v3、四枚历史 Score 的 token-scoped 兼容清单、37 个 Verified Edge 音频对象、三环境各四枚不可变 snapshot、HTML bootstrap 与 Blob→AR 有界竞速均已发布；#2 的真实 `space` 恢复。证据见 `reviews/2026-09-21-phase-15-h-completion-review.md`。

- **[Phase 11 正式发布]** ✅ 完成（2026-09-06）— 发布提交 `2e55d65` 已进入 `main` 并由 Vercel Production 成功部署；`/`、`/artist`、`/me`、`/score/1` 新 UI 与受保护健康检查均完成线上冒烟。外部动态补证与 Artist 正式文案保留为非阻塞开放项。
- **[Phase 9 最终封存]** ✅ 完成（2026-09-05）— 33 键 / 33 唯一音效 / 33 生产动画已通过最终静态审计、浏览器压力 Gate、首页同步、Production 发布与线上复验；P9 遗留项为 0，后续体感反馈转独立热修或新阶段。

- **[Phase 11 代码与自动 Gate]** ✅ 完成（2026-09-02）— A–E 代码、C2/C3 档案七态与局部失败、Artist 草稿页及字段级 stats 容错、ARCH 当前空投语义清理、第二 Token deferred 决策均闭合；C 的竞态/刷新/坏封面/坏缓存已修。最终 verify：production build 34/34、Forge 42/42；Artist 375/768/1024/1440 与 `/me` 未登录矩阵通过，console 0。仅外部 Arweave 恢复后的 ready Score 两项动态证据留在 Blocked。
- **[Phase 7 Track A A2]** ✅ 完成（2026-05-15）— AirdropNFT v2 加 `_uriSet` 防 MINTER 私钥泄露后改 metadata：
  - **合约改动**：`contracts/src/AirdropNFT.sol` 复制 ScoreNFT v2 那 7 行 `_uriSet` mapping + setTokenURI `require(!_uriSet[tokenId])` + 标 `_uriSet[tokenId]=true`
  - **测试**：`contracts/test/AirdropNFT.t.sol` 加 `testSetTokenURIOnlyOnce` — 首次 setTokenURI 成功 → 二次同 tokenId revert `"AirdropNFT: URI already set"` → URI 保持首次值；forge test 7/7（原 6 + 新 1）
  - **链上部署**：OP Sepolia 简化模式（deployer = admin = minter `0x306D3A...1633`），新 v2 `0xC5923BEc5C79a203b0cf4ab7c82567c8E20eEF65`，部署 tx `0xe05fafc3ccd3c9df4301f16fc4fa1d2cdf32d96d89e68bd59b49d1b674c37f06`
  - **原子流程**（严格按 D-A2）：cron-job.org `process-airdrop` Inactive → forge 部署 → Vercel env 三环境同步 → manual redeploy（不带 Build Cache）→ `pond-ripple.xyz` 验证 → 才 commit 归档
  - **归档**：`reviews/phase-6-deprecated-contracts.md` 加 2026-05-15 段（v1 `0xa6Aa896b...e56B` → v2 对照表）；本地 `.env.local` 替换 + 顺手清理一个未文档化的本地谜地址 `0xf8e269818A...`
  - **验证**：forge 7/7 / scripts/verify.sh 全绿（TS / ESLint / 行数 / build 28 路由）/ Vercel build 通过 / pond-ripple.xyz 正常打开
  - **回滚不可行**：v1 因有漏洞**不能回退使用**，即使本次发现新问题正确路径是再部署 v3；AIRDROP_ENABLED 在主网保持 unset 阻断所有 cron
  - **playbook 偏差 flag**：原 D-A2 写"等 /api/health airdrop 字段返新地址"实际不返，改用 Vercel UI + 浏览器源码验证；下次 playbook 修订时去掉这一行或加 health endpoint 字段

- **[Phase 7 Track C C9a + C9b]** ✅ 完成（2026-05-15）— `/me` + `/score/[id]` 首屏内容轻量化：
  - **C9a `/me` 内容区**：`app/me/page.tsx` 三 fetch（score-nfts / nfts / scores）改并行；之前 scores 串在 saveScore loop 后 await，最坏 N×saveScore 叠加
  - **C9a section error 态**：`ScoreNftSection` + `DraftSection` 加 `error?: boolean` prop，单 section 失败显示红条不阻塞其他；EmptyState 错误态下不显示
  - **C9b R1 cache()**：`getScoreById` 加 React `cache()` 包装，metadata + page 同 request 内只跑一次 DB 链路（8 → 4 个 roundtrip）
  - **C9b R2 不拉 events_data**：pending_scores 改 SELECT `event_count`（migration 031 generated column）；删 `ScorePageData.events` 字段，首屏 HTML 不再阻塞大 JSON
  - **C9b R3 公开 events endpoint**：新建 `src/data/score-events-source.ts`（双兼容路由）+ `app/api/scores/[id]/events/route.ts`（公开 GET，middleware 已注释 `/api/scores/*` 公开只读）；`ScorePlayer.tsx` 改为挂载时 fetch events，三态 loading（按钮 disabled）/ error（红条）/ ready
  - **验证**：TS 0 errors / ESLint 通过 / build 28 路由（新增 `/api/scores/[id]/events`）/ 用户本地浏览器实测 `/me` + `/score/[id]` 首屏体感 + ScorePlayer 三态 + 双兼容路由（tokenId 数字 / queue.id UUID）全过
  - Track C 全套（C1-C9）收口

- **[Phase 6 B8 /me 数据流重设]** ✅ 完成（2026-05-07 → 2026-05-08，3 个阶段 + 实测 + agent review 13 finding）：
  - **Phase 1**（commit `397defe` + `63c807a`）：5s 乐观成功 + 草稿入队即消失 + mint_score_enqueue RPC 不再标 pending_score expired
  - **Phase 2**（commit `38f7f37`）：草稿可播放（▶ 按钮 + useEventsPlayback hook）+ 唱片对齐 DB（删 mint_events 依赖 / queue 单一数据源）
  - **Phase 3**（本次 commit）：路由 `[tokenId]` → `[id]` 双兼容（数字 token_id / UUID queue.id）+ ScorePlayer 改前端 inline（PlayerProvider.toggle + useEventsPlayback 替代 Arweave decoder iframe）+ score-fallback.ts 删除（noop 残留）+ score-source.ts 多项防御（isSafeInteger / order().limit() / Promise.allSettled / cover try-catch / pendingRes error log）+ ScorePlayer 文案 "无事件数据" + useEventsPlayback seek 假设注释
  - **副产品**：B6 demo 5 球 arweave_url 上链回写（5 个 mp3 上 Arweave + UPDATE tracks，原 P7 task 提前消化）+ B4 删除（PlayerProvider loadingRef 早已实施）
  - **端到端验证**：queue 778a2904 走完 5 步状态机 → token_id=12 上链（tx_hash 0xea5b... + uri_tx_hash 0x5ddb... + metadata Arweave bJeCGDtZ...）+ 详情页前端 inline 播放正常
  - **Agent review 13 finding**：5 项本次合入修（P0×3 + P1×2）+ 8 项挂 P7（已加 STATUS 悬空 TODO）

- **[Phase 6 B6 实施]** ✅ 完成（2026-05-04）— A 组 5 球 + B/C 36 球 demo 上线：
  - migration `027_tracks_add_published.sql`（tracks 加 published BOOLEAN + 部分索引）
  - migration `028_b6_seed_data.sql`（week 1-5 标 published / 36 行循环 audio_url 到 No.1-5 / 安全清旧 mint 加 score_queue_id IS NULL 过滤避免误伤 ScoreNFT）
  - Modak 气球字（next/font/google）引入 layout.tsx + body className 挂 --font-modak variable
  - SphereNode：删球下方原 azeret label / 加内嵌 SVG text 数字 badge（位置 0.55r,0.55r 偏右下九宫格中心向球心收 30% / 字号 1.26r / fill #ffffff fillOpacity hover 0.32→0.55 / pointerEvents none / transition fill-opacity 0.25s）
  - sphere-config 抽 `getGroupTargetCount(gid)` 函数（A=5/B=C=36），SphereCanvas 删 TARGET_NODE_COUNT 常量 / Archipelago 预热 + nav badge 都用 getGroupTargetCount
  - mock-tracks 5 行补 published: false（TS 类型完整性）
  - /api/tracks + /api/tracks/[id] SELECT 加 published
  - 验证：TS 0 errors / npm run build 通过 / 浏览器实测 5 球 36 球数字稳定显示
  - 调试历史：先字号 0.42r 太小 → *3 改 1.26r → radius >= 14 阈值导致 20-30% 球随机分到深层时数字消失 → 移除阈值

- **[Phase 6 Pre-tester gate 收口]** ✅ 完成（2026-04-26，4 commits）— 4/4 全绿 + 1 项体验回滚 + memory 重组：
  - **G0** 运营就绪验证全过（health 返 db=ok / wallet=low-but-ok / cron 5/5 / env 14 项齐 / 收藏 smoke 通）
  - **B1** `c749b67` — NFT localStorage 按 userId 隔离（nft-cache 5 函数全加 userId 参数 + useAuth.logout 清当前用户 cache + Archipelago/me 监听 userId 变化重读，queueMicrotask 避 React 19 set-state-in-effect lint）
  - **E1** `f0725df` — `/api/health` 加 mintQueue { failed / stuck / oldestAgeSeconds }（3 query Promise.all 并行，无 migration）
  - **A2** `8074d18` — mint_queue failure_kind 字段 + 4 处 markFailed 分类（migration 021）+ /api/mint/material 23505 按 status/failure_kind 分流 + useFavorite 处理 409 needsReview
  - **附加** `931f45f` — useFavorite 改回乐观 UI（部分反转 Phase 5 严格 review 1019dcb）：用户在 G0 验证暴露 3-10 秒等待，确认 Phase 2 原始要求"乐观 + 失败 ops 兜底"，存 memory `feedback/optimistic_ui_with_rollback`
  - **附加** memory/ 9 文件超 8 硬线 → 拆 feedback/ + project/ 子目录（root 减到 3 entries）

- **[Phase 6 Track C 收口]** ✅ 完成（2026-04-25，commit `086167d`）— 合约 & 部署硬化：
  - C1 ScoreNFT `_uriSet` mapping + setTokenURI 仅首写一次（防 MINTER_ROLE 私钥被盗后改 metadata）
  - C2 4 个 Deploy 脚本参数化 ADMIN/MINTER/DEPLOYER（`vm.envOr` 测试网零配置回退）
  - C3 DeployOrchestrator 删测试 mint，新建 `TestMintOrchestrator.s.sol`
  - C4 MintOrchestrator 删 `tbaEnabled` + `_maybeCreateTba` 空钩子（D-C3 决策）
  - ARCH 决策 6 / 7 / MintOrchestrator 描述 / 决策表 4 处 TBA 语义同步
  - 新建 `docs/MAINNET-RUNBOOK.md` + `scripts/load-env.ps1`（PowerShell 加载 `.env.local` for forge）
  - 重部署：ScoreNFT v2 `0x1C478F9F5b66302A35a0178e07df67BA343c832F` + Orchestrator v2 `0x8A6Dd0Ecf108797358CC369bC6F263D2C89BC3a8`
  - 23/23 forge test + verify.sh 全绿
  - 归档 `reviews/phase-6-deprecated-contracts.md`

- **[Phase 5 收口]** ✅ 完成（2026-04-25）— 测试网公开版部署 + 两轮 review 修复：
  - commits: `1bb1b05`（第一轮 review P0 修复）/ `ddda82c`（bug #6 文档修订）/ `1019dcb`（严格 CTO review 修复）
  - 线上地址：`https://pond-ripple.xyz`（Vercel Hobby + cron-job.org 5 个 job）
  - 代码侧所有 tester 前 blocker 已修（11 项 bug）
  - 三份 review：`reviews/2026-04-24-phase-5-s5-smoke-test.md` + `reviews/2026-04-24-phase-5-completion-review.md` + `reviews/2026-04-25-phase-5-strict-cto-review.md`
  - 决策日志：`docs/JOURNAL.md` 2026-04-25 段落
  - 限定 tester 范围：素材收藏 + 个人页 + artist + 已铸造乐谱回放（不含草稿铸造 + 空投）
- **[Phase 5 S5]** ✅ 完成（2026-04-24）— 冒烟测试 10/12：
  - 12 项清单：基础可达 A1-A4 全绿 / 核心业务 B5-B8+B10 全绿（B9 乐谱铸造 UI 按钮未实现，延后 Phase 6）/ 安全 C11 全绿（C12 rate limit 失效，bug #6 待修）
  - 详细 review：`reviews/2026-04-24-phase-5-s5-smoke-test.md`
  - 6 个 bug 已分类：3 个测试前必修（#2 #3 #6）+ 2 个 Phase 6 一起做（#1 #5）+ 1 个忽略（#4）
- **[Phase 5 S4]** ✅ 完成（2026-04-15 → 2026-04-24）— 域名 + Vercel + cron-job.org：
  - 域名 `pond-ripple.xyz` 已绑（Vercel 代管）
  - Vercel 部署 `4d35e80` + `daf73c1`（middleware Upstash 初始化容错修复）
  - cron-job.org 5 个 job 运行中：process-mint-queue / process-score-queue（1min）/ process-airdrop（2min）/ sync-chain-events（5min）/ check-balance（1hour）
  - 5/5 cron 绿灯（process-score-queue 曾 308 被用户发现并自行修正 URL）
  - 环境变量全量迁移到 Vercel（含 TURBO_WALLET_JWK / UPSTASH_*）
- **[Phase 5 S0-S3]** ✅ 完成（2026-04-15）— 代码准备（commit `4d35e80`）：
  - S0 Cron 鉴权迁移（query param → Authorization header，`src/lib/auth/cron-auth.ts` 新建 + 6 个 cron 路由迁移）
  - S1 Cron 拆步（process-mint-queue + process-airdrop 两步状态机，每步 < 5 秒）
  - S2 Turbo 钱包环境变量化（TURBO_WALLET_PATH → TURBO_WALLET_JWK，修 `src/lib/arweave/core.ts`）
  - S3 公开 ping + Upstash rate limit + 404/error 页（`app/api/ping/route.ts` + `middleware.ts` + `app/not-found.tsx` + `app/error.tsx`）
  - src/lib 目录重组：contracts.ts / operator-wallet.ts → chain/ 子目录，privy.ts / semi-client.ts → auth/ 子目录
- **[Phase 4C S6]** ✅ 完成（2026-04-13）— AirdropNFT + 空投系统：
  - `contracts/src/AirdropNFT.sol`（ERC-721，独立部署，symbol RIPA）
  - `contracts/test/AirdropNFT.t.sol`（6/6 测试通过）
  - `supabase/migrations/phase-4/018_airdrop_rounds.sql` + `019_airdrop_recipients.sql`
  - `src/types/airdrop.ts`（类型定义）
  - `src/lib/contracts.ts`（新增 AIRDROP_NFT ABI）
  - `app/api/airdrop/trigger/route.ts`（管理员触发 + chain_events owner 快照）
  - `app/api/cron/process-airdrop/route.ts`（逐个铸造 + 幂等 + 超时回退）
  - verify.sh 全绿
- **[Phase 4B S5]** ✅ 完成（2026-04-13）— 艺术家页面：
  - `app/artist/page.tsx`（Server Component，统计 + 108 首进度条 + 空投标记点）
  - `app/api/artist/stats/route.ts`（公开统计 API）
  - verify.sh 全绿
- **[Phase 4B S4]** ✅ 完成（2026-04-13）— 余额告警 + 健康检查增强：
  - `app/api/cron/check-balance/route.ts`（钱包余额 + 双队列积压 + system_kv 告警）
  - `app/api/health/route.ts`（增强：score_nft_queue 状态分布 + jwt_blacklist 大小 + 最近告警）
  - `src/types/tracks.ts`（HealthResponse 扩展字段）
  - verify.sh 全绿
- **[Phase 4A S2]** ✅ 完成（2026-04-13）— Semi 登录对接：
  - `src/lib/semi-client.ts`（Semi API 客户端：发短信/验证码登录/拿用户）
  - `app/api/auth/community/route.ts`（验证码 → JWT 交换）
  - `app/api/auth/community/send-code/route.ts`（转发短信请求）
  - evm_address 合并逻辑：Privy/Semi 同地址 → 同 user
  - verify.sh 全绿
- **[Phase 4A S1]** ✅ 完成（2026-04-13）— 身份模型 + 双验证中间件 + 6 API 迁移：
  - `supabase/migrations/phase-4/016_auth_identities.sql`（多源身份表 + 现有用户迁移）
  - `supabase/migrations/phase-4/017_users_privy_nullable.sql`（privy_user_id 改可空）
  - `src/lib/auth/middleware.ts`（authenticateRequest：先 Privy 后 JWT）
  - `src/lib/auth/jwt.ts`（从 src/lib/ 重组到 auth/ 子目录）
  - 6 个 API 全部迁移：me/scores、me/score-nfts、me/nfts、mint/score、mint/material、score/save
  - verify.sh 全绿
- **[Phase 4A S0]** ✅ 完成（2026-04-13）— 自签 JWT 基础设施：
  - `jose` 安装 + STACK.md 白名单登记
  - `scripts/generate-jwt-keys.ts`（密钥生成脚本）
  - `src/lib/jwt.ts`（signJwt / verifyJwt / revokeJwt + server-only）
  - `supabase/migrations/phase-4/015_jwt_blacklist.sql`（撤销黑名单表）
  - `tsconfig.json` 排除 references/ 目录
  - verify.sh 全绿（TypeScript + ESLint + Build）
- **[Phase 3.1]** ✅ 完成（2026-04-12）— 稳定性修复 Sprint 1+2（7 项）：
  - F1 原子 claim + F2 幂等写入 + F3 external_url 环境变量 + F4 底曲 fail fast
  - F5 promise catch + F6 防御性检查 + F7 UUID 校验
  - F8 不需要（/me = "我铸造的"）、F9 延后
  - 来源：Codex CTO Review + Claude Code 自检 → `reviews/2026-04-12-phase-3.1-fix-plan.md`
- **[Phase 3B]** ✅ 完成（2026-04-12）— 链上事件同步 cron：
  - `supabase/migrations/phase-3/013_system_kv.sql` — 系统 KV 表，存 last_synced_block
  - `supabase/migrations/phase-3/014_chain_events.sql` — 链上事件表，UNIQUE(tx_hash, log_index)
  - `app/api/cron/sync-chain-events/route.ts` — 分批循环拉 Transfer 事件（Alchemy Free 10 区块限制）
  - `src/lib/contracts.ts` — ScoreNFT 加 Transfer 事件 ABI
  - 实测：tokenId 2 Transfer 事件成功同步
- **[Phase 3 Step S7]** ✅ 完成（2026-04-12）— 个人页升级 + 端到端验证 8/8：
  - `src/components/me/ScoreCard.tsx`（新建）— 乐谱 NFT 卡片（封面 + 标题 + 回放链接）
  - `app/api/me/score-nfts/route.ts`（新建）— 返回用户已铸造的 ScoreNFT
  - `app/me/page.tsx`（修改）— 三区排列：乐谱 → 素材 → 草稿
  - 端到端验证：8/8 全通过（1-4 手动验证 + 5-6 S5 已实测 + 7-8 手动验证）
  - Phase 3A 标记完成
- **[Phase 3 Step S6]** ✅ 完成（2026-04-12）— 公开回放页 + OG 分享卡：
  - `app/score/[tokenId]/page.tsx`（Server Component，封面 + 标题 + 链上信息 + iframe 播放器）
  - `app/score/[tokenId]/ScorePlayer.tsx`（Client Component，点击展开 iframe 嵌入 Arweave Decoder）
  - `app/score/[tokenId]/opengraph-image.tsx`（动态 OG 图，预取封面 + 降级色块）
  - `src/data/score-source.ts`（数据源，DB 主路径查 mint_events → queue → track → user）
  - `supabase/migrations/phase-3/012_mint_events_nullable_queue_id.sql`（mint_queue_id 改可空）
  - verify.sh 全绿（TypeScript + ESLint + Build）
- **[Phase 3 Step S5]** ✅ 完成（2026-04-12）— 铸造 API + cron 5 步状态机 + 最小观测性：
  - S5.a commit `7af6c39`：3 个 migrations（score_nft_queue + mint_score_enqueue RPC + extend mint_events）+ `POST /api/mint/score` + jam.ts 扩展类型
  - S5.bc commit `8dc66c9`：cron 拆 3 文件（route / steps-upload / steps-chain）+ upload-sounds.ts 末尾追加 sounds map 上传 + `/api/cron/queue-status` 观测端点（放 cron/ 子目录避开 app/api/ 8 硬线）
  - Migrations 按 Phase 重组到 `supabase/migrations/phase-0-2/` + `supabase/migrations/phase-3/` 子目录
  - 端到端实测：pending_score "晨雾" (29 events) → RPC 入队 → 4 次 cron → 链上 ScoreNFT tokenId 2 → metadata Arweave `pXWRtrzz...s60`
  - 硬门槛 4 条：CORS smoke ✓ / minting_onchain 幂等 ✓ / 观测端点 ✓ / OpenSea testnet 替代方案 ✓（Etherscan + 直接 fetch Arweave）
  - OpenSea 已永久停 testnet 发现 + memory 记录
- **[Phase 3 Step S4]** ✅ 完成（2026-04-11）— Score Decoder "网页唱片机"：
  - commit `1713b5f`：`src/score-decoder/index.html`（12.63 KB，零依赖 vanilla JS + Web Audio）+ `scripts/arweave/upload-decoder.ts`
  - decoder txId `FWy1XA-B8MvRAgsNgMfDSUBiXXjHNpK1A_fHWjsUAXg`（所有 ScoreNFT 共用一份）
  - 本地双击 file:// 测试 1-2s 加载 + 播放 OK
- **[Phase 3 Step S3]** ✅ 完成（2026-04-11）— MintOrchestrator + 权限授权 + 端到端 mint：
  - commit `f018343`：`contracts/src/MintOrchestrator.sol` + test (12/12 pass) + deploy script 三步一 broadcast
  - 部署地址 `0xcBE4Ce6a9344e04f30D3f874098E8858d7184336`
  - 部署时 ScoreNFT.grantRole(MINTER_ROLE, orchestrator) + mintScore(deployer) → tokenId 1
  - TBA 极薄开关保留（tbaEnabled 默认 false + 空 `_maybeCreateTba` 钩子）
- **[Phase 3 Step S2]** ✅ 完成（2026-04-11）— ScoreNFT 合约 + Tailwind v4 根治：
  - commit `a9a4847`：`contracts/src/ScoreNFT.sol`（ERC721URIStorage + AccessControl）+ test (10/10 pass) + deploy script
  - 部署地址 `0xA65C9308635C8dd068A314c189e8d77941A7e99c`，name `"Ripples in the Pond Score (Testnet)"`，symbol `RIPS`
  - tokenId 从 1 自增，mint / setTokenURI 两步分离（playbook D2 冻结决策）
  - Tailwind v4 根治：`globals.css` 用 `@source not` 显式排除非源码目录，解决 `Invalid code point` bug（历史踩过 2 次）
- **[Phase 3 Step S1]** ✅ 完成（2026-04-11）— 封面系统：
  - commit `627fb9d`：`scripts/arweave/generate-covers.ts` seed 化 SVG 生成器 + `upload-covers.ts` 批量上链 + migration 008_score_covers
  - 100 张 SVG 封面（1000x1000 深色渐变 + 6 条 sine 波形 + 编号），`data/covers/` 走 gitignore
  - `data/cover-arweave-map.json` commit（100 个 Arweave txid）
  - `score_covers` 表 100 条记录，支撑 S5 FOR UPDATE SKIP LOCKED 最少使用优先复用池
- **[Phase 3 Step S0]** ✅ 完成（2026-04-11）— Arweave 工具链上线：
  - S0.a 骨架 commit `35aca7d`：`src/lib/arweave/` 子目录（index + core）+ CORS 实测脚本 + upload 骨架 + migration 007 + @ardrive/turbo-sdk 装包
  - S0.b 实产 commit `60c96ec`：激活 Turbo 上传 + 26 音效全部上链 + 5 tracks 回写 `arweave_url` + ARWEAVE_GATEWAYS 4→2 缩减 + scripts 重组进 arweave/ 子目录 + `_env.ts` helper + 充值工具链（generate-eth-wallet / wait-for-base-eth / topup-turbo）
  - S0.b 退役 commit `be4e07a`：`git rm` 一次性 generate-eth-wallet.ts
  - Turbo 钱包 `0xdE788249...9Fba8`（Base），充值 0.00396 ETH → 3.3T winc
  - 硬门槛 CORS smoke 2/2 通过（真验证推迟到 S6）
- **[Phase 2.5]** ✅ 完成（2026-04-10）— Flow Hardening Sprint：DB 唯一索引 + server-only + TTL 统一 + AudioContext 延迟加载 + 录制时钟统一 + verify.sh 纳入 build + completion review 修复（useJam 状态机 + startedAt 清理）
- **[Phase 2]** ✅ 完成（2026-04-10）— 首页合奏 + 草稿系统 + 爱心收藏，merged 回 main。Track A（后端 API）+ Track B（前端 Codex）+ Track C（集成+验证+CTO review 修复）
- **[Day 1]** 文档骨架首版：13 markdown（含 1 个 phase-0 playbook）+ 3 hooks + 3 scripts
- **[Day 1 续]** 学习机制补丁：SessionStart hook + Stop hook + QUICKSTART.md + check-folder-size 加项目根例外
- **[Day 1 续 2]** 决策日志机制：新建 docs/JOURNAL.md + AGENTS §4 第 4 步追加规则
- **[Day 2 大整修]**（commit `e6da1b1` / `0576d81` / `1f13aac`）
  - ARCH 从 782 行压缩到 410 行 + 12 条核心架构决策 + AI 编码约定安全网
  - 新增决策 13：Score Decoder 是 Phase 3 核心组件（用户原话"网页唱片机"已抄进 ARCH）
  - **全面切到 Optimism**：链 11155111 (Sepolia) → 11155420 (OP Sepolia)，单笔成本 ~$0.78 → < $0.01（用户实测），$500 预算从 ~577 张提升到 50000+ 张
  - 删 daily mint limit + gas price guard（OP 上不需要），保留 allowlist + balance alert
  - playbook 从 768 行压缩到 496 行 + Step 5 改用 OZ 现成合约 + 中场休息点
  - hook 修 grep 误判 + ESLint 隐藏地雷 + 220 行硬线 + route.ts 270 + api/** 子树豁免
  - AGENTS 加 3 名映射 + 越界停 + 复述代码规则
  - 新增 INDEX.md / PROMPT-TEMPLATE.md / learn.sh
- **[Phase 0 Step 0]** ✅ 完成（2026-04-09）— 项目改名 Ripples in the Pond + GitHub rename + 3 外部账号注册 + .env.local 10 key 填齐 + 测试钱包生成并领 OP Sepolia faucet + doctor.sh 26 ✅ / 2 ⚠（Foundry）/ 0 ❌ + checkpoint `checkpoint/2026-04-09-1226`
- **[Phase 0 Step 1]** ✅ 完成（2026-04-09）— 全屏黑底 + 中央白字 "Ripples in the Pond"，commit `6523c60`
- **[Phase 0 Step 2]** ✅ 完成（2026-04-09）— 呼吸圆 Island + useAudioPlayer hook + 点击播放/停止 mp3，commit `eb1d7fb`
- **[Phase 0 Step 3]** ✅ 完成（2026-04-09）— Privy 邮箱登录 + LoginButton + console 打印 evm_address，commit `8ac1eaf`
- **[Phase 0 Step 4]** ✅ 完成（2026-04-09）— Supabase 建 users + mint_queue 两张表，commit `e0105f5`
- **[Phase 0 Step 5]** ✅ 完成（2026-04-09）— MaterialNFT 部署 OP Sepolia `0xdeC99da...1f02A`，commit `0a3ee93`
- **[Phase 0 Step 6]** ✅ 完成（2026-04-09）— POST /api/mint/material 幂等写队列 + Supabase 确认，commit `b4fdc2a`
- **[Phase 0 Step 7]** ✅ 完成（2026-04-09）— cron 处理器上链成功，tx `0xe4ae06a...ec9b1d`，commit `3c93a1c`
- **[Phase 0 Step 8]** ✅ 完成（2026-04-09）— 全链路验证通过：登录 → API → 队列 → 链上 mint → Etherscan 确认
- **[Codex Review]** ✅ 完成（2026-04-09）— 两份 review 产出 + 延后清单
- **[Phase 0 Review Fix]** ✅ 完成（2026-04-09）— 原子抢单 / 失败补偿绑 job.id / 并发幂等 / 登出恢复，commit `3906f1f`
- **[Phase 1 Track A]** ✅ 完成（2026-04-09）— tracks + mint_events 表 / 自定义 MaterialNFT `0x99F808...b7C` / GET /api/tracks + [id] + /me/nfts + /health
- **[Phase 1 Track B]** ✅ 完成（2026-04-09）— 首页岛屿列表 / 底部播放条 / 个人页骨架
- **[Phase 1 Track C]** ✅ 完成（2026-04-09）— merge + 适配层切换 + 铸造按钮 + 个人页真实数据 + e2e
- **[Phase 1 CTO Review]** ✅ 完成（2026-04-09）— review 产出 + P0 修复（铸造唯一性 / mint_events 约束 / 配色对齐）
- **[Phase 2 Step 0]** ✅ 完成（2026-04-10）— Web Audio spike 4/4 标准通过 + Tailwind v4 白名单修复 + globals.css 回写根因定位（Cursor git checkout）

---

## 📝 任务格式说明

每个任务理想格式（参考 `playbook/phase-0-minimal.md` 里完整版）：

```
[Phase X Step N] 一句话目标
- 范围: 允许改的文件
- 禁止: 不能碰的文件
- 完成标准: 看到什么算成功
- 验证命令: 怎么验证
- 回滚点: 失败时回到哪
```

简短任务可以只写一行目标。

### P26 小问题维修（2026-11-21）

- [x] 42 项复核、42 项本地实现，逐项回填维修记录。
- [x] R03 依赖安全升级并完成本地验收，Lint、类型检查和生产构建均通过。
- [x] 065–069 隔离 PostgreSQL 验收，含并发和事务回滚。
- [x] 隔离 Edge 核心交互、ETH 自付本地链、开包模拟及本地校验。
- [x] 收尾离线专项 18 项通过，新增关闭 7 项，累计关闭 25 项。
- [x] 收尾隔离链、数据库和浏览器专项，新增关闭 R02、R04、R09、R13、R19、R25–R27、R31–R33、R35。
- [x] 复跑全量本地校验，退出 1，失败项为两处既有目录超限。H7 本地快照、构建和 Forge 152 项通过。[全量日志](reviews/evidence/p26-closeout/verify-20261122.log)
- [ ] 集中补验真实钱包扩展 R07，以及手机首次播放与后台、双指缩放和平移 R05、R10、R28、R30。
- [x] H7 生产库只读回读通过。生产 schema 核对发现 065–069 待应用，推送条件尚未满足。[生产核对](playbook/phase-26/02-verification.md#2026-11-22-生产只读核对)
- [x] 065–069 正式迁移与逐条读回通过，迁移后 H7 回读通过。[生产发布记录](playbook/phase-26/02-verification.md#2026-11-22-生产发布)
- [ ] 核对 `main` 与官网生产部署。
- [P26 维修清单](playbook/phase-26/01-review-backlog.md) · [验收记录](playbook/phase-26/02-verification.md) · [收尾计划](playbook/phase-26/03-closeout-plan.md)。

### P29 两次审查的集中优化（2026-12-22）

- [x] D / F / E / U 逐项处理，本地验证通过（[结果](playbook/phase-29/01-results.md)）。
- [x] 2026-12-22 用户授权上线：生产库执行迁移 070–072 并读回 → 推送 `aaf19362` → 线上检查通过；U17、U18 与文案按现状上线。
- [ ] 真机目验：iPhone 声音、高刷屏流畅度、登录后页面、真实钱包取消与恢复。
- [x] U36 补传 9 张已发行唱片的封面，官网逐张读回通过（12-23）。
- [x] E02 依赖补丁与 D23 后台恢复：已上线（`0004be8d`，12-23），线上检查通过，两个 ETH 任务已自动运行。
