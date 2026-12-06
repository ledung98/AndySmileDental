package com.andysmiledental.api.controller.shared;

import com.andysmiledental.api.constant.ArticleStatus;
import com.andysmiledental.api.constant.ArticleType;
import com.andysmiledental.api.dto.request.article.SaveArticleRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.article.ArticleCategoryResponse;
import com.andysmiledental.api.dto.response.article.ArticleResponse;
import com.andysmiledental.api.dto.response.article.StaffBriefResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.IArticleCategoryService;
import com.andysmiledental.api.service.interfaces.shared.IArticleService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/* Soạn bài dùng chung cho Admin và lễ tân. Lễ tân chỉ thao tác trên bài mình tạo (kiểm ở service) */
@RestController
@RequestMapping("/api/staff/articles")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
public class StaffArticleController {

    private final IArticleService articleService;
    private final IArticleCategoryService categoryService;

    // Danh sách bài có lọc loại, trạng thái, danh mục và tìm theo tiêu đề
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<ArticleResponse>>> search(
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) ArticleType type,
            @RequestParam(required = false) ArticleStatus status,
            @RequestParam(required = false) String categoryId,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách bài viết thành công",
                articleService.searchForStaff(user.getAccountId(), isAdmin(user), type, status, categoryId, keyword, page, size)));
    }

    // Chi tiết bài cho màn hình soạn và xem trước
    @GetMapping("/{articleId}")
    public ResponseEntity<ApiResponse<ArticleResponse>> getOne(@AuthenticationPrincipal CustomUserDetails user,
                                                               @PathVariable String articleId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy bài viết thành công",
                articleService.getForStaff(articleId, user.getAccountId(), isAdmin(user))));
    }

    // Tạo bài Nháp
    @PostMapping
    public ResponseEntity<ApiResponse<ArticleResponse>> create(@AuthenticationPrincipal CustomUserDetails user,
                                                               @Valid @RequestBody SaveArticleRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã lưu bài nháp",
                articleService.create(request, user.getAccountId(), isAdmin(user))));
    }

    // Sửa bài, cần gửi kèm version đang mở
    @PutMapping("/{articleId}")
    public ResponseEntity<ApiResponse<ArticleResponse>> update(@AuthenticationPrincipal CustomUserDetails user,
                                                               @PathVariable String articleId,
                                                               @Valid @RequestBody SaveArticleRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã lưu bài viết",
                articleService.update(articleId, request, user.getAccountId(), isAdmin(user))));
    }

    // Lễ tân gửi bài sang Chờ duyệt
    @PostMapping("/{articleId}/submit")
    @PreAuthorize("hasRole('RECEPTIONIST')")
    public ResponseEntity<ApiResponse<ArticleResponse>> submit(@AuthenticationPrincipal CustomUserDetails user,
                                                               @PathVariable String articleId) {
        return ResponseEntity.ok(ApiResponse.success("Đã gửi bài cho Admin duyệt",
                articleService.submit(articleId, user.getAccountId())));
    }

    // Upload ảnh dùng trong bài, trả về link https để chèn vào trình soạn thảo
    @PostMapping("/images")
    public ResponseEntity<ApiResponse<Map<String, String>>> uploadImage(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(ApiResponse.success("Đã tải ảnh lên", Map.of("url", articleService.uploadImage(file))));
    }

    // Nhân viên đang làm việc để chọn tác giả và bác sĩ thẩm định
    @GetMapping("/authors")
    public ResponseEntity<ApiResponse<List<StaffBriefResponse>>> listAuthors() {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách nhân viên thành công", articleService.listAuthors()));
    }

    // Cây danh mục đầy đủ để chọn danh mục khi soạn bài
    @GetMapping("/categories")
    public ResponseEntity<ApiResponse<List<ArticleCategoryResponse>>> listCategories() {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh mục thành công", categoryService.getTreeForAdmin()));
    }

    // Người dùng có vai trò Admin hay không, để service áp quyền rộng hơn lễ tân
    private static boolean isAdmin(CustomUserDetails user) {
        return user.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
