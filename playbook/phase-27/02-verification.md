# Phase 27 大陆拨测与手机验收

## 2026-12-09 上线前基线

北京时间 20:40:49–20:41:22。Globalping 每个目标独立选取 8 个 `country: CN` 探针，共 5 次测量、40 个样本。匿名请求未遇到 429，最后一次创建后服务报告剩余额度 210。探针按目标重新选取，同一城市或运营商可以重复出现。

| 目标 | 命中香港 | HTTP 响应或网络错误 | 首包中位数（ms） | Globalping |
| --- | ---: | --- | ---: | --- |
| 原曲 No.1 | 7/8 | 206 × 8 | 96 | [原始数据](https://api.globalping.io/v1/measurements/2ESYsz3XL0QtPsiyO00021ea8) |
| Score #1 音频镜像 | 7/8 | 206 × 7，连接重置 × 1 | 76 | [原始数据](https://api.globalping.io/v1/measurements/2GfBASGdP3xuWmWZm00021ea8) |
| 首页 | 6/8 | 200 × 7，连接重置 × 1 | 67 | [原始数据](https://api.globalping.io/v1/measurements/2G2VfCix5rz62GqBY00021ea8) |
| `/api/ping` | 7/8 | 200 × 8 | 309.5 | [原始数据](https://api.globalping.io/v1/measurements/2CKHb9ADmlOU31NCr00021ea8) |
| Score #1 封面 | — | TCP 超时 × 5，连接拒绝 × 2，连接重置 × 1 | — | [原始数据](https://api.globalping.io/v1/measurements/2t17se9KcOLY1pOdW00021ea9) |
| 官网四个入口合计 | 27/32（84.4%） | 30 个响应、2 次连接重置 | 103.5 | — |

- 原曲与 Score 音频样本均请求 `Range: bytes=0-307199`。原曲 8 个响应的 `Content-Range` 均为 `bytes 0-307199/2846656`，镜像 7 个响应均为 `bytes 0-307199/7326016`。这两个入口共 14 个香港样本全部 `HIT`。原曲香港样本首包中位数 91 ms，福州联通探针访问 Vercel 的镜像与首页时连接重置。
- Score #1 封面按采样时公开页面实际使用的 `arweave.net` 地址测量。8 个探针均未取得 HTTP 响应，提示该封面在本轮大陆样本中存在可达性问题。真机播放、出声时间与连续性待验收。[/score/1](https://pond-ripple.xyz/score/1)
- 香港命中率按已解析 IP 的样本计，`43.162.216.205` 归为香港，`216.150.x.x` 归为 Vercel，其他地址照录。首包采用 Globalping 的 `firstByte`，从 TCP/TLS 建连完成计到收到首字节。中位数只纳入有状态码和首包数据的探针。该指标用于对比 HTTP 链路，手机点击到出声需要另计。[Globalping API 规范](https://api.globalping.io/v1/spec.yaml)

### 复跑

```bash
node scripts/p27/probe.mjs
node scripts/p27/probe.mjs --compare
```

默认先测官网四个目标，再独立测 Score #1 封面。网关对照只测三个网关的同一首原曲，遇重定向时可查看响应的 `location`。对照模式本轮未联网重复执行，沿用计划 §2 中已有的音频网关数据。每次运行只创建所选目标的测量，按秒轮询结果。短期限流按服务端等待时间最多重试一次，等待超过 15 秒或再次限流时停止，并标记余下目标。`POST` 仅用于提交 Globalping 测量，目标网站收到的请求均为 GET。[Phase 27 计划](00-cn-smooth-playback.md)

- 原曲 SHA-256 从播放证据动态读取。[/tracks/No.1.mp3 清单](../../src/lib/music-catalog/experience/audio-stream-proof.json)
- Score #1 音频样本从 P25 执行日志引用的历史分段测量中取得。官网音频路径为 `/media/M-NM7NGjnakWHaNE8Su3LLO5qAGckpNeVX3weToIqIQ`。[P25 执行日志](../phase-25/02-execution-log.md#2026-11-21-同源音频镜像发布) · [历史分段测量](https://api.globalping.io/v1/measurements/2ruxaafjXbuOsmHfP00021Xf3)

## 本地验证

| 命令 | 实测结果 |
| --- | --- |
| `node --test scripts/p27/probe.test.mjs` | 4/4 通过 |
| `node --check scripts/p27/probe.mjs` | 通过 |
| `.\node_modules\.bin\eslint.cmd --no-ignore scripts/p27/probe.mjs scripts/p27/probe.test.mjs` | 通过，退出码 0 |
| `npm run p25:test` | 12/12 通过 |
| `npm run p25:media` | 通过，Next 外部改写保留 Range 和条件请求 |
| `npm run p25:nginx` | 首次本机回环连接被拒，复跑通过 |
| `bash scripts/verify.sh` | 首次发现共享工作区已启动 Next dev 后中止，待工作区空闲后复跑。退出码 1，仅两处既有目录超限。类型、Lint、业务门禁、生产构建通过，Forge 152/152 通过 |

既有目录超限为 `src/lib/self-mint`（9 个文件）与 `src/types`（10 个文件）。

## 手机真机验收清单

**待用户验收。** 全程用同一部手机、同一个 Wi‑Fi、同一个 Chrome 版本。保持网络配置一致，前一页停止播放后再开始下一项。能打开手机网络面板时，从首项开始记录，并勾选 `Preserve log`，保留跨页面记录。Android 可通过电脑 Chrome 的 `chrome://inspect/#devices` 查看手机标签页。记录手机型号、系统、城市、Wi‑Fi 宽带运营商、Chrome 版本和测试时间。[Android 远程调试](https://developer.chrome.com/docs/devtools/remote-debugging/) · [Chrome 网络面板](https://developer.chrome.com/docs/devtools/network/reference/)

1. [ ] 直开 [No.1.mp3](https://pond-ripple.xyz/tracks/No.1.mp3)。需要手动点播放时从点击开始计时，自动播时从打开地址开始计时。出声后连续听 60 秒，记停顿次数。
2. [ ] 打开[首页](https://pond-ripple.xyz/)，点 1 号球。从点击到首次出声应 ≤ 3 秒，再连续听 60 秒，预期 0 次停顿。试听结束后将进度拖到中段，记恢复出声的时间。
3. [ ] 打开 [/score/1](https://pond-ripple.xyz/score/1)，也可用其他已发行的 `/score/<id>`，记录实际 ID。确认封面显示，点播应 ≤ 3 秒出声。听前 60 秒应无停顿，作品短于 60 秒时记实际时长。随后拖到中段并确认续播。
4. [ ] 打开 [/echo/1](https://pond-ripple.xyz/echo/1)，也可用其他已发行的 `/echo/<id>`，记录实际 ID。检查封面、首次出声、连续播放和拖到中段续播，标准同 Score。
5. [ ] 查看网络面板的 `All` 请求，包含 `Media` 和 `Fetch/XHR`。正常播放期间的音频请求域名应为官网，不应出现 `ardrive.net`、`*.ardrive.net`、`arweave.*` 或其子域名。按请求类型、`Content-Type` 或发起方识别音频。若确实触发故障备用，记下先失败的同源请求和备用域名。没采到网络面板时写「待核验」。

| 入口 / ID | 点击到出声（秒） | 试听时长 / 停顿次数 | 拖动后续播 / 耗时 | 封面显示 | 音频域名 / 状态码 |
| --- | --- | --- | --- | --- | --- |
| 直链 No.1.mp3 |  |  | — | — |  |
| 首页 1 号球 |  |  |  | — |  |
| Score |  |  |  |  |  |
| Echo |  |  |  |  |  |

停顿指已出声后非人为暂停的断音，拖动后的等待单独填写。若直链也持续卡顿，记录对应请求的远端 IP 和缓存头。确认命中香港后，按计划保留这组吞吐证据供 Lane F 判断。若直链流畅、页面点播卡顿，优先用失败请求和时间点定位页面选源或启动过程。

## 逐探针记录

时间单位为毫秒。`—` 表示该字段未返回。运营商或机房名称取 Globalping 的探针网络字段。

### 原曲 No.1

| 城市 | 网络与 ASN | 解析 IP · 入口 | 状态码 | DNS / TCP / TLS / 首包 / 总耗时（ms） | `x-cache-status` | 错误 |
| --- | --- | --- | ---: | --- | --- | --- |
| Changsha | CHINA UNICOM China169 Backbone (4837) | `43.162.216.205` · 香港 | 206 | 317 / 24 / 57 / 91 / 490 | HIT | — |
| Shanghai | China Unicom Shanghai network (17621) | `43.162.216.205` · 香港 | 206 | 424 / 40 / 93 / 90 / 648 | HIT | — |
| Guangzhou | Shenzhen Tencent Computer Systems Company (45090) | `43.162.216.205` · 香港 | 206 | 229 / 9 / 22 / 17 / 277 | HIT | — |
| Chengdu | Hangzhou Alibaba Advertising (37963) | `216.150.16.1` · Vercel | 206 | 305 / 74 / 143 / 1345 / 1932 | — | — |
| Wuhan | CHINA UNICOM China169 Backbone (4837) | `43.162.216.205` · 香港 | 206 | 291 / 73 / 64 / 121 / 550 | HIT | — |
| Beijing | China Unicom Beijing Province Network (4808) | `43.162.216.205` · 香港 | 206 | 306 / 52 / 196 / 181 / 736 | HIT | — |
| Hangzhou | Chinanet Backbone (4134) | `43.162.216.205` · 香港 | 206 | 5 / 60 / 98 / 83 / 247 | HIT | — |
| Nanchang | China Mobile Communications (56045) | `43.162.216.205` · 香港 | 206 | 85 / 47 / 99 / 101 / 332 | HIT | — |

### Score #1 音频镜像

| 城市 | 网络与 ASN | 解析 IP · 入口 | 状态码 | DNS / TCP / TLS / 首包 / 总耗时（ms） | `x-cache-status` | 错误 |
| --- | --- | --- | ---: | --- | --- | --- |
| Chengdu | Hangzhou Alibaba Advertising (37963) | `43.162.216.205` · 香港 | 206 | 281 / 74 / 131 / 106 / 592 | HIT | — |
| Changsha | CHINA UNICOM China169 Backbone (4837) | `43.162.216.205` · 香港 | 206 | 2 / 43 / 66 / 76 / 187 | HIT | — |
| Guangzhou | Shenzhen Tencent Computer Systems Company (45090) | `43.162.216.205` · 香港 | 206 | 227 / 8 / 22 / 15 / 273 | HIT | — |
| Shanghai | China Unicom Shanghai network (17621) | `43.162.216.205` · 香港 | 206 | 3 / 43 / 92 / 85 / 223 | HIT | — |
| Wuhan | CHINA UNICOM China169 Backbone (4837) | `43.162.216.205` · 香港 | 206 | 3 / 30 / 77 / 65 / 175 | HIT | — |
| Beijing | China Mobile Communications (56041) | `43.162.216.205` · 香港 | 206 | 274 / 38 / 345 / 307 / 965 | HIT | — |
| Fuzhou | CHINA UNICOM China169 Backbone (4837) | `216.150.16.1` · Vercel | — | 286 / 70 / — / — / 361 | — | ECONNRESET |
| Guiyang | Huawei Cloud Service data center (55990) | `43.162.216.205` · 香港 | 206 | 367 / 23 / 52 / 53 / 496 | HIT | — |

### 首页

| 城市 | 网络与 ASN | 解析 IP · 入口 | 状态码 | DNS / TCP / TLS / 首包 / 总耗时（ms） | `x-cache-status` | 错误 |
| --- | --- | --- | ---: | --- | --- | --- |
| Chengdu | Hangzhou Alibaba Advertising (37963) | `216.150.16.1` · Vercel | 200 | 6 / 89 / 140 / 430 / 666 | — | — |
| Guangzhou | Shenzhen Tencent Computer Systems Company (45090) | `43.162.216.205` · 香港 | 200 | 262 / 8 / 21 / 29 / 321 | — | — |
| Wuhan | CHINA UNICOM China169 Backbone (4837) | `43.162.216.205` · 香港 | 200 | 2 / 34 / 76 / 121 / 236 | — | — |
| Changsha | CHINA UNICOM China169 Backbone (4837) | `43.162.216.205` · 香港 | 200 | 2 / 40 / 91 / 67 / 202 | — | — |
| Shanghai | China Unicom Shanghai network (17621) | `43.162.216.205` · 香港 | 200 | 4 / 37 / 94 / 60 / 234 | — | — |
| Beijing | China Unicom Beijing Province Network (4808) | `43.162.216.205` · 香港 | 200 | 2 / 1063 / 177 / 67 / 1355 | — | — |
| Fuzhou | CHINA UNICOM China169 Backbone (4837) | `216.150.16.1` · Vercel | — | 2 / 83 / — / — / 92 | — | ECONNRESET |
| Guilin | Chinanet Backbone (4134) | `43.162.216.205` · 香港 | 200 | 399 / 28 / 57 / 85 / 569 | — | — |

### `/api/ping`

| 城市 | 网络与 ASN | 解析 IP · 入口 | 状态码 | DNS / TCP / TLS / 首包 / 总耗时（ms） | `x-cache-status` | 错误 |
| --- | --- | --- | ---: | --- | --- | --- |
| Shanghai | China Unicom Shanghai network (17621) | `43.162.216.205` · 香港 | 200 | 255 / 40 / 85 / 309 / 690 | — | — |
| Wuhan | CHINA UNICOM China169 Backbone (4837) | `43.162.216.205` · 香港 | 200 | 392 / 103 / 140 / 308 / 946 | — | — |
| Chengdu | Hangzhou Alibaba Advertising (37963) | `216.150.16.1` · Vercel | 200 | 7 / 83 / 143 / 400 / 634 | — | — |
| Changsha | CHINA UNICOM China169 Backbone (4837) | `43.162.216.205` · 香港 | 200 | 3 / 1042 / 154 / 345 / 2089 | — | — |
| Guangzhou | Shenzhen Tencent Computer Systems Company (45090) | `43.162.216.205` · 香港 | 200 | 1 / 8 / 23 / 275 / 307 | — | — |
| Yangzhou | Number for CHINANET jiangsu province backbone (23650) | `43.162.216.205` · 香港 | 200 | 737 / 32 / 162 / 314 / 1246 | — | — |
| Nanchang | China Mobile Communications (56045) | `43.162.216.205` · 香港 | 200 | 294 / 1058 / 99 / 310 / 1762 | — | — |
| Guilin | Chinanet Backbone (4134) | `43.162.216.205` · 香港 | 200 | 11 / 33 / 95 / 298 / 437 | — | — |

### Score #1 封面

| 城市 | 网络与 ASN | 解析 IP · 入口 | 状态码 | DNS / TCP / TLS / 首包 / 总耗时（ms） | `x-cache-status` | 错误 |
| --- | --- | --- | ---: | --- | --- | --- |
| Changsha | CHINA UNICOM China169 Backbone (4837) | `199.59.149.205` · 其他 | — | 68 / — / — / — / 14999 | — | TCP 超时 |
| Guangzhou | Shenzhen Tencent Computer Systems Company (45090) | `108.160.165.48` · 其他 | — | 10 / — / — / — / 15000 | — | TCP 超时 |
| Shanghai | China Unicom Shanghai network (17621) | `174.37.243.85` · 其他 | — | 422 / — / — / — / 15000 | — | TCP 超时 |
| Chengdu | Hangzhou Alibaba Advertising (37963) | `135.125.119.67` · 其他 | — | 271 / 195 / — / — / 510 | — | ECONNRESET |
| Wuhan | CHINA UNICOM China169 Backbone (4837) | `104.244.43.231` · 其他 | — | 74 / — / — / — / 14999 | — | TCP 超时 |
| Kunming | CHINA UNICOM Industrial Internet Backbone (9929) | `199.59.149.244` · 其他 | — | 115 / — / — / — / 120 | — | ECONNREFUSED |
| Nanchang | China Mobile Communications (56045) | `202.160.128.16` · 其他 | — | 64 / — / — / — / 71 | — | ECONNREFUSED |
| Beijing | Shenzhen Tencent Computer Systems Company (45090) | `108.160.162.102` · 其他 | — | 8 / — / — / — / 15000 | — | TCP 超时 |


## 2026-12-10 用户真机验收

- 用户在手机上验证：首页音乐球与 Score、Echo 播放在国内网络下流畅，卡顿消失。结果由用户口头确认，运营商、具体出声延迟与停顿次数未记录。
- 上线内容：`efc0a8a`→`72e79fa` 首页选源与预取、`024f5d2`→`666efa7` 镜像传输中不抢跑、`8ab9d18` 封面同源、`aa564e4` 文档与香港模板同步、`bcda37a` Blob 同步脚本。
- 遗留：腾讯云子账号密钥待禁用；香港 `resolver` 追加公共备用待在服务器上改；F2、F3 不做。
