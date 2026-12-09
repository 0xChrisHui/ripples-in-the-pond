# P27 Lane B 资源覆盖只读核查

核查时间（UTC）

- 2026-12-09T12:46:50.480Z 至 2026-12-09T12:50:53.568Z。同一出口随后补测 5 次连接失败的请求。
- 范围为生产库 14 枚 Score（OP 13、Ethereum 1）和 7 枚 OP Echo。150 个去重 txid 均记录了 HEAD 与 Range GET 响应。所有 HEAD 由 Vercel 返回，结果反映正式域名在该出口的可达性。

## B1 覆盖与补传估算

| 类型 | 唯一 txid | HEAD 200 / 206 / 404 | Range 200 / 206 / 404 | 可用 | 双 404 | 待确定 |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| 音频 | 105 | 99 / 0 / 6 | 0 / 99 / 6 | 99 | 6 | 0 |
| 封面 | 14 | 0 / 0 / 14 | 0 / 0 / 14 | 0 | 14 | 0 |
| JSON 清单 | 31 | 0 / 0 / 31 | 0 / 0 / 31 | 0 | 31 | 0 |

双 404 共 **51 个，31,466,243 字节（约 30.0 MiB）**。按播放页需求优先补 20 个（31,389,546 字节），即 OP Score #5、#7、#8、#11、#12、#13 的底曲及全部封面。Echo 36 个片段均有覆盖。所有合计按 txid 去重，大小来自经验证的资源登记或原始网关的响应头。

| 补传类别 | 双 404 对象 | 已知字节 | 未知大小对象 |
| --- | ---: | ---: | ---: |
| 页面播放音频 | 6 | 29,598,336 | 0 |
| 仅被原音效表引用 | 0 | 0 | 0 |
| 封面 | 14 | 1,791,210 | 0 |
| JSON 清单 | 31 | 76,697 | 0 |

## B2 封面与 MIME

Score 的 13 个独立封面（9 个 `image/svg+xml`、4 个 `image/jpeg`）与 7 枚 Echo 共用的 1 个 `image/png` 均双 404。表中的 `text/plain; charset=utf-8` 来自 404 响应，原始封面 MIME 见最后一列。

现有路径可以复用。`next.config.ts` 将 43 位 ID 改写到 Blob 的同名对象，`vercel.json` 为同一范围设置 CDN 缓存响应头，香港 nginx 的 `location` 及分片配置按路径代理和缓存。三处均透传上游 MIME。现有 H4 上传工具把 MIME 固定为 `audio/mpeg`。后续沿用 `/media/<txid>` 时，应在上传工具中为无扩展名的对象显式指定原图 MIME。三种格式各取一张，在 Vercel 和香港出口核对 HEAD、Range、SHA‑256 及浏览器显示。本轮图片尚无镜像样本，香港出口和浏览器显示均待补传后验证。[Next 改写](../../next.config.ts) · [Vercel 配置](../../vercel.json) · [nginx](../../ops/hk-edge/nginx.conf.template) · [H4 上传工具](../../scripts/p15-h/edge/vercel-blob.ts) · [Blob MIME 文档](https://vercel.com/docs/vercel-blob/using-blob-sdk)

## B3 旧版 Score 清单

按现有 Score 详情页的调用路径，走 `fetchPermanentJson` 的已发行作品为 **0 枚**。14 枚均有通过验证的 playback bootstrap，其中 OP #1–#4 的 bootstrap 使用历史 compatibility。无 bootstrap 时才会走 `fetchPermanentJson`。31 个清单的缺口可作为永久解码器及未来 JSON 同源化的补传候选，现有站内播放页可直接使用快照中的数据。[Score 播放入口](../../app/(pond)/score/[id]/components/ScorePondScene.tsx) · [资源加载分支](../../src/features/score-playback/resource-loader.ts)

## 数据口径

- Supabase Data API 仅执行分页 GET（SELECT）。生产 active 指针精确匹配 revision，再用产品的 snapshot parser 复验。12 条成功 OP Score 队列和 1 条主网自付成功订单均按作品身份及 tokenURI 对上 active snapshot。音效同时核查原音效表和播放实际使用的音效，后者含 compatibility 覆盖。
- Echo 使用 OP 主网成功记录，永久元数据逐枚用生产队列的 SHA‑256 和产品 parser 核对，再从元数据读取 clip manifest、clips 和封面。NFT tokenURI 与 decoder HTML 用于定位和验证引用，未计入本次镜像对象范围。
- 三并发，Range 为 `bytes=0-0`，使用 `Accept-Encoding: identity`，记录响应头即取消响应体。双 404 计为缺口。可用须两次成功且 MIME 匹配，206 需要有效的单字节 Content-Range，登记字节数存在时与响应核对。
- 全量脚本输出逐对象 JSON。4 个音频的 Range 和 1 个封面的 HEAD 首次连接失败，补测分别为 206 和 404。封面补测后另从原网关取得大小 113,847 字节及 `image/jpeg`。

复跑命令（Git Bash，使用项目已安装的 `tsx` 与 Node 24）

```bash
HTTPS_PROXY=http://127.0.0.1:7897 NODE_USE_ENV_PROXY=1 ./node_modules/.bin/tsx scripts/p27/coverage.ts
```

## 逐对象结果

HEAD 与 Range 列各为状态 / Content-Type / Content-Length。字节数列优先采用永久资源登记，缺口原始长度来自所列网关。表内 # 后的数字是同一角色引用该对象的 Token ID。

| txid | 类型和作品引用 | HEAD | Range | Content-Range | 对象字节及来源 |
| --- | --- | --- | --- | --- | --- |
| `CVDwW_hsF9CZD8dapihbfTt4nNL3v9_MdubPWHW6mbE` | 页面播放音频；OP Score base #11 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 4,406,656（登记） |
| `F2LinLvnw003miZT23AX6yocpo1NAgpZHnn961zKHnU` | 页面播放音频；OP Score base #5 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 5,766,016（登记） |
| `fTgpp_AwoC5O4BEthX1A8wGuoIx1N0eu-d2o6sts4X8` | 页面播放音频；OP Score base #12 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 4,526,656（登记） |
| `gW85tsAhsu8IPW4zxB2VyurCfcCeuU1y26lWh_wDIl4` | 页面播放音频；OP Score base #8 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 4,066,816（登记） |
| `M6ZjJcBWNfl83Nf2kyRbLB93gooLwg85fbT0c5U2AXk` | 页面播放音频；OP Score base #13 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 6,366,016（登记） |
| `Y5qNtdfvqvQtYgenLPevqRFMdS4SxjscPqWCVsumYVY` | 页面播放音频；OP Score base #7 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 4,466,176（登记） |
| `_GthZkudJWpDyhWD22xvw8e7UWOPgfBWpgMOHLjgpA4` | 页面播放音频；ETH Score 原清单音效:3 #1；OP Score 原清单音效:3 #5,6,7,8,9,10,11,12,13；OP Score 播放音效:3 #11,12 | 200 / audio/mpeg / 41317 | 206 / audio/mpeg / 1 | bytes 0-0/41317 | 41,317（登记） |
| `-8QBKp_uxZdwyHF9CIgoBdFkAyipGys4krfEMLDA800` | 页面播放音频；OP Score 播放音效:j #1；OP Score 原清单音效:j #1,2,3,4 | 200 / audio/mpeg / 54894 | 206 / audio/mpeg / 1 | bytes 0-0/54894 | 54,894（登记） |
| `-d3JbmbtQDBOu9ED5kI03a-CXe5zFnShxbBU5kQeiWs` | 页面播放音频；ETH Score 原清单音效:o #1；OP Score 播放音效:o #3,9,11；OP Score 原清单音效:o #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `-GhPWnX0zHBhCTo_XA6FvlcWeC9XsCgNNy6FH4G_rmw` | 页面播放音频；Echo clip:U #4,5,6 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `0gFdJVk4FrmGxuKQOwiovH3AINgfxcoPnb4MCo3BAPY` | 页面播放音频；OP Score 播放音效:k #1；OP Score 原清单音效:k #1,2,3,4 | 200 / audio/mpeg / 71072 | 206 / audio/mpeg / 1 | bytes 0-0/71072 | 71,072（登记） |
| `1hPCYBL0BqN5vGTtHQXC-IuRiujPyDRsc-S4D2gry48` | 仅被原音效表引用；OP Score 原清单音效:e #1,2,3,4 | 200 / audio/mpeg / 89881 | 206 / audio/mpeg / 1 | bytes 0-0/89881 | 89,881（镜像 HEAD） |
| `1uAjsmBLfPMJSWfjQyN1U2YVx1h3rGtq2nYxSOceTpM` | 页面播放音频；ETH Score 原清单音效:5 #1；OP Score 原清单音效:5 #5,6,7,8,9,10,11,12,13；OP Score 播放音效:5 #9,11,12 | 200 / audio/mpeg / 61170 | 206 / audio/mpeg / 1 | bytes 0-0/61170 | 61,170（登记） |
| `2dd6mJ7KteAYaqrQBhWPSQw9ntCILzwVbuIGFo_fB34` | 页面播放音频；Echo clip:6 #1,2,5,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `2drU50u8VR9mxzCwvSYaaLDyRoOz_hEl_LvFX5Dwlc4` | 页面播放音频；Echo clip:T #2,3,4,5,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `3tErt0_eBUgyUKjWxH09iUvjdTh4G-XwtCccjyOUkuQ` | 页面播放音频；Echo clip:A #2,3,4,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `4CHkWf7R_rS-UtE5LBdT4MHr7PIU6k6Fr1b-EZGEiBg` | 页面播放音频；OP Score 播放音效:l #1；OP Score 原清单音效:l #1,2,3,4 | 200 / audio/mpeg / 39725 | 206 / audio/mpeg / 1 | bytes 0-0/39725 | 39,725（登记） |
| `4KYAvxgKeKP2RmRC-K5cl9toQyxrGDgHYuCqIhYst-c` | 页面播放音频；ETH Score 播放音效:x #1；ETH Score 原清单音效:x #1；OP Score 原清单音效:x #5,6,7,8,9,10,11,12,13；OP Score 播放音效:x #8,9,10,11,12 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `4y0MSr4zw830Dvz6MODNX977D0bNaMd12kWtXMOSL78` | 页面播放音频；ETH Score 播放音效:u #1；ETH Score 原清单音效:u #1；OP Score 播放音效:u #3,5,6,10,11,12；OP Score 原清单音效:u #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `4yeXCsGiIh7Aoa2o8RrA30oiGQEiKeNrJ0TRSzc7yrk` | 仅被原音效表引用；OP Score 原清单音效:z #1,2,3,4 | 200 / audio/mpeg / 59579 | 206 / audio/mpeg / 1 | bytes 0-0/59579 | 59,579（镜像 HEAD） |
| `4zqqfv3AWADhWmvpUk-9PtCmQczJ8EoE5Wt-RCsxKUo` | 页面播放音频；Echo clip:D #1,2,3,5,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `5v41ji8UnGeELAb118vQb3STjugWuT1cBcBIh4cZJHQ` | 页面播放音频；Echo clip:F #1,3,4,5,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `635_HX8ANvnE8Nf3fiAdno8ughVCcY9ze4QjPzscbvw` | 页面播放音频；OP Score 播放音效:h #1；OP Score 原清单音效:h #1,2,3,4 | 200 / audio/mpeg / 39725 | 206 / audio/mpeg / 1 | bytes 0-0/39725 | 39,725（登记） |
| `65d-vl_BXaD7NTRhfsw5Ebjrz3sqbVRM6DyiPInTtE0` | 页面播放音频；ETH Score 原清单音效:g #1；OP Score 播放音效:g #2,3,5,7,8,10,11,12,13；OP Score 原清单音效:g #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `6l3iMUO9wxJQSpmfgt9gzgl0YnmbyR4VPWOKMg4GQ4w` | 页面播放音频；ETH Score 播放音效:y #1；ETH Score 原清单音效:y #1；OP Score 播放音效:y #2,3,6,7,8,10,11,12；OP Score 原清单音效:y #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `7a4Wh_sVEipQ5TKRY3_floANKh_YY4og2TogJYVixyQ` | 仅被原音效表引用；OP Score 原清单音效:x #1,2,3,4 | 200 / audio/mpeg / 49652 | 206 / audio/mpeg / 1 | bytes 0-0/49652 | 49,652（镜像 HEAD） |
| `8ADqo5sJ-nUvNSA3rR5kDJnjPTYpe1G6_yx3eBcku-A` | 仅被原音效表引用；ETH Score 原清单音效:l #1；OP Score 原清单音效:l #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `8wv47QOZp7eomZtsIG4Fp5XyaBgLCT9KDxEUoVgxIoU` | 页面播放音频；Echo clip:4 #1,4 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `8ymAwGfoYT73p3bEmmev3su1w06gxuJPKUIMhmDP0MU` | 页面播放音频；Echo clip:B #1,2,3,4,5,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `aeKNhAXyIrYRmnc5LatUu47qWisQn05Prlu-Q3ECDU0` | 仅被原音效表引用；OP Score 原清单音效:m #1,2,3,4 | 200 / audio/mpeg / 49652 | 206 / audio/mpeg / 1 | bytes 0-0/49652 | 49,652（镜像 HEAD） |
| `AsTI06Ortbfelo5xxuPJl29nC-nSD9wUdgkv763_RrU` | 页面播放音频；ETH Score 原清单音效:r #1；OP Score 播放音效:r #2,3,11,12；OP Score 原清单音效:r #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `B8PW3wlyDJBiwAJXs4oUafoIcUaJLvVBEB4zonrGkls` | 页面播放音频；OP Score 播放音效:t #1；OP Score 原清单音效:t #1,2,3,4 | 200 / audio/mpeg / 49652 | 206 / audio/mpeg / 1 | bytes 0-0/49652 | 49,652（登记） |
| `BCj9epEcMNcZ9WDtJ-S2nAHGQUbsAfOBRhcNkHfbXWk` | 仅被原音效表引用；OP Score 原清单音效:g #1,2,3,4 | 200 / audio/mpeg / 35023 | 206 / audio/mpeg / 1 | bytes 0-0/35023 | 35,023（镜像 HEAD） |
| `BkXfeDwndd6vXavoqym1uIIT1obTaxrnKrOfm0ln2DY` | 页面播放音频；ETH Score base #1；OP Score base #3,9,10 | 200 / audio/mpeg / 3966016 | 206 / audio/mpeg / 1 | bytes 0-0/3966016 | 3,966,016（登记） |
| `by5Zw_MyjzuY13tfqYPsntkwaY2oSSjMcKOWkwnTMfY` | 页面播放音频；OP Score base #2 | 200 / audio/mpeg / 6486016 | 206 / audio/mpeg / 1 | bytes 0-0/6486016 | 6,486,016（登记） |
| `C9UePmBtqDrf5W-rvCuddxLgBlxSECbz57udhhUABmo` | 页面播放音频；OP Score 播放音效:n #1；OP Score 原清单音效:n #1,2,3,4 | 200 / audio/mpeg / 49652 | 206 / audio/mpeg / 1 | bytes 0-0/49652 | 49,652（登记） |
| `ceT42kjHfEW-GDtNi0P2SeKgxHkXhXmERr_8lhNbXCA` | 页面播放音频；ETH Score 原清单音效:m #1；OP Score 播放音效:m #2；OP Score 原清单音效:m #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `ConEYCV1Y71NqsUU-uyO52h1PRgJNHPR6nnM-eR9i28` | 页面播放音频；ETH Score 播放音效:b #1；ETH Score 原清单音效:b #1；OP Score 播放音效:b #3,5,6,7,8,9,10,11,12；OP Score 原清单音效:b #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `DmcTnGCEFo-zAHbfIN6jxLKenuRoyHmBMENHEIQyOJ0` | 页面播放音频；Echo clip:C #1,2,3,5,6 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `dptxRd4GTpHQ6d-GTkSzzvTDUgBsjsHTYopVpYCwSq8` | 页面播放音频；Echo clip:K #1,2,3,4,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `DUj_KISh6wCpXkqtgGRP6ysNfYf83vOfOpeOg2WIVGA` | 页面播放音频；Echo clip:E #2,3,4,6 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `DyEsgI8--RQ985W7HkTKdlFN4PfspSzZ_AATE4FFlTw` | 仅被原音效表引用；ETH Score 原清单音效:z #1；OP Score 原清单音效:z #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 41317 | 206 / audio/mpeg / 1 | bytes 0-0/41317 | 41,317（登记） |
| `e_Pzv0vwUDUCUpa1S2OX7YWX6-Hg8lYwhBx4V1mOKgc` | 页面播放音频；ETH Score 播放音效:c #1；ETH Score 原清单音效:c #1；OP Score 播放音效:c #3,5,6,7,8,9,10,11,12；OP Score 原清单音效:c #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `e1I933Ijfu6FzbRjGJ9wQE-pRXDyac1Mzn69QH0Yx6Q` | 页面播放音频；ETH Score 播放音效:i #1；ETH Score 原清单音效:i #1；OP Score 播放音效:i #3,10,11；OP Score 原清单音效:i #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `fA8aLcTfkXexNzKI6We9G5RvP4INaVppG3961Pb_ako` | 页面播放音频；Echo clip:G #1,2,3,5,6 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `FyBEc0Xjt7jZQBS1S1ODt5xv_iJLDkUOs6tnMpkOUu0` | 页面播放音频；Echo clip:I #3,4,5,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `fz-JchPBlhB6AXkwJhjDi0p8HVff3NoFAsxK7-tVwFw` | 页面播放音频；ETH Score 原清单音效:e #1；OP Score 播放音效:e #2,3,5,7,11,12；OP Score 原清单音效:e #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `G8NUvcERgfU2SmbTlatpNDNFqRPA18sBUdMo6_Fhu-I` | 页面播放音频；Echo clip:N #1,5 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `g9AAq6zlwHVyPF4hR2PEseEqydJ9XweGSPWHXnageAE` | 仅被原音效表引用；OP Score 原清单音效:y #1,2,3,4 | 200 / audio/mpeg / 70028 | 206 / audio/mpeg / 1 | bytes 0-0/70028 | 70,028（镜像 HEAD） |
| `GXN3x9Lzk_gVYu8wpDkf76VG1MqMpzQhvq1SuM_R0bc` | 页面播放音频；Echo clip:P #1,3,5,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `gZn0SGZ8V3uLSb162x-KZ4L1er_bjDAGy-m5Khd12vM` | 页面播放音频；Echo clip:S #1,2,3,4 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `h6OOWdHVsn2c9pYBnquflx85ZtHyd8g-GzzxOZOxaog` | 页面播放音频；OP Score 播放音效:b #1；OP Score 原清单音效:b #1,2,3,4 | 200 / audio/mpeg / 71072 | 206 / audio/mpeg / 1 | bytes 0-0/71072 | 71,072（登记） |
| `H7Cg0HZKsxeiASE8nCu_yVDqruOeSZoB_jggE77Ztt4` | 仅被原音效表引用；OP Score 原清单音效:u #1,2,3,4 | 200 / audio/mpeg / 71072 | 206 / audio/mpeg / 1 | bytes 0-0/71072 | 71,072（镜像 HEAD） |
| `HOsgznxXzivuEvXGD4vgMaWAuKObjTHrmRaBJAhP26A` | 页面播放音频；Echo clip:R #1,2,3,4 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `Hsg90Kt7hjPFd54yFYm5mRkP1XAlC4_D_tFGw-T0y8s` | 页面播放音频；ETH Score 原清单音效:8 #1；OP Score 原清单音效:8 #5,6,7,8,9,10,11,12,13；OP Score 播放音效:8 #9,11,12 | 200 / audio/mpeg / 41317 | 206 / audio/mpeg / 1 | bytes 0-0/41317 | 41,317（登记） |
| `IImeSe6x3wf8Gmqj94tdBE1xtNE0gvDw-sHLBVjuEk8` | 页面播放音频；ETH Score 播放音效:w #1；ETH Score 原清单音效:w #1；OP Score 播放音效:w #3,7,9,11；OP Score 原清单音效:w #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 41317 | 206 / audio/mpeg / 1 | bytes 0-0/41317 | 41,317（登记） |
| `IUhG1-KLOS141d5tezEiWWv6dU47-qhnHEWxi4pRCdc` | 仅被原音效表引用；OP Score 原清单音效:a #1,2,3,4 | 200 / audio/mpeg / 71072 | 206 / audio/mpeg / 1 | bytes 0-0/71072 | 71,072（镜像 HEAD） |
| `JarbAcWYpxTvbtlEOV9yeBOZvBqyK7y5Qv1nw3CWecE` | 页面播放音频；Echo clip:X #1,2,3,5,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `jlJxRU-XRmj7ujSMtty7Bl7b1qG5ygBuOrtdLlQh84A` | 页面播放音频；Echo clip:M #3,4,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `JwiHEH6ygA8UK0eYh7IOLN3TB07k9m17V1OYDRf6FBM` | 页面播放音频；ETH Score 原清单音效:f #1；OP Score 播放音效:f #3,4,6,7,10,11,12；OP Score 原清单音效:f #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `K5X3EQBDDCbp8BFxGQXyLb7kkP1A3BSwZlYIsIt-XhY` | 页面播放音频；OP Score base #4,6 | 200 / audio/mpeg / 6076096 | 206 / audio/mpeg / 1 | bytes 0-0/6076096 | 6,076,096（登记） |
| `kgMxJm7HeEuT01-hqy-O8eXz619G8W_BhyarJXZ1t34` | 页面播放音频；Echo clip:O #2,4,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `kjJ_QTKcRa2EvpDWwhzimBSYQ81LdxF0R2QHwxHMlbw` | 页面播放音频；OP Score 播放音效:s #1；OP Score 原清单音效:s #1,2,3,4 | 200 / audio/mpeg / 65325 | 206 / audio/mpeg / 1 | bytes 0-0/65325 | 65,325（登记） |
| `l6yepHwX_OGAEjhmKsMXuuLcwQRpMa4q9kkq-j_t2dQ` | 页面播放音频；OP Score 播放音效:r #1；OP Score 原清单音效:r #1,2,3,4 | 200 / audio/mpeg / 49670 | 206 / audio/mpeg / 1 | bytes 0-0/49670 | 49,670（登记） |
| `LcRjeZMvY00zUpGAUOXma38DMV5XjwPc8QRziJYvdic` | 仅被原音效表引用；OP Score 原清单音效:q #1,2,3,4 | 200 / audio/mpeg / 70028 | 206 / audio/mpeg / 1 | bytes 0-0/70028 | 70,028（镜像 HEAD） |
| `m_MYgwcC_xGvxkQp0d_L93Cc9aa0JjaQohJYX3bGBjE` | 仅被原音效表引用；OP Score 原清单音效:p #1,2,3,4 | 200 / audio/mpeg / 71072 | 206 / audio/mpeg / 1 | bytes 0-0/71072 | 71,072（镜像 HEAD） |
| `M-NM7NGjnakWHaNE8Su3LLO5qAGckpNeVX3weToIqIQ` | 页面播放音频；OP Score base #1 | 200 / audio/mpeg / 7326016 | 206 / audio/mpeg / 1 | bytes 0-0/7326016 | 7,326,016（登记） |
| `manGGcfkyvf8DA4e5uA-1v5_qPXoEtQ6juVG4WMdtYY` | 页面播放音频；ETH Score 原清单音效:6 #1；OP Score 原清单音效:6 #5,6,7,8,9,10,11,12,13；OP Score 播放音效:6 #9,11,12,13 | 200 / audio/mpeg / 53856 | 206 / audio/mpeg / 1 | bytes 0-0/53856 | 53,856（登记） |
| `mU2x5kXnZ4RClmnuGOlmE12yeS-MIyM-KEUFzjwkGBE` | 页面播放音频；Echo clip:8 #1,2,3,4,5 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `mXt8FxlGtWpd2skBAwDgyV2Q5JFYUgvJci6Tf_VdzbE` | 页面播放音频；Echo clip:Z #2,5,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `N7Z7O4tlLzrjMB88rMoI96mjEc8nVV0rLcEc9rIuTIc` | 页面播放音频；ETH Score 原清单音效:h #1；OP Score 播放音效:h #5,7,8,9,10,11,12,13；OP Score 原清单音效:h #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `Nnbp9YEqEQnvIyF8qy2-SHBrSi8-rW73BWt5vViOAJU` | 页面播放音频；Echo clip:V #1,2,3 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `noxejlt60brhv0SGFrN8yF6GwyeePMAUwlaKX7n9L_A` | 页面播放音频；Echo clip:Y #3,5,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `NQU9xYeUJKu34aAnRWfE62bwhAcpGiH5EhqJURfu95Y` | 页面播放音频；Echo clip:3 #1,2,4,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `nsF9DRg5hjlEBsqGfxs2xb1RX0Ob6Lc6dLD8li2OOcM` | 页面播放音频；Echo clip:7 #1,2,3,4,5,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `O2hxMMiu6TWDPPJAqypFXb4XulCtj61ntUs07TTMWdo` | 页面播放音频；Echo clip:1 #1,2,3,4,5 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `oFxlJVSb6E6w2KkF36NL_KnqFr52BW2UrEMoCJDZ5-I` | 页面播放音频；OP Score 播放音效:d #1；OP Score 原清单音效:d #1,2,3,4 | 200 / audio/mpeg / 70028 | 206 / audio/mpeg / 1 | bytes 0-0/70028 | 70,028（登记） |
| `oIZOqF4UaBLeaAxzSAvGuRAcfgEdctSt-Sc_Bo9_Ya4` | 页面播放音频；Echo clip:5 #1,2,4,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `oV4W66I49IvS_2edz2Dp0mDk5Vo7OROdQ_TfDreNzCg` | 仅被原音效表引用；OP Score 原清单音效:w #1,2,3,4 | 200 / audio/mpeg / 59597 | 206 / audio/mpeg / 1 | bytes 0-0/59597 | 59,597（镜像 HEAD） |
| `PEba3c_yoWBaoc8ILomlKPojUzlf_D-LfAR6iVtL8G4` | 页面播放音频；ETH Score 播放音效:a #1；ETH Score 原清单音效:a #1；OP Score 播放音效:a #2,5；OP Score 原清单音效:a #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `pg9jl45z2pIBY-S7NuOOaKR8hiUtBVJWjTIjeYudQqA` | 仅被原音效表引用；OP Score 原清单音效:o #1,2,3,4 | 200 / audio/mpeg / 70028 | 206 / audio/mpeg / 1 | bytes 0-0/70028 | 70,028（镜像 HEAD） |
| `PKNYEL7GCZZ-faEhz7FhvAUbMPWTZGmHMA02-Zse2gw` | 页面播放音频；ETH Score 原清单音效:v #1；OP Score 播放音效:v #3,4,5,6,7,8,10,11,12；OP Score 原清单音效:v #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `ps_PIRCMWU176PmW6FTGRKcvTPeuVWB5NQiDOqAyvgk` | 页面播放音频；Echo clip:H #1,2,4,6 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `psWLXXxaUWx7oZgBICPzG8avfDEraNYmd1g6hIIMO8c` | 页面播放音频；ETH Score 原清单音效:7 #1；OP Score 原清单音效:7 #5,6,7,8,9,10,11,12,13；OP Score 播放音效:7 #9,11,12 | 200 / audio/mpeg / 41317 | 206 / audio/mpeg / 1 | bytes 0-0/41317 | 41,317（登记） |
| `qmRjePU6ybQoUm5gEsOBpfHvolGGAyJE2kKX_XK3Cxs` | 页面播放音频；ETH Score 播放音效:d #1；ETH Score 原清单音效:d #1；OP Score 播放音效:d #3,5,6,7,8,10,11,12；OP Score 原清单音效:d #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `r0vsS2HdOk46q2ICCSiZgZKY7fshX2IbwBaO0FBMpvk` | 页面播放音频；ETH Score 播放音效:s #1；ETH Score 原清单音效:s #1；OP Score 播放音效:s #3,5,6,7,8,9,11；OP Score 原清单音效:s #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `Rv8MMgZu6lOSLGQd1WywpkPxCYx_tisZHF7_pkYGCAE` | 页面播放音频；OP Score 播放音效:c #1；OP Score 原清单音效:c #1,2,3,4 | 200 / audio/mpeg / 71072 | 206 / audio/mpeg / 1 | bytes 0-0/71072 | 71,072（登记） |
| `rvi2aOKxmPW7ZNgKGzihn5l16D1L_ayz1KqxSYhbkFY` | 页面播放音频；OP Score 播放音效:f #1；OP Score 原清单音效:f #1,2,3,4 | 200 / audio/mpeg / 51742 | 206 / audio/mpeg / 1 | bytes 0-0/51742 | 51,742（登记） |
| `S0g5sOWbGIMwBu2dUSAKJ6ZnQljdPidtWdJO8rsAsxU` | 页面播放音频；ETH Score 播放音效:n #1；ETH Score 原清单音效:n #1；OP Score 播放音效:n #3,6,8,9,10,11；OP Score 原清单音效:n #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 41317 | 206 / audio/mpeg / 1 | bytes 0-0/41317 | 41,317（登记） |
| `STqUsGZKOhAR4qhfuW0HkEE0IksPQO2Tv8Qvd-cRPEc` | 页面播放音频；Echo clip:L #1,2,3,4,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `T5zBa3HAbhY_x_44Iu9lJkVN5xqFI3mMBr_OUuqHoBI` | 页面播放音频；Echo clip:2 #1,2,3,4,6 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `tugscPD6x41Blv9lo5raPBBXNK7EP8KkLoiVlzvFfys` | 页面播放音频；Echo clip:Q #2,3,5,6 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `U_XXJvnMg3fFhAeSxHVauRel_Vc87cLFI4RyXeMeVoI` | 页面播放音频；ETH Score 原清单音效:t #1；OP Score 播放音效:t #2,6,7,11,12,13；OP Score 原清单音效:t #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 61170 | 206 / audio/mpeg / 1 | bytes 0-0/61170 | 61,170（登记） |
| `UJu1_YixUDKe4L7QafVT5DuUhryCqoFuLm-P8dCaW2M` | 页面播放音频；ETH Score 原清单音效:4 #1；OP Score 原清单音效:4 #5,6,7,8,9,10,11,12,13；OP Score 播放音效:4 #9,11,12 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `VUUx4yagjA8btYUA-4xau-NZ4X2sbfK_JAan_NcLxOs` | 页面播放音频；OP Score 播放音效:v #1；OP Score 原清单音效:v #1,2,3,4 | 200 / audio/mpeg / 59579 | 206 / audio/mpeg / 1 | bytes 0-0/59579 | 59,579（登记） |
| `w9mtc5E6kVV-awc_yZ1BG1L2z2CB6F6s-Ws1-lft9_c` | 页面播放音频；ETH Score 原清单音效:p #1；OP Score 播放音效:p #2；OP Score 原清单音效:p #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `WvO27QXXqyxsUoHoloiB6BT8VmULMNDrYZSKrDoFwDw` | 页面播放音频；Echo clip:9 #1,2,5,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `WyUk00o6aPJfT_umZYbZT6mE3p1ONjCQi7QVITfZjC8` | 页面播放音频；ETH Score 原清单音效:k #1；OP Score 播放音效:k #2,3,5,8,9,11,12；OP Score 原清单音效:k #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `xA6W3OnBK4zC5b5vh6pnBIvJ9hLdmqDBp-89GP7Jl0g` | 页面播放音频；ETH Score 原清单音效:q #1；OP Score 播放音效:q #3；OP Score 原清单音效:q #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `xrXdGsdHZ2hR-AhGJAbOFuGJbetR_7R4PVHwh694mw4` | 仅被原音效表引用；OP Score 原清单音效:i #1,2,3,4 | 200 / audio/mpeg / 71072 | 206 / audio/mpeg / 1 | bytes 0-0/71072 | 71,072（镜像 HEAD） |
| `Xx_Wl0uFL70BlhZltp6IhbeJprvbmDy_QffZF1nkfl0` | 页面播放音频；Echo clip:0 #1,5 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `y_nkK9XOvAIDizi_LP60BuXoRriAKvQvLuADjhFxd3s` | 页面播放音频；ETH Score 原清单音效:space #1；OP Score 播放音效:space #2,11；OP Score 原清单音效:space #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 81546 | 206 / audio/mpeg / 1 | bytes 0-0/81546 | 81,546（登记） |
| `z5PN7gDswWduYeDeuC3Z3xOmvBPneNYidm7Wm5wg5D4` | 页面播放音频；Echo clip:J #1,5,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `ZBPDmzqtgEgMNzWDfsn2nws9krcdevQdpPJhWNMeLI0` | 页面播放音频；ETH Score 原清单音效:j #1；OP Score 播放音效:j #3,5,6,7,9,11,12；OP Score 原清单音效:j #5,6,7,8,9,10,11,12,13 | 200 / audio/mpeg / 76321 | 206 / audio/mpeg / 1 | bytes 0-0/76321 | 76,321（登记） |
| `zUknUaZUWOKNh6W6noj02oxcPJltMDEzqAVu5-D6fgc` | 页面播放音频；Echo clip:W #1,2,3,6,7 | 200 / audio/mpeg / 126402 | 206 / audio/mpeg / 1 | bytes 0-0/126402 | 126,402（登记） |
| `2K2yKBOjZe83CBZ6WTNvdyqzgRuXwd38wKGDLy3x9gA` | 封面；OP Score snapshot封面 #7；OP Score 订单封面 #7 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,322（ardrive.net，image/svg+xml） |
| `3XX5pvZALI10XZT8d9lZD6woaJXCbz-mcxfuIuFE2Ng` | 封面；OP Score snapshot封面 #9；OP Score 订单封面 #9 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,322（ardrive.net，image/svg+xml） |
| `4uEbvBt9gIaVt50FZ1wfQkuz3ogXZIGGjAdoWre3-SU` | 封面；Echo 封面 #1,2,3,4,5,6,7 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 1,247,695（ardrive.net，image/png） |
| `5fE4_VEwQWk9YyAXRvuxsQZEAUt0GWngWEBtkCl24Gk` | 封面；OP Score snapshot封面 #8；OP Score 订单封面 #8 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,322（ardrive.net，image/svg+xml） |
| `A74qnIoqKsnXw1fBw64Jdm0zbiecJSBm09KVXdMu3nk` | 封面；OP Score snapshot封面 #4；OP Score 订单封面 #4 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,322（ardrive.net，image/svg+xml） |
| `Fz8ltivwsZwdHWBeU0Ki6Ho_bWmgrZjpyemUcsWHcbc` | 封面；OP Score snapshot封面 #13；OP Score 订单封面 #13 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 147,931（ardrive.net，image/jpeg） |
| `hbFBsXnLd-iSlN9ml8CBjQrbhSD_P_v0KfS1R-U6CkE` | 封面；OP Score snapshot封面 #2,3；OP Score 订单封面 #3 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,322（ardrive.net，image/svg+xml） |
| `K0NAVlE00l6RhefjO7lZKqrG_HTSM9DglDhCC7UnhIo` | 封面；OP Score snapshot封面 #1；OP Score 订单封面 #1 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,322（ardrive.net，image/svg+xml） |
| `myB_HUk_xzuDtXeHlKhP8L1jLeoQUZftqczJX1domS8` | 封面；OP Score snapshot封面 #10；OP Score 订单封面 #10 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 78,942（ardrive.net，image/jpeg） |
| `oTRD-bNCx5aJCFYO-cuiD5T8EAXBR2lY0JpJ0zwoyTM` | 封面；OP Score snapshot封面 #6；OP Score 订单封面 #6 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,322（ardrive.net，image/svg+xml） |
| `v4msid7gUAIzimrGG4_aQFOvtKmSAMPmMV-D-gASijk` | 封面；ETH Score snapshot封面 #1；ETH Score 订单封面 #1 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,322（ardrive.net，image/svg+xml） |
| `YrXemxbDu6KCO_Oqm3YL6asavciY-_OSgTyMyGD7n9k` | 封面；OP Score snapshot封面 #5；OP Score 订单封面 #5 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,315（ardrive.net，image/svg+xml） |
| `ZXcbn768xvGnolueIbmSTHEdflSkna82jQbqvXNoHuo` | 封面；OP Score snapshot封面 #12；OP Score 订单封面 #12 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 127,904（ardrive.net，image/jpeg） |
| `jwr4BV5FSCun0fVZAyuwf6IoUss0SyeYzleX9-_Y7YQ` | 封面；OP Score snapshot封面 #11；OP Score 订单封面 #11 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 113,847（ardrive.net，image/jpeg） |
| `-93vQHgv6u7csNm4ImhDh48NU8Ys3ZGk4KRQAB0l4mg` | JSON 清单；ETH Score soundSet #1；OP Score soundSet #5,6,7,8,9,10,11,12,13 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 8,855（登记） |
| `0mGmgvkSkTExkjPEAraMweFIriPsY67vP45rPckBY6U` | JSON 清单；OP Score package #9 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 867（登记） |
| `1bx86FzbgobXqGoeN8lCT650Nklg1QwtB98lSDGj9Hw` | JSON 清单；OP Score events #10 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 1,272（登记） |
| `1Euj208ds6JpeMkSfkqaAUB3qCfbDY5wE1ClpebP43A` | JSON 清单；OP Score events #3 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 1,722（登记） |
| `4qFqafSrKSYMBZJSco-HfTUEnLW5TsjkuuewW-xQdKw` | JSON 清单；OP Score events #7 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 2,531（登记） |
| `55qDYne6L5R1YnF0RJ90zKhkqBJFl1YgGkLLhQBa1eQ` | JSON 清单；ETH Score events #1 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 1,449（登记） |
| `7wkFL72xytedtsM8JRU4duTJ9bX7zKDHhVLfUccTGZQ` | JSON 清单；OP Score events #1 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 1,345（登记） |
| `8c7nD-fSeqt8KBfg4Fym2YHNbY_O9ED3G-qMj6CBp3I` | JSON 清单；ETH Score package #1 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 867（登记） |
| `8I3Sv1GspbT5yfsJ6HLROif69SQVRSL53aMC-WrpZaY` | JSON 清单；OP Score events #2 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 390（登记） |
| `aknegptw1M86b7Q64mBiS_P6yWuzTTRcObA3Ukc44gc` | JSON 清单；OP Score package #5 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 867（登记） |
| `CpQjV0nCAW_A88Bgo6lbUV05L4rOATtZ7IG5hafouqY` | JSON 清单；OP Score package #11 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 867（登记） |
| `dqswfwmMRJqkO2W0cLCk5-UzF1s6aE-GelaZ07tJuq8` | JSON 清单；OP Score events #12 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 2,586（登记） |
| `enOV47dA_MAS5usH3YlzwSd6_b9IiR0HvDwfJKwXf-A` | JSON 清单；OP Score package #12 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 867（登记） |
| `fzcaFLIjjdaWb7Qn4WHhwRuSh9_QPkwy0IIpnAiU3jA` | JSON 清单；OP Score package #8 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 867（登记） |
| `g4Lh_EWs16ARGZwc4CXPm6QdMdfmfMM65LCJW5-0Bis` | JSON 清单；OP Score events #8 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 1,765（登记） |
| `HWa3c2mvzCvAtGbDATU9Li13mCOOdapGjfm17otHpDE` | JSON 清单；OP Score compatibility #3 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 7,503（登记） |
| `HweziLOnDgHLhDEs7tYDJzfHZkv8KW0qfzGLFs65zPM` | JSON 清单；OP Score events #5 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 1,191（登记） |
| `jii-GvT9nTTS5B8KNZSu38afgJ7UeWIT-flBLpFEwUE` | JSON 清单；OP Score events #11 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 5,479（登记） |
| `NQsgcCSPJjeRzvXHnXNWbUsovDCjkO5xHJBX7Eu_kl8` | JSON 清单；OP Score soundSet #1,2,3,4 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 2,558（登记） |
| `nsmvdy-4jpFyNGO8lV6SYlpGuzcEEHlc3VNTC8hNJUU` | JSON 清单；OP Score events #6 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 544（登记） |
| `q7RCuvTx4vRgvqe0908o2XNvIQY-Qd75kPh5fAtinlw` | JSON 清单；OP Score compatibility #1 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 5,875（登记） |
| `RE4yinHCIeTn9lPnKnaSKBeJKeRxbNkh5Dc0Nz6PeuM` | JSON 清单；OP Score events #9 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 1,797（登记） |
| `sxHCI4EbU4dJMreF92NXfdAtIPEBSW2cNdXUYi2R05A` | JSON 清单；OP Score compatibility #2 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 4,906（登记） |
| `ttBjj4xyI8qK_c3YfA4_CqKw6nde7SpCvopZs6iqtEs` | JSON 清单；OP Score package #13 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 866（登记） |
| `tzMA2WrIn8oBGEeZ7J7kZOWXzaWRFWuOmOsea0KLpaY` | JSON 清单；OP Score compatibility #4 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 2,367（登记） |
| `vcoWSlqUAGMH_0CO6QM4jvJPwgjbuVkYzzXG3uWPoGA` | JSON 清单；Echo clip manifest #1,2,3,4,5,6,7 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 13,617（ardrive.net，application/json） |
| `wJzaBqBduzDrut1fc8y94Ts6MhlW1PlNEA_c5COERiM` | JSON 清单；OP Score package #6 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 866（登记） |
| `X-N-wzr26aFT590ux6xZH02GE2-ac_cCwA-MZZqjicw` | JSON 清单；OP Score package #7 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 867（登记） |
| `X9Meo3MMtUYG0lsnp_ia3ugCDUk9kinMlRTj8LewD7s` | JSON 清单；OP Score package #10 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 867（登记） |
| `XVbfJXNAtx7xjuvPMMV50lRi9BUlo1p4NmdyC5lc_vA` | JSON 清单；OP Score events #4 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 76（登记） |
| `YDNF72TZg4TUebBEXBg-yHkzVofcj_EoukFnRTbiBPM` | JSON 清单；OP Score events #13 | 404 / text/plain; charset=utf-8 / 15 | 404 / text/plain; charset=utf-8 / 15 | — | 201（登记） |

## D1 补传结果

2026-12-09T13:36Z 首次续跑和 13:50Z 再次续跑均在认证前停止。两轮的 PowerShell 和 Node.js 进程均未收到 `BLOB_STORE_ID` 与 `VERCEL_OIDC_TOKEN`。最近一轮上传尝试 **0 / 20**，Blob 新增 **0 / 20**。双网关全量复核、公开 Blob 写入前 HEAD、两处地址的上传后 HEAD / Range / 完整 GET 与 `scripts/p27/coverage.ts` 均待执行。下表的网关与 HEAD 结果来自已记录的只读核验。

上一轮 Blob 新增 **0 / 20**。Vercel CLI 已登录并关联项目，`vercel blob list` 仍因缺少 Blob 凭据退出（退出码 1）。进程环境与项目 `.env.local` 均缺少目标存储的 `BLOB_READ_WRITE_TOKEN` 或有效的 `VERCEL_OIDC_TOKEN` 与 `BLOB_STORE_ID` 组合。

上传清单已打印并保存至 `D:/Temp/Hui/p27/d1-upload-plan.json`，共 31,389,546 字节。20 个对象均通过双独立网关全量 GET、逐字节比较和长度校验。6 首底曲的 SHA-256 均与 [永久资源登记](../../src/lib/music-catalog/experience/audio-stream-proof.json) 一致。Score #5 首轮因第二份完整下载超时退出，本次补测三家网关均返回完整字节且一致。20 个公开 Blob 地址的预检 HEAD 均返回 404。

只读核验时间（UTC） 2026-12-09T13:02:11.965Z；补测记录 2026-12-09T13:02:47.315Z。

| txid | 字节数 | MIME | 完整读取并匹配的 Arweave 网关 | 登记 SHA-256 | 原 Blob 预检 / 最近一轮写入 |
| --- | ---: | --- | --- | --- | --- |
| `CVDwW_hsF9CZD8dapihbfTt4nNL3v9_MdubPWHW6mbE` | 4,406,656 | `audio/mpeg` | ardrive.net、arweave.tokyo | 一致 | HEAD 404 / 未尝试（缺凭据） |
| `F2LinLvnw003miZT23AX6yocpo1NAgpZHnn961zKHnU` | 5,766,016 | `audio/mpeg` | ardrive.net、arweave.tokyo、arweave.net | 一致 | HEAD 404 / 未尝试（缺凭据） |
| `fTgpp_AwoC5O4BEthX1A8wGuoIx1N0eu-d2o6sts4X8` | 4,526,656 | `audio/mpeg` | ardrive.net、arweave.net | 一致 | HEAD 404 / 未尝试（缺凭据） |
| `gW85tsAhsu8IPW4zxB2VyurCfcCeuU1y26lWh_wDIl4` | 4,066,816 | `audio/mpeg` | ardrive.net、arweave.tokyo | 一致 | HEAD 404 / 未尝试（缺凭据） |
| `M6ZjJcBWNfl83Nf2kyRbLB93gooLwg85fbT0c5U2AXk` | 6,366,016 | `audio/mpeg` | ardrive.net、arweave.tokyo | 一致 | HEAD 404 / 未尝试（缺凭据） |
| `Y5qNtdfvqvQtYgenLPevqRFMdS4SxjscPqWCVsumYVY` | 4,466,176 | `audio/mpeg` | ardrive.net、arweave.tokyo | 一致 | HEAD 404 / 未尝试（缺凭据） |
| `2K2yKBOjZe83CBZ6WTNvdyqzgRuXwd38wKGDLy3x9gA` | 8,322 | `image/svg+xml` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `3XX5pvZALI10XZT8d9lZD6woaJXCbz-mcxfuIuFE2Ng` | 8,322 | `image/svg+xml` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `4uEbvBt9gIaVt50FZ1wfQkuz3ogXZIGGjAdoWre3-SU` | 1,247,695 | `image/png` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `5fE4_VEwQWk9YyAXRvuxsQZEAUt0GWngWEBtkCl24Gk` | 8,322 | `image/svg+xml` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `A74qnIoqKsnXw1fBw64Jdm0zbiecJSBm09KVXdMu3nk` | 8,322 | `image/svg+xml` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `Fz8ltivwsZwdHWBeU0Ki6Ho_bWmgrZjpyemUcsWHcbc` | 147,931 | `image/jpeg` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `hbFBsXnLd-iSlN9ml8CBjQrbhSD_P_v0KfS1R-U6CkE` | 8,322 | `image/svg+xml` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `K0NAVlE00l6RhefjO7lZKqrG_HTSM9DglDhCC7UnhIo` | 8,322 | `image/svg+xml` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `myB_HUk_xzuDtXeHlKhP8L1jLeoQUZftqczJX1domS8` | 78,942 | `image/jpeg` | arweave.tokyo、arweave.net | — | HEAD 404 / 未尝试（缺凭据） |
| `oTRD-bNCx5aJCFYO-cuiD5T8EAXBR2lY0JpJ0zwoyTM` | 8,322 | `image/svg+xml` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `v4msid7gUAIzimrGG4_aQFOvtKmSAMPmMV-D-gASijk` | 8,322 | `image/svg+xml` | ardrive.net、arweave.net | — | HEAD 404 / 未尝试（缺凭据） |
| `YrXemxbDu6KCO_Oqm3YL6asavciY-_OSgTyMyGD7n9k` | 8,315 | `image/svg+xml` | ardrive.net、arweave.net | — | HEAD 404 / 未尝试（缺凭据） |
| `ZXcbn768xvGnolueIbmSTHEdflSkna82jQbqvXNoHuo` | 127,904 | `image/jpeg` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |
| `jwr4BV5FSCun0fVZAyuwf6IoUss0SyeYzleX9-_Y7YQ` | 113,847 | `image/jpeg` | ardrive.net、arweave.tokyo | — | HEAD 404 / 未尝试（缺凭据） |

现有 `npm run p15:h4:verify` 通过（退出码 0）。凭据就绪后，仍需在每次写入前重新 HEAD，再核验公开 Blob 与官网的 HEAD、Range 和完整 GET，并以只读方式复跑 `scripts/p27/coverage.ts`。31 个 JSON 清单未列入补传计划。
