"""Kiểm thử SSE của TASK-007A/007B bằng dữ liệu mới qua Backend IntelliJ.

Precondition: Backend chạy trực tiếp tại localhost:8080, tài khoản seed và phòng
hoạt động. Script tạo lịch, bệnh nhân walk-in, Booking và Invoice thật qua API.
Không chạy SQL hoặc xóa dữ liệu. Frontend, reconnect và logout cần kiểm tra trên
trình duyệt sau kịch bản HTTP này.
"""

import argparse
import json
import sys
import threading
import time
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare
from test_booking_completion_branches import add_valid_clinical_record, create_patient, require


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = prepare.BASE_API
TIMEOUT = 20


class ScenarioError(RuntimeError):
    """Báo sai lệch giữa sự kiện quan sát được và contract của 007A/007B."""


class StreamProbe:
    """Giữ một stream theo role và ghi sự kiện cùng thời điểm nhận tại máy test."""

    def __init__(self, login_session, label):
        self.label = label
        self.session = requests.Session()
        self.session.cookies.update(login_session.cookies)
        self.response = self.session.get(
            f"{BASE_API}/events/stream", headers={"Accept": "text/event-stream"},
            stream=True, timeout=(5, 60),
        )
        if self.response.status_code != 200:
            raise ScenarioError(f"Stream {label}: HTTP {self.response.status_code}, "
                                f"{prepare.response_message(self.response)}")
        if not self.response.headers.get("Content-Type", "").startswith("text/event-stream"):
            raise ScenarioError(f"Stream {label} không có Content-Type text/event-stream")
        self.lock = threading.Lock()
        self.events = []
        self.pings = []
        self.failures = []
        self.error = None
        self.reader = threading.Thread(target=self._read, daemon=True)
        self.reader.start()

    def _read(self):
        """Đọc từng dòng SSE; comment ping không được tính là sự kiện nghiệp vụ."""
        try:
            for line in self.response.iter_lines(chunk_size=1, decode_unicode=True):
                if not line:
                    continue
                now = time.monotonic()
                if line.startswith(":") and "ping" in line:
                    with self.lock:
                        self.pings.append(now)
                elif line.startswith("data:"):
                    try:
                        payload = json.loads(line[5:].strip())
                    except ValueError as exc:
                        raise ScenarioError(f"Stream {self.label} trả JSON lỗi: {line[:200]}") from exc
                    with self.lock:
                        self.events.append((now, payload))
                    print(f"[SSE] {self.label} t={now:.3f} "
                          f"type={payload.get('type')} bookingId={payload.get('bookingId')} "
                          f"newStatus={payload.get('newStatus')}", flush=True)
        except Exception as exc:
            self.error = exc

    def wait_ping_count(self, count, seconds):
        """Đợi ping đầu và heartbeat mà không suy ping thành Booking event."""
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            with self.lock:
                if len(self.pings) >= count:
                    return list(self.pings)
            if self.error:
                raise ScenarioError(f"Stream {self.label} đã lỗi: {self.error}")
            time.sleep(0.02)
        raise ScenarioError(f"Stream {self.label} chỉ nhận {len(self.pings)} ping, cần {count}")

    def matching(self, event_type, booking_id, since):
        """Lấy các event của đúng Booking sau mốc command, bỏ qua event khác."""
        with self.lock:
            return [(at, payload) for at, payload in self.events
                    if at >= since and payload.get("type") == event_type
                    and payload.get("bookingId") == booking_id]

    def expect_event(self, event_type, booking_id, status, since, command_end):
        """Yêu cầu một event đúng payload trong hai giây sau response command."""
        deadline = command_end + 2.0
        while time.monotonic() < deadline:
            matches = self.matching(event_type, booking_id, since)
            if matches:
                break
            if self.error:
                raise ScenarioError(f"Stream {self.label} đã lỗi: {self.error}")
            time.sleep(0.02)
        matches = self.matching(event_type, booking_id, since)
        if len(matches) != 1:
            raise ScenarioError(f"{self.label} nhận {len(matches)} {event_type} cho {booking_id}, cần đúng 1")
        at, payload = matches[0]
        if at > deadline:
            raise ScenarioError(f"{self.label} nhận {event_type} sau quá 2 giây")
        if set(payload) != {"type", "bookingId", "newStatus"} or payload.get("newStatus") != status:
            raise ScenarioError(f"{self.label} nhận payload sai: {payload}")
        delay = max(0.0, at - command_end)
        print(f"[PASS] {self.label}: {event_type} {booking_id} {status}, trễ {delay:.3f}s sau HTTP response")

    def expect_no_event(self, event_type, booking_id, since, seconds=0.8, soft=False):
        """Đảm bảo retry hoặc nhánh bị từ chối không phát lại cùng event."""
        time.sleep(seconds)
        matches = self.matching(event_type, booking_id, since)
        if matches:
            message = f"{self.label} nhận thêm {len(matches)} {event_type} cho {booking_id}, " \
                      f"mốc={since:.3f}, nhận={[round(at, 3) for at, _ in matches]}"
            if soft:
                self.failures.append(message)
                print(f"[FAIL] {message}")
                return
            raise ScenarioError(message)
        print(f"[PASS] {self.label}: không phát thêm {event_type} cho {booking_id}")

    def expect_no_additional(self, event_type, booking_id, since, baseline, soft=False):
        """So số lượng trước và sau retry để tránh sai số khi event tới sát mốc thời gian."""
        time.sleep(0.8)
        matches = self.matching(event_type, booking_id, since)
        if len(matches) > baseline:
            message = (f"{self.label} nhận thêm {len(matches) - baseline} {event_type} "
                       f"cho {booking_id} sau retry")
            if soft:
                self.failures.append(message)
                print(f"[FAIL] {message}")
                return
            raise ScenarioError(message)
        print(f"[PASS] {self.label}: retry không phát thêm {event_type} cho {booking_id}")

    def close(self):
        """Đóng socket và session của stream sau kịch bản."""
        self.response.close()
        self.session.close()
        self.reader.join(timeout=1)


def command(session, method, url, label, expected_status=200, **kwargs):
    """Gửi command, in HTTP status và trả mốc bắt đầu, kết thúc cùng dữ liệu."""
    started = time.monotonic()
    response = session.request(method, url, timeout=TIMEOUT, **kwargs)
    ended = time.monotonic()
    data = require(response, label, statuses=(expected_status,))
    print(f"[OK] {label}: HTTP {response.status_code}")
    return started, ended, data


def new_walk_in(doctor, admin, receptionist, label):
    """Tạo bệnh nhân riêng, slot được duyệt và walk-in CHECKED_IN."""
    patient = create_patient(receptionist, f"SSE_{label}")
    schedule = prepare.approve_slot(admin, prepare.create_free_slot(doctor)["doctorScheduleId"])
    key = str(uuid4())
    _, _, booking = command(receptionist, "POST", f"{BASE_API}/receptionist/bookings",
                            f"Tạo walk-in {label}", 201,
                            json={"patientProfileId": patient["patientProfileId"],
                                  "doctorScheduleId": schedule["doctorScheduleId"],
                                  "note": f"SSE_007_{label}"},
                            headers={"Idempotency-Key": key})
    if booking.get("bookingStatus") != 2:
        raise ScenarioError(f"Walk-in {label} chưa CHECKED_IN")
    print(f"[INFO] {label}: Booking={booking['bookingId']}, code={booking.get('bookingCode')}, "
          f"Schedule={schedule['doctorScheduleId']}, Walk-in Key={key}")
    return booking


def accept(doctor, receptionist_probe, admin_probe, booking_id):
    """Tiếp nhận rồi kiểm tra hai role chỉ nhận một PATIENT_CALLED."""
    key = str(uuid4())
    started, ended, data = command(doctor, "POST", f"{BASE_API}/doctor/bookings/{booking_id}/accept",
                                   "Bác sĩ tiếp nhận", headers={"Idempotency-Key": key})
    if data.get("bookingStatus") != 3:
        raise ScenarioError("Booking chưa IN_PROGRESS sau tiếp nhận")
    receptionist_probe.expect_event("PATIENT_CALLED", booking_id, "IN_PROGRESS", started, ended)
    admin_probe.expect_event("PATIENT_CALLED", booking_id, "IN_PROGRESS", started, ended)
    baseline_receptionist = len(receptionist_probe.matching("PATIENT_CALLED", booking_id, started))
    baseline_admin = len(admin_probe.matching("PATIENT_CALLED", booking_id, started))
    command(doctor, "POST", f"{BASE_API}/doctor/bookings/{booking_id}/accept",
                             "Retry tiếp nhận", headers={"Idempotency-Key": key})
    receptionist_probe.expect_no_additional("PATIENT_CALLED", booking_id, started,
                                            baseline_receptionist, soft=True)
    admin_probe.expect_no_additional("PATIENT_CALLED", booking_id, started, baseline_admin, soft=True)
    print(f"[INFO] Accept Idempotency-Key: {key}")


def payment_flow(flow, doctor, admin, receptionist, doctor_probe, receptionist_probe, admin_probe):
    """Kiểm tra thanh toán của hai luồng chỉ báo bác sĩ sau commit."""
    booking = new_walk_in(doctor, admin, receptionist, flow)
    booking_id = booking["bookingId"]
    accept(doctor, receptionist_probe, admin_probe, booking_id)
    if flow == "POST_EXAM":
        add_valid_clinical_record(doctor, booking_id)
    _, _, invoice = command(doctor, "POST", f"{BASE_API}/doctor/invoices/booking/{booking_id}/draft",
                            f"Tạo Invoice {flow}")
    invoice_id = invoice["invoiceId"]
    command(doctor, "POST", f"{BASE_API}/doctor/invoices/{invoice_id}/items",
            f"Thêm khoản thu {flow}", json={"description": f"SSE test {flow}",
                                          "unitPrice": 150000, "quantity": 1})
    confirm_key = str(uuid4())
    command(doctor, "POST", f"{BASE_API}/doctor/bookings/{booking_id}/confirm-invoice",
            f"Chốt Invoice {flow}", json={"collectionFlow": flow},
            headers={"Idempotency-Key": confirm_key})
    if flow == "POST_EXAM":
        rejected_key = str(uuid4())
        rejected_at = time.monotonic()
        rejected = receptionist.patch(
            f"{BASE_API}/admin/cashier/invoices/{invoice_id}/mark-paid",
            params={"paymentMethod": 0}, headers={"Idempotency-Key": rejected_key}, timeout=TIMEOUT)
        if rejected.status_code != 409:
            raise ScenarioError(f"Thu POST_EXAM trước khi hoàn thành chuyên môn trả HTTP "
                                f"{rejected.status_code}, cần 409")
        doctor_probe.expect_no_event("PAYMENT_COMPLETED", booking_id, rejected_at)
        print(f"[INFO] Rejected Paid Key: {rejected_key}")
        complete_key = str(uuid4())
        command(doctor, "POST", f"{BASE_API}/doctor/bookings/{booking_id}/complete-visit",
                "Hoàn thành chuyên môn", headers={"Idempotency-Key": complete_key})
        print(f"[INFO] Complete-visit Idempotency-Key: {complete_key}")

    paid_key = str(uuid4())
    paid_url = f"{BASE_API}/admin/cashier/invoices/{invoice_id}/mark-paid"
    started, ended, paid = command(receptionist, "PATCH", paid_url, f"Thu OFFLINE {flow}",
                                   params={"paymentMethod": 0}, headers={"Idempotency-Key": paid_key})
    expected = "DONE" if flow == "POST_EXAM" else "IN_PROGRESS"
    doctor_probe.expect_event("PAYMENT_COMPLETED", booking_id, expected, started, ended)
    receptionist_probe.expect_no_event("PAYMENT_COMPLETED", booking_id, started, 0.1)
    admin_probe.expect_no_event("PAYMENT_COMPLETED", booking_id, started, 0.1)
    baseline_doctor = len(doctor_probe.matching("PAYMENT_COMPLETED", booking_id, started))
    command(receptionist, "PATCH", paid_url, f"Retry thu {flow}",
                             params={"paymentMethod": 0}, headers={"Idempotency-Key": paid_key})
    doctor_probe.expect_no_additional("PAYMENT_COMPLETED", booking_id, started, baseline_doctor, soft=True)

    _, _, actual_booking = command(doctor, "GET", f"{BASE_API}/doctor/bookings/{booking_id}",
                                   f"Đọc lại Booking {flow}")
    _, _, actual_invoice = command(doctor, "GET", f"{BASE_API}/doctor/invoices/booking/{booking_id}",
                                   f"Đọc lại Invoice {flow}")
    expected_status = 4 if flow == "POST_EXAM" else 3
    if actual_booking.get("bookingStatus") != expected_status or actual_invoice.get("status") != 2:
        raise ScenarioError(f"API sau thu {flow} không khớp event: "
                            f"Booking={actual_booking.get('bookingStatus')}, Invoice={actual_invoice.get('status')}")
    if paid.get("status") != 2:
        raise ScenarioError(f"Response thu {flow} không trả Invoice PAID")
    print(f"[INFO] {flow}: Booking={booking_id}, Invoice={invoice_id}, "
          f"Confirm Key={confirm_key}, Paid Key={paid_key}")
    print(f"SELECT booking_id, booking_status, payment_status FROM public.booking "
          f"WHERE booking_id = '{booking_id}';")
    print(f"SELECT invoice_id, status, collection_flow FROM public.invoice "
          f"WHERE invoice_id = '{invoice_id}';")


def check_in_and_cancel(doctor, admin, receptionist, doctor_probe, receptionist_probe, admin_probe):
    """Dùng patient seed chưa có booking active để thử check-in và hủy sau check-in."""
    schedule = prepare.approve_slot(admin, prepare.create_free_slot(doctor)["doctorScheduleId"])
    booking = None
    for phone in reversed(prepare.PATIENT_PHONES):
        patient = prepare.login(phone, prepare.PATIENT_PASSWORD, "bệnh nhân seed")
        profile = prepare.get_or_create_default_profile(patient, phone)
        try:
            booking = prepare.create_booking(patient, phone, profile, schedule)
            break
        except prepare.ScenarioError as exc:
            if "booking active" not in str(exc).lower():
                raise
            print(f"[INFO] Bỏ qua patient seed {phone} đang có booking active")
        finally:
            patient.close()
    if booking is None:
        raise ScenarioError("Hai patient seed đều có booking active, chưa thể kiểm tra check-in")
    booking_id = booking["bookingId"]
    check_key = str(uuid4())
    started, ended, checked = command(receptionist, "POST",
                                      f"{BASE_API}/receptionist/bookings/{booking_id}/check-in",
                                      "Lễ tân check-in", headers={"Idempotency-Key": check_key})
    if checked.get("bookingStatus") != 2:
        raise ScenarioError("Booking chưa CHECKED_IN")
    doctor_probe.expect_event("BOOKING_CHECKED_IN", booking_id, "CHECKED_IN", started, ended)
    baseline_doctor = len(doctor_probe.matching("BOOKING_CHECKED_IN", booking_id, started))
    command(receptionist, "POST",
                             f"{BASE_API}/receptionist/bookings/{booking_id}/check-in",
                             "Retry check-in", headers={"Idempotency-Key": check_key})
    doctor_probe.expect_no_additional("BOOKING_CHECKED_IN", booking_id, started, baseline_doctor, soft=True)

    cancel_key = str(uuid4())
    reason = "SSE_007B_TEST"
    started, ended, cancelled = command(receptionist, "POST",
                                       f"{BASE_API}/receptionist/bookings/{booking_id}/cancel-after-check-in",
                                       "Hủy sau check-in", json={"reason": reason},
                                       headers={"Idempotency-Key": cancel_key})
    if cancelled.get("bookingStatus") != 5:
        raise ScenarioError("Booking chưa CANCELLED")
    for probe in (doctor_probe, receptionist_probe, admin_probe):
        probe.expect_event("BOOKING_CANCELLED", booking_id, "CANCELLED", started, ended)
    baselines = [len(probe.matching("BOOKING_CANCELLED", booking_id, started))
                 for probe in (doctor_probe, receptionist_probe, admin_probe)]
    command(receptionist, "POST",
                             f"{BASE_API}/receptionist/bookings/{booking_id}/cancel-after-check-in",
                             "Retry hủy", json={"reason": reason},
                             headers={"Idempotency-Key": cancel_key})
    for probe, baseline in zip((doctor_probe, receptionist_probe, admin_probe), baselines):
        probe.expect_no_additional("BOOKING_CANCELLED", booking_id, started, baseline, soft=True)
    print(f"[INFO] Check-in/cancel Booking={booking_id}, Schedule={schedule['doctorScheduleId']}, "
          f"Check-in Key={check_key}, Cancel Key={cancel_key}")
    print(f"SELECT booking_id, booking_status FROM public.booking WHERE booking_id = '{booking_id}';")


def main():
    """Mở stream trước command, đo thông báo, retry và nguồn sự thật từ API."""
    parser = argparse.ArgumentParser(description="Kiểm thử SSE TASK-007A/007B")
    parser.add_argument("--heartbeat-only", action="store_true",
                        help="Chỉ kiểm tra stream và hai heartbeat định kỳ, không tạo dữ liệu")
    args = parser.parse_args()
    anonymous = requests.get(f"{BASE_API}/events/stream", stream=True, timeout=TIMEOUT)
    try:
        if anonymous.status_code != 401:
            raise ScenarioError(f"Stream không JWT trả HTTP {anonymous.status_code}, cần 401")
        print("[PASS] Stream không JWT: HTTP 401")
    finally:
        anonymous.close()

    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionist = prepare.login("0868688888", "Receptionist@123", "lễ tân")
    probes = []
    try:
        doctor_probe = StreamProbe(doctor, "bác sĩ")
        probes.append(doctor_probe)
        receptionist_probe = StreamProbe(receptionist, "lễ tân")
        probes.append(receptionist_probe)
        admin_probe = StreamProbe(admin, "Admin")
        probes.append(admin_probe)
        for probe in probes:
            probe.wait_ping_count(1, 3)
            print(f"[PASS] {probe.label}: stream mở và nhận ping đầu")

        if not args.heartbeat_only:
            payment_flow("PRE_PROCEDURE", doctor, admin, receptionist,
                         doctor_probe, receptionist_probe, admin_probe)
            payment_flow("POST_EXAM", doctor, admin, receptionist,
                         doctor_probe, receptionist_probe, admin_probe)
            check_in_and_cancel(doctor, admin, receptionist,
                                doctor_probe, receptionist_probe, admin_probe)

        for probe in probes:
            pings = probe.wait_ping_count(3, 45)
            periodic_gap = pings[2] - pings[1]
            if not 18 <= periodic_gap <= 30:
                raise ScenarioError(f"{probe.label} có heartbeat cách {periodic_gap:.1f}s, "
                                    "cần khoảng 20s và không gửi trùng")
            print(f"[PASS] {probe.label}: hai heartbeat định kỳ cách {periodic_gap:.1f}s")
        if args.heartbeat_only:
            print("[PASS] Stream xác thực, ping đầu và heartbeat 20 giây; không tạo dữ liệu test")
            return 0
        failures = [issue for probe in probes for issue in probe.failures]
        if failures:
            raise ScenarioError(f"Phát hiện {len(failures)} sự kiện trùng sau retry: " + "; ".join(failures))
        print("[PASS] HTTP SSE 007A/007B: payload, role, retry, heartbeat và API sau thu")
        print("[INFO] Cần kiểm tra thêm UI, reconnect, logout, rollback và SCHEDULE_ONLY trên trình duyệt/kịch bản riêng")
        return 0
    finally:
        for probe in probes:
            probe.close()
        doctor.close()
        admin.close()
        receptionist.close()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, prepare.ScenarioError, requests.RequestException, KeyError, TypeError) as exc:
        print(f"[FAIL] {exc}")
        sys.exit(1)
