package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter @Setter
@Builder
public class XRayImageResponse {

    private Long id;

    /* URL đầy đủ để hiển thị ảnh trên FE, dạng /files/xray/{path} */
    private String imageUrl;

    private String caption;

    private LocalDateTime uploadedAt;
}
