package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.SystemConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SystemConfigRepository extends JpaRepository<SystemConfig, String> {
    // JpaRepository<SystemConfig, String> vì PK là config_key kiểu String
    // findById(key), findAll(), save() dùng thẳng từ JpaRepository
}

