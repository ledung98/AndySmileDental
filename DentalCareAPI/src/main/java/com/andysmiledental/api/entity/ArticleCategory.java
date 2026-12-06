package com.andysmiledental.api.entity;

import com.andysmiledental.api.constant.ClinicTime;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.UUID;

/* Danh mục bài viết, tối đa 2 cấp. Thiết kế: doc/ke-hoach/article-module.md mục 4 */
@Entity
@Table(name = "article_category")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class ArticleCategory {

    @Id
    @Column(name = "category_id", length = 36)
    private String categoryId;

    // parent_id trong DB; null là danh mục gốc
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private ArticleCategory parent;

    // service_id trong DB; gắn dịch vụ để nút đặt lịch cuối bài chọn sẵn dịch vụ
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "service_id")
    private DentalService service;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "slug", nullable = false, length = 200)
    private String slug;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "icon", length = 100)
    private String icon;

    @Column(name = "cover_image_url", length = 500)
    private String coverImageUrl;

    @Column(name = "cover_image_alt", length = 255)
    private String coverImageAlt;

    @Column(name = "meta_title", length = 255)
    private String metaTitle;

    @Column(name = "meta_description", length = 500)
    private String metaDescription;

    @Column(name = "noindex", nullable = false)
    private boolean noindex;

    @Column(name = "show_in_menu", nullable = false)
    private boolean showInMenu;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "is_active", nullable = false)
    private boolean active;

    @Column(name = "is_deleted", nullable = false)
    private boolean deleted;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_account_id", nullable = false)
    private Account createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by_account_id")
    private Account updatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    // Cấp UUID và mốc thời gian giờ Việt Nam khi tạo danh mục mới
    @PrePersist
    public void prePersist() {
        if (categoryId == null) categoryId = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = ClinicTime.now();
        if (updatedAt == null) updatedAt = createdAt;
    }

    // Cập nhật mốc sửa mỗi lần lưu thay đổi
    @PreUpdate
    public void preUpdate() {
        updatedAt = ClinicTime.now();
    }
}
