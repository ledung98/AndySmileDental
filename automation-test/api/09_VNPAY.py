"""09. Thanh toán VNPay: chữ ký IPN, tạo giao dịch và chặn thu trùng (ND-PAY-01).

Mục đích:
- IPN công khai luôn kiểm chữ ký: thiếu hoặc sai chữ ký trả RspCode 97, không ghi dữ liệu. Chạy được ở mọi môi trường.
- Khi bật VNPAY_TEST=1 (cần cấu hình VNPay sandbox trên Backend): thu ngân tạo được URL thanh toán
  có chữ ký; khi đang có giao dịch VNPay chờ kết quả thì không hủy được hóa đơn và không thu OFFLINE được.
- Bước bệnh nhân quét QR và VNPay gọi IPN thật phải kiểm tra tay trên staging, xem checklist trong README.

Precondition: Backend đang chạy. Phần tạo giao dịch cần khóa VNPay sandbox hợp lệ.
Dữ liệu tạo ra (chỉ khi VNPAY_TEST=1): một booking walk-in, một hóa đơn PENDING và một giao dịch VNPay PENDING.
"""

import os
import sys
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402


def ipn(params):
    """Gọi IPN như VNPay, không kèm cookie."""
    return ac.send(ac.anonymous(), "GET", "/public/payments/vnpay/ipn", params=params)


def rsp_code(response):
    """Đọc RspCode trong body IPN."""
    try:
        return response.json().get("RspCode")
    except ValueError:
        return None


def body(r):
    """Các testcase VNPay."""
    r.section("IPN công khai luôn kiểm chữ ký")
    fake = {
        "vnp_TmnCode": "FAKE0001", "vnp_TxnRef": "AUTO-FAKE-REF", "vnp_Amount": "15000000",
        "vnp_ResponseCode": "00", "vnp_TransactionStatus": "00", "vnp_TransactionNo": "123456",
    }
    response = ipn(fake)
    r.expect_status("IPN thiếu chữ ký vẫn trả HTTP 200 theo giao thức VNPay", response, 200)
    r.expect_equal("IPN thiếu chữ ký bị từ chối với RspCode 97", rsp_code(response), "97")
    response = ipn({**fake, "vnp_SecureHash": "0" * 128})
    if os.environ.get("VNPAY_TEST") == "1":
        r.expect_equal("IPN chữ ký giả bị từ chối với RspCode 97", rsp_code(response), "97")
    else:
        # Backend chưa có VNPAY_HASH_SECRET thì không tính được chữ ký để so sánh và trả 99.
        # Cả 97 và 99 đều là từ chối, điều quan trọng là IPN giả không bao giờ được xác nhận (00).
        r.case("IPN chữ ký giả không được chấp nhận (RspCode 97 hoặc 99, không phải 00)",
               rsp_code(response) in ("97", "99"), f"RspCode={rsp_code(response)}")

    if os.environ.get("VNPAY_TEST") != "1":
        r.skip("Tạo giao dịch VNPay và chặn thu trùng",
               "đặt VNPAY_TEST=1 khi Backend đã cấu hình khóa VNPay sandbox")
        r.skip("Bệnh nhân thanh toán thật và VNPay gọi IPN", "kiểm tra tay trên staging theo checklist README")
        return

    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)

    r.section("Thu ngân tạo giao dịch VNPay")
    booking, _ = ac.in_progress_walkin(doctor, admin, receptionist, "VNPAY")
    booking_id = booking["bookingId"]
    ac.add_valid_clinical_record(doctor, booking_id)
    pending, _ = ac.charge_invoice(doctor, booking_id, finish_visit=True)
    invoice_id = pending["invoiceId"]
    r.info(f"bookingId={booking_id}, invoiceId={invoice_id}")

    r.expect_status("Bác sĩ không tạo được giao dịch VNPay ở quầy",
                    ac.send(doctor, "POST", f"/admin/cashier/payments/vnpay/invoices/{invoice_id}",
                            json={"channel": "LINK", "renew": False}), 403)
    started = ac.send(receptionist, "POST", f"/admin/cashier/payments/vnpay/invoices/{invoice_id}",
                      json={"channel": "LINK", "renew": False})
    if not r.expect_status("Lễ tân tạo giao dịch VNPay", started, 200):
        return
    payment = ac.data(started)
    reference = payment.get("requestReference")
    query = parse_qs(urlparse(payment.get("paymentUrl") or "").query)
    r.info(f"requestReference={reference}")
    r.case("URL thanh toán có chữ ký vnp_SecureHash", bool(query.get("vnp_SecureHash")))
    r.expect_equal("Số tiền gửi VNPay bằng tổng hóa đơn nhân 100",
                   query.get("vnp_Amount", [None])[0], str(int(float(pending.get("finalAmount", 0)) * 100)))

    status = ac.send(receptionist, "GET", f"/admin/cashier/payments/vnpay/{reference}")
    r.expect_status("Lễ tân xem trạng thái giao dịch", status, 200)

    r.section("Chặn thu trùng khi đang có giao dịch VNPay chờ kết quả")
    r.expect_status("Không hủy được hóa đơn khi đang chờ VNPay",
                    ac.send(receptionist, "POST", f"/admin/cashier/invoices/{invoice_id}/cancel",
                            headers={"Idempotency-Key": ac.new_key()}), 409)
    r.expect_status("Không thu OFFLINE được khi đang chờ VNPay", ac.mark_paid(receptionist, invoice_id), (400, 409))

    r.info(f"SELECT payment_transaction_id, status, amount, request_reference FROM payment_transaction "
           f"WHERE invoice_id = '{invoice_id}';")


if __name__ == "__main__":
    ac.run(ac.Reporter("09_VNPAY", "09. THANH TOÁN VNPAY"), body)
