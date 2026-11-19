package com.andysmiledental.api.dto.request.queue;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UpdateQueuePriorityRequest {

    @NotNull(message = "Trạng thái ưu tiên là bắt buộc")
    private Boolean priority;

    @NotBlank(message = "Lý do ưu tiên là bắt buộc")
    @Size(max = 500, message = "Lý do ưu tiên không được vượt quá 500 ký tự")
    private String reason;
}
