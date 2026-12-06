package com.andysmiledental.api.dto.request.article;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/* Admin trả bài chờ duyệt về Nháp kèm lý do cho người soạn */
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class RejectArticleRequest {

    @NotBlank(message = "Vui lòng ghi lý do trả bài")
    @Size(max = 2000, message = "Lý do tối đa 2000 ký tự")
    private String note;
}
