"""Rebuild src/data/cbam.json from the Commission's two Excel files.

usage: python -I scripts/extract.py DEFAULT_VALUES.xlsx BENCHMARKS.xlsx src/data/cbam.json
Needs openpyxl. The Excel files are informational; the binding text is Reg. (EU) 2025/2621 as corrected by
2026/1740, and Reg. (EU) 2025/2620. SOURCES.md records how the two were compared.
"""
import hashlib, json, sys
import openpyxl

dv_path, bm_path, out = sys.argv[1:4]
STEEL = ("7207", "7213", "7214", "7215", "7217", "7218", "7221", "7222", "7223", "7224", "7227", "7228", "7229")
GOODS8 = ("73261100", "73261910", "73261990", "73269092", "73269094")


def is_good(cn):
    return cn.startswith("7318") or cn in GOODS8


def num(v):
    s = str(v).strip().replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None  # "-", "see below", "N/A"


dv = openpyxl.load_workbook(dv_path, data_only=True)
defaults = {}
for ws in dv:
    if ws.title in ("Overview", "Version History"):
        continue
    annex4 = ws.title == "Annex IV"
    name = "Unknown" if annex4 else str(ws["A1"].value).strip()
    table = {}
    for r in ws.iter_rows(min_row=3, values_only=True):
        cn = str(r[0] or "").replace(" ", "")
        if not cn.isdigit():
            continue
        # 7326 carries one default per 6- or 8-digit line; keep goods (India) and precursors (everywhere)
        wanted = cn.startswith(STEEL) or (name == "India" and (cn.startswith("7318") or cn.startswith("7326")))
        value, route = (r[2], r[3]) if annex4 else (r[4], r[5])
        if wanted and num(value) is not None:
            table[cn] = [num(value), "".join(c for c in str(route or "") if c.isalpha())]
    if table:
        defaults[name] = table

bm = openpyxl.load_workbook(bm_path, data_only=True)["Benchmarks"]
bench, cur = {}, None
for r in bm.iter_rows(min_row=2, values_only=True):
    r = list(r) + [None] * 6
    if r[0]:
        cur = str(r[0]).replace(" ", "")
        if not cur.isdigit() or not (cur.startswith(STEEL) or is_good(cur)):
            cur = None
            continue
        bench[cur] = {"d": str(r[1]).strip(), "a": [], "b": []}
    if cur:
        for key, v, tag in (("a", r[2], r[3]), ("b", r[4], r[5])):
            if v is not None:
                bench[cur][key].append([float(v), str(tag or "").replace("(", "").replace(")", "")])

sha = lambda p: hashlib.sha256(open(p, "rb").read()).hexdigest()
json.dump({"sources": {"defaultValuesXlsx": sha(dv_path), "benchmarksXlsx": sha(bm_path)},
           "defaults": defaults, "benchmarks": bench}, open(out, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(defaults), "origins;", len(bench), "CN8 codes")
