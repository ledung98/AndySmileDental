"""10. Hồ sơ bệnh nhân, lịch sử khám và quyền riêng tư (IDOR).

Mục đích: bệnh nhân quản lý được hồ sơ của mình và người thân; không xóa được hồ sơ chính;
bệnh nhân xem được kết quả khám của mình; bệnh nhân khác không đọc hoặc sửa được dữ liệu đó.

Precondition: Backend đang chạy, bệnh nhân A và B, bác sĩ A, Admin, lễ tân còn hoạt động.
Dữ liệu tạo ra: hai hồ sơ người thân của A (một bị xóa mềm), một ca hôm nay và một booking đã khám xong.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402


def body(r):
    """Các testcase hồ sơ và quyền riêng tư."""
    patient_a = ac.login(config.PATIENT_A)
    patient_b = ac.login(config.PATIENT_B)

    r.section("Quản lý hồ sơ")
    profiles = ac.require(ac.send(patient_a, "GET", "/patient/profiles"), "Danh sách hồ sơ") or []
    self_profile = next((p for p in profiles if p.get("self") or p.get("relationshipType") == 0), None)
    r.case("Tài khoản bệnh nhân có đúng một hồ sơ chính", self_profile is not None,
           f"{len(profiles)} hồ sơ")
    r.expect_status("Tạo hồ sơ người thân thiếu quan hệ bị chặn",
                    ac.send(patient_a, "POST", "/patient/profiles",
                            json={"fullName": "AUTO thiếu quan hệ", "dateOfBirth": "2010-01-01", "gender": 0}), 400)
    r.expect_status("Tạo hồ sơ người thân thiếu họ tên bị chặn",
                    ac.send(patient_a, "POST", "/patient/profiles",
                            json={"fullName": "", "dateOfBirth": "2010-01-01", "gender": 0, "relationshipType": 1}), 400)
    relative = ac.new_relative_profile(patient_a, "HOSO")
    relative_id = relative["patientProfileId"]
    r.case("Tạo hồ sơ người thân hợp lệ", bool(relative_id), f"patientProfileId={relative_id}")
    r.expect_status("Chủ hồ sơ xem chi tiết", ac.send(patient_a, "GET", f"/patient/profiles/{relative_id}"), 200)

    r.section("Bệnh nhân khác không truy cập được hồ sơ (IDOR)")
    r.expect_status("Bệnh nhân B xem hồ sơ của A", ac.send(patient_b, "GET", f"/patient/profiles/{relative_id}"), (403, 404))
    r.expect_status("Bệnh nhân B sửa hồ sơ của A",
                    ac.send(patient_b, "PUT", f"/patient/profiles/{relative_id}",
                            json={"fullName": "Bị sửa", "dateOfBirth": "2010-01-01", "gender": 0}), (403, 404))
    r.expect_status("Bệnh nhân B xóa hồ sơ của A",
                    ac.send(patient_b, "DELETE", f"/patient/profiles/{relative_id}"), (403, 404))

    r.section("Xóa hồ sơ")
    if self_profile:
        r.expect_status("Không xóa được hồ sơ chính",
                        ac.send(patient_a, "DELETE", f"/patient/profiles/{self_profile['patientProfileId']}"), 400)
    r.expect_status("Xóa hồ sơ người thân không có lịch", ac.send(patient_a, "DELETE", f"/patient/profiles/{relative_id}"), 200)

    r.section("Lịch sử khám của bệnh nhân")
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)
    visit_profile = ac.new_relative_profile(patient_a, "LICH_SU")
    booking_id, record_id = ac.finished_patient_visit(doctor, admin, receptionist, patient_a,
                                                       visit_profile["patientProfileId"])
    r.info(f"bookingId={booking_id}, medicalRecordId={record_id}")
    my_bookings = ac.require(ac.send(patient_a, "GET", "/patient/bookings", params={"size": 50}), "Lịch hẹn của tôi")
    items = (my_bookings or {}).get("content") or []
    mine = next((b for b in items if b.get("bookingId") == booking_id), None)
    r.case("Lịch đã khám xuất hiện trong danh sách lịch hẹn với trạng thái DONE",
           bool(mine) and mine.get("bookingStatus") == config.BOOKING_STATUS["DONE"])
    r.expect_status("Bệnh nhân A xem phiếu khám của mình",
                    ac.send(patient_a, "GET", f"/patient/bookings/{booking_id}/medical-record"), 200)
    chart = ac.send(patient_a, "GET", f"/patient/medical-records/{record_id}/dental-chart")
    r.expect_status("Bệnh nhân A xem sơ đồ răng của mình", chart, 200)
    r.case("Sơ đồ răng có răng 21 bác sĩ đã ghi", "21" in str(ac.data(chart)))
    r.expect_status("Bệnh nhân B xem phiếu khám của A bị chặn",
                    ac.send(patient_b, "GET", f"/patient/bookings/{booking_id}/medical-record"), (403, 404))
    r.expect_status("Bệnh nhân B xem sơ đồ răng của A bị chặn",
                    ac.send(patient_b, "GET", f"/patient/medical-records/{record_id}/dental-chart"), (403, 404))
    r.expect_status("Bệnh nhân B xem X-quang của A bị chặn",
                    ac.send(patient_b, "GET", f"/patient/medical-records/{record_id}/xray"), (403, 404))


if __name__ == "__main__":
    ac.run(ac.Reporter("10_HOSO_BENHNHAN", "10. HỒ SƠ BỆNH NHÂN VÀ QUYỀN RIÊNG TƯ"), body)
