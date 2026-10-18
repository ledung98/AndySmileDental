package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.InvoiceItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface InvoiceItemRepository extends JpaRepository<InvoiceItem, String> {

    // Lấy tất cả item của một invoice, dùng để hiển thị chi tiết hóa đơn
    List<InvoiceItem> findByInvoice_InvoiceId(String invoiceId);
}
