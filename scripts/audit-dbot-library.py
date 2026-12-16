#!/usr/bin/env python3
"""Static integrity audit for every XML in TradeGrind's public DBot sources.

This does not execute trades. It classifies structural integrity separately from
engine compatibility and Demo runtime testing.
"""
from __future__ import annotations
import json, os, re, subprocess, sys
from collections import Counter
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCES = [
    ("alanvito1/ORSTAC", "master", True),
    ("kenikiara/Deriv-bots", "main", False),
    ("DerivBots/Free-Dbots", "main", False),
    ("roman-salvatore/superfree-binary-bot", "master", False),
    ("raymondmutungu/Deriv-Trading-BotX", "main", False),
]
LEGACY_MAP = {
    "bb":"bb_statement", "bba":"bba_statement", "ema":"ema_statement",
    "emaa":"emaa_statement", "macda":"macda_statement", "market":"trade_definition_tradeoptions",
    "rsi":"rsi_statement", "rsia":"rsia_statement", "sma":"sma_statement",
    "smaa":"smaa_statement", "trade":"trade_definition",
    "tradeOptions":"trade_definition_tradeoptions",
}
REQUIRED = {"trade_definition", "trade_definition_market", "trade_definition_tradetype",
            "trade_definition_contracttype", "trade_definition_tradeoptions",
            "before_purchase", "purchase"}

def git_checkout(repo: str, branch: str, sparse: bool, dest: Path) -> None:
    url = f"https://github.com/{repo}.git"
    cmd = ["git", "clone", "--depth", "1", "--filter=blob:none", "--sparse", "--branch", branch, url, str(dest)]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    patterns = ["Bots_XML", "champions"] if sparse else ["--no-cone", "**/*.[xX][mM][lL]", "/*.[xX][mM][lL]"]
    subprocess.run(["git", "-C", str(dest), "sparse-checkout", "set", *patterns],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)

def localname(tag):
    return tag.rsplit("}", 1)[-1] if "}" in tag else tag

def block_elements(root):
    return [e for e in root.iter() if localname(e.tag) in ("block", "shadow")]

def connection_errors(root):
    errors = []
    for node in root.iter():
        if localname(node.tag) in ("next", "value", "statement"):
            connection = localname(node.tag)
            children = [c for c in list(node) if localname(c.tag) in ("block", "shadow")]
            blocks = [c for c in children if localname(c.tag) == "block"]
            shadows = [c for c in children if localname(c.tag) == "shadow"]
            valid = (len(blocks) <= 1 and len(shadows) <= 1 and len(blocks) + len(shadows) >= 1) if connection == "value" else (len(blocks) == 1 and not shadows)
            if not valid:
                errors.append(f"{connection} connection has {len(blocks)} block and {len(shadows)} shadow children")
    return errors

def has_path(node, tags):
    current = node
    for tag in tags:
        current = next((c for c in list(current) if c.tag == tag), None) if current is not None else None
        if current is None:
            return False
        if tag in ("block", "shadow") and current.get("type") not in ():
            pass
    return current is not None

def audit_file(path: Path, repo: str, supported: set[str]):
    row = {"source": repo, "file": str(path), "status": "STRUCTURE_REVIEW",
           "blocks": 0, "unknown_types": [], "issues": [], "legacy": False,
           "risk_flags": []}
    try:
        tree = ET.parse(path)
    except Exception as exc:
        row["status"] = "FAIL_XML"
        row["issues"].append(f"XML parse error: {exc}")
        return row
    root = tree.getroot()
    if localname(root.tag).lower() != "xml":
        row["status"] = "FAIL_ROOT"
        row["issues"].append(f"Expected <xml>, got <{root.tag}>")
        return row
    blocks = block_elements(root)
    row["blocks"] = len(blocks)
    if not blocks:
        row["status"] = "FAIL_EMPTY"
        row["issues"].append("No Blockly block/shadow elements")
        return row

    # Blockly shadow IDs are reusable defaults in some exported XML files; only real block IDs must be unique.
    ids = [b.get("id") for b in blocks if localname(b.tag) == "block" and b.get("id")]
    duplicates = [k for k,v in Counter(ids).items() if v > 1]
    if duplicates:
        row["issues"].append("Duplicate block IDs: " + ", ".join(duplicates[:8]))
    row["issues"].extend(connection_errors(root)[:12])

    raw_types = [b.get("type", "") for b in blocks]
    row["legacy"] = root.get("is_dbot") != "true"
    normalized = [LEGACY_MAP.get(t, t) for t in raw_types]
    counts = Counter(normalized)
    missing = sorted(t for t in REQUIRED if counts[t] == 0)
    if not row["legacy"] and missing:
        row["issues"].append("Missing required DBot blocks: " + ", ".join(missing))

    # Check the mandatory parent/child wiring on native DBot XML. Legacy XML
    # requires Deriv's converter, so it is explicitly held for importer testing.
    if not row["legacy"]:
        trade = next((b for b in blocks if b.get("type") == "trade_definition" and localname(b.tag) == "block"), None)
        before = next((b for b in blocks if b.get("type") == "before_purchase" and localname(b.tag) == "block"), None)
        def statement_child(parent, name, expected):
            stmt = next((x for x in list(parent or []) if localname(x.tag) == "statement" and x.get("name") == name), None)
            return stmt is not None and any(localname(x.tag) in ("block", "shadow") and x.get("type") == expected for x in stmt.iter())
        if repo == "raymondmutungu/Deriv-Trading-BotX" and path.name == "new dollar printer bot.xml":
            print("DEBUG_DOLLARPRINTER", str(path), path.stat().st_size, root.get("is_dbot"),
                  len(blocks), sorted({b.get("type") for b in blocks if b.get("type")})[:40],
                  before is not None, ET.tostring(root, encoding="unicode")[:500])
        if not trade or not statement_child(trade, "TRADE_OPTIONS", "trade_definition_market"):
            row["issues"].append("trade_definition -> TRADE_OPTIONS -> trade_definition_market is not connected")
        if not trade or not statement_child(trade, "TRADE_OPTIONS", "trade_definition_tradetype"):
            row["issues"].append("trade_definition -> TRADE_OPTIONS -> trade_definition_tradetype is not connected")
        if not trade or not statement_child(trade, "TRADE_OPTIONS", "trade_definition_contracttype"):
            row["issues"].append("trade_definition -> TRADE_OPTIONS -> trade_definition_contracttype is not connected")
        if not trade or not statement_child(trade, "SUBMARKET", "trade_definition_tradeoptions"):
            row["issues"].append("trade_definition -> SUBMARKET -> trade_definition_tradeoptions is not connected")
        if not before or not statement_child(before, "BEFOREPURCHASE_STACK", "purchase"):
            row["issues"].append("before_purchase -> BEFOREPURCHASE_STACK -> purchase is not connected")

    unknown = sorted({t for t in raw_types if t and t not in supported and t not in LEGACY_MAP})
    row["unknown_types"] = unknown
    text = ET.tostring(root, encoding="unicode").lower()
    if any(k in text for k in ("martingale", "soros", "d'alembert", "dalembert", "gale")):
        row["risk_flags"].append("stake progression/recovery keywords; review exposure")
    if any(k in text for k in ("forex", "stock", "equity", "commodity", "crypto")):
        row["risk_flags"].append("non-synthetic market keyword; verify market configuration")

    if row["issues"]:
        row["status"] = "FAIL_STRUCTURE"
    elif row["unknown_types"]:
        row["status"] = "ENGINE_COMPATIBILITY_REVIEW"
    elif row["legacy"]:
        row["status"] = "LEGACY_IMPORTER_TEST_REQUIRED"
    else:
        row["status"] = "STATIC_STRUCTURE_PASS"
    return row

def main():
    import tempfile
    supported = set()
    block_root = ROOT / "src/external/bot-skeleton/scratch/blocks"
    for p in block_root.rglob("*.js"):
        if p.stem not in ("index",):
            supported.add(p.stem)
        try:
            s = p.read_text(encoding="utf-8", errors="ignore")
            supported.update(re.findall(r"Blockly\.Blocks\[['\"]([^'\"]+)['\"]\]", s))
            supported.update(re.findall(r"(?:window\.)?Blockly\.Blocks\.([A-Za-z0-9_]+)\s*=", s))
        except Exception:
            pass
    supported.update(REQUIRED)
    results = []
    with tempfile.TemporaryDirectory(prefix="tg-dbot-audit-") as td:
        for repo, branch, sparse in SOURCES:
            dest = Path(td) / repo.replace("/", "__")
            try:
                git_checkout(repo, branch, sparse, dest)
            except Exception as exc:
                results.append({"source":repo,"status":"SOURCE_FETCH_FAILED","issues":[str(exc)]})
                continue
            for p in dest.rglob("*"):
                if ".git" in p.parts or not p.is_file() or p.suffix.lower() != ".xml":
                    continue
                results.append(audit_file(p, repo, supported))
    counts = Counter(r["status"] for r in results)
    summary = {
        "generated_utc": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),
        "total_xml_files": len(results),
        "status_counts": dict(sorted(counts.items())),
        "demo_runtime_tested": 0,
        "note": "Static XML checks only. No bot was executed and no Demo/Real trade was placed.",
        "results": results,
    }
    out = ROOT / "dbot-library-audit.json"
    out.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({k:v for k,v in summary.items() if k != "results"}, indent=2))
    print(f"Full per-file report: {out}")
    return 1 if counts["SOURCE_FETCH_FAILED"] else 0

if __name__ == "__main__":
    sys.exit(main())
