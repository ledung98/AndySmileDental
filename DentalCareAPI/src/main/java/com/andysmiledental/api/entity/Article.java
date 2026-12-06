package com.andysmiledental.api.entity;

import com.andysmiledental.api.constant.ArticleStatus;
import com.andysmiledental.api.constant.ArticleType;
import com.andysmiledental.api.constant.ClinicTime;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.UUID;

/* Bài viết (POST) và trang tĩnh (PAGE). Thiết kế: doc/ke-hoach/article-module.md mục 4 */
@Entity
@Table(name = "article")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Article {

    @Id
    @Column(name = "article_id", length = 36)
    private String articleId;

    @Enumerated(EnumType.ORDINAL)
    @Column(name = "article_type", nullable = false, columnDefinition = "SMALLINT")
    private ArticleType articleType;

    // category_id trong DB; PAGE để null
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private ArticleCategory category;

    // Người đứng tên bài, có thể là bác sĩ
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "author_staff_id")
    private Staff author;

    // Bác sĩ thẩm định nội dung y khoa
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medical_reviewer_staff_id")
    private Staff medicalReviewer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_account_id", nullable = false)
    private Account createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by_account_id")
    private Account updatedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "published_by_account_id")
    private Account publishedBy;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "slug", nullable = false, length = 255)
    private String slug;

    @Column(name = "excerpt", length = 1000)
    private String excerpt;

    // Nội dung TipTap lưu jsonb; giữ dạng chuỗi JSON, Hibernate chuyển qua Jackson khi đọc ghi
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "content_json", nullable = false, columnDefinition = "jsonb")
    private String contentJson;

    // Bản chữ thuần sinh từ contentJson khi lưu, dùng tìm kiếm và tính thời gian đọc
    @Column(name = "content_text", columnDefinition = "TEXT")
    private String contentText;

    @Column(name = "reading_minutes", columnDefinition = "SMALLINT")
    private Short readingMinutes;

    @Column(name = "cover_image_url", length = 500)
    private String coverImageUrl;

    @Column(name = "cover_image_alt", length = 255)
    private String coverImageAlt;

    @Column(name = "meta_title", length = 255)
    private String metaTitle;

    @Column(name = "meta_description", length = 500)
    private String metaDescription;

    @Column(name = "focus_keyword", length = 150)
    private String focusKeyword;

    @Column(name = "og_image_url", length = 500)
    private String ogImageUrl;

    @Column(name = "canonical_url", length = 500)
    private String canonicalUrl;

    @Column(name = "noindex", nullable = false)
    private boolean noindex;

    @Enumerated(EnumType.ORDINAL)
    @Column(name = "status", nullable = false, columnDefinition = "SMALLINT")
    private ArticleStatus status;

    @Column(name = "review_note", columnDefinition = "TEXT")
    private String reviewNote;

    @Column(name = "published_at")
    private LocalDateTime publishedAt;

    @Column(name = "is_featured", nullable = false)
    private boolean featured;

    // Chỉ tăng bằng câu UPDATE riêng trong repository, không tăng qua entity để không đụng version
    @Column(name = "view_count", nullable = false, updatable = false)
    private long viewCount;

    // Cột dự phòng jsonb cho dữ liệu phụ phát sinh sau (FAQ, schema.org...)
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "extra", nullable = false, columnDefinition = "jsonb")
    private String extra;

    // Khoá lạc quan: hai người sửa cùng lúc thì người lưu sau bị báo xung đột
    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "is_deleted", nullable = false)
    private boolean deleted;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    // Cấp UUID, giá trị mặc định cho cột jsonb và mốc thời gian giờ Việt Nam khi tạo bài
    @PrePersist
    public void prePersist() {
        if (articleId == null) articleId = UUID.randomUUID().toString();
        if (contentJson == null) contentJson = "{}";
        if (extra == null) extra = "{}";
        if (createdAt == null) createdAt = ClinicTime.now();
        if (updatedAt == null) updatedAt = createdAt;
    }

    // Cập nhật mốc sửa mỗi lần lưu thay đổi
    @PreUpdate
    public void preUpdate() {
        updatedAt = ClinicTime.now();
    }
}
