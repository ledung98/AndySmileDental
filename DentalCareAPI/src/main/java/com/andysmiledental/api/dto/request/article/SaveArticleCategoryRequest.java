package com.andysmiledental.api.dto.request.article;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/* Dữ liệu tạo hoặc sửa danh mục bài viết (chỉ Admin) */
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class SaveArticleCategoryRequest {

    // null là danh mục gốc; danh mục cha phải là danh mục gốc (tối đa 2 cấp)
    private String parentId;

    // Dịch vụ gắn với danh mục, dùng cho nút đặt lịch cuối bài
    private Integer serviceId;

    @NotBlank(message = "Tên danh mục không được để trống")
    @Size(max = 150, message = "Tên danh mục tối đa 150 ký tự")
    private String name;

    @Size(max = 200, message = "Slug tối đa 200 ký tự")
    private String slug;

    @Size(max = 5000, message = "Mô tả tối đa 5000 ký tự")
    private String description;

    @Size(max = 100, message = "Tên icon tối đa 100 ký tự")
    private String icon;

    @Size(max = 500, message = "Link ảnh tối đa 500 ký tự")
    private String coverImageUrl;

    @Size(max = 255, message = "Mô tả ảnh tối đa 255 ký tự")
    private String coverImageAlt;

    @Size(max = 255, message = "Meta title tối đa 255 ký tự")
    private String metaTitle;

    @Size(max = 500, message = "Meta description tối đa 500 ký tự")
    private String metaDescription;

    private Boolean noindex;

    private Boolean showInMenu;

    private Integer sortOrder;

    private Boolean active;
}
