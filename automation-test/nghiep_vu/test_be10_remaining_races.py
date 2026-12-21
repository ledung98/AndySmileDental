"""BE-10: kiểm tra cấp số khác booking, cancel/accept, confirm và mark-paid đồng thời."""

import argparse
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from threading import Barrier
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare
import test_booking_completion_branches as completion
import test_transfer_doctor_concurrency as transfer
import test_walk_in_idempotency_concurrency as walk_in


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
TIMEOUT = 20


class ScenarioError(RuntimeError):
    """Báo sai lệch trạng thái hoặc dữ liệu sau các yêu cầu cạnh tranh."""


def require(response, label, status=200):
    """Kiểm tra ApiResponse trả mã và dữ liệu mong đợi."""
    if response.status_code != status:
        raise ScenarioError(
            f"{label}: HTTP {response.status_code}, {prepare.response_message(response)}"
        )
    return response.json().get("data") or {}


def concurrent(label, actions):
    """Phát hai request bằng session riêng gần như cùng thời điểm."""
    barrier = Barrier(2)

    def worker(index):
        barrier.wait(timeout=TIMEOUT)
        return actions[index]()

    with ThreadPoolExecutor(max_workers=2, thread_name_prefix=label) as executor:
        futures = [executor.submit(worker, index) for index in range(2)]
        responses = [future.result(timeout=TIMEOUT + 5) for future in futures]
    for index, response in enumerate(responses, 1):
        print(f"[INFO] {label} {index}: HTTP {response.status_code}, {prepare.response_message(response)}")
    return responses


def waiting_entries(receptionist, booking_ids):
    """Đọc các QueueEntry đang chờ của những booking vừa tạo."""
    queue = require(
        receptionist.get(
            f"{BASE_API}/receptionist/queue",
            params={"date": date.today().isoformat()}, timeout=TIMEOUT,
        ),
        "Đọc Queue",
    )
    return [entry for entry in queue.get("entries", []) if entry.get("bookingId") in booking_ids]


def test_distinct_queue_numbers(doctor, admin, receptionists):
    """Hai walk-in khác nhau cùng bác sĩ và slot phải được cấp hai số khác nhau."""
    schedule = prepare.approve_slot(admin, prepare.create_free_slot(doctor)["doctorScheduleId"])
    patients = [walk_in.create_patient(receptionists[index]) for index in range(2)]
    keys = [str(uuid4()) for _ in range(2)]
    responses = concurrent("hai booking cùng slot", [
        lambda index=index: walk_in.create_walk_in(
            receptionists[index], patients[index]["patientProfileId"],
            schedule["doctorScheduleId"], keys[index]
        ) for index in range(2)
    ])
    bookings = [require(response, "Tạo walk-in đồng thời", 201) for response in responses]
    booking_ids = {booking["bookingId"] for booking in bookings}
    if len(booking_ids) != 2:
        raise ScenarioError("Hai bệnh nhân khác nhau không có hai booking riêng")
    entries = waiting_entries(receptionists[0], booking_ids)
    numbers = {entry.get("queueNumber") for entry in entries}
    if len(entries) != 2 or len(numbers) != 2 or None in numbers:
        raise ScenarioError("Hai booking cùng bác sĩ/ngày không được cấp hai số Queue duy nhất")
    print(f"[PASS] Hai booking {sorted(booking_ids)} có Queue numbers {sorted(numbers)}")
    print(f"[INFO] Schedule ID: {schedule['doctorScheduleId']}; Idempotency-Keys: {keys}")
    print(
        "SELECT booking_id, doctor_staff_id, queue_number, status FROM queue_entry "
        f"WHERE booking_id IN ('{bookings[0]['bookingId']}', '{bookings[1]['bookingId']}');"
    )


def test_cancel_vs_accept(doctor, admin, receptionists):
    """Cancel và doctor accept cùng booking chỉ được một thao tác thắng."""
    schedule = prepare.approve_slot(admin, prepare.create_free_slot(doctor)["doctorScheduleId"])
    patient = walk_in.create_patient(receptionists[0])
    create_key, cancel_key, accept_key = (str(uuid4()) for _ in range(3))
    booking = require(walk_in.create_walk_in(
        receptionists[0], patient["patientProfileId"], schedule["doctorScheduleId"], create_key
    ), "Tạo booking để đua cancel/accept", 201)
    booking_id = booking["bookingId"]
    responses = concurrent("cancel/accept", [
        lambda: receptionists[0].post(
            f"{BASE_API}/receptionist/bookings/{booking_id}/cancel-after-check-in",
            json={"reason": "BE10_CANCEL_ACCEPT_RACE"},
            headers={"Idempotency-Key": cancel_key}, timeout=TIMEOUT,
        ),
        lambda: doctor.post(
            f"{BASE_API}/doctor/bookings/{booking_id}/accept",
            headers={"Idempotency-Key": accept_key}, timeout=TIMEOUT,
        ),
    ])
    statuses = [response.status_code for response in responses]
    if statuses.count(200) != 1 or any(status not in (200, 400, 409) for status in statuses):
        raise ScenarioError(f"Cancel/accept phải có đúng một lệnh thành công: {statuses}")
    detail = require(doctor.get(f"{BASE_API}/doctor/bookings/{booking_id}", timeout=TIMEOUT),
                     "Đọc booking sau cancel/accept")
    expected = 5 if statuses[0] == 200 else 3
    if detail.get("bookingStatus") != expected or waiting_entries(receptionists[0], {booking_id}):
        raise ScenarioError("Booking hoặc Queue còn trạng thái không nhất quán sau cancel/accept")
    print(f"[PASS] Cancel/accept chỉ một lệnh thắng, bookingStatus={expected}")
    print(f"[INFO] Booking ID: {booking_id}; Idempotency-Keys: {create_key}, {cancel_key}, {accept_key}")
    print(f"SELECT booking_id, booking_status FROM booking WHERE booking_id = '{booking_id}';")
    print(f"SELECT queue_entry_id, status FROM queue_entry WHERE booking_id = '{booking_id}';")


def test_transfer_vs_accept(old_doctor, new_doctor, admin, receptionists):
    """Chuyển bác sĩ và tiếp nhận cùng booking chỉ có thể thắng một nhánh."""
    patient = walk_in.create_patient(receptionists[0])
    old_slot = transfer.create_free_slot(old_doctor, "bác sĩ cũ")
    new_slot = transfer.create_free_slot(new_doctor, "bác sĩ mới")
    old_schedule = prepare.approve_slot(admin, old_slot["doctorScheduleId"])
    new_schedule = prepare.approve_slot(admin, new_slot["doctorScheduleId"])
    walk_key = str(uuid4())
    booking = require(walk_in.create_walk_in(
        receptionists[0], patient["patientProfileId"],
        old_schedule["doctorScheduleId"], walk_key
    ), "Tạo walk-in để đua transfer/accept", 201)
    booking_id = booking["bookingId"]
    transfer_key, accept_key = (str(uuid4()) for _ in range(2))
    responses = concurrent("transfer/accept", [
        lambda: receptionists[0].post(
            f"{BASE_API}/receptionist/bookings/{booking_id}/transfer-doctor",
            json={"targetScheduleId": new_schedule["doctorScheduleId"],
                  "patientConsent": True, "reason": "BE10_TRANSFER_ACCEPT_RACE"},
            headers={"Idempotency-Key": transfer_key}, timeout=TIMEOUT,
        ),
        lambda: old_doctor.post(
            f"{BASE_API}/doctor/bookings/{booking_id}/accept",
            headers={"Idempotency-Key": accept_key}, timeout=TIMEOUT,
        ),
    ])
    statuses = [response.status_code for response in responses]
    if statuses.count(200) != 1 or any(status not in (200, 400, 403, 409) for status in statuses):
        raise ScenarioError(f"Transfer/accept phải có đúng một lệnh thành công: {statuses}")
    detail = require(receptionists[0].get(
        f"{BASE_API}/receptionist/patient-management/bookings/{booking_id}", timeout=TIMEOUT,
    ), "Đọc Booking sau transfer/accept")
    entries = waiting_entries(receptionists[0], {booking_id})
    if statuses[0] == 200:
        if (detail.get("bookingStatus") != 2
                or detail.get("doctorName") != new_schedule["doctorFullName"]
                or len(entries) != 1):
            raise ScenarioError("Transfer thắng nhưng Booking hoặc Queue chưa thuộc bác sĩ mới")
    elif (detail.get("bookingStatus") != 3
          or detail.get("doctorName") != old_schedule["doctorFullName"]
          or entries):
        raise ScenarioError("Accept thắng nhưng Booking hoặc Queue chưa ở trạng thái khám")
    print(f"[PASS] Transfer/accept chỉ một lệnh thắng, bookingStatus={detail['bookingStatus']}")
    print(f"[INFO] Booking ID: {booking_id}; schedule cũ={old_schedule['doctorScheduleId']}; schedule mới={new_schedule['doctorScheduleId']}")
    print(f"[INFO] Idempotency-Keys: walk-in={walk_key}, transfer={transfer_key}, accept={accept_key}")
    print(f"SELECT booking_id, booking_status, doctor_schedule_id FROM booking WHERE booking_id = '{booking_id}';")
    print(f"SELECT queue_entry_id, status, doctor_staff_id FROM queue_entry WHERE booking_id = '{booking_id}';")


def test_confirm_and_mark_paid(doctor, admin, receptionists, distinct_keys=False):
    """Hai confirm và hai mark-paid đồng thời phải giữ một Invoice và một lần PAID."""
    booking, walk_key, accept_key = completion.create_in_progress_booking(
        doctor, admin, receptionists[0], "BE10_INVOICE_RACE"
    )
    booking_id = booking["bookingId"]
    completion.add_valid_clinical_record(doctor, booking_id)
    invoice = require(doctor.post(
        f"{BASE_API}/doctor/invoices/booking/{booking_id}/draft", timeout=TIMEOUT,
    ), "Tạo Invoice DRAFT")
    invoice_id = invoice["invoiceId"]
    print(f"[INFO] Invoice race bookingId={booking_id}, invoiceId={invoice_id}")
    require(doctor.post(
        f"{BASE_API}/doctor/invoices/{invoice_id}/items",
        json={"description": "BE-10 kiểm tra Invoice đồng thời", "unitPrice": 180000, "quantity": 1},
        timeout=TIMEOUT,
    ), "Thêm Invoice item")
    doctors = [doctor, prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ worker 2")]
    confirm_keys = [str(uuid4()) for _ in range(2 if distinct_keys else 1)]
    if not distinct_keys:
        confirm_keys.append(confirm_keys[0])
    confirmed = concurrent("confirm Invoice", [
        lambda index=index: doctors[index].post(
            f"{BASE_API}/doctor/bookings/{booking_id}/confirm-invoice",
            json={"collectionFlow": "POST_EXAM"}, headers={"Idempotency-Key": confirm_keys[index]}, timeout=TIMEOUT,
        ) for index in range(2)
    ])
    confirm_statuses = sorted(response.status_code for response in confirmed)
    expected_statuses = [200, 409] if distinct_keys else [200, 200]
    if confirm_statuses != expected_statuses:
        raise ScenarioError(f"Confirm đồng thời trả {confirm_statuses}, mong đợi {expected_statuses}")
    if any((response.json().get("data") or {}).get("invoiceId") != invoice_id
           for response in confirmed if response.status_code == 200):
        raise ScenarioError("Hai confirm trả hai Invoice khác nhau")
    if distinct_keys and not any("STATE_CONFLICT" in prepare.response_message(response)
                                 for response in confirmed if response.status_code == 409):
        raise ScenarioError("Confirm thua phải trả STATE_CONFLICT")
    # Luồng POST_EXAM hiện tại: confirm-invoice chỉ chốt Invoice PENDING, booking vẫn IN_PROGRESS.
    # Bác sĩ phải gọi complete-visit (hoàn thành chuyên môn) thì booking mới sang WAITING_PAYMENT(7).
    require(doctor.post(f"{BASE_API}/doctor/bookings/{booking_id}/complete-visit",
                        headers={"Idempotency-Key": str(uuid4())}, timeout=TIMEOUT),
            "Hoàn thành chuyên môn")
    detail = require(doctor.get(f"{BASE_API}/doctor/bookings/{booking_id}", timeout=TIMEOUT),
                     "Đọc Booking sau confirm")
    if detail.get("bookingStatus") != 7:
        raise ScenarioError("Booking chưa chuyển WAITING_PAYMENT sau confirm và complete-visit")

    paid_keys = [str(uuid4()) for _ in range(2 if distinct_keys else 1)]
    if not distinct_keys:
        paid_keys.append(paid_keys[0])
    paid = concurrent("mark paid", [
        lambda index=index: receptionists[index].patch(
            f"{BASE_API}/admin/cashier/invoices/{invoice_id}/mark-paid",
            params={"paymentMethod": 0}, headers={"Idempotency-Key": paid_keys[index]}, timeout=TIMEOUT,
        ) for index in range(2)
    ])
    if any(response.status_code != 200 for response in paid):
        raise ScenarioError("Hai mark-paid cùng key không replay an toàn")
    if any((response.json().get("data") or {}).get("status") != 2 for response in paid):
        raise ScenarioError("Hai mark-paid không cùng trả Invoice PAID")
    paid_at = [(response.json().get("data") or {}).get("paidAt") for response in paid]
    print(f"[INFO] paidAt hai response: {paid_at}")
    if (any(value is None for value in paid_at)
            or abs((datetime.fromisoformat(paid_at[0])
                    - datetime.fromisoformat(paid_at[1])).total_seconds()) > 0.001):
        raise ScenarioError("Hai mark-paid trả thời điểm paidAt khác nhau quá 1 ms")
    detail = require(doctor.get(f"{BASE_API}/doctor/bookings/{booking_id}", timeout=TIMEOUT),
                     "Đọc Booking sau mark-paid")
    if detail.get("bookingStatus") != 4 or detail.get("paymentStatus") != 1:
        raise ScenarioError("Booking chưa DONE và PAID sau mark-paid")
    print(f"[PASS] Invoice {invoice_id} PAID một lần, Booking {booking_id} DONE")
    print(f"[INFO] Idempotency-Keys: walk-in={walk_key}, accept={accept_key}, confirm={confirm_keys}, paid={paid_keys}")
    print(f"SELECT invoice_id, booking_id, status, paid_at FROM invoice WHERE invoice_id = '{invoice_id}';")
    print(f"SELECT booking_id, booking_status, payment_status FROM booking WHERE booking_id = '{booking_id}';")
    all_keys = confirm_keys + paid_keys
    print("SELECT command_type, status, resource_id FROM idempotency_record WHERE idempotency_key IN ("
          + ", ".join(f"'{key}'" for key in all_keys) + ");")


def test_no_charge_other(doctor, admin, receptionist):
    """OTHER thiếu ghi chú bị từ chối, bổ sung ghi chú và retry hoàn tất đúng một lần."""
    booking, walk_key, accept_key = completion.create_in_progress_booking(
        doctor, admin, receptionist, "BE10_NO_CHARGE_OTHER"
    )
    booking_id = booking["bookingId"]
    completion.add_valid_clinical_record(doctor, booking_id)
    key = str(uuid4())
    url = f"{BASE_API}/doctor/bookings/{booking_id}/complete-without-charge"
    missing = doctor.post(url, json={"reason": "OTHER"},
                          headers={"Idempotency-Key": key}, timeout=TIMEOUT)
    if missing.status_code != 400:
        raise ScenarioError(f"OTHER thiếu ghi chú phải bị 400, thực tế {missing.status_code}")
    payload = {"reason": "OTHER", "note": "Không phát sinh khoản thu cho ca thử BE-10"}
    first = require(doctor.post(url, json=payload,
                                headers={"Idempotency-Key": key}, timeout=TIMEOUT),
                    "OTHER có ghi chú")
    replay = require(doctor.post(url, json=payload,
                                 headers={"Idempotency-Key": key}, timeout=TIMEOUT),
                     "Replay OTHER")
    detail = require(doctor.get(f"{BASE_API}/doctor/bookings/{booking_id}", timeout=TIMEOUT),
                     "Đọc Booking OTHER")
    if not first.get("done") or replay.get("bookingId") != booking_id or detail.get("bookingStatus") != 4:
        raise ScenarioError("OTHER chưa hoàn tất hoặc replay trả sai Booking")
    print(f"[PASS] OTHER cần ghi chú, Booking {booking_id} DONE và replay an toàn")
    print(f"[INFO] Idempotency-Keys: walk-in={walk_key}, accept={accept_key}, complete={key}")
    print(f"SELECT booking_id, booking_status, no_charge_reason, no_charge_note FROM booking WHERE booking_id = '{booking_id}';")


def main():
    """Chuẩn bị dữ liệu riêng và chạy các kịch bản cạnh tranh còn thiếu."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--transfer-only", action="store_true",
                        help="Chỉ chạy transfer đối đầu với accept")
    parser.add_argument("--other-only", action="store_true",
                        help="Chỉ chạy NoChargeReason OTHER và retry")
    parser.add_argument("--different-keys-only", action="store_true",
                        help="Chỉ chạy confirm và mark-paid đồng thời với key khác nhau")
    args = parser.parse_args()
    if sum((args.transfer_only, args.other_only, args.different_keys_only)) > 1:
        parser.error("Chỉ được chọn một kịch bản riêng")
    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ")
    new_doctor = prepare.login(transfer.TARGET_DOCTOR_PHONE,
                               transfer.TARGET_DOCTOR_PASSWORD, "bác sĩ đích")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionists = [
        prepare.login("0868688888", "Receptionist@123", "lễ tân worker 1"),
        prepare.login("0868688888", "Receptionist@123", "lễ tân worker 2"),
    ]
    if args.other_only:
        test_no_charge_other(doctor, admin, receptionists[0])
    elif args.different_keys_only:
        test_confirm_and_mark_paid(doctor, admin, receptionists, distinct_keys=True)
    elif args.transfer_only:
        test_transfer_vs_accept(doctor, new_doctor, admin, receptionists)
    else:
        test_distinct_queue_numbers(doctor, admin, receptionists)
        test_cancel_vs_accept(doctor, admin, receptionists)
        test_transfer_vs_accept(doctor, new_doctor, admin, receptionists)
        test_confirm_and_mark_paid(doctor, admin, receptionists)
    print("\n[PASS] CÁC KỊCH BẢN CẠNH TRANH BE-10 ĐÃ ĐẠT")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, completion.ScenarioError, walk_in.ScenarioError,
            prepare.ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
