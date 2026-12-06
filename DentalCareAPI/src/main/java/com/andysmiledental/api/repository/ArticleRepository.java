package com.andysmiledental.api.repository;

import com.andysmiledental.api.constant.ArticleStatus;
import com.andysmiledental.api.constant.ArticleType;
import com.andysmiledental.api.entity.Article;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Optional;

public interface ArticleRepository extends JpaRepository<Article, String> {

    // Tìm bài chưa xoá theo id cho màn hình soạn bài
    Optional<Article> findByArticleIdAndDeletedFalse(String articleId);

    // Kiểm tra slug đã có bài chưa xoá nào dùng chưa
    boolean existsBySlugAndDeletedFalse(String slug);

    // Đếm bài chưa xoá trong một danh mục, dùng khi chặn xoá danh mục
    long countByCategoryCategoryIdAndDeletedFalse(String categoryId);

    // Danh sách bài cho màn hình nội bộ: lọc loại, trạng thái, danh mục, người tạo (lễ tân chỉ xem bài mình),
    // tìm theo tiêu đề không phân biệt hoa thường. Tham số null nghĩa là không lọc theo điều kiện đó
    @Query(value = "SELECT a FROM Article a LEFT JOIN FETCH a.category LEFT JOIN FETCH a.createdBy cb LEFT JOIN FETCH cb.staff " +
                   "WHERE a.deleted = false " +
                   "AND (:type IS NULL OR a.articleType = :type) " +
                   "AND (:status IS NULL OR a.status = :status) " +
                   "AND (:categoryId IS NULL OR a.category.categoryId = :categoryId) " +
                   "AND (:createdById IS NULL OR a.createdBy.accountId = :createdById) " +
                   "AND (:keyword IS NULL OR LOWER(a.title) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')))",
           countQuery = "SELECT COUNT(a) FROM Article a WHERE a.deleted = false " +
                   "AND (:type IS NULL OR a.articleType = :type) " +
                   "AND (:status IS NULL OR a.status = :status) " +
                   "AND (:categoryId IS NULL OR a.category.categoryId = :categoryId) " +
                   "AND (:createdById IS NULL OR a.createdBy.accountId = :createdById) " +
                   "AND (:keyword IS NULL OR LOWER(a.title) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')))")
    Page<Article> searchForStaff(@Param("type") ArticleType type,
                                 @Param("status") ArticleStatus status,
                                 @Param("categoryId") String categoryId,
                                 @Param("createdById") String createdById,
                                 @Param("keyword") String keyword,
                                 Pageable pageable);

    // Bài POST đang hiện ra ngoài: đã đăng, tới giờ đăng, danh mục đang bật; lọc theo tập danh mục nếu có.
    // Bài nổi bật lên trước, sau đó mới nhất trước
    @Query(value = "SELECT a FROM Article a JOIN FETCH a.category c LEFT JOIN FETCH a.author " +
                   "WHERE a.deleted = false AND a.articleType = com.andysmiledental.api.constant.ArticleType.POST " +
                   "AND a.status = com.andysmiledental.api.constant.ArticleStatus.PUBLISHED AND a.publishedAt <= :now " +
                   "AND c.active = true AND c.deleted = false " +
                   "AND (:filterByCategory = false OR c.categoryId IN :categoryIds) " +
                   "ORDER BY a.featured DESC, a.publishedAt DESC",
           countQuery = "SELECT COUNT(a) FROM Article a JOIN a.category c " +
                   "WHERE a.deleted = false AND a.articleType = com.andysmiledental.api.constant.ArticleType.POST " +
                   "AND a.status = com.andysmiledental.api.constant.ArticleStatus.PUBLISHED AND a.publishedAt <= :now " +
                   "AND c.active = true AND c.deleted = false " +
                   "AND (:filterByCategory = false OR c.categoryId IN :categoryIds)")
    Page<Article> findPublicPosts(@Param("now") LocalDateTime now,
                                  @Param("filterByCategory") boolean filterByCategory,
                                  @Param("categoryIds") Collection<String> categoryIds,
                                  Pageable pageable);

    // Một bài hoặc trang đang hiện ra ngoài theo slug. Bài POST phải có danh mục đang bật, PAGE không cần danh mục
    @Query("SELECT a FROM Article a LEFT JOIN FETCH a.category c LEFT JOIN FETCH a.author LEFT JOIN FETCH a.medicalReviewer " +
           "WHERE a.slug = :slug AND a.articleType = :type AND a.deleted = false " +
           "AND a.status = com.andysmiledental.api.constant.ArticleStatus.PUBLISHED AND a.publishedAt <= :now " +
           "AND (a.articleType = com.andysmiledental.api.constant.ArticleType.PAGE OR (c.active = true AND c.deleted = false))")
    Optional<Article> findPublicBySlug(@Param("slug") String slug,
                                       @Param("type") ArticleType type,
                                       @Param("now") LocalDateTime now);

    // Bài liên quan: cùng danh mục, đang hiện ra ngoài, trừ chính bài đang xem
    @Query("SELECT a FROM Article a WHERE a.deleted = false " +
           "AND a.articleType = com.andysmiledental.api.constant.ArticleType.POST " +
           "AND a.status = com.andysmiledental.api.constant.ArticleStatus.PUBLISHED AND a.publishedAt <= :now " +
           "AND a.category.categoryId = :categoryId AND a.articleId <> :excludeId " +
           "ORDER BY a.publishedAt DESC")
    Page<Article> findRelated(@Param("categoryId") String categoryId,
                              @Param("excludeId") String excludeId,
                              @Param("now") LocalDateTime now,
                              Pageable pageable);

    // Tăng lượt xem bằng một câu UPDATE riêng: không load entity nên không tăng version,
    // người đang soạn bài sẽ không bị báo xung đột vì có người đọc. Trả về số dòng đã cập nhật
    @Modifying
    @Query(value = "UPDATE article SET view_count = view_count + 1 " +
                   "WHERE slug = :slug AND is_deleted = false AND status = 2 AND published_at <= :now",
           nativeQuery = true)
    int incrementViewCount(@Param("slug") String slug, @Param("now") LocalDateTime now);
}
