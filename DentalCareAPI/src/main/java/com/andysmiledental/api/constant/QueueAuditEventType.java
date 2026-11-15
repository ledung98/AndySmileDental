package com.andysmiledental.api.constant;

public enum QueueAuditEventType {
    CHECKED_IN,
    EARLY_CHECK_IN_OVERRIDE,
    PRIORITY_SET,
    PRIORITY_REMOVED,
    ACCEPTED,
    ACCEPTED_OUT_OF_ORDER,
    TRANSFERRED,
    CANCELLED_AFTER_CHECK_IN
}
