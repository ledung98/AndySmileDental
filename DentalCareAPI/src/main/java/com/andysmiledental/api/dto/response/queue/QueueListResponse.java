package com.andysmiledental.api.dto.response.queue;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QueueListResponse {
    private LocalDate queueDate;
    private List<QueueEntryResponse> entries;
    private List<QueueEntryResponse> calledPatients;
    private QueueEntryResponse nextPatient;
}
