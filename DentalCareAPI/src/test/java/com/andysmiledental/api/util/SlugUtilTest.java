package com.andysmiledental.api.util;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SlugUtilTest {

    @Test
    @DisplayName("Bỏ dấu tiếng Việt, đ thành d, ký tự lạ thành một gạch nối")
    void toSlug_vietnameseTitle() {
        assertThat(SlugUtil.toSlug("Niềng răng mắc cài: giá bao nhiêu năm 2026?"))
                .isEqualTo("nieng-rang-mac-cai-gia-bao-nhieu-nam-2026");
        assertThat(SlugUtil.toSlug("Đặng Thị Ưng Ơn")).isEqualTo("dang-thi-ung-on");
        assertThat(SlugUtil.toSlug("  --Răng   khôn (mọc lệch) & đau!!  ")).isEqualTo("rang-khon-moc-lech-dau");
    }

    @Test
    @DisplayName("Chuỗi rỗng hoặc toàn ký tự lạ trả về chuỗi rỗng")
    void toSlug_emptyInput() {
        assertThat(SlugUtil.toSlug(null)).isEmpty();
        assertThat(SlugUtil.toSlug("   ")).isEmpty();
        assertThat(SlugUtil.toSlug("?!@#")).isEmpty();
    }

    @Test
    @DisplayName("Slug dài bị cắt ở ranh giới từ, không vượt quá giới hạn")
    void toSlug_truncateAtWord() {
        String longTitle = "Hướng dẫn chăm sóc răng miệng sau khi niềng răng mắc cài kim loại cho người mới bắt đầu tại nhà";
        String slug = SlugUtil.toSlug(longTitle);
        assertThat(slug.length()).isLessThanOrEqualTo(SlugUtil.MAX_LENGTH);
        assertThat(slug).doesNotEndWith("-");
        assertThat(slug.replace("-", " ") + " ")
                .isSubstringOf("huong dan cham soc rang mieng sau khi nieng rang mac cai kim loai cho nguoi moi bat dau tai nha ");
    }

    @Test
    @DisplayName("Trùng slug thì thêm đuôi -2, -3")
    void uniqueSlug_appendsSuffix() {
        Set<String> taken = Set.of("nguyen-van-a", "nguyen-van-a-2");
        assertThat(SlugUtil.uniqueSlug("Nguyễn Văn A", "bac-si", taken::contains)).isEqualTo("nguyen-van-a-3");
        assertThat(SlugUtil.uniqueSlug("Trần Thị B", "bac-si", taken::contains)).isEqualTo("tran-thi-b");
    }

    @Test
    @DisplayName("Không sinh được slug thì dùng fallback, fallback cũng rỗng thì báo lỗi")
    void uniqueSlug_fallback() {
        assertThat(SlugUtil.uniqueSlug("???", "bac-si", s -> false)).isEqualTo("bac-si");
        assertThatThrownBy(() -> SlugUtil.uniqueSlug("???", "", s -> false))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
