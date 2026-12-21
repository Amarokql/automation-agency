#!/usr/bin/env python3
"""Проверка репозитория «РемонтПро» перед коммитом.

Что проверяет:
  1. JSON в workflows/ и data/ — валидный JSON;
  2. у каждого workflow есть name, nodes и connections;
  3. connections ссылаются только на существующие узлы;
  4. в файлах репозитория нет строк, похожих на токены и ключи API;
  5. относительные ссылки и картинки в README и docs/ ведут на существующие файлы.

Запуск:  python3 scripts/validate_repo.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

TEXT_EXT = {".md", ".json", ".py", ".gs", ".yml", ".yaml", ".txt"}
SKIP_DIRS = {".git", "node_modules", "__pycache__", ".venv", "shots"}

# Похоже на секрет — коммитить нельзя.
SECRET_PATTERNS = [
    (re.compile(r"sk-or-v1-[A-Za-z0-9]{20,}"), "ключ OpenRouter"),
    (re.compile(r"sk-[A-Za-z0-9]{32,}"), "ключ вида sk-…"),
    (re.compile(r"ghp_[A-Za-z0-9]{20,}"), "токен GitHub"),
    (re.compile(r"gho_[A-Za-z0-9]{20,}"), "OAuth-токен GitHub"),
    (re.compile(r"github_pat_[A-Za-z0-9_]{20,}"), "fine-grained токен GitHub"),
    (re.compile(r"\b\d{8,10}:[A-Za-z0-9_-]{30,}\b"), "токен Telegram-бота"),
    (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"), "приватный ключ"),
]

LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")


def iter_files():
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.relative_to(ROOT).parts):
            continue
        if path.suffix.lower() not in TEXT_EXT:
            continue
        yield path


def check_workflows(errors):
    wf_dir = ROOT / "workflows"
    if not wf_dir.is_dir():
        errors.append("нет каталога workflows/")
        return 0
    count = 0
    for path in sorted(wf_dir.glob("*.json")):
        rel = path.relative_to(ROOT)
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"{rel}: невалидный JSON — {exc}")
            continue
        count += 1
        nodes = data.get("nodes")
        connections = data.get("connections")
        if not data.get("name"):
            errors.append(f"{rel}: нет поля name")
        if not isinstance(nodes, list) or not nodes:
            errors.append(f"{rel}: нет узлов (nodes)")
            continue
        names = set()
        for node in nodes:
            if not isinstance(node, dict) or not node.get("name") or not node.get("type"):
                errors.append(f"{rel}: узел без name/type")
                continue
            names.add(node["name"])
        if not isinstance(connections, dict):
            errors.append(f"{rel}: нет connections")
            continue
        for src, outputs in connections.items():
            if src not in names:
                errors.append(f"{rel}: связь из несуществующего узла «{src}»")
            for branch in (outputs or {}).values():
                for links in branch or []:
                    for link in links or []:
                        target = (link or {}).get("node")
                        if target and target not in names:
                            errors.append(f"{rel}: связь в несуществующий узел «{target}»")
    return count


def check_data(errors):
    data_dir = ROOT / "data"
    if not data_dir.is_dir():
        return 0
    count = 0
    for path in sorted(data_dir.glob("*.json")):
        try:
            json.loads(path.read_text(encoding="utf-8"))
            count += 1
        except json.JSONDecodeError as exc:
            errors.append(f"{path.relative_to(ROOT)}: невалидный JSON — {exc}")
    return count


def check_secrets(errors):
    for path in iter_files():
        if path.name == "validate_repo.py":
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        for pattern, label in SECRET_PATTERNS:
            for match in pattern.finditer(text):
                frag = match.group(0)[:12] + "…"
                errors.append(f"{path.relative_to(ROOT)}: похоже на секрет ({label}): {frag}")


def check_links(errors):
    md_files = [ROOT / "README.md", *sorted((ROOT / "docs").glob("*.md"))]
    for extra in ("CONTRIBUTING.md", "SECURITY.md", "CHANGELOG.md"):
        if (ROOT / extra).exists():
            md_files.append(ROOT / extra)
    for path in md_files:
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT)
        text = path.read_text(encoding="utf-8", errors="replace")
        for match in LINK_RE.finditer(text):
            link = match.group(1).strip()
            if not link or link.startswith(("http://", "https://", "#", "mailto:")):
                continue
            if "{{" in link:
                continue
            target = link.split("#", 1)[0]
            if not target:
                continue
            resolved = (path.parent / target).resolve()
            try:
                resolved.relative_to(ROOT)
            except ValueError:
                errors.append(f"{rel}: ссылка выходит за пределы репозитория — {link}")
                continue
            if not resolved.exists():
                errors.append(f"{rel}: битая ссылка — {link}")


def main():
    errors = []
    wf_count = check_workflows(errors)
    data_count = check_data(errors)
    check_secrets(errors)
    check_links(errors)

    print(f"workflow проверено: {wf_count}, data-файлов: {data_count}")
    if errors:
        print(f"Найдено проблем: {len(errors)}")
        for err in errors:
            print("  -", err)
        return 1
    print("OK: workflow, данные, ссылки и секреты в порядке")
    return 0


if __name__ == "__main__":
    sys.exit(main())
