"""08. Thanh toán OFFLINE theo hai luồng POST_EXAM và PRE_PROCEDURE.

Mục đích: bác sĩ chốt hóa đơn đưa booking về chờ thanh toán; chỉ Admin và lễ tân được xác nhận thu;
gửi lại cùng Idempotency-Key không thu hai lần; thu bằng key mới bị chặn; trạng thái cuối của booking
và hóa đơn đúng theo từng luồng; hủy hóa đơn PENDING trả booking về cho bác sĩ.

Precondition: Backend đang chạy, bác sĩ A, Admin, lễ tân, bệnh nhân A còn hoạt động.
Dữ liệu tạo ra: ba bệnh nhân walk-in, ba ca hôm nay, ba booking và ba hóa đơn 150.000 đồng.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

BS = config.BOOKING_STATUS
INV = config.INVOICE_STATUS


def invoice_of(session, booking_id):
    """Thu ngân đọc hóa đơn của booking."""
    return ac.require(ac.send(session, "GET", f"/admin/cashier/invoices/booking/{booking_id}"), "Đọc hóa đơn")


def post_exam(r, doctor, admin, receptionist, patient):
    """Luồng khám xong mới thu tiền."""
    r.section("Luồng POST_EXAM: khám xong, lễ tân thu tiền")
    booking, _ = ac.in_progress_walkin(doctor, admin, receptionist, "POST_EXAM")
    booking_id = booking["bookingId"]
    ac.add_valid_clinical_record(doctor, booking_id)
    pending, confirm_key = ac.charge_invoice(doctor, booking_id, finish_visit=True)
    invoice_id = pending["invoiceId"]
    r.info(f"bookingId={booking_id}, invoiceId={invoice_id}, key chốt={confirm_key}")
    r.expect_equal("Hóa đơn sau khi chốt ở trạng thái PENDING", pending.get("status"), INV["PENDING"])
    r.expect_equal("Booking chuyển WAITING_PAYMENT", ac.doctor_booking(doctor, booking_id).get("bookingStatus"),
                   BS["WAITING_PAYMENT"])
    replay = ac.send(doctor, "POST", f"/doctor/bookings/{booking_id}/confirm-invoice",
                     json=ac.confirm_invoice_body(), headers={"Idempotency-Key": confirm_key})
    r.case("Gửi lại cùng key chốt hóa đơn trả cùng hóa đơn",
           replay.status_code == 200 and (ac.data(replay) or {}).get("invoiceId") == invoice_id,
           f"HTTP {replay.status_code}")

    r.expect_status("Bác sĩ không được xác nhận thu tiền", ac.mark_paid(doctor, invoice_id), 403)
    r.expect_status("Bệnh nhân không được xác nhận thu tiền", ac.mark_paid(patient, invoice_id), 403)

    paid_key = ac.new_key()
    r.info(f"Idempotency-Key thu tiền: {paid_key}")
    paid = ac.mark_paid(receptionist, invoice_id, paid_key)
    if r.expect_status("Lễ tân xác nhận đã thu tiền mặt", paid, 200):
        r.expect_equal("Hóa đơn chuyển PAID", ac.data(paid).get("status"), INV["PAID"])
        r.expect_equal("Phương thức thanh toán là OFFLINE", ac.data(paid).get("paymentMethod"),
                       config.PAYMENT_METHOD["OFFLINE"])
    replay_paid = ac.mark_paid(receptionist, invoice_id, paid_key)
    r.case("Gửi lại cùng key thu tiền trả cùng kết quả, không thu thêm",
           replay_paid.status_code == 200 and (ac.data(replay_paid) or {}).get("status") == INV["PAID"],
           f"HTTP {replay_paid.status_code}")
    # Dịch vụ thu tiền coi hóa đơn đã PAID là đã hoàn tất: trả lại hóa đơn cũ, không ghi nhận thêm lần thu.
    before = invoice_of(admin, booking_id)
    second = ac.mark_paid(admin, invoice_id)
    after = invoice_of(admin, booking_id)
    r.case("Thu lần hai bằng key mới không ghi nhận thêm lần thu",
           second.status_code in (400, 409) or (second.status_code == 200
                                                 and after.get("status") == INV["PAID"]
                                                 and after.get("paidAt") == before.get("paidAt")),
           f"HTTP {second.status_code}, status={after.get('status')}, paidAt không đổi={after.get('paidAt') == before.get('paidAt')}")
    final = ac.doctor_booking(doctor, booking_id)
    r.expect_equal("Booking chuyển DONE sau khi thu", final.get("bookingStatus"), BS["DONE"])
    r.expect_equal("Booking ghi nhận đã thanh toán", final.get("paymentStatus"), 1)
    return booking_id, invoice_id


def pre_procedure(r, doctor, admin, receptionist):
    """Luồng thu trước thủ thuật rồi bác sĩ mới làm tiếp."""
    r.section("Luồng PRE_PROCEDURE: thu trước, làm thủ thuật sau")
    booking, _ = ac.in_progress_walkin(doctor, admin, receptionist, "PRE_PROCEDURE")
    booking_id = booking["bookingId"]
    pending, _ = ac.charge_invoice(doctor, booking_id, flow="PRE_PROCEDURE")
    invoice_id = pending["invoiceId"]
    r.info(f"bookingId={booking_id}, invoiceId={invoice_id}")
    r.expect_equal("Hóa đơn lưu luồng PRE_PROCEDURE", pending.get("collectionFlow"), "PRE_PROCEDURE")
    r.expect_equal("Booking chờ thu trước thủ thuật", ac.doctor_booking(doctor, booking_id).get("bookingStatus"),
                   BS["WAITING_PAYMENT"])
    r.expect_status("Lễ tân thu tiền trước thủ thuật", ac.mark_paid(receptionist, invoice_id), 200)
    after_paid = ac.doctor_booking(doctor, booking_id)
    r.expect_equal("Sau khi thu, booking quay lại IN_PROGRESS cho bác sĩ làm tiếp",
                   after_paid.get("bookingStatus"), BS["IN_PROGRESS"])
    r.case("Chưa có mốc hoàn thành khi vừa thu xong", not after_paid.get("completedAt"))
    ac.add_valid_clinical_record(doctor, booking_id)
    key = ac.new_key()
    r.expect_status("Bác sĩ hoàn thành thủ thuật",
                    ac.send(doctor, "POST", f"/doctor/bookings/{booking_id}/complete-visit",
                            headers={"Idempotency-Key": key}), 200)
    final = ac.doctor_booking(doctor, booking_id)
    r.expect_equal("Booking chuyển DONE", final.get("bookingStatus"), BS["DONE"])
    r.case("Có cả mốc hoàn thành chuyên môn và hoàn thành ca",
           bool(final.get("clinicalCompletedAt")) and bool(final.get("completedAt")))
    return booking_id, invoice_id


def cancel_pending(r, doctor, admin, receptionist):
    """Hủy hóa đơn PENDING và kiểm tra không thu được hóa đơn đã hủy."""
    r.section("Hủy hóa đơn PENDING")
    booking, _ = ac.in_progress_walkin(doctor, admin, receptionist, "HUY_HOA_DON")
    booking_id = booking["bookingId"]
    ac.add_valid_clinical_record(doctor, booking_id)
    pending, _ = ac.charge_invoice(doctor, booking_id)
    invoice_id = pending["invoiceId"]
    r.expect_status("Bác sĩ không được hủy hóa đơn ở quầy",
                    ac.send(doctor, "POST", f"/admin/cashier/invoices/{invoice_id}/cancel",
                            headers={"Idempotency-Key": ac.new_key()}), 403)
    cancelled = ac.send(receptionist, "POST", f"/admin/cashier/invoices/{invoice_id}/cancel",
                        headers={"Idempotency-Key": ac.new_key()})
    if r.expect_status("Lễ tân hủy hóa đơn PENDING", cancelled, 200):
        r.expect_equal("Hóa đơn chuyển CANCELLED", ac.data(cancelled).get("status"), INV["CANCELLED"])
    r.expect_equal("Booking quay về IN_PROGRESS để bác sĩ lập lại hóa đơn",
                   ac.doctor_booking(doctor, booking_id).get("bookingStatus"), BS["IN_PROGRESS"])
    r.expect_status("Không thu được hóa đơn đã hủy", ac.mark_paid(receptionist, invoice_id), (400, 409))
    # Dọn: hoàn tất không thu để booking không treo
    ac.send(doctor, "POST", f"/doctor/bookings/{booking_id}/complete-without-charge",
            json={"reason": "CONSULTATION_ONLY"}, headers={"Idempotency-Key": ac.new_key()})
    return booking_id, invoice_id


def body(r):
    """Chạy ba nhánh thanh toán."""
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)
    patient = ac.login(config.PATIENT_A)
    ids = [post_exam(r, doctor, admin, receptionist, patient),
           pre_procedure(r, doctor, admin, receptionist),
           cancel_pending(r, doctor, admin, receptionist)]
    booking_ids = ", ".join(repr(b) for b, _ in ids)
    invoice_ids = ", ".join(repr(i) for _, i in ids)
    r.info(f"SELECT booking_id, booking_status, payment_status, completed_at FROM booking WHERE booking_id IN ({booking_ids});")
    r.info(f"SELECT invoice_id, status, collection_flow, payment_method, paid_at FROM invoice WHERE invoice_id IN ({invoice_ids});")


if __name__ == "__main__":
    ac.run(ac.Reporter("08_THANHTOAN_OFFLINE", "08. THANH TOÁN OFFLINE"), body)
