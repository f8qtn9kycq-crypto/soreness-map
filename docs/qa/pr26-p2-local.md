# PR #26 兩項 P2：本機修正交接

## 範圍與基準

- PR：https://github.com/f8qtn9kycq-crypto/soreness-map/pull/26
- 精確修正基準：`01a9601b7241e1e16d22286a550ce45767ead67b`；PR base 為 main。
- 唯讀 API 已確認遠端 head 相同，兩個 review threads 均未 resolved：`PRRT_kwDOVOUBIs7Grbx4`、`PRRT_kwDOVOUBIs7Grbx6`。
- 只改這兩個 P2，不涉及 #25。

## 修正

### 正中頸核心優先

在原始 head 重現 Chromium 320px 正面 `(315,228)` 被誤選為 `F:R:jNeck:outer`。新側頸 early return 現在排除「位於既有 neckBase patch 且在原 centerCore 內」的點，使其繼續走原本中心頸優先流程。centerCore 原公式與範圍不變；沒有擴張中心熱區、重畫幾何、改既有 key 或儲存資料。

### 記錄模式焦點

在 exact-head 原始 app 腳本配合真鍵盤 Enter 重現：進手繪後 activeElement 仍為祖先已隱藏的無 ID 按鈕；返回點選後為 BODY。現在進手繪後 focus `#drawing`，返回點選後 focus `#tap-map-zoom`，兩處均使用 `{preventScroll:true}`。沒有新增工具列或改動紀錄狀態契約。

## 驗證

- Node 全套 93/93；相關 JS 語法與 `git diff --check` 通過。
- `scripts/pr26-p2-browser-qa.cjs`：Chromium／WebKit × 320／390，共4情境。每情境32個點：16個保留精確 CSS 座標的離軸 PointerEvent，及16個原生觸控正中／側頸點。涵蓋正／背、兩側、全身／放大；包括前面 `(315,228)`、鏡像 `(325,228)`、背面上頸 `(1138,213)`／`(1148,213)` 及另一合法核心高度。
- 離軸案例先確認原始點確實在既有 neckBase patch 內，再檢查記錄 key；側頸仍維持同側 `jNeck:outer`，不因中心修正而被搶。
- 同一腳本用真 `keyboard.press('Enter')` 啟動模式切換，斷言 activeElement、可見 viewport 內目標、scrollX/Y 相同、草稿物件及原始儲存字串不變。
- #24 主測試：兩引擎 × 320／375／390 全過；肩頸交界／取消、舊共同 key、24px 大字與 Escape 回歸通過。
- 既有鎖定紀錄 UI、雙引擎手繪手勢／失敗情境通過。
- 只使用已安裝工具與合成測試資料，未操作使用者真實草稿。CI 已接入新回歸腳本，但未推送，因此不是遠端 CI Pass。

## 測試邊界與觀察

WebKit 的原生觸控 client 座標會取整；在全身小圖上，把設計座標 `(315,228)` 換為螢幕座標後再取整，可能落到原本核心之外。因此精確離軸回歸使用瀏覽器內真正 SVG 座標轉換與 PointerEvent 派送，另外保留原生觸控中心／側頸驗證，不能將兩者混稱真機精確觸控。沒有為讓測試通過而擴張既有核心。

在頁尾切換兩種不同高度版面時，原 scrollY 可能超過新頁面最大值；曾觀察 458 正常 clamp 到383。這不是 focus() 額外捲動，未以保留巨大空白頁面掩蓋。嚴格無捲動斷言在兩種版面都有效的頁首位置執行；不能宣稱切換時任何頁尾位置都絕不改變 scrollY。


真人、實體 iPhone／Pixel、VoiceOver／TalkBack與正式環境仍未驗證。新提交需要發布者重新跑 exact-head CI／必要審查；本機修正不代表這兩個 GitHub threads 已 resolved 或 PR 已獲批准。
