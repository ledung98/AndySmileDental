package com.andysmiledental.api.dto.request.article;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/* Admin đăng bài. publishAt null là đăng ngay; giờ ở tương lai là hẹn giờ đăng (giờ Việt Nam) */
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class PublishArticleRequest {

    private LocalDateTime publishAt;
}
