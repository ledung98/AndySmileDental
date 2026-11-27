"""13. Bệnh nhân đánh giá bác sĩ sau buổi khám.

Mục đích: chỉ đánh giá được buổi khám đã hoàn thành của chính mình; điểm từ 1 đến 5;
mỗi buổi khám chỉ đánh giá một lần.

Precondition: Backend đang chạy, bệnh nhân A và B, bác sĩ A, Admin, lễ tân còn hoạt động.
Dữ liệu tạo ra: hai hồ sơ người thân của A, một ca tương lai (lịch bị hủy cuối script),
một ca hôm nay đã khám xong và một đánh giá 5 sao.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402


def rate(patient, booking_id, score, comment="Kiểm thử tự động"):
    """Gửi đánh giá."""
    return ac.send(patient, "POST", "/patient/ratings",
                   json={"bookingId": booking_id, "ratingScore": score, "comment": comment})


def body(r):
    """Các testcase đánh giá."""
    patient_a = ac.login(config.PATIENT_A)
    patient_b = ac.login(config.PATIENT_B)
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)

    r.section("Chưa khám xong thì chưa được đánh giá")
    future_slot = ac.approved_slot(doctor, admin, ac.future_date(), max_slots=1)
    future_profile = ac.new_relative_profile(patient_a, "DANHGIA_CHUA_KHAM")
    future_booking = ac.require(ac.patient_book(patient_a, future_profile["patientProfileId"], future_slot),
                                "Đặt lịch tương lai", 201)
    r.expect_status("Đánh giá lịch đang BOOKED bị chặn", rate(patient_a, future_booking["bookingId"], 5), 400)
    ac.send(patient_a, "PATCH", f"/patient/bookings/{future_booking['bookingId']}/cancel",
            json={"cancelReason": "Dọn dữ liệu kiểm thử"})

    r.section("Đánh giá buổi khám đã hoàn thành")
    profile = ac.new_relative_profile(patient_a, "DANHGIA")
    booking_id, _ = ac.finished_patient_visit(doctor, admin, receptionist, patient_a, profile["patientProfileId"])
    r.info(f"bookingId đã khám xong: {booking_id}")
    for label, score in [("Điểm 0 bị chặn", 0), ("Điểm 6 bị chặn", 6)]:
        r.expect_status(label, rate(patient_a, booking_id, score), 400)
    r.expect_status("Nhận xét dài hơn 1000 ký tự bị chặn", rate(patient_a, booking_id, 5, "a" * 1001), 400)
    r.expect_status("Bệnh nhân B đánh giá buổi khám của A bị chặn", rate(patient_b, booking_id, 1), (400, 403))
    r.expect_status("Bác sĩ không gọi được API đánh giá", rate(doctor, booking_id, 5), 403)
    r.expect_status("Bệnh nhân A đánh giá 5 sao", rate(patient_a, booking_id, 5, "Bác sĩ tư vấn kỹ"), (200, 201))
    r.expect_status("Đánh giá lần hai cho cùng buổi khám bị chặn", rate(patient_a, booking_id, 4), 409)

    r.info(f"SELECT booking_id, rating_score, comment FROM rating WHERE booking_id = '{booking_id}';")


if __name__ == "__main__":
    ac.run(ac.Reporter("13_DANHGIA", "13. ĐÁNH GIÁ SAU KHÁM"), body)
