package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CreateDepartmentRequest {

    @NotBlank(message = "Tên khoa không được để trống")
    @Size(max = 150, message = "Tên khoa tối đa 150 ký tự")
    private String departmentName;

    @Size(max = 5000, message = "Mô tả quá dài")
    private String description;

    @Size(max = 500, message = "URL ảnh tối đa 500 ký tự")
    private String imageUrl;
}
