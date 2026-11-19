package com.andysmiledental.api.dto.response.queue;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QueuePriorityResponse {
    private String queueEntryId;
    private Integer queueNumber;
    private boolean priority;
    private String priorityReason;
}
