"""Chạy toàn bộ bộ kiểm thử API và lưu kết quả để đưa vào báo cáo.

Cách dùng (từ thư mục gốc workspace):
    python .\\automation-test\\run_all.py                      chạy mọi file trong api
    python .\\automation-test\\run_all.py --only 01 05 08      chỉ chạy các file có tiền tố này
    python .\\automation-test\\run_all.py --skip 14            bỏ qua file 14 (chạy lâu)
    python .\\automation-test\\run_all.py --base-url https://ten-mien-staging
    python .\\automation-test\\run_all.py --concurrency        chạy thêm các script đồng thời trong doc/tests
    python .\\automation-test\\run_all.py --ui                 chạy thêm 3 script Selenium trong ui

Kết quả lưu ở automation-test/test-results/<thời điểm>/:
    <tên script>.log   toàn bộ output của từng script
    summary.md         bảng tổng hợp PASS, FAIL, SKIP, KNOWN theo script và danh sách testcase FAIL
    summary.json       cùng nội dung ở dạng máy đọc được
Exit code bằng số script có FAIL (0 là tất cả đạt).
"""

import argparse
import json
import os
import subprocess
import sys
import time
from datetime import datetime

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
API_DIR = os.path.join(BASE_DIR, "api")
UI_DIR = os.path.join(BASE_DIR, "ui")
WORKSPACE = os.path.dirname(BASE_DIR)
CONCURRENCY_DIR = os.path.join(WORKSPACE, "doc", "tests")
MARKER = "##RESULT##"

# Các script đồng thời cũ tự chuẩn bị dữ liệu, không cần tham số dòng lệnh
CONCURRENCY_SCRIPTS = [
    "test_walk_in_idempotency_concurrency.py",
    "test_transfer_doctor_concurrency.py",
    "run_cancel_after_checkin_full.py",
]


def parse_args():
    """Đọc tham số dòng lệnh."""
    parser = argparse.ArgumentParser(description="Chạy bộ kiểm thử AndySmileDental")
    parser.add_argument("--only", nargs="*", default=[], help="Tiền tố số của file cần chạy")
    parser.add_argument("--skip", nargs="*", default=[], help="Tiền tố số của file bỏ qua")
    parser.add_argument("--base-url", default=None, help="URL Backend, mặc định localhost:8080")
    parser.add_argument("--fe-url", default=None, help="URL Frontend cho script Selenium")
    parser.add_argument("--concurrency", action="store_true", help="Chạy thêm script đồng thời")
    parser.add_argument("--ui", action="store_true", help="Chạy thêm script Selenium")
    return parser.parse_args()


def select_scripts(args):
    """Lập danh sách script theo thứ tự tên file và bộ lọc --only, --skip."""
    scripts = [os.path.join(API_DIR, name) for name in sorted(os.listdir(API_DIR))
               if name.endswith(".py") and name[:2].isdigit()]
    if args.ui:
        scripts += [os.path.join(UI_DIR, name) for name in sorted(os.listdir(UI_DIR))
                    if name.startswith("ui_0") and name.endswith(".py")]

    def prefix(path):
        name = os.path.basename(path)
        return name.split("_")[1] if name.startswith("ui_") else name.split("_")[0]

    if args.only:
        scripts = [s for s in scripts if prefix(s) in args.only or os.path.basename(s) in args.only]
    if args.skip:
        scripts = [s for s in scripts if prefix(s) not in args.skip]
    if args.concurrency:
        scripts += [os.path.join(CONCURRENCY_DIR, name) for name in CONCURRENCY_SCRIPTS]
    return scripts


def run_script(path, env, out_dir):
    """Chạy một script trong process riêng, lưu log và đọc dòng kết quả."""
    name = os.path.basename(path)
    print(f"\n=== Đang chạy {name} ===")
    started = time.time()
    process = subprocess.run([sys.executable, path], cwd=os.path.dirname(path), env=env,
                             capture_output=True, text=True, encoding="utf-8", errors="replace")
    elapsed = round(time.time() - started, 1)
    output = (process.stdout or "") + (process.stderr or "")
    with open(os.path.join(out_dir, name.replace(".py", ".log")), "w", encoding="utf-8") as log:
        log.write(output)

    result = None
    for line in output.splitlines():
        if line.startswith(MARKER):
            result = json.loads(line[len(MARKER):])
    if result is None:
        # Script cũ không dùng Reporter: quy đổi theo exit code
        status = "PASS" if process.returncode == 0 else "FAIL"
        result = {"script": name, "counts": {"PASS": int(status == "PASS"),
                                             "FAIL": int(status == "FAIL"), "SKIP": 0, "KNOWN": 0},
                  "cases": [{"label": "Toàn bộ kịch bản", "status": status,
                             "detail": f"exit code {process.returncode}"}]}
    result["seconds"] = elapsed
    result["exit_code"] = process.returncode
    counts = result["counts"]
    print(f"    {counts['PASS']} PASS, {counts['FAIL']} FAIL, {counts['SKIP']} SKIP, "
          f"{counts['KNOWN']} KNOWN, {elapsed}s")
    return result


def write_summary(results, out_dir, base_url):
    """Ghi summary.md và summary.json."""
    total = {key: sum(r["counts"][key] for r in results) for key in ("PASS", "FAIL", "SKIP", "KNOWN")}
    lines = [
        "# Kết quả kiểm thử tự động AndySmileDental",
        "",
        f"- Thời điểm: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}",
        f"- Backend: {base_url}",
        f"- Tổng testcase: {sum(total.values())} | PASS {total['PASS']} | FAIL {total['FAIL']} | "
        f"SKIP {total['SKIP']} | Lỗi đã biết {total['KNOWN']}",
        "",
        "| Script | PASS | FAIL | SKIP | KNOWN | Thời gian (giây) |",
        "|---|---|---|---|---|---|",
    ]
    for r in results:
        c = r["counts"]
        lines.append(f"| {r['script']} | {c['PASS']} | {c['FAIL']} | {c['SKIP']} | {c['KNOWN']} | {r['seconds']} |")
    lines += ["", "## Testcase FAIL", ""]
    failed = [(r["script"], case) for r in results for case in r["cases"] if case["status"] == "FAIL"]
    if not failed:
        lines.append("Không có testcase FAIL.")
    for script, case in failed:
        lines.append(f"- `{script}`: {case['label']}. {case['detail']}")
    lines += ["", "## Testcase SKIP và lỗi đã biết", ""]
    for r in results:
        for case in r["cases"]:
            if case["status"] in ("SKIP", "KNOWN"):
                lines.append(f"- `{r['script']}` [{case['status']}] {case['label']}. {case['detail']}")
    with open(os.path.join(out_dir, "summary.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    with open(os.path.join(out_dir, "summary.json"), "w", encoding="utf-8") as fh:
        json.dump({"base_url": base_url, "total": total, "results": results}, fh,
                  ensure_ascii=False, indent=2)
    return total


def main():
    """Chạy lần lượt các script đã chọn rồi ghi tổng kết."""
    args = parse_args()
    env = dict(os.environ)
    env["PYTHONIOENCODING"] = "utf-8"
    if args.base_url:
        env["ANDY_BASE_URL"] = args.base_url
    if args.fe_url:
        env["ANDY_FE_URL"] = args.fe_url
    # Script trong api và ui import config, api_client từ thư mục automation-test
    env["PYTHONPATH"] = BASE_DIR + os.pathsep + env.get("PYTHONPATH", "")
    base_url = env.get("ANDY_BASE_URL", "http://localhost:8080")

    out_dir = os.path.join(BASE_DIR, "test-results", datetime.now().strftime("%Y%m%d-%H%M%S"))
    os.makedirs(out_dir, exist_ok=True)

    scripts = select_scripts(args)
    if not scripts:
        print("Không có script nào khớp bộ lọc.")
        return 0
    results = [run_script(path, env, out_dir) for path in scripts]
    total = write_summary(results, out_dir, base_url)

    print(f"\nTỔNG: {total['PASS']} PASS, {total['FAIL']} FAIL, {total['SKIP']} SKIP, "
          f"{total['KNOWN']} lỗi đã biết")
    print(f"Kết quả lưu tại: {out_dir}")
    return sum(1 for r in results if r["counts"]["FAIL"] > 0)


if __name__ == "__main__":
    sys.exit(main())
