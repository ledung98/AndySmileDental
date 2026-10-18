package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface RoleRepository extends JpaRepository<Role, Integer> {

    // Tìm role theo tên để gán cho account mới
    Optional<Role> findByRoleName(String roleName);
}
