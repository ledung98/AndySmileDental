package com.andysmiledental.api.dto.request.article;

import com.andysmiledental.api.constant.ArticleType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/* Dữ liệu tạo hoặc sửa bài viết từ màn hình soạn bài. Giới hạn SEO khuyến nghị kiểm ở FE, ở đây chỉ chặn theo độ dài cột */
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class SaveArticleRequest {

    // Chỉ dùng khi tạo mới; null là POST. Sửa bài không đổi được loại
    private ArticleType articleType;

    @NotBlank(message = "Tiêu đề không được để trống")
    @Size(max = 255, message = "Tiêu đề tối đa 255 ký tự")
    private String title;

    // Bỏ trống thì sinh từ tiêu đề; nhập tay thì vẫn được chuẩn hoá về dạng không dấu
    @Size(max = 255, message = "Slug tối đa 255 ký tự")
    private String slug;

    @Size(max = 1000, message = "Tóm tắt tối đa 1000 ký tự")
    private String excerpt;

    // Chuỗi JSON của TipTap (JSON.stringify ở FE). Giới hạn 500 nghìn ký tự để tránh gửi nhầm dữ liệu quá lớn
    @NotBlank(message = "Nội dung không được để trống")
    @Size(max = 500_000, message = "Nội dung quá dài")
    private String contentJson;

    private String categoryId;

    private String authorStaffId;

    private String medicalReviewerStaffId;

    @Size(max = 500, message = "Link ảnh bìa tối đa 500 ký tự")
    private String coverImageUrl;

    @Size(max = 255, message = "Mô tả ảnh bìa tối đa 255 ký tự")
    private String coverImageAlt;

    @Size(max = 255, message = "Meta title tối đa 255 ký tự")
    private String metaTitle;

    @Size(max = 500, message = "Meta description tối đa 500 ký tự")
    private String metaDescription;

    @Size(max = 150, message = "Từ khoá chính tối đa 150 ký tự")
    private String focusKeyword;

    @Size(max = 500, message = "Link ảnh chia sẻ tối đa 500 ký tự")
    private String ogImageUrl;

    @Size(max = 500, message = "Canonical URL tối đa 500 ký tự")
    private String canonicalUrl;

    private Boolean noindex;

    // Chỉ Admin được đặt bài nổi bật; lễ tân gửi lên sẽ bị bỏ qua
    private Boolean featured;

    // Bắt buộc khi sửa: version lúc mở màn hình soạn, lệch với DB nghĩa là người khác đã lưu trước
    private Long version;
}
