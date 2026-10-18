package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.ServiceOrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ServiceOrderItemRepository extends JpaRepository<ServiceOrderItem, String> {

    // Lấy toàn bộ item của một service order
    List<ServiceOrderItem> findByServiceOrder_ServiceOrderId(String serviceOrderId);
}
