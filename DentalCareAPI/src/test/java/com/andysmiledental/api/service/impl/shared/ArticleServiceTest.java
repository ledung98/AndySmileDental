// FILE LƯU TẠM (file 8). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/shared/ArticleServiceTest.java
// Phạm vi: create (quyền tạo PAGE), submit/publish/reject/hide/delete (trạng thái và quyền sở hữu), update (lễ tân không sửa bài đã gửi duyệt).
// saveWithVersion gọi ArticleResponse.staffDetail trên bản trả về của save, nên stub saveAndFlush trả lại chính đối tượng.
// Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.ArticleStatus;
import com.andysmiledental.api.constant.ArticleType;
import com.andysmiledental.api.dto.request.article.SaveArticleRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Article;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.ArticleCategoryRepository;
import com.andysmiledental.api.repository.ArticleRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.service.interfaces.shared.IFileStorageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ArticleServiceTest {

    @Mock ArticleRepository articleRepository;
    @Mock ArticleCategoryRepository categoryRepository;
    @Mock StaffRepository staffRepository;
    @Mock AccountRepository accountRepository;
    @Mock IFileStorageService fileStorageService;
    @Mock ArticleContentProcessor contentProcessor;

    @InjectMocks
    ArticleServiceImpl service;

    private static final String RECEPTIONIST = "acc-rec";
    private static final String OTHER = "acc-other";

    private Account account(String id) {
        Account a = mock(Account.class);
        when(a.getAccountId()).thenReturn(id);
        return a;
    }

    private Article article(String status, String ownerId) {
        Article a = mock(Article.class);
        when(a.getStatus()).thenReturn(status == null ? null : ArticleStatus.valueOf(status));
        when(a.getCreatedBy()).thenAnswer(inv -> account(ownerId));
        when(a.getArticleId()).thenReturn("art-1");
        return a;
    }

    private void stubFind(Article a) {
        when(articleRepository.findByArticleIdAndDeletedFalse("art-1")).thenReturn(Optional.of(a));
        when(articleRepository.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
        when(accountRepository.findById(RECEPTIONIST)).thenAnswer(inv -> Optional.of(account(RECEPTIONIST)));
    }

    @Test
    void create_receptionistWithPage_denied() {
        SaveArticleRequest req = new SaveArticleRequest();
        req.setArticleType(ArticleType.PAGE);
        when(accountRepository.findById(RECEPTIONIST)).thenAnswer(inv -> Optional.of(account(RECEPTIONIST)));

        assertThatThrownBy(() -> service.create(req, RECEPTIONIST, false))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void submit_notOwner_denied() {
        stubFind(article("DRAFT", RECEPTIONIST));

        assertThatThrownBy(() -> service.submit("art-1", OTHER))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void submit_notDraft_conflict() {
        stubFind(article("PUBLISHED", RECEPTIONIST));

        assertThatThrownBy(() -> service.submit("art-1", RECEPTIONIST))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void update_receptionistOnPendingReview_conflict() {
        stubFind(article("PENDING_REVIEW", RECEPTIONIST));
        SaveArticleRequest req = new SaveArticleRequest();

        assertThatThrownBy(() -> service.update("art-1", req, RECEPTIONIST, false))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void reject_notPendingReview_conflict() {
        stubFind(article("DRAFT", RECEPTIONIST));

        assertThatThrownBy(() -> service.reject("art-1", "Thiếu ảnh", RECEPTIONIST))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void hide_notPublished_conflict() {
        stubFind(article("DRAFT", RECEPTIONIST));

        assertThatThrownBy(() -> service.hide("art-1", RECEPTIONIST))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void delete_missingArticle_notFound() {
        when(articleRepository.findByArticleIdAndDeletedFalse("art-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete("art-404", RECEPTIONIST))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void delete_softDeletesAndClearsFeatured() {
        Article a = article("DRAFT", RECEPTIONIST);
        stubFind(a);

        service.delete("art-1", RECEPTIONIST);

        verify(a).setDeleted(true);
        verify(a).setFeatured(false);
    }

    @Test
    void uploadImage_delegatesToStorageInArticlesFolder() {
        service.uploadImage(null);

        verify(fileStorageService).storePublicImage(null, "articles");
    }
}
