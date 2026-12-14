# P25 执行记录

> 当前进度见文末“2026-11-21 Step 6：委派前清单与 IAM”。此前各节按当时状态保留。

> 主代理发布补记（2026-11-14）：以下保留本阶段工作区验收历史；最终已整合推送main，业务代码f007ec8、发布记录22d8a29，Vercel正式部署Ready，官网页面与Score/Echo播放已核查。主代理完整verify只命中两处已接受的历史目录超限。P25加速仍关闭，Semi旧封面仍未恢复，真实钱包/真机及外部后台留白天。当前结论见 [晨间验收表](../../reviews/2026-11-14-night-morning-report.md)。

2026-11-14。P24 合入后的 `main` 基线 `0a15e52`，隔离工作区 `E:\Projects\nft-music-p25`，分支 `codex/p25-cn-edge`。只复制用户原有的 00/01 计划供阅读，不修改、不把它们混入实现提交；主仓的 P23 文件不复制、不修改。没有 push、合并 main、部署或修改生产配置。

## 代码进度与实际启用状态

| 步骤 | 代码/本地验收 | 实际启用 |
|---|---|---|
| Step 0 基线 | 部分完成：公开 HTTP、DoH、音频清单及历史 Blob 原件核对；受权后台项目尚未取得 | 不能视为完整生产库存、用量或大陆测速 |
| Step 1 可信 IP | 新旧密钥、合法单 IP、IPv6 /64、所有 API 返回来源标记；P24 限值/失败策略保留 | 默认关闭：没配密钥仍用原 XFF/x-real-ip 来源 |
| Step 2 同源镜像 | 可选服务端 Blob origin 改写，只有43位 txid；合法配置构建 manifest 已核验 | 默认关闭：没配 MEDIA_BLOB_ORIGIN 没有改写；原镜像变量未动 |
| Step 3 节点准备 | nginx 模板、渲染、Range/缓存检查、预热、自检、systemd/logrotate、Route53/IAM 模板与手册 | 仅本地回环合同演练；没有香港机器、证书或云端配置 |
| Step 4 发布 | 代码可交主代理整合；生产变更留白天 | 本工作区没有发布 |
| Step 5–10 | 操作说明已备好 | 购买、线路、AWS/DNS、生产变量、流量/镜像、续证与故障/带宽演练均未执行 |

**不能据此声称国内加速已上线，或大陆用户已经变快。** 当前用户路径仍由原生产配置决定。

## 基线证据与缺口

- 公开站首页 `200`，`/api/ping` `200`，原曲 `No.1.mp3` 的 `bytes=0-0` 返回 `206`、1字节，`Content-Range: bytes 0-0/2846656`。现网已知 `/media/<txid>` 在基线时为404。
- 历史公开 Blob 对象 `PEba3c_yoWBaoc8ILomlKPojUzlf_D-LfAR6iVtL8G4`：完整 `200`、81,546字节；Range `206`、1字节；完整 SHA-256 `b247eaf947b33ad05369eea63cae662c8bdcded32651557bcd6013108d5b04e8` 与 H4 原件一致。该读取不能证明当前完整 Blob 库存数量或生产镜像变量。
- 35首原曲清单合计160,211,840字节；33个本地 `/sounds` 音效 URL 无hash/版本，因此本期维持不缓存 `/sounds`。
- 公开 DoH：NS仍为 Vercel；AAAA/DS无回答；CAA允许 Let's Encrypt、Google 与 Sectigo；A读回 `64.29.17.65` / `64.29.17.1`。这些是当时公开记录，不能替代 Vercel 域名页的推荐回源目标。
- `vercel dns ls pond-ripple.xyz` 返回当前 CLI 身份无权限。全量 DNS 导出、注册商/通配符核对、独立回源目标、生产环境读回、Blob现库存与套餐用量仍待后台权限。
- 本机 DNS 与连接落到 `198.18.x` fake-IP，即使 curl 显式 `--noproxy '*'` 也一样；本次耗时不能算大陆无代理线路成绩。itdog、多时段实下载、真实新访客MB/请求数仍未做。
- 原始头、字节、调查草稿与验证日志在 `D:\Temp\Hui\p25-baseline-20261114`；文件不含真实应用密钥，不提交大体积中间产物。

## 安全决定与计划偏差

1. 外部 rewrite 默认转发请求头。只读审查及本地真实 nginx / Next 外部源都复现 Cookie/Authorization canary 泄漏，故把中间件匹配范围从 API 扩至精确媒体路径，仅保留 Host、Accept、Accept-Encoding、Range、If-Range、If-None-Match、If-Modified-Since；香港媒体路径另清 Cookie/Authorization。API鉴权与P24额度策略不变。该必要保密修正已由主代理明确授权。
2. Next 外部 rewrite 默认大小写不敏感，而 middleware matcher 使用无 `i` 的正则。真实 Next 复现 `/MEDIA/<43位>` 可绕过小写清洗；最终 matcher 前缀显式匹配大小写，处理分支带 `i`，仍要求43位txid，不改全站大小写路由规则。编码前缀未取得外部可达的泄漏证据，不记作漏洞。
3. Blob origin 只接受已核验的公开 Vercel Blob 主机类型；规范化大小写和尾点，并拒绝本站/edge-cn、路径、凭证、参数、非HTTPS及非标准端口。nginx 渲染器也规范化尾点，防止回源循环。
4. nginx 只缓存哈希静态、精确No.N.mp3、43位txid。静态/media参数移除；原曲只保留合法64位hash的v；1MB slice、独立分片key、200/206、锁与显式buffering；404一分钟，416/5xx和Set-Cookie不缓存。动态/RSC/API不缓存。
5. 真实 nginx 测试的 Windows master 事件握手失效、Node24 fetch 不能正确保留 Host。运行器达到三次修改后暂停，由主代理只读取证并授权一次集中修正：仅Windows测试单进程启动，HTTP用 node:http。生产 nginx 模板保持原策略；后续修复没有放宽任何产品断言。
6. 初次过早运行遇到未复制完的依赖，等待实体复制完成后重跑；没有改P24补救。另修正 ProcessEnv 与精确密钥参数的 TS2559，仅显式传两项密钥。Git Bash会先放系统工具路径，测试夹具在子shell内明确放入离线工具目录，避免误用真实curl；生产脚本不受影响。
7. `edge-check` 静态状态的 `&&` 在 Bash `set -e` 下可能放过404，已拆为独立强制断言，并用404负测确认不会继续验后续项目。

## 验证

- `npm run p25:test`：12/12通过。覆盖密钥关闭/双密钥/伪造、单IP/IPv4/IPv6、middleware成功/429/失败开放与所有提前返回、媒体凭据白名单、Blob配置边界、尾点回源、静态404拒绝、自检连续3次失败/恢复及磁盘/证书告警去重。
- `npm run p25:nginx`：真实 nginx、本地大于2MB音频源；冷/热缓存、随机参数不回源、GET/Range先后顺序、首字节/跨片/尾部/越界416/完整hash、404短缓存、5xx/Set-Cookie不缓存、动态/RSC隔离、Host拒绝、POST405、API可信头和媒体canary剥离、健康标记503/200均通过。只将测试监听换为回环HTTP；真实香港TLS与线路仍待验收。
- 合法 MEDIA_BLOB_ORIGIN 的生产构建通过，routes-manifest中只有 `/media/:txid([a-zA-Z0-9_-]{43})` 指向该Blob的 `/media/:txid`。
- `npm run p25:media`：真实 Next 生产服务经过构建后的 middleware 与外部rewrite，本地可观测上游不再收到Cookie/Auth/edge/其他凭据；Range/If-Range保留；大小写路径及非法长度覆盖。只临时修改本工作区构建产物的目标，finally恢复；不改源码或线上配置。测试仅发ping/媒体GET，采用生产相同路径规则，防止本地只读开关掩盖路由边界。
- Bash、Python和AWS JSON语法、`git diff --check`均通过；无新增依赖，每个新代码文件≤220行，每层新目录≤8文件。
- 最后一次 `npm run p24:test` 20/20通过，日志 `p25-p24-regression.log`。
- 最终 `bash scripts/verify.sh`（`p25-release-verify.log`）退出码1，只命中既有 `src/lib/self-mint` 9文件、`src/types` 10文件两项目录基线；TypeScript、ESLint、完整业务Gate、真实Production历史快照、669词条、P21、当前默认配置生产构建及Forge 139/139全部通过，没有新增失败。按用户已接受基线视为通过。最终构建确认未配置Blob origin时无外部改写，媒体matcher覆盖大小写且严格43位。

本地实现提交依次为 `b9a4cbf`（可信IP）、`b5fb7b4`（默认关闭改写）、`8e73711`（凭据隔离及大小写回归）、`3db69cf`（香港配置与运维工具）。无新增代码待处理；本记录单独提交。主代理统一维护主STATUS/TASKS/JOURNAL等并决定整合，不能把本地提交当作部署或加速启用。

## 白天执行顺序

补齐受权后台基线 → 用户购买香港机器/双时段线路验收 → AWS区域与最小权限/全量DNS核对 → 先发布兼容代码并配置Blob origin、验证公开Range → DNS迁移但不分流 → 独立DNS-01证书/节点/edge密钥及真实检查 → 大陆分流观察 → 生产音频镜像切同源 → 续证、故障、带宽演练与真实登录/播放验收。故障与带宽演练已授权，但香港节点和线路前置未满足，本夜不能执行。

运维步骤及三种回滚见 `ops/hk-edge/README.md`。云厂商/实例尚未选定，带宽操作采用实际控制台流程，不能填猜测的跨云CLI或提前运行付费动作。

## 2026-11-20 接手核对（宣发清单 10–14）

- **仓库。** `main` 与本机缓存的 `origin/main` 均为 `5492e893d52b280e896c1167a4cc02c6ad67fe30`。`git ls-remote`、GitHub API 和生产 HTTP/DNS 读取受当前会话网络限制，远端最新提交与正式站当前结果待复测。主工作区已有 P23 计划、中文文案和 `docs/articles/` 改动，本次未触碰。
- **10 采购与接入。** 最早未完成，待用户购买并配置提醒。按手册准备腾讯云普通 CVM、中国香港、Debian 12、2 核 2 GB、公网 IPv4、普通 BGP、实例按量、公网按出流量计费、50 Mbps 起步。腾讯云中国站香港普通公网出流量公开单价为 ¥1/GB，主机和磁盘按实际可用区与机型的订单价计算。官方文档列出按量 CVM 的按流量带宽上限可设到 200 Mbps。根据腾讯云导入要求准备 OpenSSH RSA 公钥，已验证公私钥匹配，私钥通过当前 Windows 用户的 DPAPI 保护，密钥文件位于仓库外。公钥指纹 `SHA256:6rj8FNXiaP7zLcvuQKC33vlN8r/FPhx51tdK1UgcKRc`。待公网 IP 及 SSH 登录条件就绪后初始化。
- **11 大陆线路。** 无新测点和样本。待节点提供独立的 10 MB HTTPS 测试文件，从电信、联通、移动多地在北京时间白天与 20–23 点记录 TCP、完整下载时间、有效吞吐及失败率；用手册 §6 的流量需求比较，线路不达标则停在本项。
- **12 AWS、DNS、Vercel。** 四份 `ops/hk-edge/aws/*.json` 均通过本地 JSON 解析。续证模板的写记录权限限指定 zone 中 `_acme-challenge.pond-ripple.xyz` TXT；DNS 运维模板当前对该 zone 有记录修改权限，部分健康检查权限仍为账户范围，实际 Zone 和检查 ID 可用后再收窄可收窄的操作。全量 DNS、Vercel 推荐 A 与独立回源目标、生产变量及 Vercel 用量仍缺当前后台读回。11 月 14 日已有证据显示 Vercel NS 生效、根域无 AAAA/DS、现网 `/media` 样本 `404`，部署记录 `dpl_EDq1zxaTAeYDah5bamncGr8rzoVW` 曾绑定正式域名。大陆与海外按这份最近可核实的证据均由原 Vercel 路径服务，本次实际走向待复测。
- **13–14 切换与演练。** 尚未执行。首个生产变更仍须先批准只启用 `MEDIA_BLOB_ORIGIN` 的差异，完整内容和 Range `206` 通过后记录新回滚部署。待线路和其余上线门禁通过后再安排分流、观察、镜像和故障／带宽演练。本次未修改应用代码或生产配置。

## 2026-11-20 Step 5：pond-p25-hk1 初始化与隔离 HTTPS 探针

- 用户已授权本次远程操作。固定 ED25519 主机指纹后确认 `43.162.216.205` 的 root、`VM-0-4-debian` 与 Debian 12；DPAPI CurrentUser/null entropy 仅内存解密，临时 agent 二进制 stdin 加载，每次退出清理，本地无遗留 ssh-agent 进程。
- deploy 密钥登录与免口令 sudo 在独立连接通过；保留恢复会话，备份 SSH 后禁 root/密码/键盘交互登录，sshd 校验与 reload 后再次验证；root 新连接确实被拒绝。原 authorized_keys 保留，腾讯 TAT 与串口控制台服务保持 active。
- 系统已无待升级包，自动安全更新 dry-run 通过且禁止自动重启；chrony 同步正常。新内核 6.1.0-56 已安装但仍运行 6.1.0-54，待重启。主机 nftables 入站仅新 TCP 22/80/443，保留必要 ICMP/DHCP/已有连接；腾讯安全组未改。nginx 含 http_slice_module，配置检查通过。
- 临时 URL：`https://43.162.216.205/probe-10MiB.bin`。Windows 固定证书校验后 HTTPS 200、10,485,760 字节、SHA-256 与服务器一致，3.065815 秒。本机数据不作为大陆线路成绩。
- 官方 Certbot IP/shortlived/webroot 路径因主机访问 PyPI `Network is unreachable` 阻断在安装阶段；已按授权回退到固定指纹的自签证书，到期为北京时间 2026-11-27 20:58:35。普通公众信任库拒绝此证书属预期，公网可信证书仍待完成。
- 下一步为公网证书补齐、内核重启安排与大陆多运营商双时段拨测；无密钥基础镜像和预算告警尚未验收。本次未动 DNS/AWS/Vercel/安全组，未 push。详见 `reviews/evidence/p25-hk1-bootstrap/report.md` 与检查日志。

## 2026-11-20 Step 5 续办首轮：公众可信 IP 证书未完成

- 公网 HTTP-01 路径已由 Windows 外部读取验证 200；临时验证文件已清理。官方 Certbot 5.10.0 和 17 个依赖通过本机下载、官方 PyPI SHA-256 校验、SSH 传输及远端二次校验，离线安装成功。
- 实际测试环境签发在 ACME `/directory` 连接失败，IPv4 直连也超时；主机出站 accept，具体上游阻塞点未确定。正式签发、续期配置和演练均未执行，nginx 证书没有切换。
- 当前仍使用原自签证书，北京时间 2026-11-27 20:58:35 到期。Windows 默认信任链失败；固定证书下载 200、10,485,760 字节及原 SHA-256 一致。未重启、未改 SSH/DNS/安全组/AWS/Vercel，未 push。详见 `reviews/evidence/p25-ip-acme/report.md`。

## 2026-11-21 Step 5 交接核对

- **香港节点。** 腾讯云香港 `pond-p25-hk1`，实例 `ins-7kdhrptu`，公网 IPv4 `43.162.216.205`。仓库有系统加固记录，重启及重启后的 nginx 验收由本次交接确认。[初始化报告](../../reviews/evidence/p25-hk1-bootstrap/report.md)
- **HTTPS 探针。** `https://43.162.216.205/probe-10MiB.bin` 已启用 Let's Encrypt 公众可信 IP 证书。签发报告记录了 Windows 默认信任链、完整文件校验和自动续期演练。交接确认重启后又通过默认信任链完整下载，文件为 10,485,760 字节，SHA-256 与原件 `c6cb0519dd191d650f41cae2862e9c8a6faed9f50e0b21d90993e1c4d36879bc` 一致。首次实际自动续期仍待观察。正式域名 `pond-ripple.xyz` 的证书属于 Step 7。[签发报告](../../reviews/evidence/p25-ip-acme/report.md)
- **大陆线路。** 用户实测电信和移动均在几秒内完成下载，决定按这两家继续，跳过联通和重复测速。记录以用户实测反馈为准。
- **剩余事项。** 预算告警和无密钥基础镜像的验收暂无新记录。后续可先补齐 Step 0 的只读基线，核对全量 DNS、Vercel 独立回源目标、生产镜像与用量；Step 4 的生产 `/media` 回滚基线和 Step 6 的 DNS 迁移待放行。本轮仅更新本地交接文档，生产加速尚未启用。
- **仓库验证。** `bash scripts/verify.sh` 退出码 1，原因仍是两处已接受的目录超限：`src/lib/self-mint` 9 个文件、`src/types` 10 个文件。类型、Lint、业务检查、生产构建和 152 项合约测试通过。

## 2026-11-21 Step 6：Route 53 托管区预配置

- 复用用户在浏览器授权的短期 AWS CLI 会话 `pond-p25`。确认账号尾号 `8218`，同名托管区为空后创建公网托管区 `Z061889517DC9IN56EYNM`。创建与填充的变更 `C06579421PCAKEC7GA381`、`C05136652OKVFKCMHPZUP` 均为 `INSYNC`。
- 重新从 Vercel API 读取全量 5 条记录和域名配置。根域使用一组普通 A 记录，填当前推荐的 `216.150.1.1`、`216.150.16.1`，两地址均用正式域名实测 HTTPS 200、TLS 校验通过。保留 `pki.goog`、`sectigo.com`、`letsencrypt.org` 三条 `0 issue` CAA。将 Vercel 的通配符 ALIAS 对应为 `*.pond-ripple.xyz` CNAME 到原目标 `cname.vercel-dns-016.com.`。三组业务记录 TTL 均为 60 秒。Vercel 自动提供的 `_domainconnect` 不在这 5 条记录中，新区未单独添加，正式委派前复核。
- Route 53 分配四台权威服务器：`ns-1851.awsdns-39.co.uk`、`ns-1450.awsdns-53.org`、`ns-966.awsdns-56.net`、`ns-496.awsdns-62.com`。保留 Route 53 自动生成的根域 NS 和 SOA。
- 验证以 Globalping 的大陆与美国探针直接查询四台权威服务器。根域 A 和通配符 CNAME 共 16 次均为 `NOERROR`、带权威标志、记录值与 60 秒 TTL 一致。根域 A 源自上海、成都、武汉及布法罗、洛杉矶，耗时样本分别为 88–207 ms 和 11–20 ms。另从美国探针使用 TCP `ANY` 查询，四台均返回三条 CAA 和 60 秒 TTL，与 AWS `list-resource-record-sets` 和 `test-dns-answer` 读回一致。
- 根域 A 探针证据（四台 NS 按上方顺序）：[第 1 台](https://api.globalping.io/v1/measurements/2ClOxbwCRpbexOVeU00021XWu)、[第 2 台](https://api.globalping.io/v1/measurements/226WFXN9jHvl9pJbF00021XWu)、[第 3 台](https://api.globalping.io/v1/measurements/2eeVg9WtHjUNnJeky00021XWu)、[第 4 台](https://api.globalping.io/v1/measurements/2eSqwNEjQa0aMOft800021XWu)。
- CAA 探针证据（四台 NS 按上方顺序）：[第 1 台](https://api.globalping.io/v1/measurements/2SpdUSNXDuEjJWv6x00021XWw)、[第 2 台](https://api.globalping.io/v1/measurements/2BwMjAUZhJw3Nl4Ug00021XWw)、[第 3 台](https://api.globalping.io/v1/measurements/2kfQC3TC68vNCQ2fw00021XWw)、[第 4 台](https://api.globalping.io/v1/measurements/2kfrj0i7bSTSfG8ub00021XWw)。
- 预配置结束后，公网仍返回 `ns1.vercel-dns.com` 与 `ns2.vercel-dns.com`，正式站 HTTPS 200。正式 NS 委派、受限 IAM、生产 `/media` 回滚基线、域名证书、健康检查和大陆分流均在后续步骤处理。
- `bash scripts/verify.sh` 退出码 1，仅命中已接受的目录超限（`src/lib/self-mint` 9 个文件、`src/types` 10 个文件）。类型、Lint、业务检查、生产构建及 Forge 152/152 均通过。

## 2026-11-21 Step 6：委派前清单与 IAM

- 委派前重新核对 Vercel 全量 5 条记录、推荐 A、AWS 托管区 `Z061889517DC9IN56EYNM` 及公网 NS/DS。根域双 A、三条 CAA 和通配符目标一致，公网仍走 `ns1.vercel-dns.com`、`ns2.vercel-dns.com`，未发布 DS，官网 HTTPS 200、TLS 校验通过。原两台 Vercel NS 为日后切换的回滚值。
- 公网 `_domainconnect.pond-ripple.xyz` 查询先返回 `_domainconnect.vercel-dns.com.`，再返回 TXT `domainconnect.vercel.com`。这是 Vercel 的 DNS 服务商发现记录，迁移清单保留站点、证书及通配符记录，正式委派后 DNS 管理由 Route 53 承接。新的 AWS 托管区查询该名字未返回发现 TXT，通配符目标也无 TXT。[Vercel Domain Connect](https://vercel.com/changelog/automated-dns-configuration-with-domain-connect) · [发现协议](https://www.domainconnect.org/getting-started/)
- 创建 `pond-dns-ops`，其策略 `P25PondZoneOperations` 允许读写该托管区的记录和读取变更状态。健康检查创建、更新和删除留 Step 8，日常 DNS 身份当前无这些写权限，也无创建或删除托管区权限。
- 创建 `pond-dns-acme`，其策略 `P25PondCertificateRenewal` 允许通过 `ListHostedZones` 发现区域、读取该区记录和变更状态。写入仅允许该区的 `_acme-challenge.pond-ripple.xyz` TXT，包含创建、更新和删除；混合名称、混合类型或缺少条件值的批次不放行。[AWS 细粒度 DNS 权限](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/specifying-conditions-route53.html) · [acme.sh DNS 插件](https://github.com/acmesh-official/acme.sh/blob/master/dnsapi/dns_aws.sh)
- 从两位用户读回策略及凭据状态，每位一份内联策略，无额外用户组、已附加策略、控制台登录或访问密钥。AWS 主账号 MFA 已启用，长期访问密钥为零。IAM 模拟 17 个场景、31 项允许／拒绝判定全部符合预期，使用时再按用途启用凭据。
- 委派前清单和权限配置完成，正式更改 NS 等下一次放行。正式委派后先确认公网仍统一指向 Vercel，香港域名证书、健康检查及分流按后续步骤验收。
- `bash scripts/verify.sh` 退出码 1，仅命中既有的 `src/lib/self-mint` 和 `src/types` 目录超限。类型、Lint、业务检查、生产构建及 Forge 152/152 全部通过。

## 2026-11-21 注册商委派、Vercel 回滚基线与香港节点

- 注册商 API 已接受 Route 53 的四台 NS，RDAP 与 Vercel 的 `customNameservers` 均读回新值。01:34 左右，上海和洛杉矶两地直查 `y.nic.xyz` 仍得到 Vercel 的旧委派，委派 TTL 为 3600 秒。Route 53 根域为指向 `216.150.1.1` 和 `216.150.16.1` 的普通 A 记录。两地旧委派与大陆三地、美国两地的现网 HTTPS 200 均有拨测记录，Vercel 域名配置读回 `misconfigured=false`。[上级 NS](https://api.globalping.io/v1/measurements/2hUQ47bTb2hTedsrH00021XXa) · [HTTPS](https://api.globalping.io/v1/measurements/2lLMXuame1H18WH8O00021XXL)
- Vercel Production 的原镜像读回为 `https://snyugncezabohwf6.public.blob.vercel-storage.com/media`。设置 `MEDIA_BLOB_ORIGIN` 后，以正式站原有提交 `5492e893d52b280e896c1167a4cc02c6ad67fe30` 从干净工作树构建，验证候选后发布 `dpl_ASGLQfC4AqYk9o3gDgh5bForJwiP`，确立应用回滚基线。随后以同一提交发布香港回源认证部署 `dpl_Ax4uPxCKNaPRnLtywiwHKcCnm2Zp`。原镜像仍生效。测试音频完整 GET 为 81,546 字节，SHA-256 为 `b247eaf947b33ad05369eea63cae662c8bdcded32651557bcd6013108d5b04e8`，首字节与末尾 1024 字节 Range 均返回准确的 206。[回滚基线](https://vercel.com/0x991-thomas-projects/ripples-in-the-pond/ASGLQfC4AqYk9o3gDgh5bForJwiP) · [当前部署](https://vercel.com/0x991-thomas-projects/ripples-in-the-pond/Ax4uPxCKNaPRnLtywiwHKcCnm2Zp)
- CLI 读回团队当前套餐为 Pro，11 月账期截至 11 月 20 日 17:20 UTC 的团队用量按价约 US$1.50，账单归集约 US$0。此值是团队账务基线，后续按相同口径对比分流后的变化。
- HK1 用 acme.sh 3.1.6 和受限 IAM 完成 DNS-01。上级委派过渡期间，把临时验证 TXT 同步到仍提供权威解析的 Vercel。测试签发和正式签发通过，两边的临时 TXT 均已清理。独立测试实例强制续期后提供了新序列号，测试 CA 此次复用了之前的域名授权。正式证书机构为 Let's Encrypt YE2，有效期至 2027-02-18 16:32:52 UTC。已装正式续期任务，首次实际续期继续观察。[测试 TXT 拨测](https://api.globalping.io/v1/measurements/2lOfJHa0nzqDffJvV00021XXR) · [正式 TXT 拨测](https://api.globalping.io/v1/measurements/2BKrEn8Mkjx3Q1SRG00021XXV)
- 独立 `pond-edge` 与上游自检 timer 已启用。现场用腾讯云 VPC 解析器解析独立 Vercel 目标，保持 SNI、正式 Host 和系统证书链验证。配置包含原 IP 探针及其重载钩子，静态探针 HEAD 仍为 200 和 10,485,760 字节。香港机内以正式域名和 HK1 公网 IP 运行完整 `edge-check.sh` 通过，覆盖动态响应、静态缓存命中、原曲和媒体完整 GET、Range 与 SHA-256。Windows 的域名强制 IP 请求仍拿到 Vercel 的证书指纹，改为以 HK1 IP 建 TLS 并指定 HTTP Host，独立验证了首页、香港回源头、健康路径和音频哈希。生产域名证书经 HK1 真实 SNI 链路验证。
- Route 53 先建独立健康检查 `55a1fa05-5988-5102-0590-fb954ca888ed`，对 HK1 的 443 端口使用 SNI 检查 `/_edge/health`。三个检查区域的六个探针均报告 HTTP 200。根域仍为 Vercel 普通 A。等上级 NS 变化后复测再启用地理规则，之后进入 1 小时与 24 小时观察。外部告警、邮箱、腾讯云预算告警与无密钥镜像待补。
- 本轮 `bash scripts/verify.sh` 退出码 1，仍只有 `src/lib/self-mint` 9 个文件、`src/types` 10 个文件的既有目录超限。类型、Lint、业务检查、生产构建及 Forge 152/152 通过。

### 委派生效与切流前演练

- 约 01:37，深圳和洛杉矶直查 `x.nic.xyz` 均返回四台 Route 53 NS。随后 Google 和 Cloudflare 公共 DNS 均读回新 NS。五个区域的根域 A 均命中 Vercel；部分探针仍命中旧缓存。委派后的 HTTPS 测试在北京、长沙、布法罗和洛杉矶均为 200，广州电信首次解析超时，广州电信及腾讯探针重试均返回 200。首页、`/score/1`、`/echo/1` 与 `/api/ping` 的 TLS 和 200 抽查通过。[上级委派](https://api.globalping.io/v1/measurements/23ueZiCvJtgvR8aKr00021XXd) · [A 记录](https://api.globalping.io/v1/measurements/2nN5fVLc93Ag3OFoN00021XXd) · [HTTPS](https://api.globalping.io/v1/measurements/2QuxUxKaZgkMaKJUJ00021XXd) · [广州复测](https://api.globalping.io/v1/measurements/2lE2bYJ95qQTW56aL00021XXf)
- 香港仍处于切流前。在 01:35:21 加入健康故障标记，六个 Route 53 探针全收到 503。01:37:16 自动移除标记并恢复自检 timer，最迟 01:38:53 六个探针恢复 200。演练中正式站继续走 Vercel。实际地理 DNS 回退需在 Step 8 生效后另验。
- 已用新托管区、两条 Vercel IPv4 和真实健康检查 ID 生成分流及回滚批次，并通过 AWS CLI 本地参数校验。按运维手册，生产地理分流留到白天窗口。播放器继续使用原 Blob 镜像，切流后完成 1 小时与 24 小时观察再切镜像。[运维手册](../../ops/hk-edge/README.md)

### 白天的一次性切流任务

- 用户要求睡眠期间继续推进并在早上验收。已登记本机 Windows 计划任务 `P25-CN-Edge-Cutover-20261121`，触发时间为北京时间 2026-11-21 08:00，任务启动后只允许在 08:00 至 08:30 之间提交生产切流。01:53 读回任务为 Ready，当前仍是双 Vercel A。
- 同一计划任务账号已跑过完整只读预检，退出码为 0。核对了现行 DNS、AWS 账户、六个健康探针、HK1 指标和北京、深圳、南京及美国两地的 HTTPS。窗口外执行测试按预期退出。本机当前接电，自动睡眠已禁用，计划任务沿用现有电源配置。任务依赖本机开机联网且当前账号保持登录。[无人值守预检拨测](https://api.globalping.io/v1/measurements/2OjlRBRnX52y2Ib4Y00021XXs)
- 启动时重新验证以上前置条件。切流后核对权威 DNS 模拟和真实大陆、美国 HTTPS，按首小时采集探针状态、HK1 请求、5xx、缓存命中及分段平均流量峰值。前置检查失败会保留 Vercel。若上线验收失败或监测连续异常，任务会先核对现行 DNS 仍匹配本次批次，再尝试恢复原 A，并记录结果。公网故障切换演练和同源镜像留到各自验收窗口。
- 运行状态和明早验收材料在 `D:/Temp/Hui/pond-p25-morning-20261121/` 下的 `result.json`、`cutover.log` 和 `preflight.log`。计划任务复用现有 AWS 短期登录，不生成额外钥匙。

### 夜间预热与多段音频回归

- 从与正式公开 Blob 源匹配的现行存储重新盘点 `media/`。使用短期 OIDC 读取 99 个对象，合计 32,361,557 字节，逐个对照公开 HEAD 的大小。另从当前仓库音频证据清单取 35 首原曲。
- 首轮预热中，3,966,016 字节的公开媒体样本第二段被 Vercel 改写回源返回为首段，引发 nginx 提前关闭传输。直连 Blob 的 Range 一致。给回源 URL 加入由 nginx 计算的 `pond_slice` 查询参数后，四段及重复请求均返回正确的范围。同步更新 HK1 的媒体缓存键、仓库模板和回归用例。真实完整 GET 与 Blob 逐字节一致，跨 1 MiB 和尾段请求均通过。
- 完整预热重试成功。两首原曲和两个镜像对象的 Range 抽查均返回 206 和香港缓存 HIT。切流任务预检加入实际跨段请求，于 02:07 恢复为 Ready，仍在北京时间 08:00 触发，正式流量暂由 Vercel 处理。[预热日志](<D:/Temp/Hui/pond-p25-morning-20261121/warm.log>)
- P25 的 nginx 集成测试先复现缺少独立分段参数，模板调整后通过。P25 定向测试 12/12 通过。Vercel 直连的同源多段缓存需另外修复并复验，当前播放器继续使用已验证的原 Blob 镜像。

- Vercel 直连修复已做候选验证。以同一生产提交构建暂存版本 `dpl_JBo71Vo9Wsn5srB3oqiPBkC12s5a`，仅给匹配 43 位 txid 的 `/media` 设置 `Vercel-CDN-Cache-Control: no-store`。同一个不带查询参数的 URL，原部署 6 次请求有 5 次返回错误字节范围。候选的四段、重复段和完整 GET 共 6 次均通过状态码、长度、`Content-Range` 和 SHA-256 对照。配置留在本机 `D:/Temp/Hui/pond-p25-morning-20261121/vercel-media-fix.json`。正式域名目前仍绑定 `dpl_Ax4uPxCKNaPRnLtywiwHKcCnm2Zp`，发布候选后需复验正式域名。[候选构建](https://vercel.com/0x991-thomas-projects/ripples-in-the-pond/JBo71Vo9Wsn5srB3oqiPBkC12s5a) · [Vercel 外部改写缓存](https://vercel.com/docs/routing/rewrites#caching-rewrites-to-external-origins)

### 2026-11-21 大陆分流生效

- 08:00 的计划任务通过原根域、六个健康探针、香港跨段 Range 和两地 HTTPS 预检。08:00:32 提交 `C0076327XKWXQ9IEDXCG`，08:01:06.989 达到 `INSYNC`。中国规则指向 HK1 加权记录并评估健康，默认保留两条 Vercel A。最早从 2026-11-22 08:01:07 起评价满 24 小时的数据。
- 切流后首次外部拨测仍命中旧 Vercel A。约 08:02，杭州和深圳到达 HK1 并返回 200，美国两地仍到达 Vercel，南京一次探针超时。之后 `/score/1` 与 `/echo/1` 的大陆两地和美国一地均返回 200，解析目的地符合各自区域。此处验证页面 HTTP 响应。[区域入口](https://api.globalping.io/v1/measurements/2mBUgYyj2lYu7TBNw00021Xdq) · [Score](https://api.globalping.io/v1/measurements/2Ji7r5SBJGWN9Ugob00021Xef) · [Echo](https://api.globalping.io/v1/measurements/2ushpdIxtugsbIi8X00021Xef)
- 用刻意不存在的限流测试路径，从大陆进行三次普通 GET。三个请求都经过 HK1，均带限流响应头。将 HK1 访问样本和同一时段生产 Upstash 的只读扫描对照，匹配到三个不同客户端和三个新增键，采样未出现 HK1 公网 IPv4 的限流键。记录仅保存汇总。[独立限流键抽查](https://api.globalping.io/v1/measurements/2btr2p9iMeJnsaAAr00021Xed)
- 同一工作区使用默认 Turbopack 重新运行 `npm run build`，构建通过。前一轮 Google 字体查询参数错误本次未复现。
- 09:02:59 首小时任务返回 `FIRST_HOUR_COMPLETE`，计划任务退出码 0。北京、长沙、十堰走 HK1，布法罗、洛杉矶走 Vercel，五个 HTTPS 探针均为 200。香港采样共 14 轮、92 个请求、0 个 5xx。14 次可缓存采样均命中，其中包括合成 Range 探针。分段平均出站样本最高 0.018 Mbps。CloudWatch 截至 09:03 共返回 63 个分钟点，最低值均为健康。[首小时最终拨测](https://api.globalping.io/v1/measurements/2hC1bjCy5eIojH7VP00021Xeo)
- 已登记本机一次性采集任务 `P25-CN-Edge-Observe-24h-20261122`，北京时间 2026-11-22 08:06 启动。用同一账号的计划任务完成即时采集测试，验证提前执行会被时间和首小时状态门槛拒绝。输出文件为 `D:/Temp/Hui/pond-p25-observe-20261121/24h-observation.json`，包含香港日志汇总、Vercel 两个回源地址的检查、地域 HTTPS、限流键归因数和团队用量。采集任务依赖本机开机联网，范围仅限观察证据。
- 重新运行 `bash scripts/verify.sh`，类型、Lint、业务检查、生产构建和 152 项合约测试通过。总退出码 1 对应既有的两处目录超限（`src/lib/self-mint` 9 个文件、`src/types` 10 个文件）。

### 2026-11-21 同源音频镜像发布

- 用户授权提前进入 Step 9。11 月 22 日 08:06 的实际 24 小时采集任务仍为 Ready。09:18 的发布时点用于解读观察期间的流量和用量。
- 先把音频分段修复 `dpl_JBo71Vo9Wsn5srB3oqiPBkC12s5a` 绑定到官网。香港与两个 Vercel 入口分别验证 3,966,016 字节样本的四段、重复、跨段、尾段和完整 GET，24 项均与 Blob 逐字节一致。该版本的浏览器仍使用 Blob，可用于同源镜像回滚。仓库根目录增加相同规则的 [vercel.json](../../vercel.json)，待提交到 Git。
- 用现行生产源码 `5492e89` 和该配置构建同源镜像候选，先验证真实播放后再提升到官网。生产变量 `NEXT_PUBLIC_MEDIA_MIRROR_BASE_URL` 单独设为 `https://pond-ripple.xyz/media`，Preview 和 Development 的旧 Blob 值已分别读回核对。正式部署 `dpl_AxmX66aKDozgKeQFthpN5kuex1uG` 于约 09:18 生效。[当前生产部署](https://vercel.com/0x991-thomas-projects/ripples-in-the-pond/AxmX66aKDozgKeQFthpN5kuex1uG)
- 正式域名浏览器通过 Vercel 入口测试 `/score/1` 和 `/echo/1`。两者均可拖动至约 62% 后继续播放，页面异常数为 0。Score 拖动触发非零偏移 Range 并返回 206。Echo 的 16 个音频完整 GET 均返回 200。仅在测试浏览器为一个 Echo 对象注入 404，确认该对象从 Arweave 网关返回 200，其余 15 个音频仍由官网提供。
- 上线后通过香港和两个 Vercel 入口核对 Score 底曲的实际 7,326,016 字节原件，完整 GET 与七次 Range 每条路径均通过，合计 24 项。Echo 的实际 126,402 字节样本在三个入口的完整 GET 和 SHA-256 均与 Blob 一致。香港缓存头与走香港的请求匹配。
- 上线后的四项地域拨测均各有大陆三地到香港、美国两地到 Vercel。两页及 Echo 完整音频为 200，Score 非零偏移为 206。发布前有成都探针走 Vercel 但正常返回，另有一次杭州探针超时。香港路径的浏览器端到端仍待大陆真机验收，本机浏览器网络代理将强制香港入口的测试送到了 Vercel。[Score 页面](https://api.globalping.io/v1/measurements/2Yxvnw66tv4K7WLNP00021Xf4) · [Echo 页面](https://api.globalping.io/v1/measurements/2pyis7GEda3OoSKgj00021Xf4) · [Score 分段](https://api.globalping.io/v1/measurements/2ruxaafjXbuOsmHfP00021Xf3) · [Echo 完整音频](https://api.globalping.io/v1/measurements/2ETYvJohUgDQHuOd800021Xf4)
- 发布后首次 Vercel 生产错误日志抽查返回 0 项。详细证据在 `D:/Temp/Hui/pond-p25-mirror-20261121/`。镜像回滚时将生产变量设回 Blob，并把正式域名切回已修好分段的 `dpl_JBo71Vo9Wsn5srB3oqiPBkC12s5a`。
- 390px 浏览器视口也通过两页播放与拖动。P25 专项 12/12 通过。完整 `bash scripts/verify.sh` 的类型、Lint、业务检查、生产构建及 152 项合约测试通过，退出码 1 来自既有两处目录超限（`src/lib/self-mint` 9 个文件、`src/types` 10 个文件）。

### 2026-11-21 宣发清单第 14 项

**生产故障切换，预检通过，等待低峰窗口**

- 香港直连 `/_edge/health` 为 200。香港及 Vercel 两个固定入口 `/api/ping` 为 200，可信来源分别为 `edge` 和 `direct`。AWS 六个探针均返回 200，间隔 30 秒、阈值三次。正式域名大陆解析及 HTTPS 路径命中香港，美国命中 Vercel。正式页面和 1,024 字节 Score 音频分段均完成基线拨测。[DNS](https://api.globalping.io/v1/measurements/2ffBEu6jxNxU62FRh00021Xfm) · [HTTPS](https://api.globalping.io/v1/measurements/2LNOxvrC2TelzPrfb00021Xfm) · [Score](https://api.globalping.io/v1/measurements/2ExGMH3UL8t1nGT4f00021Xfm) · [Echo](https://api.globalping.io/v1/measurements/2MDjmPGOabOtj6rzS00021Xfm) · [Range](https://api.globalping.io/v1/measurements/2eAFgOheHYRUd6LLA00021Xfm)
- [演练控制脚本](../../ops/hk-edge/drill/Invoke-Drill.ps1) 缺省只做预检。正式运行时按顺序停 nginx、恢复、放 `upstream.failed`、恢复。每轮开始前登记香港主机的 systemd 恢复任务，210 秒触发，独立于当前电脑和 CLI。暂时停用上游自检定时任务，以免自行拉起 nginx 或清除演练标记。恢复仅清除本轮创建的标记，重新启动 nginx 或自检，并验证对外解析、页面和音频请求后才进入下一轮。
- 已在真实香港主机验证无破坏的 systemd 定时触发、过期窗口拒绝，以及无遗留状态时的恢复自检。探针复用试跑曾有两个大陆 HTTPS 测点离线或失败，脚本按未达标处理。正式演练开始前重新验证测点和 AWS 短期授权。两次真实切走和切回时间待记录。

**带宽调档，规则核清，等实例读回和用户选择**

- 最后有记录的申领规格为香港普通 BGP、按量实例、公网按使用流量、50 Mbps。当前环境缺腾讯云 CVM 和费用中心的只读权限，这组参数尚待实例页读回。腾讯云文档允许按流量实例设到 200 Mbps，升档即时生效，调整上限本身不另收费。普通 BGP 香港公开出站价为 ¥1.00/GB，实际单价、报价和出账以账号页面为准。[带宽范围](https://cloud.tencent.com/document/product/213/12523) · [调整计费](https://cloud.tencent.com/document/product/213/10580) · [公网价格](https://cloud.tencent.com/document/product/213/113026)
- 腾讯云控制台选中国香港，查 `ins-7kdhrptu` 的公网带宽和计费模式。用户选定后，在实例行「更多 → 资源调整 → 调整网络」填写 `100 Mbps`，网络保持「按使用流量」，核对报价后按用户选择保存。读回 100 Mbps、原计费方式、操作时间和费用，再验官网 Score/Echo 播放和拖动。若选择临时验收，完成后读回恢复 50 Mbps 的时间。[控制台操作说明](https://cloud.tencent.com/document/product/213/15517)

**监控和续期，节点自检通过，通知与实际续期待验**

- 香港 `pond-edge-upstream.timer` 已启用并运行，最近任务退出码 0。磁盘为 7%、inode 为 3%，两者阈值均为 80%；证书告警阈值为 14 天，六小时去重。节点未配置邮件收件人，当前没有 `mail` 或 `sendmail`。AWS 查询未发现现有 Route 53 CloudWatch 告警。独立大陆外部拨测及收件测试等待监控预算和通知联系人，优先复用 AWS 账号托管调度、Globalping 大陆测点和 SNS 邮件，云端执行。
- 香港正式域名证书通过公网信任链与主机名验证，序列号 `0671353CCC81054B60BCA9B8C2C1F52C95F2`，北京时间 2027-02-19 00:32:52 到期。acme.sh 的 root cron 每日北京时间 01:48、07:48、13:48、19:48 执行，部署钩子包含 nginx 配置检查和重载。acme.sh 记录下次续期时间为 2027-01-19 19:45:03，北京时间首个相应 cron 检查约为 19:48。
- Vercel 两个入口均通过公网信任链和主机名核对，当前证书北京时间 2027-01-16 09:48:10 到期。若在 2027-01-02 起读回的到期日仍未前移，按 14 天阈值检查 Vercel 域名证书状态。
- IP 短期证书独立由 `pond-p25-certbot.timer` 管理，单位包含针对 `pond-p25-ip` 的续期和部署钩子，最近检查正常，下一次为 11 月 21 日 12:17。IP 证书北京时间 11 月 27 日 14:01:34 到期，按半寿期估算约 11 月 24 日 06:01 进入续期窗口，实际受 ACME 续期信息影响。两种证书首次正式续期均须读回续期成功、重载成功、线上序列号变更和新到期日。[Certbot 续期规则](https://eff-certbot.readthedocs.io/en/stable/using.html#renewing-certificates)

**使用量与账单，已取临时样本，等待完整报告**

- 24 小时任务仍为 Ready，北京时间 11 月 22 日 08:06 采集。分流自 08:01:06.989 生效，音频镜像自 09:17:42.752 生效。香港 nginx 日志截至 11 月 21 日 10:03 的临时样本如下。峰值为按整分钟统计的 HTTP 响应体字节折算，腾讯云公网出口峰值和计费流量仍需监控及账单核对。未识别的合成拨测可能包含在其余请求里。

| 观测窗口 | 香港响应体字节 | 每分钟平均峰值 | 其余请求 5xx | 缓存命中 |
| --- | ---: | ---: | ---: | ---: |
| 分流前，含预热与探测 | 367,260,580 | 24.3785 Mbps | 0/88 | 0/1 |
| 分流后至镜像切换前 | 9,404,591 | 1.1977 Mbps | 0/34 | 6/6 |
| 镜像切换后至 10:03 | 12,178,967 | 1.6104 Mbps | 0/36 | 12/12 |

- Vercel 团队同口径账期快照截至 11 月 21 日 09:54，effective cost 约 US$1.50、billed cost 近 US$0，和上线前同口径四舍五入值一致。Vercel 逐日账务接口另一查询返回窗口 11 月 19 日 08:00 到 11 月 21 日 08:00 UTC，effective cost 为 US$1.9112、billed cost 为 US$0.0380。两份都是团队级数据，账期、延迟与抵扣口径不同。日粒度无法识别当天两个变更的精确增量。最终发票、腾讯云实际出站 GB 及费用待核实。[Vercel 用量口径](https://vercel.com/docs/cli/usage)
- Vercel 已出具且最近的两张发票均为 11 月 18 日、状态 paid，合计 US$23.80，早于分流。上线后费用待相应账期发票出具后核查。[Vercel 发票说明](https://vercel.com/changelog/vercel-billing-cli-is-now-available)
- 腾讯云需从费用中心「费用账单 → 账单查看 → 资源账单/明细账单」筛 `ins-7kdhrptu`，取公网出站用量、单价、费用和结算时间。实例监控取相同时段公网出带宽曲线及峰值。补齐后与首个 24 小时日志、Vercel 团队账单分别对照。

验证记录保存在 `D:/Temp/Hui/pond-p25-step14-20261121/`。演练脚本通过语法检查、无授权窗口拒绝、香港主机无故障预检和同测点复测。P25 专项 12/12 通过。完整 `bash scripts/verify.sh` 的类型、Lint、业务检查、生产构建和 152 项合约测试通过，退出码 1 来自既有的 `src/lib/self-mint` 与 `src/types` 目录文件数超限。

### 2026-11-21 演练排期和长期带宽决定

- 用户批准 **11 月 23 日 04:00–04:30（北京时间）**生产两轮演练。香港节点启用一次性 `pond-edge-p25-failover-20261123.timer`，读回下一次触发为当天 04:00，等于 11 月 22 日 20:00 UTC。系统时间同步，定时器为 active/enabled，服务尚未启动。定时器错过窗口时不补跑；控制程序与本机注入脚本各自检查时间范围。
- [香港定时控制程序](../../ops/hk-edge/drill/scheduled.py) 通过香港节点实网预检和窗口外拒绝测试。定时任务独立于本机电脑及 AWS 短期登录，先检查正式域名两条入口再注入故障。每轮 210 秒触发节点独立恢复；首轮必须通过切换与恢复验收，脚本才会开始第二轮。结果、测点编号、逐项时间与恢复事件保存在节点 `/var/lib/pond-edge-drill-20261123/`。AWS 汇总状态由现有 `HealthCheckStatus` 一分钟历史在演练后对照，不把当晚公网结果当作 AWS 状态读回。[AWS 指标说明](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/monitoring-cloudwatch.html)
- 本机取证任务 `P25-CN-Edge-Drill-Collect-20261123` 已通过只读预检，定于 04:45 运行，关机时等下次登录后尝试采集。香港节点独立保存原始证据。采集汇总写入 `D:/Temp/Hui/pond-p25-step14-20261121/drill-collection.json`。AWS 会话若过期，汇总会单列 AWS 历史待取，不影响节点演练与公网取证。
- 用户选择长期 **100 Mbps**、公网继续按使用流量。当前会话没有腾讯云 CVM API 调档授权，节点元数据也未取得可用的实例角色。需在腾讯云控制台先核对现值、计费与报价，只在计费保持按使用流量且无额外调档费时保存 100 Mbps。之后验收控制台读回和两页播放、拖动。预算金额、告警收件人和云端监控费用上限由用户稍后提供。
- 排期验收包括香港实网预检、窗口拒绝、三项本地恢复逻辑检查与 P25 专项 12/12。全量验证的生产构建及 152 项合约测试通过，仍因既有的 `src/lib/self-mint` 和 `src/types` 目录超限退出 1。证据为本机 `D:/Temp/Hui/pond-p25-step14-20261121/` 下的 `scheduled-node.log`、`scheduled-logic-smoke.log` 与 `verify-scheduled.log`。

### 2026-11-21 独立自动恢复验收补充

- 11 月 23 日 04:00–04:30（北京时间）仍执行原两轮。首轮停 nginx，原恢复流程照常。第二轮模拟回源失败，公网确认切走后等待 210 秒独立恢复定时器清除本轮标记、启动自检。
- 第二轮以本轮标识、定时器恢复记录、本机 HTTPS 200 和公网回到香港作为证据。等待到期或确认出错时执行原有主动恢复，记录该项未通过。香港节点新脚本已校验安装，窗口外拒绝和实网预检通过，定时器读回仍为 04:00。实际演练和取证待原窗口。
