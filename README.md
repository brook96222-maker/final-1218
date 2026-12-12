# 花惹發｜個人記帳網站

以 HTML、CSS、JavaScript ES modules 開發的響應式個人記帳網站。登入使用 Firebase Authentication；收支、分類偏好、預算與花園進度同步至專屬 Firebase 專案的 Cloud Firestore。分類建議由前端規則提供，不呼叫外部 AI API。

## 開啟方式

使用 VS Code Live Server 或其他本機 HTTP 靜態伺服器開啟 `index.html`。ES modules 不支援直接以 `file://` 開啟。

## 功能

- Google 與 LINE 登入、登出及個人帳本；Firebase Identity Platform 與 LINE OIDC 提供者已在 Spark 免費方案啟用。
- Firebase UID 作為資料隔離邊界；登入者的資料只寫入 `users/{uid}/` 底下。
- Firestore 首次為空時，網站可在使用者確認後匯入同一瀏覽器找到的單一本機舊帳本；原始本機資料會保留。若發現多份帳本則不會自動混入。
- Firestore 暫時離線時，記帳仍可在瀏覽器本機使用，介面會顯示同步狀態；雲端恢復後會重新同步。
- 支援新增、編輯與刪除收支，金額以整數新台幣紀錄；可補記日期與 24 小時制消費時間。
- 依消費內容和記帳時間提供分類建議；伙食費可選早餐、午餐、晚餐、宵夜、飲料等細項，使用者手動修正後會記住該帳號的分類選擇。
- 常用消費捷徑會依使用次數排序，只帶入內容與分類，不帶入金額。
- 可設定月預算、查看週報與月報、支出分類比例、每日支出月曆和最近收支。
- 花園地圖依不同記帳日解鎖，前五個開放門檻為 1、3、7、14、30 日；同一天多筆只算一天。花朵種下後，每新增一筆記帳就長大一階，累積三筆新記帳即可收成。我的花園提供 36 個種植位置，每種花只能種一次。
- 農場等級依不同花種數量提升，並在 3D 農地開放裝飾。
- 支援減少動態效果設定、鍵盤焦點提示及手機版版面。
- 早餐、午餐、晚餐飯後記帳推播可在帳號設定中分別調整時間（預設 09:00、13:30、19:30）；該餐已有伙食費分類記錄時會略過，其他未記的餐點仍會提醒。GitHub Actions 依裝置時區定時發送瀏覽器 Web Push，訂閱依登入者分開存放於 Firestore。

## Firebase 設定

- Firebase 顯示名稱：`final`
- Firebase Project ID：`final-cd895`
- Firestore：Standard edition，`asia-east1`
- Google Authentication 已啟用，支援信箱為專案擁有者提供的聯絡地址。
- GitHub Pages 網域需列入 Firebase Authentication 的授權網域。
- `firebase-config.js` 只包含 Firebase Web 用戶端公開設定。不得把服務帳密、LINE Client Secret 或其他私密憑證放進前端程式碼。

Firestore 資料結構：

```text
users/{uid}/transactions/{transactionId}
users/{uid}/categoryRules/{ruleId}
users/{uid}/monthlyBudgets/{yyyy-MM}
users/{uid}/gardenDays/{yyyy-MM-dd}
users/{uid}/gardenProgress/main
users/{uid}/gardenExplored/{destinationIndex}
users/{uid}/gardenPlots/{flowerIndex}
users/{uid}/preferences/main
users/{uid}/ledgerMeta/main
users/{uid}/notificationSubscriptions/{deviceId}
```

`firestore.rules` 使用預設拒絕，只允許已登入使用者存取自己的 UID 路徑，並驗證各文件欄位、型別與範圍。這是目前應用程式的原型規則；正式公開前仍應檢查規則測試結果和資料模型。

## 程式分層

- `app.js`：介面呈現與操作流程。
- `firebase-auth-service.js`：Firebase Authentication 供應商登入與登出。
- `firebase-core.js`：共用 Firebase SDK 初始化。
- `firebase-ledger-service.js`：Firestore 讀寫、首次遷移、即時更新與同步狀態。
- `mock-ledger-service.js`：本機資料驗證、備援儲存與舊資料匯入。
- `push-reminder-service.js`、`push-service-worker.js`：管理裝置推播訂閱與顯示通知。
- `notification-sender/`、`.github/workflows/daily-ledger-reminders.yml`：每五分鐘檢查到期提醒；若當天已有記帳就略過。

## 推播發送端設定

瀏覽器推播不需要付費 Firebase Functions；排程由公開 GitHub 儲存庫的 GitHub Actions 執行。第一次啟用前需完成一次性設定：

1. 將 `firestore.rules` 發布至 Firebase 專案 `final-cd895`，否則訂閱文件無法寫入。
2. 在 Firebase 專案建立具備 Firestore 存取權的服務帳號，下載 JSON 金鑰。
3. 在 GitHub 儲存庫 `Settings → Secrets and variables → Actions` 新增 `FIREBASE_SERVICE_ACCOUNT_JSON`（完整 JSON 內容）及 `VAPID_PRIVATE_KEY`（私鑰內容）。VAPID 公鑰已放在 `firebase-config.js` 與發送程式中；私鑰檔只保存在專案外的本機 `push-vapid-private.txt`，不可提交至 Git。
4. 到 GitHub `Actions` 手動執行一次 `Daily ledger reminders`，確認工作成功；之後會每五分鐘自動檢查。

GitHub Actions 在憑證尚未設定前會略過發送。瀏覽器端開啟訂閱後，只有完成上述發送端設定與 Firestore Rules 發布，提醒才會實際送達。推播依瀏覽器與作業系統的通知權限、網路及省電設定而定。

## 執行與驗證

- 安裝 Node.js 後，在專案資料夾執行 `node --test`。
- Firebase 登入與雲端同步需要網路連線、已啟用的 Firebase provider、有效的授權網域與已發布的 Firestore Security Rules。
- LINE OIDC 的 Client ID、Client Secret 和回呼網址需在 LINE Developers 與 Firebase Authentication 的新專案分別設定；憑證不得提交至 GitHub。
- Three.js 授權資訊見 `assets/THREE-LICENSE.txt`。
