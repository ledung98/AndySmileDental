"""Chạy toàn bộ bộ kiểm thử API và lưu kết quả để đưa vào báo cáo.

Cách dùng (từ thư mục gốc workspace):
    python .\\automation-test\\run_all.py                      chạy mọi file trong api
    python .\\automation-test\\run_all.py --only 01 05 08      chỉ chạy các file có tiền tố này
    python .\\automation-test\\run_all.py --skip 14            bỏ qua file 14 (chạy lâu)
    python .\\automation-test\\run_all.py --base-url https://ten-mien-staging
    python .\\automation-test\\run_all.py --concurrency        chạy thêm 3 script đồng thời trong nghiep_vu
    python .\\automation-test\\run_all.py --ui                 chạy thêm các script Selenium trong ui
    python .\\automation-test\\run_all.py --nghiep-vu          chạy các script nghiệp vụ trong nghiep_vu (trừ file cần chuẩn bị tay)
    python .\\automation-test\\run_all.py --nhom hang_doi      chỉ chạy một hay nhiều nhóm của nghiep_vu
    python .\\automation-test\\run_all.py --tat-ca             api + ui + nghiep_vu
    python .\\automation-test\\run_all.py --danh-sach          liệt kê file theo nhóm, không chạy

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
NGHIEP_VU_DIR = os.path.join(BASE_DIR, "nghiep_vu")
HOOK_DIR = os.path.join(NGHIEP_VU_DIR, "_runner_hook")  # sitecustomize: chờ Retry-After khi gặp 429
NGHIEP_VU_TIMEOUT = 900
MARKER = "##RESULT##"

# Các script đồng thời tự chuẩn bị dữ liệu, không cần tham số dòng lệnh
CONCURRENCY_SCRIPTS = [
    "test_walk_in_idempotency_concurrency.py",
    "test_transfer_doctor_concurrency.py",
    "test_be10_remaining_races.py",
]

# Script nghiệp vụ trong nghiep_vu xếp theo nhóm chức năng. File mới chưa có trong bảng này rơi vào nhóm "khac".
NHOM = {
    "dat_lich": ["test_booking_canvas_backend.py", "test_booking_code_race.py", "test_patient_booking_race.py",
                 "test_h9_follow_up_slot.py", "test_cancel_plan_follow_up.py", "test_follow_up_cancel_and_walkin.py"],
    "hang_doi": ["test_walk_in_idempotency_concurrency.py", "test_transfer_doctor_concurrency.py",
                 "test_cancel_after_checkin_concurrency.py", "test_queue_idempotency_concurrency.py",
                 "test_queue_priority_concurrency.py", "test_late_arrival_queue.py", "test_late_reschedule.py",
                 "test_be10_remaining_races.py"],
    "thanh_toan": ["test_booking_completion_branches.py", "test_cashier_invoice_authorization.py"],
    "kham_benh": ["test_clinical_workspace_amendment.py", "test_c7_ownership.py", "test_prescription.py"],
    "bao_mat": ["test_security_p0.py", "test_patient_status_privacy.py", "test_bu_quyen_endpoint.py"],
    "bai_viet": ["test_article_module.py"],
    "thoi_gian_thuc": ["test_sse_007ab.py"],
}
# Script chỉ chuẩn bị hoặc nạp dữ liệu, không phải testcase: liệt kê nhưng không chạy
CHUAN_BI = ("prepare_", "seed_")
# File cần bước chuẩn bị tay, chỉ chạy khi có --include-manual
MANUAL = {
    "test_late_reschedule.py": "Cần chạy seed_late_reschedule.sql trước và dọn sau. Xem docstring.",
    "test_late_arrival_queue.py": "Chạy theo chuỗi --setup, --checkin, --cleanup, phải chờ giờ thật.",
    "test_cancel_after_checkin_concurrency.py": "Cần truyền booking_id của ca CHECKED_IN, QueueEntry WAITING.",
    "test_queue_idempotency_concurrency.py": "Cần truyền booking_id (lấy từ prepare_queue_bookings.py).",
    "test_queue_priority_concurrency.py": "Cần truyền booking_id của ca CHECKED_IN, QueueEntry WAITING.",
}
# File cố ý kiểm 429 nên không nạp hook chờ Retry-After
NO_HOOK = {"test_security_p0.py"}


def parse_args():
    """Đọc tham số dòng lệnh."""
    parser = argparse.ArgumentParser(description="Chạy bộ kiểm thử AndySmileDental")
    parser.add_argument("--only", nargs="*", default=[], help="Tiền tố số của file cần chạy")
    parser.add_argument("--skip", nargs="*", default=[], help="Tiền tố số của file bỏ qua")
    parser.add_argument("--base-url", default=None, help="URL Backend, mặc định localhost:8080")
    parser.add_argument("--fe-url", default=None, help="URL Frontend cho script Selenium")
    parser.add_argument("--concurrency", action="store_true", help="Chạy thêm script đồng thời")
    parser.add_argument("--ui", action="store_true", help="Chạy thêm script Selenium")
    parser.add_argument("--nghiep-vu", action="store_true", help="Chạy thêm các script nghiệp vụ trong nghiep_vu")
    parser.add_argument("--nhom", nargs="*", default=[], help="Chỉ chạy các nhóm này của nghiep_vu: " + ", ".join(list(NHOM) + ["khac"]))
    parser.add_argument("--include-manual", action="store_true", help="Chạy cả file nghiep_vu cần chuẩn bị tay")
    parser.add_argument("--tat-ca", action="store_true", help="Chạy api, ui và nghiep_vu")
    parser.add_argument("--danh-sach", action="store_true", help="Liệt kê file theo nhóm rồi thoát")
    return parser.parse_args()


def nghiep_vu_by_group():
    """Trả về {nhóm: [tên file]} cho mọi test_*.py và run_*.py có trong nghiep_vu."""
    present = sorted(n for n in os.listdir(NGHIEP_VU_DIR)
                     if n.endswith(".py") and (n.startswith("test_") or n.startswith("run_")))
    groups = {g: [n for n in names if n in present] for g, names in NHOM.items()}
    known = {n for names in groups.values() for n in names}
    groups["khac"] = [n for n in present if n not in known]
    return {g: names for g, names in groups.items() if names}


def print_catalog():
    """In danh sách file nghiệp vụ theo nhóm và đánh dấu file cần chuẩn bị tay."""
    for group, names in nghiep_vu_by_group().items():
        print(f"\n[{group}]")
        for name in names:
            print(f"  {name}" + (f"   (chuẩn bị tay: {MANUAL[name]})" if name in MANUAL else ""))
    prep = sorted(n for n in os.listdir(NGHIEP_VU_DIR) if n.startswith(CHUAN_BI) and n.endswith(".py"))
    print("\n[chuan_bi_du_lieu] (không chạy trong run_all)")
    for name in prep:
        print(f"  {name}")


def select_scripts(args):
    """Lập danh sách script theo thứ tự tên file và bộ lọc --only, --skip."""
    if args.tat_ca:
        args.ui = args.nghiep_vu = True
    scripts = [os.path.join(API_DIR, name) for name in sorted(os.listdir(API_DIR))
               if name.endswith(".py") and name[:2].isdigit()]
    if args.nhom:
        scripts = []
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
    if args.concurrency and not args.nghiep_vu and not args.nhom:
        scripts += [os.path.join(NGHIEP_VU_DIR, name) for name in CONCURRENCY_SCRIPTS]
    if args.nghiep_vu or args.nhom:
        for group, names in nghiep_vu_by_group().items():
            if args.nhom and group not in args.nhom:
                continue
            scripts += [os.path.join(NGHIEP_VU_DIR, n) for n in names
                        if (args.include_manual or n not in MANUAL)
                        and (not args.only or n in args.only or n[:-3] in args.only)
                        and not any(n.startswith(f"{k}") for k in args.skip)]
    return scripts


def run_script(path, env, out_dir):
    """Chạy một script trong process riêng, lưu log và đọc dòng kết quả."""
    name = os.path.basename(path)
    print(f"\n=== Đang chạy {name} ===")
    started = time.time()
    in_nv = os.path.dirname(path) == NGHIEP_VU_DIR
    child_env = dict(env)
    if in_nv and name not in NO_HOOK:
        child_env["PYTHONPATH"] = HOOK_DIR + os.pathsep + child_env.get("PYTHONPATH", "")
    try:
        process = subprocess.run([sys.executable, path], cwd=WORKSPACE if in_nv else os.path.dirname(path), env=child_env,
                                 capture_output=True, text=True, encoding="utf-8", errors="replace",
                                 timeout=NGHIEP_VU_TIMEOUT if in_nv else None)
    except subprocess.TimeoutExpired as exc:
        partial = exc.stdout.decode("utf-8", "replace") if isinstance(exc.stdout, bytes) else (exc.stdout or "")
        process = subprocess.CompletedProcess(path, 124, partial + f"\n[quá {NGHIEP_VU_TIMEOUT} giây]", "")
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
    if args.danh_sach:
        print_catalog()
        return 0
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
    if args.nghiep_vu or args.nhom:
        # File cần chuẩn bị tay được ghi vào summary dưới dạng SKIP để không bị quên
        ran = {os.path.basename(p) for p in scripts}
        for name, why in MANUAL.items():
            if name not in ran and os.path.exists(os.path.join(NGHIEP_VU_DIR, name)):
                results.append({"script": name, "seconds": 0, "exit_code": None,
                                "counts": {"PASS": 0, "FAIL": 0, "SKIP": 1, "KNOWN": 0},
                                "cases": [{"label": "Chưa chạy", "status": "SKIP", "detail": why}]})
    total = write_summary(results, out_dir, base_url)

    print(f"\nTỔNG: {total['PASS']} PASS, {total['FAIL']} FAIL, {total['SKIP']} SKIP, "
          f"{total['KNOWN']} lỗi đã biết")
    print(f"Kết quả lưu tại: {out_dir}")
    return sum(1 for r in results if r["counts"]["FAIL"] > 0)


if __name__ == "__main__":
    sys.exit(main())
