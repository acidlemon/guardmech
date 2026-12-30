---
paths:
  - "backend/guardmech.go"
  - "backend/app/handler/auth.go"
  - "backend/app/handler/common.go"
  - "backend/run_guardmech.sh"
  - "frontend/vite.config.mts"
  - "frontend/src/basePath.ts"
  - "frontend/src/main.ts"
  - "frontend/src/router/index.ts"
---

# GUARDMECH_MOUNT_PATH 対応は複数箇所に分散している

## 背景 / 罠の説明

`GUARDMECH_MOUNT_PATH`（サブパス配信用のプレフィックス）への対応は
バックエンドとフロントエンドの複数箇所に分かれており、片方だけ直すと壊れる。

- `backend/guardmech.go`: `Run()` 内で `mount := os.Getenv("GUARDMECH_MOUNT_PATH")` を取得し、
  空でなければ `root.PathPrefix(mount).Subrouter()` でルータを切り替える。
  静的アセットは `http.StripPrefix(mount+"/guardmech/admin/js", ...)` のように
  `mount` を手動で前置した文字列で `StripPrefix` している。
- `backend/app/handler/auth.go`: `SignIn()` がリダイレクト先や埋め込み HTML のフォーム action に
  `os.Getenv("GUARDMECH_MOUNT_PATH")` を都度前置する（ソース中に「TODO とても行儀が悪いので直す」の
  コメントがある）。
- `backend/app/handler/common.go`: `WriteHttpError()` がエラーページの戻り先リンクにも
  同様に `GUARDMECH_MOUNT_PATH` を前置する。
- `backend/run_guardmech.sh`: コンテナ起動時、`GUARDMECH_MOUNT_PATH` が設定されていれば
  `perl -pi -e` で `dist/index.html` の `href="/guardmech/admin...` / `src="/guardmech/admin...` を
  書き換える。**ビルド時ではなく起動時パッチ**なので、`dist/index.html` を直接見ても
  ローカルビルド直後は mount path が反映されていない。
- `frontend/src/basePath.ts`: 自分自身の URL（`import.meta.url`）の `/guardmech/admin/` より前を mount path とみなし、
  `apiBase`（`main.ts` が `Axios.defaults.baseURL` に設定）と `adminBase`（`router/index.ts` が
  `createWebHistory()` に渡す）を作る。ES モジュールでは `document.currentScript` が `null` なので使えない。
- `frontend/vite.config.mts`: `base: '/guardmech/admin/'` で固定。ここは mount path 非依存。
  出力先を `js/` と `css/` にそろえているのは、`backend/guardmech.go` がこの2つしか配信しないため
  （それ以外のパスには `index.html` が返る）。

## チェックリスト

- mount path 関連を触るときは、上記のうち関係する箇所を横断で洗い出してから直す
- `backend/run_guardmech.sh` のパッチはビルド成果物に対する起動時書き換えである点を踏まえ、
  動作確認は実際にコンテナを起動した状態で行う
- `cd e2e && npm test` は `run_guardmech.sh` 経由で起動し、mount path なし / ありの両方を確認する
