package com.andysmiledental.api.dto.response.article;

import com.andysmiledental.api.entity.ArticleCategory;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

/* Danh mục bài viết; children chứa danh mục con khi trả dạng cây */
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ArticleCategoryResponse {

    private String categoryId;
    private String parentId;
    private String name;
    private String slug;
    private String description;
    private String icon;
    private String coverImageUrl;
    private String coverImageAlt;
    private String metaTitle;
    private String metaDescription;
    private Boolean noindex;
    private Boolean showInMenu;
    private Integer sortOrder;
    private Boolean active;
    private Integer serviceId;
    private String serviceName;

    @Builder.Default
    private List<ArticleCategoryResponse> children = new ArrayList<>();

    // Chuyển entity sang response, chưa gắn danh mục con
    public static ArticleCategoryResponse from(ArticleCategory c) {
        return ArticleCategoryResponse.builder()
                .categoryId(c.getCategoryId())
                .parentId(c.getParent() != null ? c.getParent().getCategoryId() : null)
                .name(c.getName())
                .slug(c.getSlug())
                .description(c.getDescription())
                .icon(c.getIcon())
                .coverImageUrl(c.getCoverImageUrl())
                .coverImageAlt(c.getCoverImageAlt())
                .metaTitle(c.getMetaTitle())
                .metaDescription(c.getMetaDescription())
                .noindex(c.isNoindex())
                .showInMenu(c.isShowInMenu())
                .sortOrder(c.getSortOrder())
                .active(c.isActive())
                .serviceId(c.getService() != null ? c.getService().getServiceId() : null)
                .serviceName(c.getService() != null ? c.getService().getServiceName() : null)
                .build();
    }
}
