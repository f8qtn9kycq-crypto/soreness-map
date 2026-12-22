# 一鍵區域標記：本機驗證與審查交接

## 基準與範圍

- 獨立 repo：`f8qtn9kycq-crypto/soreness-map`。
- 基準：PR #22 squash `5fc8b9d97d6f2cffba02cd37759c22c31f4f7add`；本機分支 `codex/anatomical-area-fix`。
- 初始隔離 clone 乾淨；沒有修改 Rehab checkout 或既有 Demo／正式站資料。
- 本次只有本機修改及經授權的本機提交。未 push、建立 PR、合併、部署或發布。GitHub CI 與 PR exact-head 審查尚未執行。
- 原始 IMG_4526／IMG_4527 已在本機讀圖：狹長且獨立的區域標記，外頸延伸至肩上方。參考照片是 JPEG，未加入 repo，未描摹或替換底圖。

## 產品實作

首頁預設點選，沿用 #22 的區域／候選／放大邏輯，與原型共用同一個 `AREA_TAP.mount`，沒有 iframe 或第二套熱區目錄。手繪按鈕保留原記錄流程；`?record=draw` 可直接開啟手繪，供既有回歸使用。原型仍不讀寫紀錄。

明確部位直接產生狹長、依區域形狀的數值筆畫，預設未評分，不自動展開評分；須明確設定 0–10 後才可加入歷史。點選會保留在本機草稿，圖上方明示。真正交界仍提供候選；輪廓外近失手須確認，不能自動吸附。點選正背面與左右各自獨立。既有胸、腹、腰、髖臀、大腿欄位及膝踝鄰區保留。

外頸至肩使用該側實際 SVG 外輪廓的內縮曲線，不用鏡像估計頸形。外頸帶寬 12 原圖單位，線中心內縮 6 單位；從可見頭頸分界下方開始，不延伸到正中頸。頭部前後分界分別為 y222／y207；正中上頸有獨立窄帶，不能讓頭部吃掉露出的頸部。這些是插畫互動地標，不是臨床組織邊界。

前髮線及頭髮曲線較簡潔，後髮髻採偏斜摺束，移除同心內圈；正面補稀疏五官及下頜裝飾線。身體／頭部外輪廓、viewBox、原 92 熱區、放大框完全未改。點選 head 只列文字，不在圖或摘要畫圓點。

## 資料相容與修正

開啟時只讀 `bodymap.draw.v2`／`bodymap.draw.draft.v2`，首次實際資料變更才寫入獨立的 `bodymap.draw.v3`；原值保留。若舊分頁之後還寫入 v2，新版禁止後續寫入並保留兩份備份。完整 JSON 依資料使用 v2 或 v3。筆畫仍保存原有 ID、view、artVersion、數值 points、width、severity、part、note。新點選另有可選 `area:{key,label:[zh,en]}`，僅接受封閉部位／視角／側別和有限長度文字；不接受匯入 SVG／HTML 幾何。沒有此欄位的舊筆畫不新增欄位，也不重寫幾何、0／null 或備註。舊 v1 匯入與舊儲存 key 保留。含區域或新足姿的備份標記 v3，較舊匯入程式會拒絕整檔，不會忽略這些欄位。

若出現舊分頁另有變更的提示，可分別下載新版與舊版備份，不會寫入或自動刪除資料。讀不完整的版本不會產生看似完整的 JSON；另一份可獨立讀取時仍可下載。關閉舊分頁只會防止它繼續寫入，不會解除已發生的分歧。匯出後保留原網站資料；兩份草稿、衝突刪除及回復方式必須先確認，不能在未核對時自動合併。

新版的草稿、儲存、匯入與刪除均透過同一來源的 Web Locks 依序寫入；無法取得瀏覽器鎖時不寫入，現有資料仍可讀取／匯出，未保存草稿留在目前分頁。這不會鎖住已開啟的舊版，舊版只能寫其原命名空間。

同區多筆仍是獨立觀察；點擊已有多筆的區域會開啟一筆編輯，不批次刪除。單筆區域可再次點擊取消。清空、移除、改分與新增沿用復原。手繪與舊腿投影在每次切面均由同一份草稿重畫，不從畫面反推或改寫原始資料。

位置推導改用筆畫自身視角的獨立離屏 SVG，避免切背面後誤讀尚在正面的隱藏手繪畫布。附近肌肉／關節仍沿用既有保守推導，不能由體表線宣稱疼痛來源；未命名不硬補。頭部沒有肌肉判定或自動加入不存在的頭部趨勢。

## 已發現的失敗與處理

1. 初版直接延長舊肩線，內縮百分比造成頸端向下勾；改為追蹤真正外頸輪廓，並驗證曲線不離開輪廓／所選區域。
2. 鏡像側合併 SVG 子路徑方向相反，交疊處被抵消；修正方向，維持正背／左右幾何斷言。
3. 原固定 y230 頭部遮罩吃掉後髮下露出的頸部；依可見前下頜／後髮際拆分頭頸。新增上頸多個高度的直接點選回歸。
4. 正中頸初版過寬，既有背面右頸地標被中心搶選，35 例只過 34 例；收窄中心帶及側頸優先條件，保留原側頸預期，不改成接受錯選。
5. 獨立審查重現同 key 多筆被去重顯示、再次點選同時刪除；修成完整顯示每筆及單筆編輯／移除，加入 8／4 分兩筆與復原回歸。候選的鍵盤確認會把焦點還原到可見放大按鈕，不指向元件內隱藏的原型清單。
6. 獨立審查重現切面後手繪覆蓋消失；重繪來源改為父層持續保存的草稿，覆蓋 F/B 與舊腿投影。
7. 原手繪測試的復原 selector 命中兩個按鈕；為點選復原使用獨立 action，保留原手繪測試 selector。
8. WebKit 320px 側肋原邊緣探點 `(235,458)` 經原生整數座標轉換落到體外；保留此探點，斷言只有體外才可顯示單候選確認。真正區域中心直接選取。沒有擴大熱區搶走鄰部位。
9. 低高度橫向顯示時，細膝區僅數個像素，舊全身直接命中斷言觸發合理邊界候選；細膝踝情境使用現有局部放大，仍要求精確區域與座標保真。不能宣稱任何小圖位置都必定一次命中。
10. 名稱改成「肩頸外側／頸部正中」後，舊文字斷言不再適用；只同步名稱，區域 key、數目、幾何、側別斷言保留。舊向上距離的肩線測試改量最近二維輪廓距離，因外頸段會垂直上升。

## 底圖格式與 WebP 比較

產品底圖是 `female-map.js`／`freehand-art.js` 中的 SVG path，並非 WebP。參考圖片為 JPEG，與產品資產分開。

本機 Chromium Canvas 使用 `image/webp`、品質參數 0.9，對同一可見底圖（不含熱區）試編碼；不是下載或安裝編碼器，也不是完整網站下載量比較：

| 視角 | SVG 原文／gzip bytes | 390px WebP bytes | 1170px WebP bytes |
|---|---:|---:|---:|
| 正面 | 10699／4581 | 23038 | 70548 |
| 背面 | 10185／4452 | 21816 | 70068 |

390px 版本分別為 390×817／390×730；1170px 版本為 1170×2452／1170×2189。WebP 仍需另保留向量熱區、裁切輪廓及同一座標轉換，且放大存在有限解析度。本次沒有量測 SSIM 或證明 WebP 品質改善；實測體積更大，也不能取代互動幾何，因此維持 SVG。數值可由 `scripts/area-record-visual-qa.cjs` 重跑產生。

## 本機驗收與重跑

只使用已安裝的 Node、Python、Playwright、Chromium 148／WebKit 26.4；未安裝或下載新軟體。瀏覽器使用獨立 context 及合成資料，不操作使用者頁面的 LocalStorage。

```sh
node --test tests/*.test.cjs
node --check assets/freehand-app.js
node --check prototypes/area-tap.js
python3 scripts/build-female-map.py
python3 -m http.server 8783 --bind 127.0.0.1
# PLAYWRIGHT_MODULE_PATH 指向已安裝的 playwright 模組。
APP_URL=http://127.0.0.1:8783/ node scripts/area-record-browser-qa.cjs
APP_URL=http://127.0.0.1:8783/ node scripts/area-record-compatibility-qa.cjs
APP_URL=http://127.0.0.1:8783/ node scripts/area-record-visual-qa.cjs
```

- Node 全套：79／79；包含新增資料與裝飾幾何契約 4 項。
- 首頁：Chromium／WebKit × 320×640、390×844、412×915、430×900、900×430。正背面／左右肩頸全身及放大；不同上頸高度、頭部文字、胸腹髖腿細分、真交界、同區切換、0 分、草稿／保存重開、JSON 下載還原、手繪／鍵盤／兩主題；細膝踝在 320px／橫向使用既有放大。
- 相容窄例：雙引擎同區多筆、切面手繪與舊腿投影、旋轉後原值不變、quota 保留記憶體草稿與下載、損壞 raw 禁止覆寫。
- 既有手繪：雙引擎 16 版面情境、預設分數、肌肉名稱、全身摘要、舊投影邊界及手勢／失敗路徑回歸。
- 原型：肩頸、三角肌交界、五手機版面位置／分欄、地標、手臂／多區流程；嚴格表面網格（全身／放大、正背、雙引擎）無內部缺口及體外自動標記。
- 視覺：已逐張檢視兩主題正背面全身及肩頸放大輸出，對照兩張原始參考圖的外頸肩連線與狹長標記。非照片替換，也未聲稱原圖精確解剖。
- 指標證據：雙引擎原生 touch tap、原生滑鼠拖移取消；雙指取消另有合成 pointer 回歸及 Chromium CDP 原生單指捲頁及多觸點。WebKit 實體手指縮放、真機 Safari／Chrome、VoiceOver／TalkBack：NOT VERIFIED。

瀏覽器 screenshot／比較 JSON 保存在忽略的 `output/playwright/`，不提交使用者參考圖片。以下 Preview 為本機隔離來源：`http://127.0.0.1:8783/`；未更新正式站。

## 審查交接與剩餘限制

本機獨立程式審查曾報兩項 P1，修正後窄例雙引擎復核通過。這不是 GitHub APPROVE。後續 PR 的 Codex／ChatGPT PM 審查由使用者協調，須綁定其實際 head；本文件不能取代 CI、PR 審查、真人或真機結果。

使用者在本機中途回報：正背正中頸可直接選、每肩可產生連續曲線、頭部只列文字、髮型有插畫感；屬未提交 WIP 的回饋，不當成最終 commit 真機驗收。

真人 walkthrough 建議：iPhone 13 Safari、Pixel 10／10a Chrome 分別點四側肩頸、髮際／下頜下方與正中／旁側頸、側肋與膝踝、胸腹髖腿分欄，滑動捲頁與雙指縮放；改分、切面、轉向、儲存重開及備份還原。回報 commit、OS／瀏覽器版本、步驟、預期／實際與畫面。未取得這些結果前不得稱真機通過；臨床定位與專家簽核亦未驗證。

### #38 / #39: reference palette in both themes

The selected visual target is skin #FCEBE4 and coral #F58281. The reference coral measures 2.16:1 against that skin and cannot satisfy the existing 3:1 location-cue gate. Use the existing contrast-adjusted #D86262 (3.10:1 against skin, 4.13:1 against the dark card) for the single solid round-ended location cue and the active drawing preview in both modes. Skin and outline colors are likewise shared; page backgrounds retain their theme. The reference coral remains the design target, not the operational stroke. Stored severity colors, selection IDs, hit/clip geometry, and persisted records remain unchanged.

The front screen-right deltoid cue's round cap may touch the silhouette clipping edge. Its tap-recording display stroke is inset by 0.6 of its rendered stroke width, without changing its path data, hit region, clip, summary projection, or storage.
