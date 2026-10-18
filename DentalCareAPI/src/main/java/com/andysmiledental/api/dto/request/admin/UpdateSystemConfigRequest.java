package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class UpdateSystemConfigRequest {

    @NotBlank(message = "Giá trị config không được để trống")
    @Size(max = 500, message = "Giá trị config không được vượt quá 500 ký tự")
    private String configValue;

    @Size(max = 500, message = "Mô tả không được vượt quá 500 ký tự")
    private String description;
}

