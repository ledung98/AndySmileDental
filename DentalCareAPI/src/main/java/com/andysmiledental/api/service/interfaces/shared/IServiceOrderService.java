package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.request.doctor.AddServiceOrderItemRequest;
import com.andysmiledental.api.dto.request.doctor.CreateServiceOrderRequest;
import com.andysmiledental.api.dto.response.doctor.ServiceOrderResponse;
import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface IServiceOrderService {

    // Bác sĩ tạo phiếu chỉ định DRAFT cho booking đang IN_PROGRESS
    // Nếu đã có DRAFT thì trả về phiếu hiện tại, không tạo mới
    ServiceOrderResponse createDraft(CreateServiceOrderRequest request, String doctorStaffId);

    // Bác sĩ thêm một dịch vụ vào phiếu chỉ định DRAFT
    ServiceOrderResponse addItem(String serviceOrderId, AddServiceOrderItemRequest request, String doctorStaffId);

    // Bác sĩ xóa một dịch vụ khỏi phiếu chỉ định DRAFT
    ServiceOrderResponse removeItem(String serviceOrderId, String itemId, String doctorStaffId);

    // Bác sĩ gửi phiếu chỉ định sang quầy: DRAFT → SENT
    // Booking_status KHÔNG đổi, vẫn giữ IN_PROGRESS — thu ngân mới là người đổi
    ServiceOrderResponse sendToCounter(String serviceOrderId, String doctorStaffId,
                                       InvoiceCollectionFlow collectionFlow);

    // Bác sĩ hủy phiếu chỉ định (DRAFT → CANCELLED hoặc SENT → CANCELLED nếu thu ngân chưa tạo Invoice)
    ServiceOrderResponse cancelOrder(String serviceOrderId, String doctorStaffId);

    // Bác sĩ xem phiếu chỉ định hiện tại của một booking
    ServiceOrderResponse getByBookingId(String bookingId, String doctorStaffId);

    // Thu ngân xem danh sách phiếu chỉ định đang SENT (chờ tạo hóa đơn)
    // Lọc tùy chọn theo tên bệnh nhân hoặc booking_code
    Page<ServiceOrderResponse> getSentOrders(String keyword, Pageable pageable);
}
