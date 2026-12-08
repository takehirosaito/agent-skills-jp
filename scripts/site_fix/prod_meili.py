"""本番 Meilisearch への薄いクライアント（urllib のみ・依存なし）。

.env から PROD_MEILI_HOST / PROD_MEILI_MASTER_KEY を読む。
キーやホストは標準出力に出さない。
"""
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
INDEX = "skills"


def _load_env() -> None:
    env = ROOT / ".env"
    if not env.exists():
        return
    for line in env.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_env()
HOST = (os.environ.get("PROD_MEILI_HOST") or "").rstrip("/")
KEY = os.environ.get("PROD_MEILI_MASTER_KEY") or ""


def req(method: str, path: str, body=None, timeout: int = 120):
    if not HOST or not KEY:
        raise RuntimeError("PROD_MEILI_HOST / PROD_MEILI_MASTER_KEY が .env にありません")
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(
        f"{HOST}{path}", data=data, method=method,
        headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"},
    )
    try:
        raw = urllib.request.urlopen(r, timeout=timeout).read()
    except urllib.error.HTTPError as e:
        # 本文にキーは含まれないが、念のためホスト名は出さない
        raise RuntimeError(f"Meilisearch HTTP {e.code}: {e.read().decode(errors='replace')[:500]}") from None
    return json.loads(raw) if raw else {}


def wait_task(task_uid: int, timeout: int = 600):
    for _ in range(timeout):
        t = req("GET", f"/tasks/{task_uid}")
        if t.get("status") in ("succeeded", "failed", "canceled"):
            return t
        time.sleep(1)
    return {"status": "timeout", "uid": task_uid}


def iter_documents(fields=None, page: int = 500, flt=None):
    """全ドキュメントを走査（documents/fetch を使用。filter は filterable 属性のみ）"""
    offset = 0
    while True:
        body = {"limit": page, "offset": offset}
        if fields:
            body["fields"] = fields
        if flt:
            body["filter"] = flt
        res = req("POST", f"/indexes/{INDEX}/documents/fetch", body)
        docs = res.get("results", [])
        if not docs:
            return
        yield from docs
        offset += len(docs)
        if offset >= res.get("total", 0):
            return
