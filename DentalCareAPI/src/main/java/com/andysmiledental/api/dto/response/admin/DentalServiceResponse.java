package com.andysmiledental.api.dto.response.admin;

import com.andysmiledental.api.entity.DentalService;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Builder
public class DentalServiceResponse {

    private Integer serviceId;
    private Integer departmentId;
    private String departmentName;
    private String serviceName;
    private String description;
    private String imageUrl;
    private Integer serviceType;
    private BigDecimal price;
    private Integer durationMinutes;
    private boolean active;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // Chuyển entity DentalService sang DTO response
    public static DentalServiceResponse from(DentalService service) {
        return DentalServiceResponse.builder()
                .serviceId(service.getServiceId())
                .departmentId(service.getDepartment().getDepartmentId())
                .departmentName(service.getDepartment().getDepartmentName())
                .serviceName(service.getServiceName())
                .description(service.getDescription())
                .imageUrl(service.getImageUrl())
                .serviceType(service.getServiceType())
                .price(service.getPrice())
                .durationMinutes(service.getDurationMinutes())
                .active(service.isActive())
                .createdAt(service.getCreatedAt())
                .updatedAt(service.getUpdatedAt())
                .build();
    }
}

