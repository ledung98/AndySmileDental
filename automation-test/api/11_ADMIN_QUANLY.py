"""11. Admin quản lý dịch vụ, nhân viên và phòng khám.

Mục đích: chỉ Admin được tạo, sửa, bật tắt, xóa dịch vụ và phòng (bác sĩ chỉ được xem);
ràng buộc dữ liệu nhập; dịch vụ tắt không hiển thị cho bệnh nhân; không tạo trùng số điện thoại nhân viên.

Precondition: Backend đang chạy, có ít nhất một khoa đang hoạt động.
Dữ liệu tạo ra: một dịch vụ, một phòng (cả hai bị xóa ở cuối), một nhân viên lễ tân thử (bị tắt ở cuối).
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402


def body(r):
    """Các testcase quản trị danh mục."""
    admin = ac.login(config.ADMIN)
    doctor = ac.login(config.DOCTOR_A)
    receptionist = ac.login(config.RECEPTIONIST)
    patient = ac.login(config.PATIENT_A)
    department_id = ac.doctor_profile(doctor).get("departmentId")
    tag = ac.suffix()

    r.section("Dịch vụ nha khoa")
    service = {
        "departmentId": department_id, "serviceName": f"AUTO Dịch vụ {tag}", "description": "Kiểm thử",
        "serviceType": 0, "price": 200000, "durationMinutes": 30,
    }
    r.expect_status("Bác sĩ xem danh sách dịch vụ", ac.send(doctor, "GET", "/admin/services", params={"size": 5}), 200)
    r.expect_status("Bác sĩ không được tạo dịch vụ", ac.send(doctor, "POST", "/admin/services", json=service), 403)
    r.expect_status("Lễ tân không được tạo dịch vụ", ac.send(receptionist, "POST", "/admin/services", json=service), 403)
    r.expect_status("Thiếu tên dịch vụ bị chặn",
                    ac.send(admin, "POST", "/admin/services", json={**service, "serviceName": ""}), 400)
    r.expect_status("Thời gian 0 phút bị chặn",
                    ac.send(admin, "POST", "/admin/services", json={**service, "durationMinutes": 0}), 400)
    r.expect_status("Loại dịch vụ ngoài 0..3 bị chặn",
                    ac.send(admin, "POST", "/admin/services", json={**service, "serviceType": 9}), 400)
    created = ac.send(admin, "POST", "/admin/services", json=service)
    service_id = (ac.data(created) or {}).get("serviceId")
    if r.expect_status("Admin tạo dịch vụ hợp lệ", created, (200, 201)) and service_id:
        r.info(f"serviceId={service_id}")
        updated = ac.send(admin, "PUT", f"/admin/services/{service_id}", json={**service, "price": 250000})
        r.expect_status("Admin sửa giá dịch vụ", updated, 200)
        r.case("Giá mới được lưu", float((ac.data(updated) or {}).get("price") or 0) == 250000.0)
        r.expect_status("Bác sĩ không được bật tắt dịch vụ",
                        ac.send(doctor, "PATCH", f"/admin/services/{service_id}/toggle-active"), 403)
        toggled = ac.send(admin, "PATCH", f"/admin/services/{service_id}/toggle-active")
        r.expect_status("Admin tắt dịch vụ", toggled, 200)
        visible = ac.require(ac.send(patient, "GET", "/patient/booking/services"), "Bệnh nhân xem dịch vụ") or []
        r.case("Dịch vụ đã tắt không hiển thị cho bệnh nhân",
               all(item.get("serviceId") != service_id for item in visible))
        r.expect_status("Bác sĩ không được xóa dịch vụ", ac.send(doctor, "DELETE", f"/admin/services/{service_id}"), 403)
        r.expect_status("Admin xóa dịch vụ", ac.send(admin, "DELETE", f"/admin/services/{service_id}"), 200)

    r.section("Phòng khám")
    room = {"departmentId": department_id, "roomName": f"AUTO P{tag}", "description": "Kiểm thử"}
    r.expect_status("Bác sĩ không được tạo phòng", ac.send(doctor, "POST", "/admin/rooms", json=room), 403)
    r.expect_status("Thiếu tên phòng bị chặn", ac.send(admin, "POST", "/admin/rooms", json={**room, "roomName": ""}), 400)
    created_room = ac.send(admin, "POST", "/admin/rooms", json=room)
    room_data = ac.data(created_room) or {}
    room_id = room_data.get("roomId") or room_data.get("id")
    if r.expect_status("Admin tạo phòng", created_room, (200, 201)) and room_id:
        r.expect_status("Admin tắt phòng", ac.send(admin, "PATCH", f"/admin/rooms/{room_id}/toggle-active"), 200)
        r.expect_status("Admin xóa phòng", ac.send(admin, "DELETE", f"/admin/rooms/{room_id}"), 200)

    r.section("Nhân viên")
    phone = ac.random_phone()
    staff = {"staffType": 2, "fullName": f"AUTO Lễ tân {tag}", "phoneNumber": phone,
             "email": f"auto.{phone}@example.com"}
    r.expect_status("Số điện thoại nhân viên sai định dạng bị chặn",
                    ac.send(admin, "POST", "/admin/staffs", json={**staff, "phoneNumber": "123"}), 400)
    r.expect_status("Loại nhân viên không hợp lệ bị chặn",
                    ac.send(admin, "POST", "/admin/staffs", json={**staff, "staffType": 7}), 400)
    created_staff = ac.send(admin, "POST", "/admin/staffs", json=staff)
    staff_id = (ac.data(created_staff) or {}).get("staffId")
    if r.expect_status("Admin tạo lễ tân mới", created_staff, (200, 201)):
        r.expect_status("Trùng số điện thoại nhân viên bị chặn",
                        ac.send(admin, "POST", "/admin/staffs",
                                json={**staff, "email": f"auto2.{phone}@example.com"}), 409)
        new_login = ac.send(ac.anonymous(), "POST", "/auth/login",
                            json={"identifier": phone, "password": config.DEFAULT_STAFF_PASSWORD[2]})
        r.expect_status("Nhân viên mới đăng nhập bằng mật khẩu mặc định", new_login, 200)
        r.expect_status("Admin khóa tài khoản nhân viên", ac.send(admin, "PATCH", f"/admin/staffs/{staff_id}/toggle-lock"), 200)
        blocked = ac.send(ac.anonymous(), "POST", "/auth/login",
                          json={"identifier": phone, "password": config.DEFAULT_STAFF_PASSWORD[2]})
        r.expect_status("Nhân viên bị khóa không đăng nhập được", blocked, 400)
        r.expect_status("Admin tắt hoạt động nhân viên", ac.send(admin, "PATCH", f"/admin/staffs/{staff_id}/toggle-active"), 200)
    r.expect_status("Lễ tân không được tạo nhân viên", ac.send(receptionist, "POST", "/admin/staffs", json=staff), 403)


if __name__ == "__main__":
    ac.run(ac.Reporter("11_ADMIN_QUANLY", "11. ADMIN QUẢN LÝ DANH MỤC"), body)
