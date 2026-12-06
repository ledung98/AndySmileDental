package com.andysmiledental.api.dto.response.article;

import com.andysmiledental.api.constant.ArticleStatus;
import com.andysmiledental.api.constant.ArticleType;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Article;
import com.andysmiledental.api.entity.ArticleCategory;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;

/*
 * Bài viết trả cho FE. Dùng chung cho danh sách (summary) và chi tiết (detail):
 * các trường null không xuất ra JSON. Bản công khai không kèm thông tin nội bộ (người tạo, ghi chú duyệt, version).
 */
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ArticleResponse {

    private String articleId;
    private ArticleType articleType;
    private String title;
    private String slug;
    private String excerpt;
    private String coverImageUrl;
    private String coverImageAlt;
    private Short readingMinutes;
    private Boolean featured;
    private LocalDateTime publishedAt;
    private LocalDateTime updatedAt;
    private CategoryRef category;
    private StaffBriefResponse author;

    // Chỉ có ở bản chi tiết
    private String contentJson;
    private StaffBriefResponse medicalReviewer;
    private String metaTitle;
    private String metaDescription;
    private String focusKeyword;
    private String ogImageUrl;
    private String canonicalUrl;
    private Boolean noindex;
    private List<ArticleResponse> related;

    // Chỉ có ở bản nội bộ
    private ArticleStatus status;
    private String reviewNote;
    private Long viewCount;
    private Long version;
    private String createdByAccountId;
    private String createdByName;
    private LocalDateTime createdAt;

    /* Danh mục rút gọn kèm dịch vụ để FE dựng nút đặt lịch chọn sẵn dịch vụ */
    @Getter
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class CategoryRef {
        private String categoryId;
        private String name;
        private String slug;
        private Integer serviceId;
    }

    // Bản tóm tắt công khai cho thẻ bài trong danh sách
    public static ArticleResponse publicSummary(Article a) {
        return ArticleResponse.builder()
                .articleId(a.getArticleId())
                .articleType(a.getArticleType())
                .title(a.getTitle())
                .slug(a.getSlug())
                .excerpt(a.getExcerpt())
                .coverImageUrl(a.getCoverImageUrl())
                .coverImageAlt(a.getCoverImageAlt())
                .readingMinutes(a.getReadingMinutes())
                .featured(a.isFeatured())
                .publishedAt(a.getPublishedAt())
                .updatedAt(a.getUpdatedAt())
                .category(toCategoryRef(a.getCategory()))
                .author(StaffBriefResponse.from(a.getAuthor()))
                .build();
    }

    // Bản chi tiết công khai: thêm nội dung và các trường SEO, không kèm dữ liệu nội bộ
    public static ArticleResponse publicDetail(Article a) {
        ArticleResponse r = publicSummary(a);
        r.setContentJson(a.getContentJson());
        r.setMedicalReviewer(StaffBriefResponse.from(a.getMedicalReviewer()));
        r.setMetaTitle(a.getMetaTitle());
        r.setMetaDescription(a.getMetaDescription());
        r.setOgImageUrl(a.getOgImageUrl());
        r.setCanonicalUrl(a.getCanonicalUrl());
        r.setNoindex(a.isNoindex());
        return r;
    }

    // Bản tóm tắt nội bộ cho bảng danh sách ở màn hình Admin và lễ tân
    public static ArticleResponse staffSummary(Article a) {
        ArticleResponse r = publicSummary(a);
        r.setStatus(a.getStatus());
        r.setViewCount(a.getViewCount());
        r.setReviewNote(a.getReviewNote());
        r.setCreatedAt(a.getCreatedAt());
        Account createdBy = a.getCreatedBy();
        if (createdBy != null) {
            r.setCreatedByAccountId(createdBy.getAccountId());
            r.setCreatedByName(createdBy.getStaff() != null ? createdBy.getStaff().getFullName() : createdBy.getEmail());
        }
        return r;
    }

    // Bản chi tiết nội bộ cho màn hình soạn bài và xem trước
    public static ArticleResponse staffDetail(Article a) {
        ArticleResponse r = staffSummary(a);
        r.setContentJson(a.getContentJson());
        r.setMedicalReviewer(StaffBriefResponse.from(a.getMedicalReviewer()));
        r.setMetaTitle(a.getMetaTitle());
        r.setMetaDescription(a.getMetaDescription());
        r.setFocusKeyword(a.getFocusKeyword());
        r.setOgImageUrl(a.getOgImageUrl());
        r.setCanonicalUrl(a.getCanonicalUrl());
        r.setNoindex(a.isNoindex());
        r.setVersion(a.getVersion());
        return r;
    }

    // Danh mục rút gọn; null giữ nguyên null (trang PAGE không có danh mục)
    private static CategoryRef toCategoryRef(ArticleCategory c) {
        if (c == null) return null;
        return new CategoryRef(c.getCategoryId(), c.getName(), c.getSlug(),
                c.getService() != null ? c.getService().getServiceId() : null);
    }
}
