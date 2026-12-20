#!/usr/bin/env python3
"""Resolve automaticamente conflitos do git nos ficheiros de dados (pasta data/).

Acontece quando corres os scripts no PC e a Action também corre antes de fazeres pull:
os dois lados gravam os mesmos ficheiros. Em vez de escolher um lado, este script junta-os:

  - fundamentals.json, market.json, snapshots/AAAA-MM-DD.json: fica a versão mais recente
    (campo "updated"); se a mais recente tiver menos ações, junta as que faltam da outra.
  - history.json: junta todas as datas dos dois lados; no mesmo dia, ganha o lado mais recente.
  - snapshots/index.json: junta as datas dos dois lados (últimas 60).

Uso, a meio de um "git pull" com conflitos:
    python scripts/merge_data.py
    git commit --no-edit
    git push
Só mexe em ficheiros de data/ em conflito. Conflitos noutros ficheiros ficam para resolver à mão.
"""
import json
import os
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
KEEP_SNAPS = 60


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")


def side(path, n):
    """Versão do ficheiro em conflito: n=2 a tua (PC), n=3 a do GitHub (Action). None se não existir."""
    r = git("show", f":{n}:{path}")
    if r.returncode != 0 or not r.stdout.strip():
        return None
    try:
        return json.loads(r.stdout)
    except json.JSONDecodeError:
        return None


def newer_first(a, b):
    """Devolve (mais_recente, mais_antigo) pelo campo "updated"."""
    if a is None:
        return b, a
    if b is None:
        return a, b
    return (a, b) if a.get("updated", "") >= b.get("updated", "") else (b, a)


def merge_stocks_file(a, b):
    new, old = newer_first(a, b)
    if not old or "stocks" not in new:
        return new
    have = {x["s"] for x in new["stocks"]}
    old_map = {x["s"]: x for x in old["stocks"]}
    for x in new["stocks"]:  # etiquetas de índice (ex.: NDX) que só um dos lados tenha
        o = old_map.get(x["s"])
        if o and o.get("idx"):
            x["idx"] = sorted(set(x.get("idx") or []) | set(o["idx"]))
    if len(new["stocks"]) < 0.97 * len(old["stocks"]):  # o lado mais recente perdeu ações (ex.: fonte do Nasdaq falhou)
        new["stocks"] += [x for s, x in old_map.items() if s not in have]
        new["stocks"].sort(key=lambda x: x["s"])
    return new


def merge_market(a, b):
    new, _ = newer_first(a, b)
    return new


def merge_history(a, b, prefer_a):
    if a is None or b is None:
        return a or b
    first, second = (a, b) if prefer_a else (b, a)  # "first" ganha no mesmo dia
    dates = sorted(set(a["dates"]) | set(b["dates"]))

    def val(h, s, d):
        arr = h["prices"].get(s)
        if not arr or d not in h["dates"]:
            return None
        i = h["dates"].index(d)
        return arr[i] if i < len(arr) else None

    prices = {}
    for s in sorted(set(a["prices"]) | set(b["prices"])):
        row = []
        for d in dates:
            v = val(first, s, d)
            row.append(v if v is not None else val(second, s, d))
        prices[s] = row
    return {"dates": dates, "prices": prices}


def merge_index(a, b):
    dates = sorted(set((a or {}).get("dates", [])) | set((b or {}).get("dates", [])))
    return {"dates": dates[-KEEP_SNAPS:]}


def updated_of(path, n):
    d = side(path, n) if git("ls-files", "-u", "--", path).stdout.strip() else None
    if d is None:
        try:
            with open(os.path.join(ROOT, path), encoding="utf-8") as f:
                d = json.load(f)
        except Exception:
            return ""
    return d.get("updated", "")


def main():
    r = git("diff", "--name-only", "--diff-filter=U")
    if r.returncode != 0:
        print("Erro ao falar com o git:", r.stderr.strip()); sys.exit(1)
    files = [f for f in r.stdout.split() if f]
    if not files:
        print("Não há conflitos por resolver."); return
    done, left = [], []
    for path in files:
        if not (path.startswith("data/") and path.endswith(".json")):
            left.append(path); continue
        a, b = side(path, 2), side(path, 3)
        name = os.path.basename(path)
        if name == "history.json":
            base = os.path.dirname(path)
            fa, fb = updated_of(f"{base}/fundamentals.json", 2), updated_of(f"{base}/fundamentals.json", 3)
            out = merge_history(a, b, prefer_a=fa >= fb)
        elif name == "index.json" and "snapshots" in path:
            out = merge_index(a, b)
        elif name == "market.json":
            out = merge_market(a, b)
        elif a is not None and "stocks" in a or b is not None and "stocks" in b:
            out = merge_stocks_file(a, b)
        else:
            out = newer_first(a, b)[0]
        if out is None:
            left.append(path); continue
        with open(os.path.join(ROOT, path), "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        add = git("add", "--", path)
        done.append(path + ("" if add.returncode == 0 else "  (gravado; faz 'git add' à mão)"))
    for p in done:
        print("Resolvido:", p)
    if left:
        print("Por resolver à mão:", *left, sep="\n  ")
    else:
        print("\nTudo resolvido. Agora: git commit --no-edit  e depois  git push")


if __name__ == "__main__":
    main()
