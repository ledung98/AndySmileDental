"""15. Kiểm thử đầu cuối toàn bộ quy trình khám.

Mục đích: thay cho phần người dùng đang làm tay, đi trọn một vòng nghiệp vụ và kiểm tra trạng thái sau từng bước:
 1. Bác sĩ đăng ký ca hôm nay          2. Admin duyệt ca
 3. Bệnh nhân thấy ca và đặt lịch      4. Lễ tân thấy lịch hôm nay và check-in
 5. Bác sĩ thấy bệnh nhân trong hàng đợi và tiếp nhận
 6. Bác sĩ ghi phiếu khám, sơ đồ răng  7. Bác sĩ lập hóa đơn và chốt (POST_EXAM)
 8. Lễ tân thấy hóa đơn chờ thu và xác nhận thu tiền mặt
 9. Bệnh nhân xem kết quả khám, hóa đơn đã thanh toán, sơ đồ răng
10. Bệnh nhân đánh giá bác sĩ
Bước nào hỏng thì dừng, các bước sau không chạy để tránh báo lỗi dây chuyền.

Precondition: Backend đang chạy, tài khoản seed của 4 vai trò còn hoạt động.
Dữ liệu tạo ra: một ca hôm nay, một hồ sơ người thân của bệnh nhân A, một booking hoàn chỉnh,
một hóa đơn 150.000 đồng đã thu và một đánh giá.
"""

import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

TODAY = date.today().isoformat()
BS = config.BOOKING_STATUS


def step(r, label, condition, detail=""):
    """Ghi một bước; nếu bước hỏng thì dừng kịch bản."""
    if not r.case(label, condition, detail):
        raise ac.ScenarioError(f"Dừng tại bước: {label}")


def body(r):
    """Đi trọn quy trình."""
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)
    patient = ac.login(config.PATIENT_A)
    staff_id = doctor.account_info.get("staffId")

    r.section("Bước 1 và 2: bác sĩ đăng ký ca, Admin duyệt")
    slot = ac.create_free_slot(doctor, TODAY, max_slots=1)
    slot_id = slot["doctorScheduleId"]
    r.info(f"Ca: {slot_id} {slot['startTime']}-{slot['endTime']} ngày {TODAY}")
    step(r, "Ca mới ở trạng thái chờ duyệt", slot.get("confirmStatus") == config.CONFIRM_STATUS["PENDING_CONFIRM"])
    slot = ac.approve_slot(admin, slot_id)
    step(r, "Admin duyệt ca thành công", slot.get("confirmStatus") == config.CONFIRM_STATUS["CONFIRMED"])

    r.section("Bước 3: bệnh nhân đặt lịch")
    visible = ac.require(ac.send(patient, "GET", "/patient/booking/slots", params={
        "serviceId": config.SERVICE_ID, "workDate": TODAY, "doctorStaffId": staff_id}), "Xem ca") or []
    step(r, "Bệnh nhân thấy ca vừa duyệt", any(s.get("doctorScheduleId") == slot_id for s in visible))
    profile = ac.new_relative_profile(patient, "E2E")
    booked = ac.patient_book(patient, profile["patientProfileId"], slot, note="E2E_TOAN_QUY_TRINH")
    step(r, "Đặt lịch thành công", booked.status_code == 201, f"HTTP {booked.status_code} {ac.message(booked)}")
    booking = ac.data(booked)
    booking_id = booking["bookingId"]
    r.info(f"Booking: {booking['bookingCode']} | {booking_id}")

    r.section("Bước 4: lễ tân check-in")
    today_list = ac.require(ac.send(receptionist, "GET", "/receptionist/bookings/today",
                                    params={"keyword": booking["bookingCode"], "size": 20}), "Lịch hôm nay")
    items = (today_list or {}).get("content") or []
    step(r, "Lễ tân thấy lịch trong danh sách hôm nay", any(b.get("bookingId") == booking_id for b in items))
    key = ac.new_key()
    r.info(f"Idempotency-Key check-in: {key}")
    checked = ac.check_in(receptionist, booking_id, key)
    step(r, "Check-in thành công, trạng thái CHECKED_IN",
         checked.status_code == 200 and ac.data(checked).get("bookingStatus") == BS["CHECKED_IN"],
         f"HTTP {checked.status_code}")

    r.section("Bước 5: bác sĩ tiếp nhận")
    queue = ac.require(ac.send(doctor, "GET", "/doctor/queue", params={"date": TODAY}), "Hàng đợi bác sĩ")
    step(r, "Bệnh nhân có trong hàng đợi của bác sĩ",
         any(e.get("bookingId") == booking_id for e in (queue or {}).get("entries") or []))
    accepted, accept_key = ac.accept_booking(doctor, booking_id)
    r.info(f"Idempotency-Key tiếp nhận: {accept_key}")
    step(r, "Trạng thái IN_PROGRESS", accepted.get("bookingStatus") == BS["IN_PROGRESS"])

    r.section("Bước 6: phiếu khám và sơ đồ răng")
    record = ac.add_valid_clinical_record(doctor, booking_id)
    record_id = record["medicalRecordId"]
    chart = ac.send(doctor, "PUT", f"/doctor/medical-records/{record_id}/dental-chart",
                    json={"teeth": [{"toothNumber": 36, "condition": "CARIES", "notes": "E2E"}]})
    step(r, "Lưu phiếu khám và sơ đồ răng", chart.status_code == 200, f"medicalRecordId={record_id}")

    r.section("Bước 7: bác sĩ lập hóa đơn")
    invoice, confirm_key = ac.charge_invoice(doctor, booking_id, amount=150000, finish_visit=True)
    invoice_id = invoice["invoiceId"]
    r.info(f"invoiceId={invoice_id}, Idempotency-Key chốt={confirm_key}")
    step(r, "Hóa đơn PENDING 150.000 đồng",
         invoice.get("status") == config.INVOICE_STATUS["PENDING"] and float(invoice.get("finalAmount") or 0) == 150000.0,
         f"status={invoice.get('status')}, finalAmount={invoice.get('finalAmount')}")
    step(r, "Booking chờ thanh toán", ac.doctor_booking(doctor, booking_id).get("bookingStatus") == BS["WAITING_PAYMENT"])

    r.section("Bước 8: lễ tân thu tiền")
    pending = ac.require(ac.send(receptionist, "GET", "/admin/cashier/invoices",
                                 params={"keyword": booking["bookingCode"], "size": 20}), "Danh sách chờ thu")
    pending_items = (pending or {}).get("content") or []
    step(r, "Lễ tân thấy hóa đơn trong danh sách chờ thu", any(i.get("invoiceId") == invoice_id for i in pending_items))
    paid = ac.mark_paid(receptionist, invoice_id)
    step(r, "Xác nhận đã thu tiền mặt", paid.status_code == 200 and ac.data(paid).get("status") == config.INVOICE_STATUS["PAID"],
         f"HTTP {paid.status_code}")
    final = ac.doctor_booking(doctor, booking_id)
    step(r, "Booking DONE và đã thanh toán", final.get("bookingStatus") == BS["DONE"] and final.get("paymentStatus") == 1)

    r.section("Bước 9: bệnh nhân xem kết quả")
    step(r, "Bệnh nhân xem phiếu khám",
         ac.send(patient, "GET", f"/patient/bookings/{booking_id}/medical-record").status_code == 200)
    my_invoice = ac.send(patient, "GET", f"/patient/invoices/booking/{booking_id}")
    step(r, "Bệnh nhân xem hóa đơn đã thanh toán",
         my_invoice.status_code == 200 and (ac.data(my_invoice) or {}).get("status") == config.INVOICE_STATUS["PAID"],
         f"HTTP {my_invoice.status_code}")
    my_chart = ac.send(patient, "GET", f"/patient/medical-records/{record_id}/dental-chart")
    step(r, "Bệnh nhân thấy răng 36 trên sơ đồ", my_chart.status_code == 200 and "36" in str(ac.data(my_chart)))

    r.section("Bước 10: bệnh nhân đánh giá")
    rating = ac.send(patient, "POST", "/patient/ratings",
                     json={"bookingId": booking_id, "ratingScore": 5, "comment": "Quy trình nhanh gọn"})
    step(r, "Đánh giá 5 sao thành công", rating.status_code in (200, 201), f"HTTP {rating.status_code}")

    r.info(f"SELECT booking_code, booking_status, payment_status, checked_in_at, completed_at FROM booking "
           f"WHERE booking_id = '{booking_id}';")
    r.info(f"SELECT status, payment_method, final_amount, paid_at FROM invoice WHERE invoice_id = '{invoice_id}';")


if __name__ == "__main__":
    ac.run(ac.Reporter("15_E2E_TOAN_QUY_TRINH", "15. KIỂM THỬ ĐẦU CUỐI TOÀN QUY TRÌNH"), body)
