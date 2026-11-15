package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.QueueAuditEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QueueAuditEventRepository extends JpaRepository<QueueAuditEvent, String> {
}
