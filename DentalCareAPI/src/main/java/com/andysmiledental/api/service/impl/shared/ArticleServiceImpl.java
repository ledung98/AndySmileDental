package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.ArticleStatus;
import com.andysmiledental.api.constant.ArticleType;
import com.andysmiledental.api.constant.ClinicTime;
import com.andysmiledental.api.dto.request.article.PublishArticleRequest;
import com.andysmiledental.api.dto.request.article.SaveArticleRequest;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.article.ArticleResponse;
import com.andysmiledental.api.dto.response.article.StaffBriefResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Article;
import com.andysmiledental.api.entity.ArticleCategory;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.ArticleCategoryRepository;
import com.andysmiledental.api.repository.ArticleRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.service.interfaces.shared.IArticleService;
import com.andysmiledental.api.service.interfaces.shared.IFileStorageService;
import com.andysmiledental.api.util.SlugUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/* Nghiệp vụ bài viết. Quy tắc ở doc/ke-hoach/article-module.md mục 3, 4.4 và 5 */
@Service
@RequiredArgsConstructor
public class ArticleServiceImpl implements IArticleService {

    // staffType = 1 là bác sĩ, theo quy ước ordinal dùng trong toàn codebase
    private static final int STAFF_TYPE_DOCTOR = 1;

    private static final int MAX_PAGE_SIZE = 50;
    private static final int RELATED_LIMIT = 3;

    private final ArticleRepository articleRepository;
    private final ArticleCategoryRepository categoryRepository;
    private final StaffRepository staffRepository;
    private final AccountRepository accountRepository;
    private final IFileStorageService fileStorageService;
    private final ArticleContentProcessor contentProcessor;

    // Danh sách nội bộ: Admin xem tất cả, lễ tân chỉ xem bài do mình tạo. Mới sửa gần nhất lên trước
    @Override
    @Transactional(readOnly = true)
    public PageResponse<ArticleResponse> searchForStaff(String accountId, boolean isAdmin, ArticleType type,
                                                        ArticleStatus status, String categoryId, String keyword,
                                                        int page, int size) {
        String createdBy = isAdmin ? null : accountId;
        String kw = blankToNull(keyword);
        Page<Article> result = articleRepository.searchForStaff(type, status, blankToNull(categoryId), createdBy, kw,
                PageRequest.of(Math.max(page, 0), clampSize(size), Sort.by(Sort.Direction.DESC, "updatedAt")));
        return PageResponse.from(result.map(ArticleResponse::staffSummary));
    }

    // Chi tiết nội bộ: lễ tân chỉ mở được bài mình tạo
    @Override
    @Transactional(readOnly = true)
    public ArticleResponse getForStaff(String articleId, String accountId, boolean isAdmin) {
        Article article = findAlive(articleId);
        ensureCanView(article, accountId, isAdmin);
        return ArticleResponse.staffDetail(article);
    }

    // Tạo bài Nháp. Chỉ Admin được tạo trang tĩnh (PAGE)
    @Override
    @Transactional
    public ArticleResponse create(SaveArticleRequest request, String accountId, boolean isAdmin) {
        ArticleType type = request.getArticleType() != null ? request.getArticleType() : ArticleType.POST;
        if (type == ArticleType.PAGE && !isAdmin) {
            throw new AccessDeniedException("Chỉ Admin được tạo trang tĩnh");
        }
        Article article = Article.builder()
                .articleType(type)
                .status(ArticleStatus.DRAFT)
                .createdBy(findAccount(accountId))
                .build();
        applyRequest(article, request, isAdmin);
        return ArticleResponse.staffDetail(articleRepository.saveAndFlush(article));
    }

    // Sửa bài. Lễ tân chỉ sửa bài mình tạo khi đang Nháp; Admin sửa được mọi trạng thái.
    // version trong request phải khớp DB, lệch nghĩa là người khác đã lưu trước
    @Override
    @Transactional
    public ArticleResponse update(String articleId, SaveArticleRequest request, String accountId, boolean isAdmin) {
        Article article = findAlive(articleId);
        if (!isAdmin) {
            ensureOwner(article, accountId);
            if (article.getStatus() != ArticleStatus.DRAFT) {
                throw new ConflictException("Bài đang chờ duyệt hoặc đã đăng, lễ tân không sửa được nữa");
            }
        }
        checkVersion(article, request.getVersion());
        applyRequest(article, request, isAdmin);
        article.setUpdatedBy(findAccount(accountId));
        return saveWithVersion(article);
    }

    // Lễ tân gửi bài Nháp của mình sang Chờ duyệt sau khi bài đủ điều kiện đăng
    @Override
    @Transactional
    public ArticleResponse submit(String articleId, String accountId) {
        Article article = findAlive(articleId);
        ensureOwner(article, accountId);
        if (article.getStatus() != ArticleStatus.DRAFT) {
            throw new ConflictException("Chỉ gửi duyệt được bài đang ở trạng thái Nháp");
        }
        ensureReadyToPublish(article);
        article.setStatus(ArticleStatus.PENDING_REVIEW);
        article.setReviewNote(null);
        article.setUpdatedBy(findAccount(accountId));
        return saveWithVersion(article);
    }

    // Admin đăng bài từ Nháp, Chờ duyệt, Ẩn, hoặc đổi giờ đăng của bài đã đăng.
    // publishAt null là đăng ngay theo giờ Việt Nam
    @Override
    @Transactional
    public ArticleResponse publish(String articleId, PublishArticleRequest request, String accountId) {
        Article article = findAlive(articleId);
        ensureReadyToPublish(article);
        LocalDateTime publishAt = request != null && request.getPublishAt() != null
                ? request.getPublishAt()
                : ClinicTime.now();
        Account admin = findAccount(accountId);
        article.setStatus(ArticleStatus.PUBLISHED);
        article.setPublishedAt(publishAt);
        article.setPublishedBy(admin);
        article.setReviewNote(null);
        article.setUpdatedBy(admin);
        return saveWithVersion(article);
    }

    // Admin trả bài Chờ duyệt về Nháp kèm lý do để lễ tân sửa
    @Override
    @Transactional
    public ArticleResponse reject(String articleId, String note, String accountId) {
        Article article = findAlive(articleId);
        if (article.getStatus() != ArticleStatus.PENDING_REVIEW) {
            throw new ConflictException("Chỉ trả về được bài đang chờ duyệt");
        }
        article.setStatus(ArticleStatus.DRAFT);
        article.setReviewNote(note.trim());
        article.setUpdatedBy(findAccount(accountId));
        return saveWithVersion(article);
    }

    // Admin ẩn bài đã đăng; giữ nguyên publishedAt để đăng lại sau vẫn biết ngày đăng đầu
    @Override
    @Transactional
    public ArticleResponse hide(String articleId, String accountId) {
        Article article = findAlive(articleId);
        if (article.getStatus() != ArticleStatus.PUBLISHED) {
            throw new ConflictException("Chỉ ẩn được bài đã đăng");
        }
        article.setStatus(ArticleStatus.HIDDEN);
        article.setUpdatedBy(findAccount(accountId));
        return saveWithVersion(article);
    }

    // Admin xoá mềm bài; slug được nhả để bài khác dùng lại
    @Override
    @Transactional
    public void delete(String articleId, String accountId) {
        Article article = findAlive(articleId);
        article.setDeleted(true);
        article.setFeatured(false);
        article.setUpdatedBy(findAccount(accountId));
        saveWithVersion(article);
    }

    // Upload ảnh bài viết vào thư mục dental/articles trên Cloudinary
    @Override
    public String uploadImage(MultipartFile file) {
        return fileStorageService.storePublicImage(file, "articles");
    }

    // Nhân viên đang làm việc, sắp theo tên, để chọn tác giả; FE lọc staffType = 1 cho ô bác sĩ thẩm định
    @Override
    @Transactional(readOnly = true)
    public List<StaffBriefResponse> listAuthors() {
        return staffRepository.findByActiveTrueAndDeletedFalseOrderByFullNameAsc().stream()
                .map(StaffBriefResponse::from)
                .toList();
    }

    // Danh sách bài công khai. Lọc theo danh mục cha thì gồm cả bài của các danh mục con đang bật
    @Override
    @Transactional(readOnly = true)
    public PageResponse<ArticleResponse> getPublicPosts(String categorySlug, int page, int size) {
        boolean filter = categorySlug != null && !categorySlug.isBlank();
        List<String> categoryIds = new ArrayList<>();
        if (filter) {
            ArticleCategory category = categoryRepository.findBySlugAndActiveTrueAndDeletedFalse(categorySlug.trim())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy danh mục"));
            categoryIds.add(category.getCategoryId());
            categoryIds.addAll(categoryRepository.findActiveChildIds(category.getCategoryId()));
        } else {
            // Danh sách IN không được rỗng; giá trị giả này không khớp danh mục nào và bị bỏ qua khi không lọc
            categoryIds.add("");
        }
        Page<Article> result = articleRepository.findPublicPosts(ClinicTime.now(), filter, categoryIds,
                PageRequest.of(Math.max(page, 0), clampSize(size)));
        return PageResponse.from(result.map(ArticleResponse::publicSummary));
    }

    // Chi tiết bài công khai kèm tối đa 3 bài mới nhất cùng danh mục
    @Override
    @Transactional(readOnly = true)
    public ArticleResponse getPublicPost(String slug) {
        LocalDateTime now = ClinicTime.now();
        Article article = articleRepository.findPublicBySlug(slug, ArticleType.POST, now)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy bài viết"));
        ArticleResponse response = ArticleResponse.publicDetail(article);
        if (article.getCategory() != null) {
            response.setRelated(articleRepository
                    .findRelated(article.getCategory().getCategoryId(), article.getArticleId(), now,
                            PageRequest.of(0, RELATED_LIMIT))
                    .map(ArticleResponse::publicSummary)
                    .getContent());
        }
        return response;
    }

    // Trang tĩnh công khai theo slug
    @Override
    @Transactional(readOnly = true)
    public ArticleResponse getPublicPage(String slug) {
        Article page = articleRepository.findPublicBySlug(slug, ArticleType.PAGE, ClinicTime.now())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy trang"));
        return ArticleResponse.publicDetail(page);
    }

    // Tăng lượt xem bằng câu UPDATE riêng; slug không tồn tại thì bỏ qua, không báo lỗi cho người đọc
    @Override
    @Transactional
    public void recordView(String slug) {
        articleRepository.incrementViewCount(slug, ClinicTime.now());
    }

    // Gán dữ liệu từ request vào bài và kiểm tra quy tắc: danh mục, người liên quan, slug, nội dung, link ảnh
    private void applyRequest(Article article, SaveArticleRequest request, boolean isAdmin) {
        article.setTitle(request.getTitle().trim());
        article.setSlug(resolveSlug(article, request.getSlug(), request.getTitle()));
        article.setExcerpt(blankToNull(request.getExcerpt()));

        if (article.getArticleType() == ArticleType.PAGE) {
            article.setCategory(null);
        } else {
            String categoryId = blankToNull(request.getCategoryId());
            article.setCategory(categoryId == null ? null : categoryRepository.findByCategoryIdAndDeletedFalse(categoryId)
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy danh mục")));
        }
        article.setAuthor(resolveStaff(request.getAuthorStaffId(), false));
        article.setMedicalReviewer(resolveStaff(request.getMedicalReviewerStaffId(), true));

        ArticleContentProcessor.Result content = contentProcessor.process(request.getContentJson());
        article.setContentJson(request.getContentJson());
        article.setContentText(content.plainText());
        article.setReadingMinutes(content.readingMinutes());

        article.setCoverImageUrl(blankToNull(request.getCoverImageUrl()));
        article.setCoverImageAlt(blankToNull(request.getCoverImageAlt()));
        article.setMetaTitle(blankToNull(request.getMetaTitle()));
        article.setMetaDescription(blankToNull(request.getMetaDescription()));
        article.setFocusKeyword(blankToNull(request.getFocusKeyword()));
        article.setOgImageUrl(blankToNull(request.getOgImageUrl()));
        article.setCanonicalUrl(blankToNull(request.getCanonicalUrl()));
        if (request.getNoindex() != null) article.setNoindex(request.getNoindex());
        // Bài nổi bật do Admin quyết; lễ tân gửi lên thì bỏ qua
        if (isAdmin && request.getFeatured() != null) article.setFeatured(request.getFeatured());

        if (article.getCoverImageUrl() != null && !ArticleContentProcessor.isSafeImageUrl(article.getCoverImageUrl())) {
            throw new BadRequestException("Ảnh bìa phải là link https");
        }
        if (article.getOgImageUrl() != null && !ArticleContentProcessor.isSafeImageUrl(article.getOgImageUrl())) {
            throw new BadRequestException("Ảnh chia sẻ phải là link https");
        }
        if (article.getCanonicalUrl() != null && !article.getCanonicalUrl().toLowerCase().startsWith("https://")) {
            throw new BadRequestException("Canonical URL phải là link https đầy đủ");
        }
    }

    // Slug nhập tay được chuẩn hoá và báo trùng. Bỏ trống thì giữ slug cũ để link đã chia sẻ không chết;
    // bài mới bỏ trống thì sinh từ tiêu đề và tự thêm đuôi -2, -3 khi trùng
    private String resolveSlug(Article article, String requested, String title) {
        String current = article.getSlug();
        if (requested == null || requested.isBlank()) {
            if (current != null) return current;
            return SlugUtil.uniqueSlug(title, "bai-viet", articleRepository::existsBySlugAndDeletedFalse);
        }
        String slug = SlugUtil.toSlug(requested);
        if (slug.isEmpty()) {
            throw new BadRequestException("Slug phải có chữ hoặc số");
        }
        if (!Objects.equals(slug, current) && articleRepository.existsBySlugAndDeletedFalse(slug)) {
            throw new ConflictException("Slug \"" + slug + "\" đã được bài khác dùng");
        }
        return slug;
    }

    // Tìm nhân viên đang làm việc; mustBeDoctor dùng cho bác sĩ thẩm định
    private Staff resolveStaff(String staffId, boolean mustBeDoctor) {
        String id = blankToNull(staffId);
        if (id == null) return null;
        Staff staff = staffRepository.findById(id)
                .filter(s -> s.isActive() && !s.isDeleted())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy nhân viên đang làm việc"));
        if (mustBeDoctor && !Objects.equals(staff.getStaffType(), STAFF_TYPE_DOCTOR)) {
            throw new BadRequestException("Người thẩm định phải là bác sĩ");
        }
        return staff;
    }

    // Điều kiện để gửi duyệt hoặc đăng: có chữ trong nội dung, bài POST có danh mục còn bật, ảnh bìa có mô tả
    private void ensureReadyToPublish(Article article) {
        if (article.getContentText() == null || article.getContentText().isBlank()) {
            throw new BadRequestException("Bài chưa có nội dung");
        }
        if (article.getArticleType() == ArticleType.POST) {
            ArticleCategory category = article.getCategory();
            if (category == null || category.isDeleted() || !category.isActive()) {
                throw new BadRequestException("Bài viết cần một danh mục đang bật trước khi gửi duyệt hoặc đăng");
            }
        }
        if (article.getCoverImageUrl() != null && article.getCoverImageAlt() == null) {
            throw new BadRequestException("Ảnh bìa cần mô tả (alt) để hỗ trợ SEO và người khiếm thị");
        }
    }

    // So version client gửi lên với DB; thiếu hoặc lệch thì báo để FE tải lại bản mới
    private void checkVersion(Article article, Long requestVersion) {
        if (requestVersion == null) {
            throw new BadRequestException("Thiếu version của bài viết");
        }
        if (!requestVersion.equals(article.getVersion())) {
            throw new ConflictException("Bài đã được người khác lưu trước. Tải lại trang để xem bản mới nhất");
        }
    }

    // Lưu và đẩy xuống DB ngay để bắt xung đột version trong transaction này, đổi sang lỗi 409 dễ hiểu
    private ArticleResponse saveWithVersion(Article article) {
        try {
            return ArticleResponse.staffDetail(articleRepository.saveAndFlush(article));
        } catch (OptimisticLockingFailureException e) {
            throw new ConflictException("Bài đã được người khác lưu trước. Tải lại trang để xem bản mới nhất");
        }
    }

    // Lễ tân chỉ xem được bài mình tạo
    private void ensureCanView(Article article, String accountId, boolean isAdmin) {
        if (!isAdmin) {
            ensureOwner(article, accountId);
        }
    }

    // Kiểm tra người thao tác là người tạo bài
    private void ensureOwner(Article article, String accountId) {
        if (article.getCreatedBy() == null || !accountId.equals(article.getCreatedBy().getAccountId())) {
            throw new AccessDeniedException("Bạn chỉ thao tác được trên bài do mình tạo");
        }
    }

    // Tìm bài chưa xoá hoặc báo không tìm thấy
    private Article findAlive(String articleId) {
        return articleRepository.findByArticleIdAndDeletedFalse(articleId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy bài viết"));
    }

    // Tìm tài khoản đang thao tác
    private Account findAccount(String accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));
    }

    // Giới hạn số dòng mỗi trang trong khoảng 1 đến MAX_PAGE_SIZE
    private static int clampSize(int size) {
        return Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
    }

    // Chuỗi rỗng hoặc toàn khoảng trắng coi như không nhập
    private static String blankToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
