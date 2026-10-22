package com.andysmiledental.api.dto.request.doctor;

import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class XRayUploadRequest {

    /* Ghi chú ngắn của bác sĩ khi upload ảnh, không bắt buộc */
    private String caption;
}
