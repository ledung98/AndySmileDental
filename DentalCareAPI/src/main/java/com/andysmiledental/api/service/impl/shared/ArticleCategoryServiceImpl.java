package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.article.SaveArticleCategoryRequest;
import com.andysmiledental.api.dto.response.article.ArticleCategoryResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.ArticleCategory;
import com.andysmiledental.api.entity.DentalService;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.ArticleCategoryRepository;
import com.andysmiledental.api.repository.ArticleRepository;
import com.andysmiledental.api.repository.DentalServiceRepository;
import com.andysmiledental.api.service.interfaces.shared.IArticleCategoryService;
import com.andysmiledental.api.util.SlugUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class ArticleCategoryServiceImpl implements IArticleCategoryService {

    private final ArticleCategoryRepository categoryRepository;
    private final ArticleRepository articleRepository;
    private final DentalServiceRepository dentalServiceRepository;
    private final AccountRepository accountRepository;

    // Cây đầy đủ cho Admin, gồm cả danh mục đang tắt để bật lại được
    @Override
    @Transactional(readOnly = true)
    public List<ArticleCategoryResponse> getTreeForAdmin() {
        return buildTree(categoryRepository.findAllAlive(), false);
    }

    // Cây công khai: chỉ danh mục đang bật; danh mục con của cha đang tắt cũng bị ẩn
    @Override
    @Transactional(readOnly = true)
    public List<ArticleCategoryResponse> getPublicTree() {
        return buildTree(categoryRepository.findAllAlive(), true);
    }

    // Lấy một danh mục công khai theo slug; danh mục con có cha đang tắt thì coi như không tồn tại
    @Override
    @Transactional(readOnly = true)
    public ArticleCategoryResponse getPublicBySlug(String slug) {
        ArticleCategory category = categoryRepository.findBySlugAndActiveTrueAndDeletedFalse(slug)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy danh mục"));
        ArticleCategory parent = category.getParent();
        if (parent != null && (!parent.isActive() || parent.isDeleted())) {
            throw new NotFoundException("Không tìm thấy danh mục");
        }
        return getPublicTree().stream()
                .flatMap(root -> root.getCategoryId().equals(category.getCategoryId())
                        ? Stream.of(root)
                        : root.getChildren().stream())
                .filter(c -> c.getCategoryId().equals(category.getCategoryId()))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Không tìm thấy danh mục"));
    }

    // Tạo danh mục: kiểm tra cha, dịch vụ, slug rồi lưu
    @Override
    @Transactional
    public ArticleCategoryResponse create(SaveArticleCategoryRequest request, String accountId) {
        Account account = findAccount(accountId);
        ArticleCategory category = ArticleCategory.builder()
                .createdBy(account)
                .active(true)
                .build();
        applyRequest(category, request, true);
        return ArticleCategoryResponse.from(categoryRepository.save(category));
    }

    // Sửa danh mục: cùng quy tắc như tạo, thêm chặn danh mục đang có con chuyển thành danh mục con
    @Override
    @Transactional
    public ArticleCategoryResponse update(String categoryId, SaveArticleCategoryRequest request, String accountId) {
        ArticleCategory category = findAlive(categoryId);
        applyRequest(category, request, false);
        category.setUpdatedBy(findAccount(accountId));
        return ArticleCategoryResponse.from(categoryRepository.save(category));
    }

    // Xoá mềm: chặn khi còn bài viết chưa xoá hoặc còn danh mục con để không bài nào mất danh mục
    @Override
    @Transactional
    public void delete(String categoryId, String accountId) {
        ArticleCategory category = findAlive(categoryId);
        if (articleRepository.countByCategoryCategoryIdAndDeletedFalse(categoryId) > 0) {
            throw new ConflictException("Danh mục còn bài viết. Chuyển bài sang danh mục khác trước khi xoá");
        }
        if (categoryRepository.countByParentCategoryIdAndDeletedFalse(categoryId) > 0) {
            throw new ConflictException("Danh mục còn danh mục con. Xoá hoặc chuyển danh mục con trước");
        }
        category.setDeleted(true);
        category.setShowInMenu(false);
        category.setUpdatedBy(findAccount(accountId));
        categoryRepository.save(category);
    }

    // Gán dữ liệu từ request vào entity và kiểm tra các quy tắc nghiệp vụ của danh mục
    private void applyRequest(ArticleCategory category, SaveArticleCategoryRequest request, boolean isNew) {
        category.setName(request.getName().trim());
        category.setParent(resolveParent(category, request.getParentId(), isNew));
        category.setService(resolveService(request.getServiceId()));
        category.setSlug(resolveSlug(category, request.getSlug(), request.getName()));
        category.setDescription(blankToNull(request.getDescription()));
        category.setIcon(blankToNull(request.getIcon()));
        category.setCoverImageUrl(blankToNull(request.getCoverImageUrl()));
        category.setCoverImageAlt(blankToNull(request.getCoverImageAlt()));
        category.setMetaTitle(blankToNull(request.getMetaTitle()));
        category.setMetaDescription(blankToNull(request.getMetaDescription()));
        if (category.getCoverImageUrl() != null && !ArticleContentProcessor.isSafeImageUrl(category.getCoverImageUrl())) {
            throw new BadRequestException("Ảnh danh mục phải là link https");
        }
        if (request.getNoindex() != null) category.setNoindex(request.getNoindex());
        if (request.getShowInMenu() != null) category.setShowInMenu(request.getShowInMenu());
        if (request.getSortOrder() != null) category.setSortOrder(request.getSortOrder());
        if (request.getActive() != null) category.setActive(request.getActive());
    }

    // Tìm danh mục cha và giữ tối đa 2 cấp: cha phải là danh mục gốc, không phải chính nó,
    // và danh mục đang có con thì không được làm danh mục con
    private ArticleCategory resolveParent(ArticleCategory category, String parentId, boolean isNew) {
        if (parentId == null || parentId.isBlank()) {
            return null;
        }
        if (!isNew && parentId.equals(category.getCategoryId())) {
            throw new BadRequestException("Danh mục không thể là cha của chính nó");
        }
        ArticleCategory parent = findAlive(parentId);
        if (parent.getParent() != null) {
            throw new BadRequestException("Chỉ hỗ trợ 2 cấp: danh mục cha phải là danh mục gốc");
        }
        if (!isNew && categoryRepository.countByParentCategoryIdAndDeletedFalse(category.getCategoryId()) > 0) {
            throw new BadRequestException("Danh mục đang có danh mục con nên không thể chuyển thành danh mục con");
        }
        return parent;
    }

    // Tìm dịch vụ gắn với danh mục; dịch vụ đã xoá thì không cho gắn
    private DentalService resolveService(Integer serviceId) {
        if (serviceId == null) {
            return null;
        }
        DentalService service = dentalServiceRepository.findById(serviceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ"));
        if (service.isDeleted()) {
            throw new BadRequestException("Dịch vụ đã bị xoá");
        }
        return service;
    }

    // Slug nhập tay được chuẩn hoá và báo trùng; bỏ trống thì giữ slug cũ, tạo mới thì sinh từ tên và tự thêm đuôi khi trùng
    private String resolveSlug(ArticleCategory category, String requested, String name) {
        String current = category.getSlug();
        if (requested == null || requested.isBlank()) {
            if (current != null) return current;
            return SlugUtil.uniqueSlug(name, "danh-muc", categoryRepository::existsBySlugAndDeletedFalse);
        }
        String slug = SlugUtil.toSlug(requested);
        if (slug.isEmpty()) {
            throw new BadRequestException("Slug phải có chữ hoặc số");
        }
        if (!Objects.equals(slug, current) && categoryRepository.existsBySlugAndDeletedFalse(slug)) {
            throw new ConflictException("Slug \"" + slug + "\" đã được danh mục khác dùng");
        }
        return slug;
    }

    // Dựng cây 2 cấp từ danh sách phẳng; onlyActive bỏ danh mục tắt và con của cha đang tắt
    private List<ArticleCategoryResponse> buildTree(List<ArticleCategory> all, boolean onlyActive) {
        Map<String, ArticleCategoryResponse> roots = new LinkedHashMap<>();
        for (ArticleCategory c : all) {
            if (c.getParent() == null && (!onlyActive || c.isActive())) {
                roots.put(c.getCategoryId(), ArticleCategoryResponse.from(c));
            }
        }
        for (ArticleCategory c : all) {
            if (c.getParent() == null || (onlyActive && !c.isActive())) continue;
            ArticleCategoryResponse parent = roots.get(c.getParent().getCategoryId());
            if (parent != null) {
                parent.getChildren().add(ArticleCategoryResponse.from(c));
            }
        }
        return new ArrayList<>(roots.values());
    }

    // Tìm danh mục chưa xoá hoặc báo không tìm thấy
    private ArticleCategory findAlive(String categoryId) {
        return categoryRepository.findByCategoryIdAndDeletedFalse(categoryId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy danh mục"));
    }

    // Tìm tài khoản đang thao tác
    private Account findAccount(String accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));
    }

    // Chuỗi rỗng hoặc toàn khoảng trắng coi như không nhập
    private static String blankToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
