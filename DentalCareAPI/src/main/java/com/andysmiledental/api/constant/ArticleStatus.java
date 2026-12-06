package com.andysmiledental.api.constant;

/*
 * Trạng thái bài viết, lưu ordinal: 0 DRAFT (Nháp), 1 PENDING_REVIEW (Chờ duyệt), 2 PUBLISHED (Đã đăng), 3 HIDDEN (Ẩn).
 * Không đổi thứ tự vì DB có CHECK status 0..3. Hẹn giờ đăng là PUBLISHED với publishedAt ở tương lai.
 */
public enum ArticleStatus {
    DRAFT, PENDING_REVIEW, PUBLISHED, HIDDEN
}
