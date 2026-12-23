# P29 文案对照表（A 线：界面与文案）

> 供用户逐条过目。由新旧词典比对生成，词典：`src/i18n/messages/{zh,en}.json`。
> 新增 53 条，改写 17 条，删除 4 条。`{…}` 是页面运行时填入的内容。

## 一、改写的文案

| 编号 | key | 原中文 | 新中文 | 原英文 | 新英文 |
|---|---|---|---|---|---|
| U19 | `notFound.title` | 这里没有这枚唱片 | 这里什么也没有。 | There's no record here | There's nothing here. |
| U19 | `notFound.description` | 链接可能有误，或这件作品从未存在。数据库暂时不可用时，我们不会把它误报成 404。 | 链接可能有误，或内容已经移走。 | The link may be wrong, or this work never existed. When our database is temporarily unavailable, we won't misreport it as a 404. | The link may be wrong, or the page has moved. |
| U24 | `loading.echoDescription` | 链上持有人与永久 metadata 会分别核验；任何一项失败都不会用数据库内容替代。 | 正在核对当前持有人和永久保存的作品资料。 | The onchain owner and the permanent metadata are verified separately; if either fails, we won't substitute database content. | Checking the current owner and the permanently stored record. |
| U24 | `me.echoRow.failed` | 已失败关闭，详情保留在运维记录 | 制作没有完成 | Closed after failure; details are kept in the operations log | Not completed |
| U20 | `selfMint.copy.busy.title` | 正在打开 MetaMask | 正在打开钱包 | Opening MetaMask | Opening your wallet |
| U18 | `score.detail.processing` | 作品身份、分享链接和已经生成的凭证会留在这里；稍后刷新即可查看进度。 | 通常约 20 分钟，排队时会更久。页面会自动更新，分享链接现在就能用。 | The work's identity, share link and any credentials already generated will stay here; refresh later to see progress. | Usually about 20 minutes, longer when there's a queue. This page updates by itself, and the share link already works. |
| U17 | `score.archive.sources.database` | 作品数据库 | 站内记录 | Work database | Site records |
| U17 | `score.archive.missing.creator` | 永久来源未提供创作者地址 | 站内没有作者地址记录 | The permanent source doesn't provide a creator address | Our site records have no creator address |
| U24 | `echo.transferred` | 这枚作品已经转让；来源钱包仍永久保留，当前持有人来自链上 ownerOf。 | 这枚作品已经转让。来源钱包会永久保留，当前持有人以链上记录为准。 | This work has been transferred. The origin wallet is kept permanently; the current owner comes from the onchain ownerOf. | This work has changed hands. The wallet it came from is kept forever; the current owner follows the onchain record. |
| U24 | `echo.identityBody` | Origin 记录声音从谁的钱包诞生；owner 记录它此刻在谁手中。转让会改变后者，不会改写前者、配方或 36 段声音。 | “原始创作者”记录声音从谁的钱包诞生，“当前持有人”记录它此刻在谁手中。转让只改变后者，声音和配方都不会变。 | Origin records which wallet the sound was born from; owner records whose hands it's in right now. A transfer changes the latter, never the former, the recipe or the 36 sounds. | “Origin creator” is the wallet the sound was born from; “Current owner” is whoever holds it now. A transfer only changes the owner, never the sounds or the recipe. |
| U24 | `echo.gatewaysMatch` | {count} 个网关字节一致 | 已在 {count} 个来源核对，内容一致 | {count, plural, one {# gateway} other {# gateways}} byte-identical | {count, plural, one {Checked at # source} other {Checked at # sources; contents match}} |
| U24 | `echo.permanentMetadata` | 永久 metadata | 永久保存的作品资料 | Permanent metadata | Permanently stored record |
| U24 | `echo.unavailableToken` | 链上作品存在，但当前无法从两个独立网关取得一致的永久档案。请稍后重试；配方与所有权不会因此改变。 | 作品在链上存在，但它的永久档案暂时读不全。请稍后再试，作品内容和归属不会因此改变。 | The work exists onchain, but we can't get a consistent permanent archive from two independent gateways right now. Please try again later; the recipe and ownership won't change. | This work exists onchain, but its permanent record can't be read in full right now. Please try again later; the work and its ownership won't change. |
| U24 | `echo.unavailableOrigin` | 来源钱包已经固定，但链上或永久网关暂时没有返回可核验的完整作品。系统不会用临时数据替代。 | 来源钱包已经找到，但完整的作品资料暂时读不到。请稍后再试，我们不会用临时内容代替。 | The origin wallet is fixed, but the chain or the permanent gateways haven't returned a complete, verifiable work yet. We won't substitute temporary data. | We found the origin wallet, but the full record can't be read right now. Please try again later; we won't show stand-in content. |
| U24 | `echo.player.loaded` | 已取得 {loaded} / {total} 个唯一片段 | 已加载 {loaded} / {total} 段声音 | Loaded {loaded} / {total} unique clips | Loaded {loaded} of {total} sounds |
| U24 | `echo.player.crossfade` | 60ms 等功率衔接 · 无自动播放 | 声音首尾相接，点击后才会播放 | 60 ms equal-power crossfade · No autoplay | Sounds flow into one another · Plays only when you tap |
| U24 | `echo.player.errorDefault` | Pond Echo 播放器发生未知错误 | 暂时播放不了，请稍后再试 | The Pond Echo player hit an unknown error | Can't play this right now. Please try again later. |

## 二、新增的文案

| 编号 | key | 中文 | 英文 |
|---|---|---|---|
| U08 | `common.walletRejected` | 你在钱包里取消了这次操作，没有发出交易。 | You cancelled this in your wallet. No transaction was sent. |
| U04 | `loading.tracks` | 正在打开详情页 | Opening the details page |
| U06 | `me.errors.history` | 铸造记录读取失败 | Couldn't load your mint history |
| U06 | `me.archive.countUnknown` | {title}的数量暂时读不到 | {title}: count unavailable |
| U06 | `me.archive.unreadableTitle` | 暂时读不到 | Can't load this right now |
| U06 | `me.archive.unreadableDescription` | 你的作品没有丢，稍后再读一次就好。 | Your work isn't lost. Please try again in a moment. |
| F04 | `me.recording.uploadTooLarge` | 录音太长，超过 100KB 上限，存不进档案；到期前仍保留在此设备 | Too long to save to your archive (100KB limit); kept on this device until it expires |
| F04 | `me.recording.uploadExpired` | 录音已超过 24 小时，不能再上传 | More than 24 hours old, so it can't be uploaded |
| F04 | `me.recording.uploadRejected` | 这段录音没有被接受，到期前仍保留在此设备 | This recording wasn't accepted; kept on this device until it expires |
| U09 | `me.recording.reupload` | 重新上传 | Upload again |
| U23 | `me.history.orders` | 查看以太坊原曲订单 → | View Ethereum track orders → |
| U03/U16 | `player.trackLabel` | 原曲 {title} | Track {title} |
| U03 | `player.loading` | 载入中… | Loading… |
| U03 | `player.loadFailed` | 没放出来，请重试 | Couldn't play this. Please try again. |
| U03 | `player.retry` | 重试 | Retry |
| U03 | `player.retryTitle` | 重新播放《{title}》 | Try playing “{title}” again |
| U03 | `player.dismiss` | 关闭 | Close |
| U02 | `player.collectRetry` | 再试一次 | Try again |
| U02 | `player.collectFailed` | 收藏没有成功 | Couldn't collect this track |
| U02 | `player.collectReview` | 上次收藏没有完成，正在人工核对 | Your last attempt didn't finish. We're checking it. |
| U13 | `home.layouts`（页面不显示，只给读屏软件用） | 换一种排列 | Change the arrangement |
| U13 | `home.layoutOption` | 第 {name} 种排列 | Arrangement {name} |
| U11 | `jam.home.idle` | 先点一颗球播放原曲，再用 A–Z、3–8 或空格合奏 | Tap a sphere to play a track, then join in with A–Z, 3–8 or Space |
| U11 | `jam.home.recording` | 正在录下你的演奏，音乐停止后自动保存 | Recording your performance. It saves when the music stops. |
| U12 | `jam.home.touch` | 点一颗球，听一首原曲。合奏和录音需要电脑键盘。 | Tap a sphere to hear a track. Playing along and recording need a computer keyboard. |
| U11 | `jam.home.soundsLoading` | 音效加载中… | Loading sounds… |
| F04 | `jam.home.nearLimit` | 这段演奏快到保存上限了，现在停止音乐就能完整保存 | This performance is close to the size limit. Stop the music now to save all of it. |
| F04 | `jam.home.overLimit` | 这段演奏超过了保存上限，存不进档案，只能先留在这台设备上 | This performance is over the size limit. It can't go to your archive and stays on this device only. |
| U22 | `jam.notice.saved` | 你的演奏已存在这台设备 | Your performance is saved on this device |
| U22 | `jam.notice.savedHint` | 正在存入你的档案，点这里查看 | Adding it to your archive. Tap to see it. |
| U22 | `jam.notice.savedSignInHint` | 24 小时内登录即可保存 | Sign in within 24 hours to keep it |
| F04 | `jam.notice.tooLong` | 这段演奏太长，存不进档案 | This performance is too long for your archive |
| F04 | `jam.notice.tooLongHint` | 先在这台设备上保留 24 小时 | It stays on this device for 24 hours |
| F04 | `jam.notice.failed` | 这段演奏没能保存 | This performance couldn't be saved |
| F04 | `jam.notice.failedHint` | 浏览器的存储空间不够，或被关闭了 | Browser storage is full or turned off |
| U22 | `jam.notice.collected` | 你的收藏已记录 | Your collection has been recorded |
| U22 | `jam.notice.collectedHint` | 点这里到「我的音乐」查看 | Tap to see it in “My music” |
| U23 | `material.notice.orderList` | 查看我的原曲订单 → | View my track orders → |
| U08 | `selfMint.errors.rejected` | 你在钱包里取消了这次铸造，没有产生费用，可以再次点击铸造。 | You cancelled this mint in your wallet. Nothing was charged, and you can try again. |
| U07 | `selfMint.errors.sentPending` | 交易已经发出，后台正在核对，请不要重复发送。 | The transaction was sent and is being checked. Please don't send it again. |
| U20 | `selfMint.reconnect.connectUnlock` | 钱包连接未完成。请确认钱包已解锁，并选择原钱包地址。 | The wallet connection didn't complete. Make sure your wallet is unlocked and choose the original address. |
| U21 | `selfMint.eyebrowMinted` | 唱片 #{tokenId} | Record #{tokenId} |
| U18 | `score.recheckStatus` | 重新检查状态 | Check status again |
| U24 | `echo.proof.origin` | 原始创作者钱包 | Origin creator's wallet |
| U24 | `echo.proof.onchain` | 链上记录 | Onchain record |
| U24 | `echo.proof.contract` | 合约地址 | Contract address |
| U24 | `echo.proof.number` | 作品编号 | Work number |
| U24 | `echo.proof.recordAddress` | 作品资料地址 | Record address |
| U24 | `echo.proof.record` | 作品资料编号 | Record ID |
| U24 | `echo.proof.clips` | 声音片段清单 | List of sound clips |
| U24 | `echo.proof.player` | 永久播放器 | Permanent player |
| U34 | `titles.original` | 原曲 | Track |
| U14 | `lens.stop` | 停止 | Stop |

## 二之二、订单恢复相关（D02 / D09，主线程补）

| 编号 | key | 新中文 | 新英文 |
|---|---|---|---|
| D02 | `selfMint.release` | 放弃这次，重新选择 | Drop this one and choose again |
| D02 | `selfMint.errors.releaseFailed` | 上一次的签名可能还有效，约半小时后再来重新选择 | Your last signature may still be valid. Try again in about 30 minutes |
| D09 | `selfMint.copy.status.failed` | 这次铸造没有成功 / 录音还在。你可以放弃这次，再重新选择铸造方式。 | This mint didn't go through / Your recording is safe. You can drop this attempt and choose how to mint again. |
| D09 | `selfMint.copy.status.manual_review`（正文） | 请先不要重复发送，避免重复支付 Gas。如果交易没有上链，约半小时后会自动恢复，可以重新铸造。 | Please don't send it again, so you don't pay gas twice. If the transaction never reached the chain, this resets in about 30 minutes and you can mint again. |

## 三、删除的文案（页面已不再使用）

| key | 原中文 | 原英文 |
|---|---|---|
| `me.recording.localOnly` | 仅保存在此设备 | Saved only on this device |
| `selfMint.reconnect.connectFailedReason` | 钱包连接未完成（{reason}）。请确认小狐狸已解锁，并选择原钱包地址。 | The wallet connection didn't complete ({reason}). Make sure MetaMask is unlocked and choose the original wallet address. |
| `titles.details` | 详情 | Details |
| `lens.pause` | 暂停 | Pause |

## 三之二、登录后页面补查新增或改动

| key | 中文 | 英文 |
|---|---|---|
| `me.recording.remoteNumbered` | 原曲 {track} · 第 {seq} 次录音 | Track {track} · Recording {seq} |
| `score.unfinishedTitle` | Ripples · 未完成 | Ripples · Not completed |
| `score.detail.queueFailed` | 这枚唱片没有做完，演奏记录仍然保存着。作者可以在“我的音乐”里查看最新状态。 | This record wasn't finished, but the performance is still saved. Its creator can check the latest status in My music. |
| `score.archive.submittedDate` | 提交时间 | Submitted |
| `score.archive.processingIntro` | 唱片还在制作，这里先列出目前已有的记录，做好后会补齐。 | This record is still being made. What exists so far is listed here, and the rest will be added when it's done. |
| `score.archive.failedIntro` | 唱片没有做完，这里只列出已经留下的记录。 | This record wasn't finished. Only what was recorded along the way is listed here. |
| `selfMint.signedOut` | 登录已过期，重新登录后就能继续查看这次铸造。 | Your sign-in has expired. Sign in again to keep following this mint. |
| `material.order.listIntro` | 这里是你最近 50 条以太坊原曲订单。唱片的进度请在“我的音乐”里查看。 | Your 50 most recent Ethereum track orders. For records, check My music. |

## 四、不在词典里的文案

| 编号 | 位置 | 中文 | 英文 |
|---|---|---|---|
| U34 | 原曲作品页标签页标题 | 原曲 05 — Ripples in the Pond | Track 05 — Ripples in the Pond（同上） |
| U34 | 原曲作品页，作品不存在 | 作品不存在 · Ripples in the Pond | Work not found · Ripples in the Pond（同上） |
| U19 | 404 页 | 去掉 “MISSING RECORD” 与印章 “404 · NOT FOUND”，只留 “404” | 同中文 |
