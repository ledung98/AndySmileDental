package com.andysmiledental.api.util;

import java.text.Normalizer;
import java.util.Locale;
import java.util.function.Predicate;
import java.util.regex.Pattern;

/*
 * Sinh slug (đường dẫn thân thiện) từ tiếng Việt, dùng chung cho hồ sơ bác sĩ, bài viết và danh mục.
 * Quy tắc ở doc/ke-hoach/article-module.md mục 5.4.
 */
public final class SlugUtil {

    // Độ dài tối đa của phần slug gốc, chưa tính đuôi -2, -3 khi trùng
    public static final int MAX_LENGTH = 80;

    // Các dấu thanh, dấu mũ, dấu móc sau khi tách bằng NFD (ví dụ ư thành u cộng dấu móc)
    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{M}+");

    // Mọi chuỗi ký tự không phải chữ thường hoặc số
    private static final Pattern NON_ALNUM = Pattern.compile("[^a-z0-9]+");

    private SlugUtil() {
    }

    // Chuyển chuỗi bất kỳ thành slug: bỏ dấu, đ thành d, viết thường, ký tự lạ thành một dấu gạch nối,
    // bỏ gạch ở hai đầu, cắt tối đa MAX_LENGTH ký tự ở ranh giới từ. Chuỗi rỗng hoặc toàn ký tự lạ trả về ""
    public static String toSlug(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        // đ và Đ không tách được bằng NFD nên phải thay tay trước
        String text = input.trim().replace('đ', 'd').replace('Đ', 'D');
        text = Normalizer.normalize(text, Normalizer.Form.NFD);
        text = COMBINING_MARKS.matcher(text).replaceAll("");
        text = text.toLowerCase(Locale.ROOT);
        text = NON_ALNUM.matcher(text).replaceAll("-");
        text = stripHyphens(text);
        return truncateAtWord(text);
    }

    // Sinh slug không trùng: thử slug gốc, nếu exists báo đã có thì thử -2, -3... cho tới khi còn trống.
    // fallback dùng khi input không sinh ra được slug nào (ví dụ toàn ký tự đặc biệt)
    public static String uniqueSlug(String input, String fallback, Predicate<String> exists) {
        String base = toSlug(input);
        if (base.isEmpty()) {
            base = toSlug(fallback);
        }
        if (base.isEmpty()) {
            throw new IllegalArgumentException("Không sinh được slug từ dữ liệu đã nhập");
        }
        String candidate = base;
        int suffix = 2;
        while (exists.test(candidate)) {
            candidate = base + "-" + suffix;
            suffix++;
        }
        return candidate;
    }

    // Bỏ dấu gạch nối thừa ở đầu và cuối chuỗi
    private static String stripHyphens(String text) {
        int start = 0;
        int end = text.length();
        while (start < end && text.charAt(start) == '-') {
            start++;
        }
        while (end > start && text.charAt(end - 1) == '-') {
            end--;
        }
        return text.substring(start, end);
    }

    // Cắt slug dài quá MAX_LENGTH tại dấu gạch nối gần nhất để không cắt đôi một từ;
    // nếu từ đầu tiên đã dài hơn giới hạn thì đành cắt cứng
    private static String truncateAtWord(String slug) {
        if (slug.length() <= MAX_LENGTH) {
            return slug;
        }
        // Ký tự ngay sau điểm cắt là gạch nối nghĩa là điểm cắt đã nằm đúng ranh giới từ
        if (slug.charAt(MAX_LENGTH) == '-') {
            return slug.substring(0, MAX_LENGTH);
        }
        int lastHyphen = slug.lastIndexOf('-', MAX_LENGTH);
        String cut = lastHyphen > 0 ? slug.substring(0, lastHyphen) : slug.substring(0, MAX_LENGTH);
        return stripHyphens(cut);
    }
}
