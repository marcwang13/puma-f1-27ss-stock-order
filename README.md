# PUMA F1 27SS 現貨接單（經銷線上訂貨＋Excel 訂單本）

PUMA Motorsport 27SS 已向原廠下單、還沒分配出去的數量，開給經銷商線上接單。70 款色／60 款，167 個尺寸 SKU，可接單 16,299 件（2026-12-01）。

架構照 2XU H2-27（DSTC 架構：一張卡片一款、同款多色列在一起、性別／大類／車隊篩選、Excel 訂單本匯出匯入、Apps Script 收單），現貨扣量照 WAAC FW26 現貨站，改成**先送出先占**。交接規則看 DSTC repo 的 `ORDER_SYSTEMS_HANDOFF.md`（唯一正本）。

## 可接單量怎麼算

- 來源：`SPECIAL_EDITIONS___MAIN_AllBrands_2027_SS_已下單數量.xlsx`（分頁 MAIN-Order、Special Editions-Order）的「未分配數量」欄＝O.C QTY 減掉已分配給其他客戶的數量。未分配是 0 或空白的尺寸不開。
- 網站上的可訂量＝可接單量 − 其他有效訂單（狀態不是「作廢」）已訂的數量，**先送出先占**：
  - 卡片每個尺寸顯示「可訂 N」，輸入超過會自動壓回並提示；連鎖分店模式是各分店合計不能超過。
  - 網頁開啟、切回頁面、送出前都會重讀後台剩餘量（`action=avail`，只回數字，不含客戶資料）。
  - 送出時 Code.gs 在 LockService 排隊後再檢查一次（`stockCheck_`），超過回 `over_stock:[...]`，網頁自動調降並請客人確認再送。
  - 客人修改自己的舊單時，這張單原本的數量會加回去算。
  - 業務在試算表把訂單改「作廢」＝把數量還回去給其他人訂。
  - 要改回「每張單只限可接單量、多張單由業務分配」（WAAC 做法）：Code.gs `LIMIT_ACROSS_ORDERS = false`。
- 訂單彙整的「款色彙總」有已訂件數／可接單量／剩餘，超訂會標紅。

## 檔案

| 檔案 | 說明 |
|---|---|
| `index.html` | 前台（單一檔）。由 2XU 的 index.html 經 `tools/adapt_from_2xu.py` 改成 PUMA F1 現貨版 |
| `config.js` | `SUBMIT_URL`。留空＝傳單模式（可訂量只看 data.js，不會即時扣其他訂單） |
| `data.js` | `window.SDR_ITEMS`，一筆＝一個款色；`stock`＝各尺寸可接單量、`allsizes`＝原廠全部尺寸（沒現貨的灰格） |
| `imgs.js` | 商品圖縮圖 |
| `rp.js` | 原廠型錄頁（`X2_RP`／`X2_RPI`），卡片「型錄頁」按鈕 |
| `big/` | 商品圖（`<md5前12>.jpg`）、型錄整頁（`pg_<deck>_<頁>.jpg`） |
| `apps-script/Code.gs` | 收單程式（2XU 版＋WAAC 現貨扣量）。`STOCK` 從 `tools/stock_for_codegs.json` 貼進來 |
| `tools/build_data.py` | Excel＋型錄 → data.js、imgs.js、rp.js、big/、stock_for_codegs.json |
| `tools/extract.py` | 讀各隊型錄 pptx，找每個現貨款號的 KEYSTYLE 頁、色標、嵌入圖位置 → cat.json |
| `tools/zh.json` | 型錄英文 → 繁中（品名、概述、細節、材質、版型），人工翻譯 |
| `tools/adapt_from_2xu.py` | 2XU index.html → PUMA F1 版（逐條取代，失敗會停） |

## 圖片

型錄用 Drive「27SS ... catalogue-no price-含圖.pptx」（Scuderia Ferrari、AMF1、McLaren、Porsche）。Marc 給的 27SS Formula 1 型錄裡的款號都沒有下單數量，所以沒用到。

- 型錄裡原廠的商品圖多半是模糊保密圖，「含圖」版在右邊補了實拍。主圖規則：單色頁有補圖就用補圖區，沒有就用色塊圖；多色頁用各色色塊，`build_data.py` 的 `MANUAL` 是人工指定。
- 只有模糊圖或線稿的 5 款色卡片上有註明（`BLUR`）。
- 「型錄頁」是整頁型錄（含背面／細節圖、原廠英文說明）。

## 重產資料

```
# sources/ 放 f1.xlsx（已下單數量 Excel）、各隊 pptx；先轉 PDF 再轉圖
soffice --headless --convert-to pdf --outdir sources/pdf sources/*.pptx
python3 tools/extract.py            # → sources/cat.json（路徑在檔頭）
# 依 cat.json 的頁碼 pdftoppm -r 120 -jpeg 轉成 sources/hi/<deck>-<頁>.jpg
python3 tools/build_data.py sources
# 把 tools/stock_for_codegs.json 貼進 Code.gs 的 STOCK，改 STOCK_DATE，部署新版本
```

## 待確認

- 交單折數未確認，交單檔暫用 5 折（總表 B4 可改）。
- 701246463 MCL 澳洲站 Piastri 帽：Excel 顏色寫 Navy，型錄是 001-Papaya、照片是綠黃配色，網站暫照 Excel。
- 上市月份照 Excel Launch Date（跟型錄有些差一個月），卡片寫「原廠上市」，實際出貨以業務通知為準。
- 訂單編號前綴 `PF1S27-`，localStorage 前綴 `pf1-`。

## 線上 Apps Script 的檔案
線上專案「PUMA F1 27SS 現貨接單 收單」（系統帳號、綁在試算表「PUMA F1 27SS 現貨接單 線上訂單」）拆成 6 個檔：Code.gs、2.gs～6.gs，內容放在 `apps-script/online/`。
跟 `apps-script/Code.gs` 功能相同，只差兩點：沒有縮排、STOCK 改成「款色 → 尺寸 → 數量」的精簡寫法（展開後一樣）。
改程式時先改 `apps-script/Code.gs`，跑 `node tools/test_codegs.js`，再同步到 online/ 和線上。
