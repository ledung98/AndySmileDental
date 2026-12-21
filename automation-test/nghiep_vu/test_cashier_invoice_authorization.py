"""Kiểm tra quyền thu ngân, OFFLINE idempotent và hủy Invoice PENDING."""

import sys
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare
from test_booking_completion_branches import (
    BASE_API,
    TIMEOUT,
    ScenarioError,
    add_valid_clinical_record,
    create_in_progress_booking,
    require,
)


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


def create_pending_invoice(doctor, booking_id, label, finish_visit=False):
    """Tạo Invoice có item và chốt sang PENDING bằng command của bác sĩ.

    finish_visit=True: gọi thêm complete-visit để booking sang WAITING_PAYMENT, khi đó quầy mới thu được.
    Nhánh hủy Invoice không cần bước này vì hủy PENDING được phép khi booking còn IN_PROGRESS.
    """
    add_valid_clinical_record(doctor, booking_id)
    invoice = require(doctor.post(
        f"{BASE_API}/doctor/invoices/booking/{booking_id}/draft", timeout=TIMEOUT),
        f"Tạo Invoice DRAFT {label}")
    invoice = require(doctor.post(
        f"{BASE_API}/doctor/invoices/{invoice['invoiceId']}/items",
        json={"description": f"Khoản thu {label}", "unitPrice": 175000, "quantity": 1},
        timeout=TIMEOUT), f"Thêm item {label}")
    confirm_key = str(uuid4())
    invoice = require(doctor.post(
        f"{BASE_API}/doctor/bookings/{booking_id}/confirm-invoice",
        json={"collectionFlow": "POST_EXAM"}, headers={"Idempotency-Key": confirm_key}, timeout=TIMEOUT),
        f"Confirm Invoice {label}")
    if finish_visit:
        require(doctor.post(f"{BASE_API}/doctor/bookings/{booking_id}/complete-visit",
            headers={"Idempotency-Key": str(uuid4())}, timeout=TIMEOUT), f"Hoàn thành chuyên môn {label}")
    return invoice, confirm_key


def main():
    """Xác minh role, mark paid OFFLINE replay và cancel replay."""
    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionist = prepare.login("0868688888", "Receptionist@123", "lễ tân")

    paid_booking, _, _ = create_in_progress_booking(
        doctor, admin, receptionist, "CASHIER_PAID")
    paid_booking_id = paid_booking["bookingId"]
    paid_invoice, paid_confirm_key = create_pending_invoice(
        doctor, paid_booking_id, "CASHIER_PAID", finish_visit=True)
    paid_invoice_id = paid_invoice["invoiceId"]
    mark_url = f"{BASE_API}/admin/cashier/invoices/{paid_invoice_id}/mark-paid"

    forbidden = doctor.patch(mark_url, params={"paymentMethod": 0},
        headers={"Idempotency-Key": str(uuid4())}, timeout=TIMEOUT)
    if forbidden.status_code != 403:
        raise ScenarioError(f"Doctor mark paid phải bị 403, thực tế HTTP {forbidden.status_code}")

    paid_key = str(uuid4())
    first_paid = require(receptionist.patch(mark_url, params={"paymentMethod": 0},
        headers={"Idempotency-Key": paid_key}, timeout=TIMEOUT), "Receptionist mark paid")
    replay_paid = require(receptionist.patch(mark_url, params={"paymentMethod": 0},
        headers={"Idempotency-Key": paid_key}, timeout=TIMEOUT), "Mark paid replay")
    if first_paid["status"] != 2 or first_paid["paymentMethod"] != 0:
        raise ScenarioError("Invoice chưa chuyển PAID bằng OFFLINE")
    if replay_paid["invoiceId"] != paid_invoice_id:
        raise ScenarioError("Mark paid replay trả sai Invoice")

    cancel_booking, _, _ = create_in_progress_booking(
        doctor, admin, receptionist, "CASHIER_CANCEL")
    cancel_booking_id = cancel_booking["bookingId"]
    cancel_invoice, cancel_confirm_key = create_pending_invoice(
        doctor, cancel_booking_id, "CASHIER_CANCEL")
    cancel_invoice_id = cancel_invoice["invoiceId"]
    cancel_url = f"{BASE_API}/admin/cashier/invoices/{cancel_invoice_id}/cancel"
    cancel_key = str(uuid4())
    first_cancel = require(receptionist.post(cancel_url,
        headers={"Idempotency-Key": cancel_key}, timeout=TIMEOUT), "Hủy Invoice")
    replay_cancel = require(receptionist.post(cancel_url,
        headers={"Idempotency-Key": cancel_key}, timeout=TIMEOUT), "Hủy Invoice replay")
    cancel_booking_final = require(doctor.get(
        f"{BASE_API}/doctor/bookings/{cancel_booking_id}", timeout=TIMEOUT),
        "Đọc Booking sau cancel")
    if first_cancel["status"] != 3 or replay_cancel["status"] != 3:
        raise ScenarioError("Invoice chưa chuyển CANCELLED")
    if cancel_booking_final["bookingStatus"] != 3:
        raise ScenarioError("Booking sau cancel chưa quay về IN_PROGRESS")

    print(f"[INFO] paid bookingId: {paid_booking_id}")
    print(f"[INFO] paid invoiceId: {paid_invoice_id}")
    print(f"[INFO] Confirm paid Idempotency-Key: {paid_confirm_key}")
    print(f"[INFO] Mark paid Idempotency-Key: {paid_key}")
    print(f"[INFO] cancelled bookingId: {cancel_booking_id}")
    print(f"[INFO] cancelled invoiceId: {cancel_invoice_id}")
    print(f"[INFO] Confirm cancelled Idempotency-Key: {cancel_confirm_key}")
    print(f"[INFO] Cancel Invoice Idempotency-Key: {cancel_key}")
    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT invoice_id, booking_id, status, payment_method, paid_by_account_id, paid_at FROM invoice WHERE invoice_id IN ('{paid_invoice_id}', '{cancel_invoice_id}');")
    print(f"SELECT booking_id, booking_status, payment_status, completed_at FROM booking WHERE booking_id IN ('{paid_booking_id}', '{cancel_booking_id}');")
    print("\n[PASS] CASHIER AUTHORIZATION, OFFLINE VÀ CANCEL INVOICE ĐÚNG CONTRACT")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
