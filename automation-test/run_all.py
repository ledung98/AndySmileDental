"""
Runner tổng - chạy toàn bộ bộ automation test một lần.
Cách dùng:
    cd D:\\Tieu-luan-chuyen-nganh\\AndySmileDental\\automation-test
    python run_all.py

Tùy chọn:
    python run_all.py --skip 13    -> bỏ qua file số 13
    python run_all.py --only 7 8   -> chỉ chạy file 7 và 8
"""
import subprocess
import sys
import os
import time

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Danh sach tat ca test theo thu tu nghiep vu.
# 14_DOCTOR_SCHEDULE_FLOW.py tu tao slot, duyet slot va dat lich nen chay doc lap duoc.
# 11_BOOKING_FLOW.py da bi thay the hoan toan boi file 14 nen khong con trong danh sach.
ALL_SCRIPTS = [
    "1_DANGNHAP.py",
    "2_QUANLY_BENHNHAN.py",
    "3_DAT_LICH.py",
    "4_KHAMBENH_BACSI.py",
    "5_ADMIN_DASHBOARD.py",
    "6_RECEPTIONIST.py",
    "7_CHECKIN_FLOW.py",
    "8_DOCTOR_WORKFLOW.py",
    "9_INVOICE_THANHTOAN.py",
    "10_PATIENT_PROFILE.py",
    "14_DOCTOR_SCHEDULE_FLOW.py",
    "12_QUANLY_BACSI.py",
    "13_PHAN_QUYEN.py",
]

def parse_args():
    args = sys.argv[1:]
    skip_indices = set()
    only_indices = set()

    i = 0
    while i < len(args):
        if args[i] == "--skip":
            i += 1
            while i < len(args) and not args[i].startswith("--"):
                try:
                    skip_indices.add(int(args[i]))
                except ValueError:
                    pass
                i += 1
        elif args[i] == "--only":
            i += 1
            while i < len(args) and not args[i].startswith("--"):
                try:
                    only_indices.add(int(args[i]))
                except ValueError:
                    pass
                i += 1
        else:
            i += 1

    return skip_indices, only_indices

def get_script_number(script_name):
    """Lấy số thứ tự từ tên file, ví dụ '7_CHECKIN.py' -> 7"""
    try:
        return int(script_name.split("_")[0])
    except (ValueError, IndexError):
        return -1

def main():
    os.chdir(BASE_DIR)
    skip_indices, only_indices = parse_args()

    scripts_to_run = []
    for script in ALL_SCRIPTS:
        num = get_script_number(script)
        if only_indices and num not in only_indices:
            continue
        if num in skip_indices:
            continue
        scripts_to_run.append(script)

    total = len(scripts_to_run)
    passed_scripts = []
    failed_scripts = []

    print(f"\n{'='*60}")
    print(f"  ANDYSMILEDENTAL AUTOMATION TEST RUNNER")
    print(f"  Tong so file: {total}")
    print(f"{'='*60}\n")

    start_time = time.time()

    for idx, script in enumerate(scripts_to_run, 1):
        print(f"\n[{idx}/{total}] {'='*50}")
        print(f"  CHAY: {script}")
        print(f"{'='*50}")

        script_start = time.time()
        result = subprocess.run(
            [sys.executable, script],
            cwd=BASE_DIR,
            capture_output=False
        )
        elapsed = round(time.time() - script_start, 1)

        if result.returncode == 0:
            passed_scripts.append(script)
            print(f"\n  \033[92m[OK] {script} - XONG ({elapsed}s)\033[0m")
        else:
            failed_scripts.append(script)
            print(f"\n  \033[91m[FAIL] {script} - CO LOI (returncode={result.returncode}, {elapsed}s)\033[0m")

    total_elapsed = round(time.time() - start_time, 1)

    print(f"\n{'='*60}")
    print(f"  KET QUA TONG HOP")
    print(f"{'='*60}")
    print(f"  Tong thoi gian : {total_elapsed}s")
    print(f"  Tong file      : {total}")
    print(f"  \033[92mOK             : {len(passed_scripts)}\033[0m")
    print(f"  \033[91mFAIL           : {len(failed_scripts)}\033[0m")

    if failed_scripts:
        print(f"\n  File bi loi:")
        for f in failed_scripts:
            print(f"    - {f}")

    print(f"\n{'='*60}\n")

    # Exit code != 0 nếu có file lỗi (tiện dùng trong CI)
    sys.exit(len(failed_scripts))

if __name__ == "__main__":
    main()
