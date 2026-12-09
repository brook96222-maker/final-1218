# 花惹發｜個人記帳網站

以 HTML、CSS、JavaScript ES modules 開發的響應式個人記帳網站。登入使用 Firebase Authentication；收支、分類偏好、預算與花園進度同步至專屬 Firebase 專案的 Cloud Firestore。分類建議由前端規則提供，不呼叫外部 AI API。

## 開啟方式

使用 VS Code Live Server 或其他本機 HTTP 靜態伺服器開啟 `index.html`。ES modules 不支援直接以 `file://` 開啟。

## 功能

- Google 登入、登出與個人帳本；LINE 登入按鈕會在新 Firebase 專案完成 Identity Platform OIDC 設定後開放。目前新專案提示需要升級 Authentication 服務，尚未確認是否啟用。
- Firebase UID 作為資料隔離邊界；登入者的資料只寫入 `users/{uid}/` 底下。
- Firestore 首次為空時，網站可在使用者確認後匯入同一瀏覽器找到的單一本機舊帳本；原始本機資料會保留。若發現多份帳本則不會自動混入。
- Firestore 暫時離線時，記帳仍可在瀏覽器本機使用，介面會顯示同步狀態；雲端恢復後會重新同步。
- 支援新增、編輯與刪除收支，金額以整數新台幣紀錄；可補記日期與 24 小時制消費時間。
- 依消費內容和記帳時間提供分類建議；伙食費可選早餐、午餐、晚餐、宵夜、飲料等細項，使用者手動修正後會記住該帳號的分類選擇。
- 常用消費捷徑會依使用次數排序，只帶入內容與分類，不帶入金額。
- 可設定月預算、查看週報與月報、支出分類比例、每日支出月曆和最近收支。
- 花園地圖包含 50 個區域，每記下 3 筆帳可開放下一區；我的花園提供 36 個種植位置，每種花只能種一次。
- 農場等級依不同花種數量提升，並在 3D 農地開放裝飾。
- 支援減少動態效果設定、鍵盤焦點提示及手機版版面。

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
```

`firestore.rules` 使用預設拒絕，只允許已登入使用者存取自己的 UID 路徑，並驗證各文件欄位、型別與範圍。這是目前應用程式的原型規則；正式公開前仍應檢查規則測試結果和資料模型。

## 程式分層

- `app.js`：介面呈現與操作流程。
- `firebase-auth-service.js`：Firebase Authentication 供應商登入與登出。
- `firebase-core.js`：共用 Firebase SDK 初始化。
- `firebase-ledger-service.js`：Firestore 讀寫、首次遷移、即時更新與同步狀態。
- `mock-ledger-service.js`：本機資料驗證、備援儲存與舊資料匯入。

## 執行與驗證

- 安裝 Node.js 後，在專案資料夾執行 `node --test`。
- Firebase 登入與雲端同步需要網路連線、已啟用的 Firebase provider、有效的授權網域與已發布的 Firestore Security Rules。
- LINE OIDC 的 Client ID、Client Secret 和回呼網址需在 LINE Developers 與 Firebase Authentication 的新專案分別設定；憑證不得提交至 GitHub。
- Three.js 授權資訊見 `assets/THREE-LICENSE.txt`。
