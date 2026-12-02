"""Extract Ukai's weekly live storage from the CWC weekly reservoir bulletins.

Source: https://cwc.gov.in/reservoirs-storage-bulletin (Central Water Commission,
"Live storage status of ~161 reservoirs in the country", published weekly on Thursdays).

For every bulletin dated on or after START the script downloads the PDF into a scratch
folder, runs `pdftotext -layout`, pulls Ukai's row (level, live storage, % of live
capacity), records the PDF URL as provenance and deletes the PDF (they are 2-5 MB each).

Run with isolated Python because it reads downloaded files:
    python3 -I data/scripts/fetch_cwc_ukai.py <scratch_dir> [START=2023-06-01]

Writes data/raw/cwc/ukai_weekly_cwc_bulletin.csv  (stdlib only; needs `pdftotext`).
"""
import csv
import datetime as dt
import os
import re
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "data", "raw", "cwc")
BASE = "https://cwc.gov.in/reservoirs-storage-bulletin"
UA = {"User-Agent": "Mozilla/5.0 (research prototype; irriguard)"}
ROW = re.compile(r"UKAI", re.I)
DATE = re.compile(r"\b(?:(\d{2})[./-](\d{2})[./-](\d{2,4})|(\d{4})-(\d{2})-(\d{2}))\b")


def get(url, retries=3):
    for i in range(retries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()
        except Exception as e:  # noqa: BLE001
            if i == retries - 1:
                raise
            time.sleep(2 * (i + 1))


def listing(start):
    rows = []
    for page in range(0, 30):
        html = get(f"{BASE}?page={page}").decode("utf-8", "ignore")
        found = re.findall(r'content="(\d{4}-\d{2}-\d{2})T[^"]*">[^<]*</span>\s*</td>\s*<td[^>]*>\s*<a href="([^"]+\.pdf)"', html, re.S)
        if not found:
            break
        rows += [(d, u) for d, u in found]
        if min(d for d, _ in found) < start:
            break
        time.sleep(0.5)
    return sorted({(d, u) for d, u in rows if d >= start})


def parse(text):
    """Return (as_on_date, level_m, live_storage_bcm, pct_live) from the detailed Ukai row."""
    best = None
    for line in text.splitlines():
        if not ROW.search(line):
            continue
        m = DATE.search(line)
        if not m:
            continue
        tail = line[m.end():].split()
        nums = []
        for t in tail:
            try:
                nums.append(float(t))
            except ValueError:
                break
        # level (m), live storage (BCM), % of live capacity; the summary row has other numbers
        if len(nums) >= 3 and 80 <= nums[0] <= 106 and 0 < nums[1] < 8:
            if m.group(1):
                yy = int(m.group(3))
                d = dt.date(yy + 2000 if yy < 100 else yy, int(m.group(2)), int(m.group(1)))
            else:
                d = dt.date(int(m.group(4)), int(m.group(5)), int(m.group(6)))
            best = (d.isoformat(), nums[0], nums[1], nums[2])
    return best


def main():
    scratch = sys.argv[1]
    start = sys.argv[2] if len(sys.argv) > 2 else "2023-06-01"
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(scratch, exist_ok=True)
    retry = len(sys.argv) > 3 and sys.argv[3] == "retry"
    if retry:
        items = [tuple(l.split(" ", 1)) for l in open(os.path.join(OUT, "failed.txt")).read().splitlines() if l.strip()]
    else:
        items = listing(start)
    print(f"{len(items)} bulletins since {start}")
    out, failed = [], []
    for i, (listed, url) in enumerate(items, 1):
        pdf = os.path.join(scratch, "b.pdf")
        txt = os.path.join(scratch, "b.txt")
        try:
            with open(pdf, "wb") as f:
                f.write(get(url))
            subprocess.run(["pdftotext", "-layout", pdf, txt], check=True, timeout=120)
            res = parse(open(txt, encoding="utf-8", errors="ignore").read())
        except Exception as e:  # noqa: BLE001
            res, err = None, str(e)[:80]
        finally:
            for p in (pdf, txt):
                if os.path.exists(p):
                    os.remove(p)
        if res is None:
            failed.append((listed, url))
            print(f"[{i}/{len(items)}] {listed} FAILED")
        else:
            out.append({"listed_date": listed, "as_on_date": res[0], "level_m": res[1], "live_storage_bcm": res[2], "pct_of_live_capacity": res[3], "pdf_url": url})
            print(f"[{i}/{len(items)}] {listed} as_on={res[0]} level={res[1]} live={res[2]} BCM {res[3]}%")
        time.sleep(1.0)
    if retry:  # merge with the earlier run
        old = list(csv.DictReader(open(os.path.join(OUT, "ukai_weekly_cwc_bulletin.csv"))))
        out = old + out
    seen, uniq = set(), []
    for r in sorted(out, key=lambda r: r["as_on_date"]):
        if r["as_on_date"] not in seen:
            seen.add(r["as_on_date"]); uniq.append(r)
    out = uniq
    with open(os.path.join(OUT, "ukai_weekly_cwc_bulletin.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["listed_date", "as_on_date", "level_m", "live_storage_bcm", "pct_of_live_capacity", "pdf_url"])
        w.writeheader()
        w.writerows(out)
    with open(os.path.join(OUT, "failed.txt"), "w") as f:
        f.write("\n".join(f"{d} {u}" for d, u in failed))
    print(f"parsed {len(out)}, failed {len(failed)}")


if __name__ == "__main__":
    main()
