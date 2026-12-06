package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.constant.ArticleStatus;
import com.andysmiledental.api.constant.ArticleType;
import com.andysmiledental.api.dto.request.article.PublishArticleRequest;
import com.andysmiledental.api.dto.request.article.SaveArticleRequest;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.article.ArticleResponse;
import com.andysmiledental.api.dto.response.article.StaffBriefResponse;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface IArticleService {

    // Danh sách bài cho màn hình nội bộ; lễ tân (isAdmin = false) chỉ thấy bài mình tạo
    PageResponse<ArticleResponse> searchForStaff(String accountId, boolean isAdmin, ArticleType type, ArticleStatus status,
                                                 String categoryId, String keyword, int page, int size);

    // Chi tiết bài cho màn hình soạn và xem trước
    ArticleResponse getForStaff(String articleId, String accountId, boolean isAdmin);

    // Tạo bài ở trạng thái Nháp
    ArticleResponse create(SaveArticleRequest request, String accountId, boolean isAdmin);

    // Sửa bài, kiểm tra quyền và version
    ArticleResponse update(String articleId, SaveArticleRequest request, String accountId, boolean isAdmin);

    // Lễ tân gửi bài Nháp sang Chờ duyệt
    ArticleResponse submit(String articleId, String accountId);

    // Admin đăng bài ngay hoặc hẹn giờ
    ArticleResponse publish(String articleId, PublishArticleRequest request, String accountId);

    // Admin trả bài Chờ duyệt về Nháp kèm lý do
    ArticleResponse reject(String articleId, String note, String accountId);

    // Admin ẩn bài đã đăng
    ArticleResponse hide(String articleId, String accountId);

    // Admin xoá mềm bài
    void delete(String articleId, String accountId);

    // Upload ảnh dùng trong bài lên Cloudinary, trả về link https
    String uploadImage(MultipartFile file);

    // Danh sách nhân viên đang làm việc để chọn tác giả và bác sĩ thẩm định
    List<StaffBriefResponse> listAuthors();

    // Danh sách bài công khai, lọc theo slug danh mục (danh mục cha gồm cả bài của danh mục con)
    PageResponse<ArticleResponse> getPublicPosts(String categorySlug, int page, int size);

    // Chi tiết một bài công khai kèm bài liên quan
    ArticleResponse getPublicPost(String slug);

    // Một trang tĩnh công khai (Giới thiệu, chính sách...)
    ArticleResponse getPublicPage(String slug);

    // Tăng lượt xem của bài đang hiện ra ngoài
    void recordView(String slug);
}
