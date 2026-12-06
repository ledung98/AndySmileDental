package com.andysmiledental.api.service;

import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.service.impl.shared.ArticleContentProcessor;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ArticleContentProcessorTest {

    private final ArticleContentProcessor processor = new ArticleContentProcessor();

    // Dựng một doc TipTap gồm H2 và một đoạn có link
    private static String doc(String paragraph, String href) {
        return """
                {"type":"doc","content":[
                  {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Niềng răng là gì?"}]},
                  {"type":"paragraph","content":[
                    {"type":"text","text":"%s"},
                    {"type":"text","text":"Xem thêm","marks":[{"type":"link","attrs":{"href":"%s"}}]}
                  ]}
                ]}
                """.formatted(paragraph, href);
    }

    @Test
    @DisplayName("Rút chữ thuần giữ khoảng cách giữa các khối và tính phút đọc")
    void process_extractsTextAndMinutes() {
        ArticleContentProcessor.Result result = processor.process(doc("Niềng răng giúp răng đều.", "https://andysmile.vn"));
        assertThat(result.plainText()).isEqualTo("Niềng răng là gì? Niềng răng giúp răng đều. Xem thêm");
        assertThat(result.readingMinutes()).isEqualTo((short) 1);
    }

    @Test
    @DisplayName("Bài 450 từ đọc 3 phút")
    void process_readingMinutesRoundsUp() {
        String words = "chữ ".repeat(447).trim();
        assertThat(processor.process(doc(words, "/bai-viet")).readingMinutes()).isEqualTo((short) 3);
    }

    @Test
    @DisplayName("Chặn link javascript và link bắt đầu bằng //")
    void process_rejectsUnsafeLinks() {
        assertThatThrownBy(() -> processor.process(doc("a", "javascript:alert(1)")))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> processor.process(doc("a", "//evil.example")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("Chặn ảnh không phải https")
    void process_rejectsNonHttpsImage() {
        String json = "{\"type\":\"doc\",\"content\":[{\"type\":\"image\",\"attrs\":{\"src\":\"data:image/png;base64,AAA\"}}]}";
        assertThatThrownBy(() -> processor.process(json)).isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("Chặn JSON hỏng và JSON không phải doc của TipTap")
    void process_rejectsInvalidStructure() {
        assertThatThrownBy(() -> processor.process("{not json")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> processor.process("[1,2]")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> processor.process("{\"type\":\"paragraph\"}")).isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("Doc rỗng cho chữ rỗng và 0 phút")
    void process_emptyDoc() {
        ArticleContentProcessor.Result result = processor.process("{\"type\":\"doc\",\"content\":[]}");
        assertThat(result.plainText()).isEmpty();
        assertThat(result.readingMinutes()).isEqualTo((short) 0);
    }
}
