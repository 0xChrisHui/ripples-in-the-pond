# MAINNET-RUNBOOK — OP 主网部署流程

> Phase 6 Track C 产出，P12 Track B（B4）按 B-0 拍板全面更新（2026-07-19）。
> 主网部署严格按此清单执行。测试网可走简化模式（deployer = admin = minter，
> env 不设 ADMIN/MINTER 自动回退，脚本 `DeployBase._resolveRoles` 内置）。
>
> **本版关键变化（对旧版）**：① 3 个合约（不部署 AirdropNFT，B-0 #9）② admin = 独立普通钱包
> （≠ 冷钱包/多签，B-0 #8 + 2026-07-19 用户拍板）③ 编译器已 pin（CT-11）④ ScoreNFT
> name/symbol 走 env（CT-1）⑤ MaterialNFT 部署后 setURI→freezeURI（CT-8）⑥ 每合约 verify（SR-P1-13）。

---

## 0. 部署 = 3 个合约（B-0 #9）

| 合约 | 类型 | 部署脚本 |
|---|---|---|
| MaterialNFT | ERC-1155（素材/曲目） | `script/Deploy.s.sol` |
| ScoreNFT | ERC-721（乐谱） | `script/DeployScore.s.sol` |
| MintOrchestrator | ScoreNFT 前台薄壳 | `script/DeployOrchestrator.s.sol` |

### 2026-08-23 OP Mainnet 部署记录

| 合约 | 主网地址 | 部署区块 | 验证 |
|---|---|---:|---|
| MaterialNFT | `0x03504aeb95EbE3DC8c427b7b147f873F9948a299` | `155933141` | OP Etherscan 源码验证通过；永久 URI 已冻结 |
| ScoreNFT | `0xAc3F7471A4e1f5952b4c8f56521af46d6c20A4AA` | `155933187` | OP Etherscan 源码验证通过 |
| MintOrchestrator | `0x406519962cDD1673D30fEcC13c4B6f7Af87Ba1dA` | `155933224` | OP Etherscan 源码验证通过 |

最终权限已链上核验：admin 持三个合约的 `DEFAULT_ADMIN_ROLE`；operator 持
MaterialNFT / MintOrchestrator 的 `MINTER_ROLE`；MintOrchestrator 持 ScoreNFT 的
`MINTER_ROLE`；deployer 不再持任何 admin/minter 权限。

**AirdropNFT 主网不部署**（B-0 #9：省 gas 省面，将来要用再单独部署）。`DeployAirdropNFT.s.sol`
已加主网护栏（chainid 10 直接 revert）。`process-airdrop` cron 主网**不配置**、`AIRDROP_ENABLED` **不设**。

---

## 1. 权限模型（B-0 #8 拍板，2026-07-19）

| 角色 | 钱包类型 | 权限 | 私钥位置 |
|---|---|---|---|
| **admin** | **独立普通钱包**（≠ 铸造热钱包；非硬件/多签） | `DEFAULT_ADMIN_ROLE`（治理：增删角色 / MaterialNFT setURI+freezeURI） | 用户本地电脑，**绝不进 Vercel/.env.local/聊天** |
| **minter** | 运营热钱包（= `OPERATOR_PRIVATE_KEY` 派生地址） | `MINTER_ROLE`（mint + setTokenURI） | Vercel env + `.env.local` |
| **deployer** | 一次性部署钱包 | 部署时临时持有，脚本内即移交 admin 并 revoke 自己 | 部署完即销毁（§4.4） |

- **红线（已写进 `DeployBase._assertMainnetRoles`，主网部署即校验）**：admin **绝不等于** minter；
  admin/minter 都 ≠ deployer；都非零。任一踩线 → 部署脚本 revert，不会误配。
- 热钱包被盗 ≠ 合约治理被盗（admin 独立，且在本地）。deployer 私钥用完即抛。
- **升级路径**：admin 后续可升硬件钱包/Safe/renounce（部署后再定，不阻塞上线）。
- **admin 操作靠 Claude 逐步带**（用户"自己记不住"）：所有需要 admin 的动作见 §6 逐步命令。

---

## 2. 部署前准备

### 2.1 钱包准备

> **2026-07-28 已生成**（`cast wallet new`，私钥存 `C:\Users\Hui\.ripples-secrets\`，不进 git/env/聊天；已 verify 私钥派生地址一致）。三者两两不同已自查通过。

- [x] **admin 钱包** = `0x305Ef22382A850f6FC5Fd1a15A76d75db3a42722`（`admin-wallet.json`）；2026-08-23 已到账 0.00005 OP ETH
- [x] **minter 钱包** = `0x306D3A445b1fc7a789639fa9115e308a34231633`（现运营热钱包 = `OPERATOR_PRIVATE_KEY` 派生）；已到账 0.01 OP ETH
- [x] **deployer 钱包** = `0x96aAfd4817BCF9971B54B5aC180D20a47F462162`（`deployer-wallet.json`）；按实时全费估算已到账 0.0001 OP ETH，用后销毁
- [x] 三者地址两两不同（脚本会强校验，此处已自查）

### 2.2 环境变量（`.env.local`，部署机本地）
```
DEPLOYER_PRIVATE_KEY=0x...      # 一次性部署钱包私钥（从 .ripples-secrets\deployer-wallet.json 取，deploy 日临时填，§4.4 用后删）
ADMIN_ADDRESS=0x305Ef22382A850f6FC5Fd1a15A76d75db3a42722   # 独立普通钱包地址（只填地址，私钥不进这里）
MINTER_ADDRESS=0x306D3A445b1fc7a789639fa9115e308a34231633  # 运营热钱包地址（= OPERATOR_PRIVATE_KEY 派生地址，须一致）
ALCHEMY_RPC_URL=https://opt-mainnet.g.alchemy.com/v2/...
NEXT_PUBLIC_CHAIN_ID=10         # OP Mainnet
# CT-1：ScoreNFT 永久 name/symbol（主网缺这两个 → DeployScore 直接 revert，防焊错名）
SCORE_NFT_NAME=Ripples in the Pond
SCORE_NFT_SYMBOL=RPIP
# CT-15：35 份永久 metadata 的 Arweave manifest；构造时直接焊入，admin 核对后 freeze
MATERIAL_URI=ar://2LvJ7-D9xneN0McL5-zycmO_su0c3nUFfktmxZgbf28/{id}.json
```
> ⚠ `MINTER_ADDRESS` 必须 == `OPERATOR_PRIVATE_KEY` 派生地址。不一致则 hasRole 验收全过、
> 但 cron 发交易全 revert（cron 用 OPERATOR 私钥签，合约认 MINTER_ADDRESS）。用
> `cast wallet address --private-key $OPERATOR_PRIVATE_KEY` 核对。

### 2.3 编译 + 测试（编译器已 pin，CT-11）
```bash
cd contracts
forge test          # 42 tests 全绿
forge build         # solc 0.8.33 / evm cancun / optimizer 200（foundry.toml 已钉死）
```
**全绿才能进入下一步。** `foundry.toml` 的 pin 保证部署字节码与 §5 verify 复现一致。

---

## 3. 部署顺序（3 个合约 + 授权 + verify）

> 脚本已接入 `DeployBase`：主网自动强校验角色红线；ScoreNFT/MaterialNFT 部署即把
> `DEFAULT_ADMIN_ROLE` 移交给 `ADMIN_ADDRESS`（先 grant 链上验成功、再 revoke deployer）。

### 3.1 MaterialNFT
```bash
cd contracts
forge script script/Deploy.s.sol --rpc-url $ALCHEMY_RPC_URL --broadcast -vv
```
记录输出：`MaterialNFT: 0x...`

### 3.2 ScoreNFT
```bash
forge script script/DeployScore.s.sol --rpc-url $ALCHEMY_RPC_URL --broadcast -vv
```
记录输出：`ScoreNFT: 0x...`（脚本会打印 Name = "Ripples in the Pond" / Symbol = "RPIP"，核对）

### 3.3 MintOrchestrator
```bash
SCORE_NFT_ADDRESS=<ScoreNFT 上一步输出> \
  forge script script/DeployOrchestrator.s.sol --rpc-url $ALCHEMY_RPC_URL --broadcast -vv
```
记录输出：`MintOrchestrator: 0x...`

**注意**：脚本会尝试 `ScoreNFT.grantRole(MINTER_ROLE, orchestrator)`，但 3.2 部署时 deployer
在 ScoreNFT 上的 admin 已移交给 `ADMIN_ADDRESS` 并被 revoke → 脚本 log：
```
[!] deployer lacks ScoreNFT.DEFAULT_ADMIN_ROLE
    admin must run: cast send <ScoreNFT> 'grantRole(...)' ...
```
→ 这一步由 **admin 钱包手动补**，见 §6.1（这是"找 Claude"最关键的一步：不补，铸造全断）。

### 3.3.2 全角色验收（3.3.1 admin 授权后执行一次）

把 `<...>` 替换成实际地址，逐条跑，全部符合预期才算通过，否则**立刻停**：
```bash
# ── ScoreNFT ──
# 1. admin 持 DEFAULT_ADMIN_ROLE（治理权在独立钱包） → 期望 true
cast call <ScoreNFT> "hasRole(bytes32,address)(bool)" \
  0x0000000000000000000000000000000000000000000000000000000000000000 <ADMIN_ADDRESS> --rpc-url $ALCHEMY_RPC_URL
# 2. MintOrchestrator 持 MINTER_ROLE（能 mint+setTokenURI） → 期望 true
cast call <ScoreNFT> "hasRole(bytes32,address)(bool)" \
  $(cast keccak "MINTER_ROLE") <MintOrchestrator> --rpc-url $ALCHEMY_RPC_URL
# 3. deployer 已被 revoke DEFAULT_ADMIN_ROLE → 期望 false
cast call <ScoreNFT> "hasRole(bytes32,address)(bool)" \
  0x0000000000000000000000000000000000000000000000000000000000000000 <DEPLOYER_ADDRESS> --rpc-url $ALCHEMY_RPC_URL
# ── MaterialNFT ──
# 4. minter 热钱包持 MINTER_ROLE → 期望 true
cast call <MaterialNFT> "hasRole(bytes32,address)(bool)" \
  $(cast keccak "MINTER_ROLE") <MINTER_ADDRESS> --rpc-url $ALCHEMY_RPC_URL
# 5. admin 持 MaterialNFT DEFAULT_ADMIN_ROLE（能 setURI+freezeURI） → 期望 true
cast call <MaterialNFT> "hasRole(bytes32,address)(bool)" \
  0x0000000000000000000000000000000000000000000000000000000000000000 <ADMIN_ADDRESS> --rpc-url $ALCHEMY_RPC_URL
# 6. deployer 已被 revoke（Material） → 期望 false
cast call <MaterialNFT> "hasRole(bytes32,address)(bool)" \
  0x0000000000000000000000000000000000000000000000000000000000000000 <DEPLOYER_ADDRESS> --rpc-url $ALCHEMY_RPC_URL
```
> `cast call` 返回 hex：`0x...0001 = true`，`0x...0000 = false`。

---

## 4. 部署后

### 4.1 `.env.local` + Vercel env 同步（每枚 NFT 永久值，务必读回确认）
- [x] `NEXT_PUBLIC_SCORE_NFT_ADDRESS` = ScoreNFT 新地址
- [x] `NEXT_PUBLIC_ORCHESTRATOR_ADDRESS` = Orchestrator 新地址
- [x] `NEXT_PUBLIC_MATERIAL_NFT_ADDRESS` = MaterialNFT 新地址
- [x] `NEXT_PUBLIC_CHAIN_ID=10`
- [x] **`NEXT_PUBLIC_APP_URL=https://pond-ripple.xyz`**（每枚 NFT 的 `external_url` 来源；
      漏配即第一枚 smoke NFT 永久写错域名。Codex 发现 runbook 旧版漏列此项）
- [x] server-only 三项**逐环境读回确认**（`npm run env-sync` 现已把这些纳入白名单可比对）：
      `SCORE_DECODER_AR_TX_ID` / `SOUNDS_MAP_AR_TX_ID`（钉进每枚 NFT，三环境须一致）
- [x] ~~`AIRDROP_NFT_ADDRESS`~~ 不设（不部署 AirdropNFT）。代码读的 env 名是
      `NEXT_PUBLIC_AIRDROP_NFT_ADDRESS`（旧 runbook 写错为 `AIRDROP_NFT_ADDRESS`）——留空即可，
      `contracts.ts` 已惰性处理不抛错
- [x] Vercel Production env 全部同步 → **Redeploy（不带 Build Cache）**

### 4.2 cron-job.org 验证（4 个 active，≥5 分钟全绿）
- [x] process-mint-queue
- [x] process-score-queue
- [x] sync-chain-events
- [x] check-balance
- [x] **process-airdrop：不存在 / 保持暂停**（验证不可触发）

### 4.3 端到端 smoke（真 gas）
- [x] 真实账号登录 → 收藏素材 → /me 显示 success（MaterialNFT #24/#7/#34）
- [x] 草稿铸造 → 4 步 cron 推进 → `/score/1` 公开页可播放（ScoreNFT tokenId 1）
- [x] `/score/1` 分享 OG 图片 200；metadata `external_url` 指生产域名；animation_url 浏览器播放正常

### 4.4 销毁 deployer 私钥
- [x] 确认一次性 deployer 私钥未进入 Vercel；部署时仅从仓库外钱包文件临时读取
- [x] deployer 剩余 `0.000098861219548476 ETH` 转回 operator（tx `0x1b7b...ef00`），保留约 `0.000000999038 ETH` 尘埃
- [x] 完整权限矩阵与 `uriFrozen` 复核通过后，删除 `C:\Users\Hui\.ripples-secrets\deployer-wallet.json`；admin 钱包备份未动

---

## 5. 合约 verify（SR-P1-13，每个合约部署后做）

编译器已 pin（§2.3），verify 用同一套设置复现字节码。Etherscan V2 key 存在仓库外；部署日由 Codex 读取后只注入当前 shell，禁止 `echo`。构造参数需 abi-encode：
```bash
# Git Bash：从仓库外读取，退出当前 shell 后变量失效
ETHERSCAN_API_KEY="$(tr -d '\r\n' < /c/Users/Hui/.config/ripples-in-the-pond/etherscan-api-key.txt)"
test -n "$ETHERSCAN_API_KEY"

# MaterialNFT(string uri_, address minter)
cast abi-encode "constructor(string,address)" "$MATERIAL_URI" <MINTER_ADDRESS>
forge verify-contract <MaterialNFT> src/MaterialNFT.sol:MaterialNFT \
  --chain optimism --etherscan-api-key "$ETHERSCAN_API_KEY" \
  --constructor-args <上一步输出> --watch

# ScoreNFT(string name_, string symbol_, address minter)
cast abi-encode "constructor(string,string,address)" "Ripples in the Pond" "RPIP" <MINTER_ADDRESS>
forge verify-contract <ScoreNFT> src/ScoreNFT.sol:ScoreNFT \
  --chain optimism --etherscan-api-key "$ETHERSCAN_API_KEY" \
  --constructor-args <上一步输出> --watch

# MintOrchestrator(address scoreNftAddress)
cast abi-encode "constructor(address)" <ScoreNFT>
forge verify-contract <MintOrchestrator> src/MintOrchestrator.sol:MintOrchestrator \
  --chain optimism --etherscan-api-key "$ETHERSCAN_API_KEY" \
  --constructor-args <上一步输出> --watch
```
> verify 失败最常见 = 构造参数没对上，或 foundry.toml 的 pin 被改动。三个都 verify 成功
> （OP Explorer 显示绿勾）才算部署闭环。

---

## 6. admin 操作手册（用独立 admin 钱包，"找 Claude" 逐步带）

> admin 私钥留本地，用 `cast send ... --private-key <ADMIN_PRIVATE_KEY>`（**私钥只在本地命令行，
> 绝不进 .env.local / Vercel / 聊天**）。以下每条给完整命令，照抄替换尖括号即可。

### 6.1 授权 Orchestrator 能铸 ScoreNFT（部署日必做，否则铸造全断）
```bash
cast send <ScoreNFT> "grantRole(bytes32,address)" \
  $(cast keccak "MINTER_ROLE") <MintOrchestrator> \
  --rpc-url $ALCHEMY_RPC_URL --private-key <ADMIN_PRIVATE_KEY>
```
验收：§3.3.2 第 2 条 hasRole = true。

### 6.2 MaterialNFT 核对最终 URI 并封条（CT-8，开铸前做）
```bash
# ① 构造时已写最终值；先读 token 1，必须精确等于 $MATERIAL_URI
cast call <MaterialNFT> "uri(uint256)(string)" 1 --rpc-url $ALCHEMY_RPC_URL
# ② 一次性封条：此后任何人（含 admin）都改不了素材 NFT metadata
cast send <MaterialNFT> "freezeURI()" \
  --rpc-url $ALCHEMY_RPC_URL --private-key <ADMIN_PRIVATE_KEY>
# ③ 确认已封 → 期望 true
cast call <MaterialNFT> "uriFrozen()(bool)" --rpc-url $ALCHEMY_RPC_URL
```
> `MATERIAL_URI` 已于 2026-08-23 生成并上传：35 个 SVG 封面 + 35 份 metadata；
> 样本 metadata、封面、音频已在 Arweave 网关读回。freeze 前仍须逐字核对链上返回值。

### 6.3（可选，将来）admin 升级 / 交权 / renounce
- 升 Safe/硬件：把 `DEFAULT_ADMIN_ROLE` grant 给新 admin、再从旧 admin revoke（先 grant 验成功再 revoke）。
- renounce（彻底放弃治理）：`renounceRole(DEFAULT_ADMIN_ROLE, <ADMIN_ADDRESS>)`——之后**再也无法**
  增删任何角色（含撤销被盗的 minter），需要时才做，找 Claude 评估。

---

## 7. 评估留档（CT-13 / CT-14）

- **CT-13 Orchestrator 权限面**：Orchestrator 自身持 ScoreNFT 的 `MINTER_ROLE`（含 setTokenURI 能力），
  cron 经 Orchestrator 铸造。热钱包（minter）泄露只能调 Orchestrator.mintScore（受 orderId 幂等约束）
  与 ScoreNFT.setTokenURI（但 `_uriSet` 已锁"首写一次"）→ **结论：接受现状**，无需额外收敛；
  真出事走 admin 撤销 Orchestrator 的 MINTER_ROLE。
- **CT-14 contractURI / ERC1155Supply**：合集级 metadata（contractURI）与 1155 总量查询（ERC1155Supply）
  **本版不加**——OpenSea 合集信息可后台配置，总量走链下监控（B-0 #2）。**结论：不做，留档**；
  将来要合集级 metadata 只能新部署（合约不可升级），届时评估。

---

## 8. 紧急回滚

- 合约部署**不可回滚**（Solidity 不可改）。补救 = 走 §3 部一组新合约 + 切 env，代价 = 用户体感
  "NFT 消失"（旧藏品搁浅旧合约）。视为灾难选项——宁可推迟部署日，不带犹豫上链。
- 前端可随时 Vercel instant rollback，链上分毫不动。
- ⚠ env 回切 ≠ 数据恢复：链衍生数据（队列/唱片页）若已清，回切 env 也回不去 → 真正的回滚保险 =
  部署日步骤 0 的 **DB 快照 + Vercel env 快照**（详见 `playbook/phase-12/40-d-cutover-week1.md` D2/D3）。

---

## 9. DB 快照与恢复（P12 C5；C-0 #2 拍板方案③=手动导出 + 部署日全量快照）

**为什么不是 pg_dump**：本机无 PostgreSQL 客户端，且 Supabase Free 无 PITR。改用
service-role key 走 PostgREST 全表导出 JSON —— 表结构本就在 `supabase/migrations/`（git 里），
**结构（git）+ 数据（JSON）合起来 = 完整可恢复备份**。

### 9.1 执行快照

```bash
python <脚本> "$NEXT_PUBLIC_SUPABASE_URL" "$SUPABASE_SERVICE_ROLE_KEY" "C:/Users/Hui/ripples-backups/<时间戳>"
```

- 脚本逻辑：14 张表逐表 `select=*`，每页 1000 行翻页到底，逐表写 `<表名>.json` +
  `_manifest.json`（行数汇总 + 失败清单）
- 覆盖表：`users` / `auth_identities` / `tracks` / `sounds` / `mint_queue` / `mint_events` /
  `pending_scores` / `score_nft_queue` / `score_covers` / `chain_events` / `system_kv` /
  `jwt_blacklist` / `airdrop_rounds` / `airdrop_recipients`
- **产物必须落在仓库外**（现用 `C:\Users\Hui\ripples-backups\`）——内含用户数据，绝不进 git

### 9.2 恢复方法

结构先行、数据后灌：① 按 `supabase/migrations/` 顺序重建 schema →
② 按依赖序 `POST /rest/v1/<表>`（service-role key）灌回 JSON 数组。
依赖序：`users` → `auth_identities` → `tracks`/`sounds`/`score_covers` → `pending_scores` →
`mint_queue`/`score_nft_queue` → `mint_events`/`chain_events` → 其余。
生成列（如 `pending_scores.event_count`）灌入前必须剔除，否则 428C9 报错。

### 9.3 恢复演练（2026-07-27 已做，**通过**）

"没演练过的备份 = 没有备份"。演练用**自建测试行**（不碰用户数据）走完整闭环：
`system_kv` 造行 → 捕获 → DELETE 模拟丢失 → 确认消失 → 从捕获数据 POST 恢复 →
**逐字段比对一致** → 清理测试行。结果：**restore path PROVEN**。

### 9.4 快照节奏

- 首次全量：2026-07-27 已做（338 行 / 14 表）
- **部署日前 24h 内必须再做一份**（D1 检查表引用）
- **清链衍生表之前必须确认快照可恢复**（D2 步骤 0 硬前置，非可选）

---

## 10. P14 Pond Echoes 自动空投运维

P14 与现有 Score 铸造队列完全独立。任何 P14 异常先把 `WALLET_RECIPE_MODE` 切为
`off` 并重新部署；这只停止 P14 的发现和处理，不回滚 cursor、不删除资格，也不影响
ScoreNFT 正常铸造。已经上传到 Arweave 或广播到链上的对象不可撤销。

### 10.1 三态与启动顺序

| mode | 行为 | 使用时机 |
|---|---|---|
| `off` | 不发现、不 claim、不上传、不广播 | 缺配置、事故止血、部署初始态 |
| `observe` | 只消费已确认的 Score mint，冻结资格与 recipe | 主网至少 10 次 cron / 15 分钟观察 |
| `live` | 发现后每次 cron 只推进一条任务的一个 step | health、角色、余额和永久输入全绿后 |

未设置或非法 mode 一律按 `off`。activation 唯一真值是
`p14:activation:<chainId>:<小写 ScoreNFT 地址>`；环境变量
`WALLET_RECIPE_EXPECTED_ACTIVATION_BLOCK` 只能核对相等，不能覆盖数据库。

生产调度只用 cron-job.org：每分钟 Bearer 调用一次
`/api/cron/process-wallet-recipe`。route 在 20 秒后停止 claim、25 秒前返回，为
cron-job.org 普通任务的 30 秒硬超时保留网络余量；lease 固定 5 分钟且每步落库后立即释放。safe retry 依次等待 1/2/5/15/30 分钟，五次仍失败进入
`manual_review`。cron 调用成功时写
`p14:last-cron-success:<chainId>:<小写 ScoreNFT 地址>`；超过 3 分钟未更新即处理告警。

P14 合约在构造交易内直接把 `DEFAULT_ADMIN_ROLE` 与 ERC-173 owner 交给独立 admin，
并把 `MINTER_ROLE` 交给 operator/minter；deployer 不取得长期角色。部署后只做 owner、
admin、minter 与 deployer=false 的链上 read-back，不再发送冗余 grant/revoke 交易。

### 10.2 只读诊断顺序

1. 先查受保护 health，不把 Bearer 值放进 URL、截图或工单：

   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" https://pond-ripple.xyz/api/health
   ```

   核对 `walletRecipe`：chainId、mode/configured、DB table/RPC、永久输入三项、合约
   code/minter role、activation、上游/P14 cursor、安全链头、最近 cron、队列分布、最老
   active age 与 `uploadResultUnknown`。health 只返回布尔状态和公开游标，不返回 env 值或私钥。

2. DB 只读锁定单行证据；先保存输出，再决定恢复动作：

   ```sql
   select id, chain_id, source_score_contract, origin_wallet, eligibility,
          source_score_token_id, source_score_tx_hash, source_score_block,
          recipe, recipe_hash, status, retry_count, failure_kind, last_error,
          metadata_upload_state, metadata_sha256, metadata_ar_tx_id,
          token_uri, mint_attempted_at, tx_hash, token_id, alerted_at, updated_at
   from public.wallet_recipe_queue
   where id = '<queue uuid>';

   select id, chain_id, kind, content_sha256, state, arweave_tx_id,
          attempted_at, verified_at, last_error
   from public.arweave_upload_ledger
   where queue_id = '<queue uuid>';
   ```

3. 查链上 origin 映射，再查交易 receipt；不要先改 DB：

   ```bash
   cast call <P14_CONTRACT> "tokenIdByOrigin(address)(uint256)" <ORIGIN> --rpc-url $ALCHEMY_RPC_URL
   cast call <P14_CONTRACT> "originWalletOf(uint256)(address)" <TOKEN_ID> --rpc-url $ALCHEMY_RPC_URL
   cast call <P14_CONTRACT> "ownerOf(uint256)(address)" <TOKEN_ID> --rpc-url $ALCHEMY_RPC_URL
   cast call <P14_CONTRACT> "tokenURI(uint256)(string)" <TOKEN_ID> --rpc-url $ALCHEMY_RPC_URL
   cast receipt <TX_HASH> --rpc-url $ALCHEMY_RPC_URL
   ```

   只有 receipt 成功、达到 20 confirmations，且 origin/tokenURI/专用事件与 DB、永久
   metadata 全部一致，才允许恢复成功态。当前 owner 可以与 origin 不同，这是正常转让。

### 10.3 `upload_result_unknown`：绝不自动重传

这是停机调查态，不是 safe retry。连续调用 cron 也不得产生第二次上传。按
`content_sha256` 查询 Turbo/Arweave 的请求记录与交易；找到候选 txid 后，必须从两个网关
取回 bytes 并逐字节核对 SHA-256。未找到不等于“确定没上传”，不得仅因网关 404 清状态。

只有取得服务商“请求未收件”的明确证据，才可人工重新上传同一份已冻结 bytes；上传后先
把 txid、双网关 hash 和调查证据写入事件记录，再推进账本。任何 txid/hash 不一致都保持
`off + manual_review`，不换 recipe、不生成第二份 metadata。

### 10.4 确认安全后重开单个 safe job

仅适用于已经排除链上广播、永久上传未知和内容 hash 漂移的单条任务。`<恢复状态>` 必须从
`pending / preparing_media / uploading_metadata / minting_onchain / confirming_onchain` 中按
证据选择。先 `BEGIN` + `FOR UPDATE` 复核，再用完整条件更新；影响行数不是 1 就 `ROLLBACK`。

```sql
begin;
select id, status, retry_count, failure_kind, metadata_upload_state,
       metadata_sha256, metadata_ar_tx_id, tx_hash, token_id
from public.wallet_recipe_queue
where id = '<queue uuid>'
for update;

update public.wallet_recipe_queue
set status = '<恢复状态>', retry_count = 0, retry_resume_status = null,
    next_retry_at = null, failure_kind = null, last_error = null,
    locked_by = null, lease_expires_at = null, alerted_at = null,
    updated_at = now()
where id = '<queue uuid>'
  and status = 'manual_review'
  and metadata_upload_state <> 'upload_result_unknown'
returning id, status, recipe_hash, metadata_sha256, metadata_ar_tx_id, tx_hash;
commit;
```

不得改 origin、source Score、recipe/hash、activation 或 cursor；不得提供或执行批量删除资格行。

### 10.5 链上已成功但 DB 未完成的映射恢复

先完成 §10.2 的四方对账并保存 receipt/event。确认链上 `tokenIdByOrigin`、`originWalletOf`、
`tokenURI` 与该任务完全一致且已达 20 confirmations 后，才可在单行事务中补齐：

```sql
begin;
select id, origin_wallet, recipe_hash, metadata_sha256, metadata_ar_tx_id,
       token_uri, tx_hash, token_id, status
from public.wallet_recipe_queue
where id = '<queue uuid>'
for update;

update public.wallet_recipe_queue
set p14_contract = lower('<P14_CONTRACT>'), tx_hash = lower('<TX_HASH>'),
    token_id = <TOKEN_ID>,
    mint_attempted_at = coalesce(mint_attempted_at, '<链上交易区块时间 ISO>'::timestamptz),
    status = 'success', failure_kind = null,
    last_error = null, locked_by = null, lease_expires_at = null,
    updated_at = now()
where id = '<queue uuid>'
  and status = 'manual_review'
  and metadata_upload_state = 'verified'
  and token_uri = '<已核对的 ar:// URI>'
  and lower(origin_wallet) = lower('<ORIGIN>')
returning id, status, origin_wallet, token_id, token_uri, tx_hash;
commit;
```

若映射存在但 URI/source 无法对账，保持 `off`，不要用第二笔 mint“试试看”。告警首次进入
`manual_review` 时只发一次，内容应含 queue id、origin、source Score token 与已有 tx hash；
恢复后才清 `alerted_at`。运营钱包低余额、角色缺失、active 积压、上游 safe-head 落后或永久
输入异常，同样先 `off`、留证，再按以上顺序诊断。

## 11. P15-H Score 永久播放运维

数字 `/score/<tokenId>` 的正常路径只读对应环境的 active verified snapshot，events 与实际使用的
sounds 身份随 HTML/RSC 内嵌；浏览器只下载底曲与事件用到的音效。音频优先完整读取
`NEXT_PUBLIC_MEDIA_MIRROR_BASE_URL/media/<arTxId>`，1.2 秒未完成才启动 Arweave hedge，
最终仍以 bytes、MIME 与 SHA-256 验证结果决定是否可播放。

出现“身份与凭证仍可核验，但播放不可用”时按以下顺序处理：

1. 查对应环境的 `score_playback_snapshot_active`，确认指向同环境、同 chain/contract/token 的 revision。
2. 用 `npm run p15:h7:verify-production` 只读核对 Permanent Core、35 首 base、三环境各四枚历史 snapshot 与 #2 `space`。
3. 查 `reviews/evidence/p15-h/h4-edge-mirror.json`，再对单个 `media/<arTxId>` 做完整 GET；Blob 失败不改永久引用，确认 AR 原件可读即可让 resolver 自动回退。
4. snapshot 损坏或缺失时，从已验证 plan 发布新 revision 并原子前移 active pointer；禁止原地修改 revision，也禁止改历史 tokenURI/metadata/decoder。
5. 外部上传结果未知时保持 `manual_review`，先按 content hash 与既有 txid 对账，禁止盲目重传付费永久对象。

新作品必须经 `preparing_package` 完成 `ripples.score-package.v3` 双网关闭包后才能广播 mint，
`setting_uri` 后还必须完成 `finalizing_snapshot` 才能进入 `success`。旧作品的 compatibility 是
token-scoped 签名恢复层；原始 `animation_url` 不可修改，UI 必须同时保留原始档案和恢复说明。


### 11.1 发行后同步 Blob 镜像

Score 或 Echo 发行成功后，在已配置项目只读数据库连接的工作目录运行：

```powershell
node --import tsx scripts/p27/mirror-sync.ts --report .p27-mirror-dry-run.json
```

默认检查音频与封面，`--include-json` 可同时检查 JSON 清单。报告列出缺口的 txid、作品引用和已知字节数，大小未知的对象单独计数。报告路径须是新文件。默认检查生产公开 Blob 源，`--blob-base` 或 `MEDIA_BLOB_ORIGIN` 可指定目标。每次 HEAD 使用新的随机查询参数，避免边缘缓存的旧 404 把已有对象误判为缺口。

确认缺口清单并获得写入授权后，在已关联正确 Vercel 项目的目录，把目标 Blob 的 `BLOB_STORE_ID` 和短期 `VERCEL_OIDC_TOKEN` 拉到临时文件。项目的 Development 环境须能访问目标存储。也支持目标存储的 `BLOB_READ_WRITE_TOKEN`。凭据文件用后立即删除，避免打印或提交其内容。[Vercel OIDC](https://vercel.com/docs/oidc)

```powershell
$blobEnvFile = Join-Path ([System.IO.Path]::GetTempPath()) ("pond-blob-" + [guid]::NewGuid() + ".env")
$blobKeys = @("BLOB_STORE_ID", "VERCEL_OIDC_TOKEN", "BLOB_READ_WRITE_TOKEN")
$previousBlobEnv = @{}
foreach ($key in $blobKeys) { $previousBlobEnv[$key] = [Environment]::GetEnvironmentVariable($key) }
try {
  vercel env pull $blobEnvFile
  if ($LASTEXITCODE -ne 0) { throw "拉取 Vercel 凭据失败" }
  # 只导入 Blob 凭据，保留 .env.local 的生产库配置。
  foreach ($line in Get-Content -LiteralPath $blobEnvFile) {
    if ($line -match '^(BLOB_STORE_ID|VERCEL_OIDC_TOKEN|BLOB_READ_WRITE_TOKEN)=(.*)$') {
      [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2].Trim().Trim('"').Trim("'"))
    }
  }
  node --import tsx scripts/p27/mirror-sync.ts --apply --report .p27-mirror-apply.json
} finally {
  foreach ($key in $blobKeys) { [Environment]::SetEnvironmentVariable($key, $previousBlobEnv[$key]) }
  if (Test-Path -LiteralPath $blobEnvFile) { Remove-Item -LiteralPath $blobEnvFile -Force }
}
```

若 dry-run 使用了 `--blob-base` 或 `--include-json`，执行时带上相同参数。退出码 0 表示已齐全或所有补传成功，1 表示发现缺口或检查、上传、回读失败。按报告中的阶段排查凭据、网络、文件格式或登记值。若报告显示已上传但回读失败，等缓存更新后在公开 Blob 和官网分别用新随机参数重新核对 HTTP 200、MIME、长度和登记 SHA-256。上传超时也先重新检查对象是否已存在，再决定是否重跑。脚本跳过已有对象，重跑 dry-run 只能确认存在性。

## P25 香港节点运维（尚未启用）

部署、证书续期、密钥轮换、缓存检查、扩缩容与回滚见 `ops/hk-edge/README.md`，当前进度见 `playbook/phase-25/02-execution-log.md`。

2026-11-14 夜间仅发布兼容代码与配置准备；香港购买/线路、AWS/DNS、生产变量、分流和音频镜像仍留白天。现有镜像继续直连原 Blob。当前构建未设置 MEDIA_BLOB_ORIGIN，因此尚无同源改写，**不能作为启用同源音频后的回滚基线**：须白天设置 Blob origin、重新部署并通过真实 GET/Range/hash 后另行标记基线。

香港服务器不放应用、数据库或钱包密钥；只放 TLS、受限续证 IAM 和 edge 密钥。节点与真实线路验证通过后才执行已批准的故障/带宽演练；生产 TLS、DNS 故障切换、续证及大陆体验不能以本地 HTTP 合同测试替代。
