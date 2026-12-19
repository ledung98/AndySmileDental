"""09. Thanh toán VNPay: kiểm chữ ký IPN công khai (ND-PAY-01 kiểm tay).

Mục đích: IPN công khai phải từ chối giao dịch không có chữ ký hoặc chữ ký giả, không bao giờ trả 00.
Chạy được ở mọi môi trường, không cần khóa VNPay sandbox và không ghi dữ liệu.

Các bước tạo giao dịch VNPay ở quầy, chặn thu trùng khi đang chờ VNPay và thanh toán thật
đã chuyển sang kiểm thử thủ công (doc/03_Kiem_thu/testing/MANUAL_TEST_CASES.md, mục VNPAY),
vì cần đăng nhập cổng VNPay sandbox online.

Precondition: Backend đang chạy.
Dữ liệu tạo ra: không có.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402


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
    """Các testcase IPN VNPay."""
    r.section("IPN công khai luôn kiểm chữ ký")
    fake = {
        "vnp_TmnCode": "FAKE0001", "vnp_TxnRef": "AUTO-FAKE-REF", "vnp_Amount": "15000000",
        "vnp_ResponseCode": "00", "vnp_TransactionStatus": "00", "vnp_TransactionNo": "123456",
    }
    response = ipn(fake)
    r.expect_status("IPN thiếu chữ ký vẫn trả HTTP 200 theo giao thức VNPay", response, 200)
    r.expect_equal("IPN thiếu chữ ký bị từ chối với RspCode 97", rsp_code(response), "97")

    response = ipn({**fake, "vnp_SecureHash": "0" * 128})
    # Backend chưa có VNPAY_HASH_SECRET thì trả 99 thay vì 97. Cả hai đều là từ chối.
    r.case("IPN chữ ký giả không được chấp nhận (RspCode 97 hoặc 99, không phải 00)",
           rsp_code(response) in ("97", "99"), f"RspCode={rsp_code(response)}")


if __name__ == "__main__":
    ac.run(ac.Reporter("09_VNPAY", "09. THANH TOÁN VNPAY"), body)
