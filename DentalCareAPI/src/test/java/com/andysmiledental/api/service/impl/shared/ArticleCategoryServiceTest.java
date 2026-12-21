// FILE LƯU TẠM (file 9). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/shared/ArticleCategoryServiceTest.java
// Phạm vi: delete (chặn khi còn bài hoặc con), getPublicBySlug (cha tắt), getTreeForAdmin và getPublicTree (dựng cây), create (không cho cha có 3 cấp).
// Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.article.SaveArticleCategoryRequest;
import com.andysmiledental.api.dto.response.article.ArticleCategoryResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.ArticleCategory;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.ArticleCategoryRepository;
import com.andysmiledental.api.repository.ArticleRepository;
import com.andysmiledental.api.repository.DentalServiceRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ArticleCategoryServiceTest {

    @Mock ArticleCategoryRepository categoryRepository;
    @Mock ArticleRepository articleRepository;
    @Mock DentalServiceRepository dentalServiceRepository;
    @Mock AccountRepository accountRepository;

    @InjectMocks
    ArticleCategoryServiceImpl service;

    private ArticleCategory category(String id, ArticleCategory parent, boolean active, boolean deleted) {
        ArticleCategory c = mock(ArticleCategory.class);
        when(c.getCategoryId()).thenReturn(id);
        when(c.getParent()).thenReturn(parent);
        when(c.isActive()).thenReturn(active);
        when(c.isDeleted()).thenReturn(deleted);
        return c;
    }

    @Test
    void delete_categoryHasArticles_conflict() {
        ArticleCategory c = category("cat-1", null, true, false);
        when(categoryRepository.findByCategoryIdAndDeletedFalse("cat-1")).thenReturn(Optional.of(c));
        when(articleRepository.countByCategoryCategoryIdAndDeletedFalse("cat-1")).thenReturn(2L);

        assertThatThrownBy(() -> service.delete("cat-1", "acc-1"))
                .isInstanceOf(ConflictException.class);
        verify(categoryRepository, never()).save(any());
    }

    @Test
    void delete_categoryHasChildren_conflict() {
        ArticleCategory c = category("cat-1", null, true, false);
        when(categoryRepository.findByCategoryIdAndDeletedFalse("cat-1")).thenReturn(Optional.of(c));
        when(categoryRepository.countByParentCategoryIdAndDeletedFalse("cat-1")).thenReturn(1L);

        assertThatThrownBy(() -> service.delete("cat-1", "acc-1"))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void delete_empty_softDeletes() {
        ArticleCategory c = category("cat-1", null, true, false);
        when(categoryRepository.findByCategoryIdAndDeletedFalse("cat-1")).thenReturn(Optional.of(c));
        when(accountRepository.findById("acc-1")).thenReturn(Optional.of(mock(Account.class)));

        service.delete("cat-1", "acc-1");

        verify(c).setDeleted(true);
        verify(c).setShowInMenu(false);
        verify(categoryRepository).save(c);
    }

    @Test
    void getPublicBySlug_parentInactive_notFound() {
        ArticleCategory parent = category("parent", null, false, false);
        ArticleCategory child = category("child", parent, true, false);
        when(categoryRepository.findBySlugAndActiveTrueAndDeletedFalse("child")).thenReturn(Optional.of(child));

        assertThatThrownBy(() -> service.getPublicBySlug("child"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void getTreeForAdmin_includesInactiveRootsAndChildren() {
        ArticleCategory root = category("root", null, false, false);
        ArticleCategory child = category("child", root, true, false);
        when(categoryRepository.findAllAlive()).thenReturn(List.of(root, child));

        List<ArticleCategoryResponse> tree = service.getTreeForAdmin();

        assertThat(tree).hasSize(1);
        assertThat(tree.get(0).getChildren()).hasSize(1);
    }

    @Test
    void getPublicTree_hidesInactiveRootAndItsChildren() {
        ArticleCategory root = category("root", null, false, false);
        ArticleCategory child = category("child", root, true, false);
        when(categoryRepository.findAllAlive()).thenReturn(List.of(root, child));

        assertThat(service.getPublicTree()).isEmpty();
    }

    @Test
    void create_accountMissing_notFound() {
        when(accountRepository.findById("acc-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.create(new SaveArticleCategoryRequest(), "acc-404"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void create_parentAlreadyChild_rejectedAsThirdLevel() {
        ArticleCategory grandParent = category("gp", null, true, false);
        ArticleCategory parent = category("p", grandParent, true, false);
        when(accountRepository.findById("acc-1")).thenReturn(Optional.of(mock(Account.class)));
        when(categoryRepository.findByCategoryIdAndDeletedFalse("p")).thenReturn(Optional.of(parent));
        SaveArticleCategoryRequest req = new SaveArticleCategoryRequest();
        req.setName("Con");
        req.setParentId("p");

        assertThatThrownBy(() -> service.create(req, "acc-1"))
                .isInstanceOf(BadRequestException.class);
    }
}
