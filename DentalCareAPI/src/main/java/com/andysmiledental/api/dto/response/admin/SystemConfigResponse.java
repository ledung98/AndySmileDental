package com.andysmiledental.api.dto.response.admin;

import lombok.*;
import java.time.LocalDateTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class SystemConfigResponse {
    private String configKey;
    private String configValue;
    private String description;
    private LocalDateTime updatedAt;
}

