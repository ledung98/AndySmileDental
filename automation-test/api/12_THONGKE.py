"""12. Dashboard và báo cáo thống kê của 4 vai trò.

Mục đích: các API thống kê trả dữ liệu đúng vai trò; tham số ngoài giới hạn bị chặn;
khoảng thời gian không có hoạt động trả số liệu 0, khoảng có hóa đơn đã thu trả doanh thu lớn hơn 0.

Precondition: Backend đang chạy. Testcase "năm hiện tại có doanh thu" cần ít nhất một hóa đơn PAID
trong năm (chạy 08_THANHTOAN_OFFLINE trước), nếu chưa có thì báo SKIP.
Dữ liệu tạo ra: không có.
"""

import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

YEAR = date.today().year


def money_total(value, key=""):
    """Cộng mọi số tiền trong response, nhận diện theo tên trường có revenue, amount hoặc total."""
    if isinstance(value, dict):
        return sum(money_total(v, k) for k, v in value.items())
    if isinstance(value, list):
        return sum(money_total(v, key) for v in value)
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        lowered = key.lower()
        if any(word in lowered for word in ("revenue", "amount")):
            return float(value)
    return 0.0


def body(r):
    """Các testcase thống kê."""
    admin = ac.login(config.ADMIN)
    doctor = ac.login(config.DOCTOR_A)
    receptionist = ac.login(config.RECEPTIONIST)
    patient = ac.login(config.PATIENT_A)

    r.section("Dashboard Admin")
    for path, params in [
        ("/admin/dashboard/summary", None), ("/admin/dashboard/today-summary", None),
        ("/admin/dashboard/revenue-summary", None), ("/admin/dashboard/patient-summary", None),
        ("/admin/dashboard/completion-rate", None), ("/admin/dashboard/booking-trend", {"days": 7}),
        ("/admin/dashboard/top-services", {"limit": 5}), ("/admin/dashboard/top-doctors", {"limit": 5}),
        ("/admin/dashboard/booking-type-distribution", None), ("/admin/dashboard/recent-activity", {"limit": 10}),
        ("/admin/reports/monthly", None),
    ]:
        r.expect_status(f"Admin gọi {path}", ac.send(admin, "GET", path, params=params), 200)

    r.section("Tham số ngoài giới hạn")
    invalid = [
        ("Năm doanh thu nhỏ hơn 2000", "/admin/dashboard/revenue-by-month", {"year": 1999}),
        ("Số ngày xu hướng bằng 0", "/admin/dashboard/booking-trend", {"days": 0}),
        ("Số ngày xu hướng lớn hơn 31", "/admin/dashboard/booking-trend", {"days": 60}),
        ("Top dịch vụ lấy hơn 20 dòng", "/admin/dashboard/top-services", {"limit": 50}),
    ]
    for label, path, params in invalid:
        r.expect_status(label, ac.send(admin, "GET", path, params=params), 400)

    r.section("Doanh thu theo năm (dữ liệu có và không có)")
    empty_year = ac.send(admin, "GET", "/admin/dashboard/revenue-by-month", params={"year": 2001})
    if r.expect_status("Xem doanh thu năm 2001", empty_year, 200):
        r.expect_equal("Năm 2001 chưa có hoạt động nên doanh thu bằng 0", money_total(ac.data(empty_year)), 0.0)
    this_year = ac.send(admin, "GET", "/admin/dashboard/revenue-by-month", params={"year": YEAR})
    if r.expect_status(f"Xem doanh thu năm {YEAR}", this_year, 200):
        total = money_total(ac.data(this_year))
        if total > 0:
            r.case(f"Năm {YEAR} có doanh thu lớn hơn 0", True, f"tổng {total:,.0f} đồng")
        else:
            r.skip(f"Năm {YEAR} có doanh thu lớn hơn 0", "chưa có hóa đơn PAID, chạy 08_THANHTOAN_OFFLINE trước")
    old_report = ac.send(admin, "GET", "/admin/reports/monthly", params={"month": 1, "year": 2001})
    r.expect_status("Báo cáo tháng 01/2001 vẫn trả về được", old_report, 200)

    r.section("Dashboard bác sĩ, lễ tân, bệnh nhân")
    for session, role, paths in [
        (doctor, "Bác sĩ", ["/doctor/dashboard/today-stats", "/doctor/dashboard/today-patients",
                            "/doctor/dashboard/weekly-stats", "/doctor/dashboard/service-distribution",
                            "/doctor/dashboard/upcoming-sessions"]),
        (receptionist, "Lễ tân", ["/receptionist/dashboard/checkin-queue", "/receptionist/dashboard/cashier-summary",
                                  "/receptionist/dashboard/today-timeline", "/receptionist/dashboard/weekly-trend",
                                  "/receptionist/dashboard/peak-hours", "/receptionist/dashboard/pending-invoices"]),
        (patient, "Bệnh nhân", ["/patient/dashboard/next-booking", "/patient/dashboard/active-plans",
                                "/patient/dashboard/recent-history"]),
    ]:
        for path in paths:
            r.expect_status(f"{role} gọi {path}", ac.send(session, "GET", path), 200)

    r.section("Không xem chéo dashboard")
    r.expect_status("Bác sĩ xem dashboard Admin bị chặn", ac.send(doctor, "GET", "/admin/dashboard/summary"), 403)
    r.expect_status("Bệnh nhân xem báo cáo tháng bị chặn", ac.send(patient, "GET", "/admin/reports/monthly"), 403)


if __name__ == "__main__":
    ac.run(ac.Reporter("12_THONGKE", "12. DASHBOARD VÀ THỐNG KÊ"), body)
