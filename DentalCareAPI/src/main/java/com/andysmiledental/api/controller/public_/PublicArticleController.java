package com.andysmiledental.api.controller.public_;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.article.ArticleCategoryResponse;
import com.andysmiledental.api.dto.response.article.ArticleResponse;
import com.andysmiledental.api.service.interfaces.shared.IArticleCategoryService;
import com.andysmiledental.api.service.interfaces.shared.IArticleService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/*
 * API công khai của module bài viết, không cần đăng nhập (đã permitAll /api/public/** trong SecurityConfig).
 * Chỉ đọc dữ liệu; riêng đếm lượt xem là ghi thống kê, không đổi dữ liệu nghiệp vụ.
 */
@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicArticleController {

    private final IArticleService articleService;
    private final IArticleCategoryService categoryService;

    // Danh sách bài đã đăng, lọc theo slug danh mục nếu có, phân trang
    @GetMapping("/articles")
    public ResponseEntity<ApiResponse<PageResponse<ArticleResponse>>> getArticles(
            @RequestParam(required = false) String category,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách bài viết thành công",
                articleService.getPublicPosts(category, page, size)));
    }

    // Chi tiết một bài viết đã đăng kèm bài liên quan
    @GetMapping("/articles/{slug}")
    public ResponseEntity<ApiResponse<ArticleResponse>> getArticle(@PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.success("Lấy bài viết thành công", articleService.getPublicPost(slug)));
    }

    // Ghi một lượt xem; FE gọi sau khi trang bài đã hiển thị
    @PostMapping("/articles/{slug}/view")
    public ResponseEntity<ApiResponse<Void>> recordView(@PathVariable String slug) {
        articleService.recordView(slug);
        return ResponseEntity.ok(ApiResponse.success("Đã ghi lượt xem"));
    }

    // Trang tĩnh đã đăng như Giới thiệu, chính sách
    @GetMapping("/pages/{slug}")
    public ResponseEntity<ApiResponse<ArticleResponse>> getPage(@PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.success("Lấy trang thành công", articleService.getPublicPage(slug)));
    }

    // Cây danh mục đang bật cho menu header và bộ lọc
    @GetMapping("/article-categories")
    public ResponseEntity<ApiResponse<List<ArticleCategoryResponse>>> getCategories() {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh mục thành công", categoryService.getPublicTree()));
    }

    // Một danh mục đang bật theo slug cho trang /chuyen-muc/{slug}
    @GetMapping("/article-categories/{slug}")
    public ResponseEntity<ApiResponse<ArticleCategoryResponse>> getCategory(@PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh mục thành công", categoryService.getPublicBySlug(slug)));
    }
}
