# STACK — 技术栈白名单 / 黑名单

> AI 安装任何依赖前必须查这份。不在白名单的需要先问用户。

---

## ✅ 白名单（Phase 1-3 使用）

### 框架 & 语言
- `next` 16.x（App Router） — Phase 0 已安装
- `react` 19.x — Phase 0 已安装
- `typescript` 5.x — Phase 0 已安装
- `tailwindcss` 4.x — Phase 0 已安装

> ⚠️ 注意：原 ARCHITECTURE.md 写的是 Next.js 14。本项目实际用 16。
> 若遇到 16 的 breaking change（如 Server Actions 默认配置变化），按 16 文档处理。

### 国际化
- `next-intl` 4.14.x（P19 登记，2026-10-13 用户批准，2026-10-14 Step 1 安装）— 中英双语。用法限定为“方案 C”无路由模式：服务端固定中文、页面保持静态预渲染，浏览器按 cookie `locale` 切英文；**不加 URL 前缀、不加 middleware、根布局不读 cookie**。配置与 provider 在 `src/i18n/`，规则见 `playbook/phase-19/00-overview.md`。

### 区块链
- `viem` — 后端链交互；P16 前端只允许编码、模拟、估算和读链，禁止建立第二套钱包发送客户端
- `@privy-io/react-auth` — 前端登录 SDK；外部钱包连接、切链和 P16 Ethereum 交易发送的唯一入口
- `@privy-io/server-auth` — 后端 JWT 验证

### 链选择

- **P17原曲扩展**：复用viem、当前Privy provider/认证、OpenZeppelin与Supabase，新增ETH原曲ERC1155自付路径及已部署OP SBT；不引入钱包、桥接或新服务依赖。2026-10-03已批准发行规则与网站发布，真实部署与数据库安全Gate已通过；OP与ETH均35/35留存确认；2026-10-04发布ETH签发配置和领取入口，对账复用既有cron-job.org分钟入口空闲分支，不增套餐或服务。真实登录点击全链路尚未验收。发布适配保留当前`@privy-io/server-auth`实际依赖与主线认证实现，不在发布中迁移SDK；曲目馆消费既有播放器永久身份/网关候选，不新建AudioContext。
- **默认生产链**：Optimism Mainnet（chainId 10）— 平台代付 Gas
- **默认测试链**：OP Sepolia（chainId 11155420）
- **P16 ScoreNFT 测试链**：Ethereum Sepolia（chainId 11155111）— 外部钱包自付 Gas
- **P16 ScoreNFT 生产链**：Ethereum Mainnet（chainId 1）— 独立不可逆 Gate 通过后才开放
- P14 Pond Echo 保持 OP-only
- **P22 Score 资产包**：OP 与 Ethereum 两条链都部署（Sepolia 先行）；OP 项目方代付，Ethereum 用户自付。不新增 npm 依赖，复用 viem / OpenZeppelin 4.9.6 / Privy provider。
  直接调用已部署的 ERC-6551 Registry 与 Tokenbound AccountV3 实现（第三方合约，自带 ERC-4337 入口）；**我们不实现、不导入 ERC-4337 / Bundler / Paymaster / `@account-abstraction/*`**，只走普通交易。
- RPC 与浏览器按 chain registry 配置，不在业务组件硬编码网络地址

### 安全
- `server-only` — Next.js 编译期防护，阻止后端模块被前端 import
- `jose` — 轻量 JWT 库，支持 RS256，Edge Runtime 兼容（Phase 4 自签 JWT 用）
- `@upstash/redis` — Upstash Redis 客户端（Phase 5 rate limiting + Phase 6 A0 运营钱包全局串行锁）
- `d3-force` / `d3-drag` / `d3-selection` — D3 子模块（Phase 6 B2.1 首页 sound-spheres 风格力导向布局；只装子模块约 30KB，不要全包 d3）
- `@upstash/ratelimit` — Upstash 限流库，sliding window 算法（Phase 5 rate limiting 用）

### 依赖安全补丁（P29 E02，2026-12-23）
- `package.json` 的 `overrides` 只用来把间接依赖换到修好漏洞的版本，不是新增依赖。升级 Privy 或 Turbo 后重新跑 `npm audit --omit=dev`，上游已修复的条目应删掉。
- `undici@5` 被换成 6.x（跨大版本）：只有 Turbo 带入的 `warp-isomorphic` 使用。

### 数据库
- `@supabase/supabase-js` — Supabase 客户端
- Supabase Free（PostgreSQL 托管）
- Supabase Dashboard 手动管理 schema（Phase 0-1）

### 音频
- Web Audio API（浏览器原生，无依赖）
- 自建简化版 Patatap（Phase 2 spike）

### 视觉动画
- `two.js`（0.8.x）— 轻量 2D 引擎（13KB gzip），canvas overlay 渲染（Phase 6 B2 patatap 视觉移植用）
- `@tweenjs/tween.js`（25.x）— 补间动画库，patatap 原项目用（Phase 6 B2 移植配套）
- 仅在 `'use client'` 组件用，禁止 SSR import（Two.js 依赖 DOM）
- `three`（最新稳定版）— WebGL 渲染引擎（P8-G /test1 GL 渲染层 spike，2026-06-12 用户批准）
- `@react-three/fiber`（9.x，React 19 配套）— three 的 React 渲染器（P8-G）
- `@react-three/drei`（10.x）— R3F 工具集，只用 Instances / useFBO 级轻工具（P8-G）
- 三者仅 `'use client'` + `next/dynamic` `ssr:false` 使用，禁止 SSR import；P8-G 期间仅 /test1 挂载，首页 bundle 零增量（G3 验收项）
- ⚠️ `@react-three/postprocessing` **未批准**（灰名单：G5 若 shader 自算光晕不够亮，停下来问）

### 合约开发
- Foundry（`forge` / `cast` / `anvil`）
- OpenZeppelin Contracts（`forge install`）

### Arweave
- `@ardrive/turbo-sdk` — 信用卡支付，无需 AR 代币

### 开发工具（devDependencies，不进生产）
- `tsx` — 一次性脚本的 TS 运行器（Phase 3 `scripts/upload-*.ts` / `verify-arweave-cors.ts` 用）。仅 devDependency，不进 Next.js 生产 bundle，生产运行时对它零依赖。

### 海报 / 分享
- `qrcode`（Phase 10-A 登记，2026-07-11 用户批准）— 纯 JS QR 生成器（pngjs 渲染，无 native 依赖，MIT，~50KB）。仅服务端 `/score/[id]/poster` route 用，生成指向 score 的二维码 dataURL 塞进 next/og `<img>`；前端/首页 bundle 零增量。配套 `@types/qrcode`（devDependency）。

### 部署
- Vercel Hobby（Phase 0-1 免费）
- Vercel Cron（每分钟最快）

---

## ❌ 黑名单（hooks 强制阻止）

### 区块链
- `ethers` — 用 viem 替代
- `wagmi` — 我们前端不调合约，不需要 React 钱包 hooks
- `@account-abstraction/*` — ERC-4337 复杂度过高
- `@pimlicolabs/*` — 不用 Paymaster
- `@privy-io/server-auth` 的 Smart Account 模式 — 我们用普通 EOA

### 音频
- `howler` / `howler.js` — 用 Web Audio API
- `tone` / `tone.js` — 同上

### 合约开发
- `hardhat` — 用 Foundry

### 状态管理
- `redux` / `@reduxjs/toolkit` — 项目规模不需要
- `mobx` / `zustand` / `jotai` — Phase 1 用 React Context 就够，Phase 2+ 需要再讨论

### JWT
- `jsonwebtoken` — 用 jose 替代（更轻量、Edge Runtime 兼容）

---

## ⚠️ 灰名单（需要用户批准才能装）

| 包 | 何时可考虑 | 替代方案 |
|---|---|---|
| `framer-motion` | Phase 2+ 复杂动画时 | 先用 Tailwind animate-* + CSS transition |
| `react-hook-form` | 复杂表单（Phase 3+） | 简单表单用原生 + useState |
| `zod` | 需要运行时校验时 | TypeScript 静态类型先 |
| `swr` / `@tanstack/react-query` | API 调用模式复杂时 | Phase 1 用 fetch + useState 够了 |
| `@radix-ui/*` | 需要无障碍组件时 | 优先看能否手写简单版 |
| `lucide-react` / `react-icons` | 任何时候都可装 | 但优先复用已有 |
| `@sentry/nextjs` | HARDENING A2 阶段 | 见 HARDENING.md |

---

## 📦 Phase 演进

### Phase 0
当前已有：next, react, typescript, tailwindcss
**Phase 0 不装新包**（用 Next.js 默认 + Web Audio API）

### Phase 0 → Phase 1（最小闭环→ MVP）
新增：`viem`, `@privy-io/react-auth`, `@privy-io/server-auth`, `@supabase/supabase-js`

### Phase 1 → Phase 2（合奏）
新增：`@ardrive/turbo-sdk`（Arweave）

### Phase 3+
按需，每次新加都要在本文件登记。

### Phase 8-G（2026-06-12 登记，G3 步骤才实际安装）
新增：`three`, `@react-three/fiber`, `@react-three/drei`（/test1 GL 渲染层，用户批准；playbook `phase-8/70-g-gl-water.md`）

### Phase 10-A（2026-07-11 登记 + 安装）
新增：`qrcode` + `@types/qrcode`（海报二维码，用户批准；playbook `phase-10/10-a-share-poster.md` A2）

### Phase 19（2026-10-14 登记 + 安装）
新增：`next-intl`（中英双语，用户 2026-10-13 批准；playbook `phase-19/00-overview.md` Step 1）。随包引入 `use-intl`、`icu-minify`、`@eloqnt/*`、`next-intl-swc-plugin-extractor` 等，均由同一作者发布（Step 0 核对）。

---

## 🔧 工具版本

| 工具 | 最低版本 | 说明 |
|---|---|---|
| Node.js | 18+ | 推荐 20 LTS |
| npm | 10+ | 与 Node 一起 |
| Git | 2.40+ | Windows 用 Git for Windows |
| Foundry | 最新 | `foundryup` 升级 |

---

## 🚫 永远不要做的事

- 不要在没看本文件的情况下 `npm install <something>`
- 不要因为 Stack Overflow 答案要你装某个包就装
- 不要把灰名单的包当白名单用
