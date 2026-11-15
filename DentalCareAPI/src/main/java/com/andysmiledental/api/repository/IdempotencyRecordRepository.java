package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.IdempotencyRecord;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface IdempotencyRecordRepository extends JpaRepository<IdempotencyRecord, String> {

    /** Lấy và khóa bản ghi idempotency theo actor, command và key để chống xử lý lặp. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT ir FROM IdempotencyRecord ir
            WHERE ir.actorIdentity = :actorIdentity
              AND ir.commandType = :commandType
              AND ir.idempotencyKey = :idempotencyKey
            """)
    Optional<IdempotencyRecord> findCommandWithLock(
            @Param("actorIdentity") String actorIdentity,
            @Param("commandType") String commandType,
            @Param("idempotencyKey") String idempotencyKey
    );
}
