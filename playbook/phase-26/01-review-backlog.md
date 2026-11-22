# P26 — 审核维修清单

> 本表承接 2026-11-14 全仓审核。42 项有本地实现，37 项验证关闭，5 项待人工补验（R05、R07、R10、R28、R30）。具体校验见 [验收记录](02-verification.md)。P1/P2/P3 为严重程度。完整触发、影响、证据与维修方向见 [审核报告](../../reviews/2026-11-14-full-code-review.md)。

开修时以当前代码重新复现，核对其他阶段是否已经修复；不要把审核中的定位行号当作永远不变的坐标。每次只推进一个独立小闭环。

| 编号 | 优先级 | 问题 | 状态 | 修复与验证记录 |
|---|---|---|---|---|
| R01 | P1 | 失败交易不能作为释放跨链铸造占用的充分证据 | 已验证关闭（隔离库） | 最终确认区块校验授权截止及订单映射。迁移 065 的乱序签发并发通过，旧请求被拒绝，截止时间和摘要保留新值。[隔离库验收](02-verification.md#2026-11-21-postgresql-隔离验收) |
| R02 | P1 | 长期未结束的开包订单会一直占住对账队首 | 已验证关闭（隔离库与本地链） | 实际 cron 第一轮把五笔等待订单移到队尾，第二轮识别第六笔链上已换持有人并写回 `HOLDER_CHANGED`。[轮转日志](../../reviews/evidence/p26-closeout/r02-isolated.log) |
| R03 | P1 | 升级固定在已知漏洞范围内的Next版本 | 已验证关闭（本地） | Next.js 16.4.6、sharp 0.35.5、eslint-config-next 16.1.6。锁文件与安装版本一致，Lint、类型和生产构建均通过。[本地验收](02-verification.md#2026-11-21-r03-lint-兼容与本地验收) |
| R04 | P2 | 不要用当前持有人否定已经成功的铸造 | 已验证关闭（隔离库与本地链） | 实际 API 签发后在 Anvil 铸造并转移，再报原铸造交易。订单成功，原始接收人、铸造哈希和区块与库一致。[事件对账](../../reviews/evidence/p26-closeout/r04-isolated-live.log) |
| R05 | P2 | 录音预览需绑定具体录音和可见页面 | 浏览器专项通过，真机待验 | 同曲两录音按实际音效区分。浏览器派发隐藏事件和站内离页后均停止试听。局域网入口在手机视口已能首次播放。真机系统后台待验。[录音复测](../../reviews/evidence/p26-closeout/recordings-restored.log) · [局域网初播](../../reviews/evidence/p26-closeout/phone-browser-built.log) |
| R06 | P2 | 预览前按按下时间排序录音事件 | 已验证关闭（本地） | 原始事件逆序，Edge 实际音源按按下时序触发。[录音日志](../../reviews/evidence/p26-browser/recordings-recheck.log) |
| R07 | P2 | 拒绝钱包后保留ETH开包重试入口 | 本地链通过，真实扩展待验 | Edge 模拟 EIP-1193 拒签后无哈希，继续入口保留。重试使用同一订单，由本地测试账户发出真交易，合约回执和对账成功。留 #263008 给真实扩展。[真实合约日志](../../reviews/evidence/p26-closeout/r07-r19-real-pack-recheck.log) |
| R08 | P2 | 补足球数时不要重写正式曲目身份 | 已验证关闭（本地） | 隔离库 30 首对应首页 30 个不同 DOM 标识，旧版 SVG 也显示 30 首且与数据库曲名一致。[首页日志](../../reviews/evidence/p26-browser/interaction-keys.log) · [旧版日志](../../reviews/evidence/p26-browser/legacy.log) |
| R09 | P2 | 动态导入完成后注册按键前检查组件是否仍挂载 | 已验证关闭（浏览器） | 在 Edge 控制动态导入返回后的时序，先从 `/v1` 离页再放行，两次开发模式回调均取消注册。正常挂载按键渲染节点。[切页日志](../../reviews/evidence/p26-closeout/r09-browser-confirm.log) |
| R10 | P2 | 按最终屏幕坐标剔除平移或缩放后的旧版球体 | 浏览器专项通过，真机待验 | 向 Edge 内实际 D3 绑定发送鼠标事件后，平移 640×230 像素时 30 球被剔除，Escape 归位后全部恢复。离线已覆盖缩放和边界。真机双指缩放和平移待验。[浏览器日志](../../reviews/evidence/p26-closeout/r10-browser-geometry.log) |
| R11 | P2 | 持有人快照读取失败时应停止创建可分发空投 | 已验证关闭（隔离库） | 迁移 069 同事务写入名单与轮次。隔离库确认成功提交完整名单，中途故障回滚名单与轮次，空名单拒绝。[隔离库验收](02-verification.md#2026-11-21-postgresql-隔离验收) |
| R12 | P2 | 把已计算的唱片队列分布写入健康响应 | 已验证关闭（离线） | 实际健康路由在受控数据库输入下分别返回队列分布、全零分布和查询异常的 null。[离线日志](../../reviews/evidence/p26-closeout/offline.log) |
| R13 | P2 | OP收藏完成后同步更新本地等待状态 | 已验证关闭（浏览器、隔离库与本地链） | 实际页面一次提交，真实 SBT 回执成功，隔离库写入收藏事件。保持页面打开时批量轮询把等待状态变成已收藏。[收藏日志](../../reviews/evidence/p26-closeout/r13-op-track6.log) |
| R14 | P2 | 代码约束钩子需要识别实际app目录 | 已验证关闭（离线） | 真实钩子入口验证 app/api 与 src/app/api 的 270 行上限、目录豁免、禁用调用及 cron 例外。[离线日志](../../reviews/evidence/p26-closeout/offline.log) |
| R15 | P2 | 快照发布的 INSERT 触发器拒绝所有第二次修订 | 已验证关闭（隔离库） | 迁移 066 区分首版 INSERT 与后续 UPDATE。首版、第二版及幂等复用通过，旧版本与直接回退均被拒绝。[隔离库验收](02-verification.md#2026-11-21-postgresql-隔离验收) |
| R16 | P2 | ETH 自付准备的每小时限额可被不同草稿并发穿透 | 已验证关闭（隔离库） | 迁移 067 同一用户串行核对额度。仅余一笔时并发四草稿，成功一笔，其他限流。重试返回原订单。[隔离库验收](02-verification.md#2026-11-21-postgresql-隔离验收) |
| R17 | P2 | 订单弹窗应在异步内容挂载后接管键盘焦点 | 已验证关闭（本地） | Edge 键盘顺逆环绕及 Escape 还原均通过。[钱包日志](../../reviews/evidence/p26-browser/wallet-gateway.log) |
| R18 | P2 | 充值后应重新读取余额而非复用永久交易计划 | 已验证关闭（本地） | 模拟钱包读取真实 Anvil 余额。补足测试余额后重新估算并启用提交。[钱包日志](../../reviews/evidence/p26-browser/wallet-gateway.log) |
| R19 | P2 | 开包详情与操作面板应共享同一份状态 | 已验证关闭（浏览器、隔离库与本地链） | 详情与操作面板只发一次初始状态请求。实际合约开包后，同页同步显示已开通和两项素材，链上账户、余额、回执及库中 `opened` 一致。[开包日志](../../reviews/evidence/p26-closeout/r07-r19-real-pack-recheck.log) |
| R20 | P2 | 恢复录音行时应还原已保存的自动开包选择 | 已验证关闭（本地） | 隔离数据库真实保存及删除意图，刷新恢复当前勾选值。[录音日志](../../reviews/evidence/p26-browser/recordings-recheck.log) |
| R21 | P2 | 不要把 noopener 的空返回值当成分享窗口被拦截 | 已验证关闭（本地） | Edge 校验分享及复制，模拟窗口返回空值后保持当前页面。[页面日志](../../reviews/evidence/p26-browser/visual-tail-final.log) |
| R22 | P2 | 窗口缩小时同步 Score 播放球的物理边界和锚点 | 已验证关闭（本地） | 播放中实测桌面到手机视口变化及恢复，三项缩放离线回归通过。[截图](../../reviews/evidence/p26-browser/score-mobile.png) |
| R23 | P2 | OP Sepolia 页面读取固定 OP 主网快照后重标资产身份 | 已验证关闭（本地） | 数字短链与 Sepolia 长链分别读取隔离库中对应坐标的快照。[页面日志](../../reviews/evidence/p26-browser/visual-tail-final.log) |
| R24 | P2 | 流式底轨结束后时间线无法推进到音效尾声结束 | 已验证关闭（本地） | Edge 实际音频底轨结束后尾音推进，期间可暂停、恢复，播完可重播。[页面日志](../../reviews/evidence/p26-browser/visual-tail-final.log) |
| R25 | P2 | 永久 Score decoder 按按键时长计算结尾会截断音效尾音 | 已验证关闭（独立播放器） | Edge 读取 v3 资源并验哈希，2 秒底轨与 4 秒音效实测播完至 4700ms。已上传的 Arweave 旧文件为不可变版本。[播放日志](../../reviews/evidence/p26-closeout/r25-decoder-final.log) |
| R26 | P2 | 开关扭曲水面时遗漏手建 GPU 场景资源释放 | 已验证关闭（浏览器） | 在 `/test1` 关闭扭曲后，两个已挂载 quad 的几何体和材质发出释放事件。重开后站内离页也完整释放。[释放日志](../../reviews/evidence/p26-closeout/r26-browser-final.log) |
| R27 | P2 | 重置 P9 场次时同步清理消费者提交缓存 | 已验证关闭（浏览器） | 同一 Score 播完重播，FX13 两次触发成功并使用不同声部种子。25 个相同微光消费者两轮均有提交。[重播日志](../../reviews/evidence/p26-closeout/r27-browser-media.log) |
| R28 | P2 | 详情模式仍需记录拖动阈值，避免滑动被当成播放 | 手机视口通过，真机待验 | Edge 触摸输入拖动超过阈值未激活。两指缩放触发实际手势信号且未选曲，随后轻点进入曲号 21。真机待验。[双指日志](../../reviews/evidence/p26-closeout/r28-pinch.log) |
| R29 | P2 | 为音乐圆保留 click 激活路径 | 已验证关闭（本地） | Lens 的无焦点辅助技术样式 click 和原生 Enter 按各自球体写回不同曲号。[交互日志](../../reviews/evidence/p26-browser/interaction-keys.log) |
| R30 | P2 | 持续低于 10fps 时也应触发自动降清晰度 | 低帧率通过，真机待验 | Edge 模拟持续低帧率，实际 5fps 时 DPR 从 2 降到 1.5。真机显隐恢复待验。[交互日志](../../reviews/evidence/p26-browser/legacy.log) |
| R31 | P2 | 调整窗口尺寸后刷新聚类力缓存 | 已验证关闭（浏览器） | `/test1` 和 `/test3` 均实测竖屏与横屏视口变化，30 个节点在各自新锚点上获得的聚类速度为零。[布局日志](../../reviews/evidence/p26-closeout/r31-browser-confirm.log) |
| R32 | P2 | 修正星河塘底星点的阈值分支 | 已验证关闭（浏览器 WebGL） | 用原 GLSL 在 Edge 采样像素，14,913 个低值点无星，980 个高值点有星，6,559 个无星点处保留邻域光晕。零阈值违例。[着色器日志](../../reviews/evidence/p26-closeout/r32-browser.log) |
| R33 | P2 | 素材交易回滚后清除旧发送戳，才能执行重试 | 已验证关闭（隔离库与本地链） | 真实回滚收据使队列清空哈希和发送时间。相同订单重发成功，余额为 1。未发送可回队，广播未知继续进入人工核查。[重试日志](../../reviews/evidence/p26-closeout/r33-isolated-success.log) |
| R34 | P2 | 预算耗尽退出前撤销尚未上传的 Echo 账本占用 | 已验证关闭（隔离库） | 原版 068 可误撤销已开始但无交易编号的上传。增加持久化开始标记后，通过撤销重领、租约校验、历史保护及开始/撤销双向竞态。[隔离库验收](02-verification.md#2026-11-21-postgresql-隔离验收) |
| R35 | P2 | 浏览器首枚验收完成后因 rm 未导入而总是异常退出 | 已验证关闭（浏览器） | 实际审计脚本用本地 Echo 合约及核对过哈希的 36 段音频跑完桌面、手机视口，退出 0，两个中间 JSON 均已删除。[审计报告](../../reviews/evidence/p26-closeout/r35-recheck/browser-audit.json) · [清理读回](../../reviews/evidence/p26-closeout/r35-cleanup-final.log) |
| R36 | P2 | 测试开包脚本允许把固定测试素材永久写入主网 Score | 已验证关闭（离线） | 实际脚本拒绝两种主网输入和 RPC 链 ID 不一致，在初始化钱包前退出。[离线日志](../../reviews/evidence/p26-closeout/offline.log) |
| R37 | P2 | 续传复用旧条目前应核对当前文件的内容哈希 | 已验证关闭（离线） | 实际脚本复用完整账本，哈希、字节数、类型、交易编号或待确认状态各自阻止新上传。[离线日志](../../reviews/evidence/p26-closeout/offline.log) |
| R38 | P2 | 充值确认超时后应对账既有交易而非重跑转账 | 已验证关闭（离线） | 实际脚本按既有哈希恢复 Turbo 对账，测试断言转账调用为零。[离线日志](../../reviews/evidence/p26-closeout/offline.log) |
| R39 | P2 | 把进入error状态的首声样本判为失败 | 已验证关闭（本地） | 修正测量所读的页面元素后，Edge 冷热两次播放错误均明确标为无效，测量脚本按预期退出 1。[故障样本](../../reviews/evidence/p26-browser/first-sound-error.json) |
| R40 | P2 | 移除转场启动时重复注册的动画帧 | 已验证关闭（离线） | 真实 Hook 只排一个启动动画帧。卸载后执行旧回调也不会继续调度或更新页面。四项转场回归通过。[离线日志](../../reviews/evidence/p26-closeout/offline.log) |
| R41 | P3 | 在跳过注释前检测占位标记 | 已验证关闭（离线） | 真实钩子入口拦截行注释及块注释中的占位，允许普通说明注释。[离线日志](../../reviews/evidence/p26-closeout/offline.log) |
| R42 | P3 | 原型复制回调需在 await 前保存按钮节点 | 已验证关闭（本地） | Edge 测试异步剪贴板成功和拒绝，反馈及完整内容回显均通过。[交互日志](../../reviews/evidence/p26-browser/interaction-final.log) |

## 记录规则

- 原始 R 编号保留；关闭时填写修复提交或文件位置、验证命令/证据、实际结果和未覆盖范围。
- “已修”与“已验证关闭”分开；已由其他改动修复仍需补验并链接对应记录。
- 条件性路径或未使用工具先记录适用范围；延期/接受风险由用户决定并留依据。
- 两项未调用第三方工具边界只作报告附录，未来触及时再决定是否追加维修任务。
