package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.request.article.SaveArticleCategoryRequest;
import com.andysmiledental.api.dto.response.article.ArticleCategoryResponse;

import java.util.List;

public interface IArticleCategoryService {

    // Cây danh mục đầy đủ (cả danh mục đang tắt) cho màn hình quản lý của Admin
    List<ArticleCategoryResponse> getTreeForAdmin();

    // Cây danh mục đang bật cho trang công khai, bộ lọc và menu header
    List<ArticleCategoryResponse> getPublicTree();

    // Một danh mục đang bật theo slug, kèm danh mục con đang bật
    ArticleCategoryResponse getPublicBySlug(String slug);

    // Tạo danh mục mới
    ArticleCategoryResponse create(SaveArticleCategoryRequest request, String accountId);

    // Sửa danh mục
    ArticleCategoryResponse update(String categoryId, SaveArticleCategoryRequest request, String accountId);

    // Xoá mềm danh mục khi không còn bài và danh mục con
    void delete(String categoryId, String accountId);
}
