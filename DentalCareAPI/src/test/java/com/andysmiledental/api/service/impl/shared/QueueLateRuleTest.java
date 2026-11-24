package com.andysmiledental.api.service.impl.shared;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

/** TASK-C6: quy tắc đến trễ BDL-07, trễ hơn 10 phút mới gắn cờ LATE. */
class QueueLateRuleTest {

    private static final LocalDateTime SLOT_START = LocalDateTime.of(2026, 11, 28, 8, 30);

    /** Check-in đúng giờ: 0 phút, không LATE. */
    @Test
    void onTime() {
        int minutes = QueueCommandService.computeLateMinutes(SLOT_START, SLOT_START);
        assertThat(minutes).isZero();
        assertThat(QueueCommandService.isLate(minutes)).isFalse();
    }

    /** Trễ đúng 10 phút: chưa LATE. */
    @Test
    void tenMinutesLateIsNotLate() {
        int minutes = QueueCommandService.computeLateMinutes(SLOT_START, SLOT_START.plusMinutes(10));
        assertThat(minutes).isEqualTo(10);
        assertThat(QueueCommandService.isLate(minutes)).isFalse();
    }

    /** Trễ 10 phút 59 giây vẫn tính 10 phút, chưa LATE. */
    @Test
    void tenMinutesFiftyNineSecondsIsNotLate() {
        int minutes = QueueCommandService.computeLateMinutes(SLOT_START, SLOT_START.plusMinutes(10).plusSeconds(59));
        assertThat(minutes).isEqualTo(10);
        assertThat(QueueCommandService.isLate(minutes)).isFalse();
    }

    /** Trễ 11 phút: LATE. */
    @Test
    void elevenMinutesLateIsLate() {
        int minutes = QueueCommandService.computeLateMinutes(SLOT_START, SLOT_START.plusMinutes(11));
        assertThat(minutes).isEqualTo(11);
        assertThat(QueueCommandService.isLate(minutes)).isTrue();
    }

    /** Đến sớm: 0 phút, không LATE. */
    @Test
    void earlyArrivalIsZero() {
        int minutes = QueueCommandService.computeLateMinutes(SLOT_START, SLOT_START.minusMinutes(25));
        assertThat(minutes).isZero();
        assertThat(QueueCommandService.isLate(minutes)).isFalse();
    }
}
