package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.ArticleCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ArticleCategoryRepository extends JpaRepository<ArticleCategory, String> {

    // Tất cả danh mục chưa xoá, sắp theo thứ tự hiển thị; service dựng cây cha con từ danh sách này
    @Query("SELECT c FROM ArticleCategory c LEFT JOIN FETCH c.parent LEFT JOIN FETCH c.service " +
           "WHERE c.deleted = false ORDER BY c.sortOrder ASC, c.name ASC")
    List<ArticleCategory> findAllAlive();

    // Tìm danh mục chưa xoá theo id
    Optional<ArticleCategory> findByCategoryIdAndDeletedFalse(String categoryId);

    // Tìm danh mục đang bật theo slug cho trang công khai /chuyen-muc/{slug}
    Optional<ArticleCategory> findBySlugAndActiveTrueAndDeletedFalse(String slug);

    // Kiểm tra slug đã có danh mục chưa xoá nào dùng chưa (unique index chỉ áp cho bản chưa xoá)
    boolean existsBySlugAndDeletedFalse(String slug);

    // Đếm danh mục con chưa xoá của một danh mục, dùng khi chặn xoá và chặn lồng quá 2 cấp
    long countByParentCategoryIdAndDeletedFalse(String parentId);

    // Lấy id các danh mục con đang bật của một danh mục, để trang danh mục cha hiện cả bài của danh mục con
    @Query("SELECT c.categoryId FROM ArticleCategory c " +
           "WHERE c.parent.categoryId = :parentId AND c.active = true AND c.deleted = false")
    List<String> findActiveChildIds(@Param("parentId") String parentId);
}
