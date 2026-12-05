# BOLD Pickleball（Astro + NestJS）

BOLD Pickleball 行銷網站與會員訂場前端（Astro），可選接 NestJS API 與 PostgreSQL。  
**GitHub Pages 正式站**預設使用瀏覽器 `localStorage` 示範資料；只有在**建置時**設定 `PUBLIC_API_BASE` 才會改走遠端 API（本 repo 的 Pages 部署流程維持示範模式，詳見下方說明）。

本文件說明如何在**本機**一次跑起 **PostgreSQL、API、Astro 開發伺服器**，並用 API 模式操作網站。

---

## 前置需求

| 項目 | 說明 |
|------|------|
| **Node.js** | `>= 22.12.0`（見根目錄 `package.json` 的 `engines`） |
| **Docker Desktop**（或相容的 Docker Engine + Compose） | 用於 PostgreSQL 與 API 容器 |
| **Git** | 用於 clone 原始碼 |

確認版本範例：

```bash
node -v   # 應為 v22.12.0 或更高
docker compose version
git --version
```

---

## 1. 取得原始碼

```bash
git clone https://github.com/WaiTengChong/Bold-website.git
cd Bold-website
```

---

## 2. 啟動 PostgreSQL 與 API（Docker）

在**專案根目錄**執行（會建置 `api/` 映像、等待 Postgres 就緒、執行 migration 與 seed）：

```bash
docker compose up --build
```

首次啟動請等日誌出現 API 監聽 **3000** 埠。另開終端機進行下一步時，可讓此命令持續前景執行，或以 `docker compose up --build -d` 背景執行。

- API 基底路徑：`http://localhost:3000/api/v1`
- 健康檢查：`curl -s http://localhost:3000/api/v1/health`
- Postgres：`localhost:5432`（使用者／密碼／資料庫：`bold` / `bold` / `bold`）

可選：在根目錄建立 `.env` 並設定 `JWT_SECRET`、`CORS_ORIGINS`，會被 `docker-compose.yml` 帶入 API 容器（見 [api/README.md](./api/README.md)）。

---

## 3. 設定前端連線 API

在**專案根目錄**複製環境變數範本：

```bash
cp .env.example .env
```

確認 `.env` 內容包含（與範本相同即可）：

```bash
PUBLIC_API_BASE=http://localhost:3000/api/v1
```

> `PUBLIC_API_BASE` 必須含 `/api/v1` 後綴。修改後需**重新啟動** `npm run dev`。

---

## 4. 啟動 Astro 前端

仍在**專案根目錄**：

```bash
npm install
npm run dev
```

Astro 預設埠為 **4321**。因 `astro.config.mjs` 設定了 `base: '/Bold-website'`，本機首頁為：

**`http://localhost:4321/Bold-website/`**

（專案啟用 `trailingSlash: 'always'`，路徑建議以 `/` 結尾。）

---

## Demo 模式 vs API 模式

| 模式 | 條件 | 行為 |
|------|------|------|
| **Demo 模式** | 未設定 `PUBLIC_API_BASE`（或為空） | 會員／員工登入、訂場、CMS 等使用瀏覽器 `localStorage` 示範資料，**不需**本機 API。 |
| **API 模式** | `.env` 已設定 `PUBLIC_API_BASE` 並重啟 `npm run dev` | React 相關功能改呼叫 NestJS API；JWT 分別存在 `localStorage` 的 `bold_member_api_token`（會員）與 `bold_staff_api_token`（員工後台）。 |

**GitHub Pages**（`https://waitengchong.github.io/Bold-website/`）上線站點維持上述示範行為，除非在建置管線中設定 `PUBLIC_API_BASE`；本 repo 的 Pages 部署**未**預設綁定本機 API。

---

## 本機登入與註冊路徑

路徑皆相對於站點 `base`（本機請加上 `/Bold-website` 前綴）。

### 會員（須先向 API 註冊）

- **註冊**：`/signup`（本機例：`http://localhost:4321/Bold-website/signup/`）
- **登入**：`/login`（本機例：`http://localhost:4321/Bold-website/login/`）

API 模式下的會員請在註冊頁建立帳戶；seed **不會**建立預設會員帳號。註冊／登入 API 格式見 [api/docs/API.md](./api/docs/API.md)。

### 員工後台（seed 已建立之測試帳號）

員工請使用**後台登入頁**，**不要**使用公開的 `/login`：

- **員工登入**：`/console/login`（本機例：`http://localhost:4321/Bold-website/console/login/`）

`docker compose` 啟動時會執行 seed，內含下列**後台測試帳號**（與 [api/README.md](./api/README.md) 一致，勿用於正式環境）：

| 欄位 | 值 |
|------|-----|
| 國碼（dial code） | `852` |
| 電話 | `88888888` |
| 密碼 | `admin1234` |

對應 API：`POST /api/v1/auth/staff/login`。

---

## 更多文件

| 文件 | 內容 |
|------|------|
| [api/README.md](./api/README.md) | API 技術說明：環境變數、無 Docker 本機開發、`npm run` 指令、seed 與部署提示 |
| [api/docs/API.md](./api/docs/API.md) | REST 端點完整參考與請求範例 |

---

## 常見指令速查

```bash
# 終端 A：資料庫 + API
docker compose up --build

# 終端 B：前端（需先 cp .env.example .env 並設定 PUBLIC_API_BASE）
npm install
npm run dev
```

背景模式啟動 Astro（選用，見 [AGENTS.md](./AGENTS.md)）：

```bash
npm run dev:bg
npm run dev:status
npm run dev:logs
npm run dev:stop
```