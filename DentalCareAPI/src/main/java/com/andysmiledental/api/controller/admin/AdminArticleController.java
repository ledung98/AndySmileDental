package com.andysmiledental.api.controller.admin;

import com.andysmiledental.api.dto.request.article.PublishArticleRequest;
import com.andysmiledental.api.dto.request.article.RejectArticleRequest;
import com.andysmiledental.api.dto.request.article.SaveArticleCategoryRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.article.ArticleCategoryResponse;
import com.andysmiledental.api.dto.response.article.ArticleResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.IArticleCategoryService;
import com.andysmiledental.api.service.interfaces.shared.IArticleService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/* Duyệt, đăng, ẩn, xoá bài và quản lý danh mục bài viết, chỉ Admin */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminArticleController {

    private final IArticleService articleService;
    private final IArticleCategoryService categoryService;

    // Đăng bài ngay hoặc hẹn giờ (body có thể bỏ trống)
    @PostMapping("/articles/{articleId}/publish")
    public ResponseEntity<ApiResponse<ArticleResponse>> publish(@AuthenticationPrincipal CustomUserDetails user,
                                                                @PathVariable String articleId,
                                                                @RequestBody(required = false) PublishArticleRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã đăng bài viết",
                articleService.publish(articleId, request, user.getAccountId())));
    }

    // Trả bài chờ duyệt về Nháp kèm lý do
    @PostMapping("/articles/{articleId}/reject")
    public ResponseEntity<ApiResponse<ArticleResponse>> reject(@AuthenticationPrincipal CustomUserDetails user,
                                                               @PathVariable String articleId,
                                                               @Valid @RequestBody RejectArticleRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã trả bài về cho người soạn",
                articleService.reject(articleId, request.getNote(), user.getAccountId())));
    }

    // Ẩn bài đã đăng
    @PostMapping("/articles/{articleId}/hide")
    public ResponseEntity<ApiResponse<ArticleResponse>> hide(@AuthenticationPrincipal CustomUserDetails user,
                                                             @PathVariable String articleId) {
        return ResponseEntity.ok(ApiResponse.success("Đã ẩn bài viết",
                articleService.hide(articleId, user.getAccountId())));
    }

    // Xoá mềm bài viết
    @DeleteMapping("/articles/{articleId}")
    public ResponseEntity<ApiResponse<Void>> delete(@AuthenticationPrincipal CustomUserDetails user,
                                                    @PathVariable String articleId) {
        articleService.delete(articleId, user.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Đã xoá bài viết"));
    }

    // Cây danh mục đầy đủ, gồm cả danh mục đang tắt
    @GetMapping("/article-categories")
    public ResponseEntity<ApiResponse<List<ArticleCategoryResponse>>> getCategories() {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh mục thành công", categoryService.getTreeForAdmin()));
    }

    // Tạo danh mục
    @PostMapping("/article-categories")
    public ResponseEntity<ApiResponse<ArticleCategoryResponse>> createCategory(@AuthenticationPrincipal CustomUserDetails user,
                                                                               @Valid @RequestBody SaveArticleCategoryRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã tạo danh mục",
                categoryService.create(request, user.getAccountId())));
    }

    // Sửa danh mục
    @PutMapping("/article-categories/{categoryId}")
    public ResponseEntity<ApiResponse<ArticleCategoryResponse>> updateCategory(@AuthenticationPrincipal CustomUserDetails user,
                                                                               @PathVariable String categoryId,
                                                                               @Valid @RequestBody SaveArticleCategoryRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật danh mục",
                categoryService.update(categoryId, request, user.getAccountId())));
    }

    // Xoá mềm danh mục
    @DeleteMapping("/article-categories/{categoryId}")
    public ResponseEntity<ApiResponse<Void>> deleteCategory(@AuthenticationPrincipal CustomUserDetails user,
                                                            @PathVariable String categoryId) {
        categoryService.delete(categoryId, user.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Đã xoá danh mục"));
    }
}
