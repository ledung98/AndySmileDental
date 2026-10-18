package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.io.Serializable;

@Entity
@Table(name = "account_role")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@IdClass(AccountRole.AccountRoleId.class)
public class AccountRole {

    @Id
    @Column(name = "account_id", length = 36)
    private String accountId;

    @Id
    @Column(name = "role_id")
    private Integer roleId;

    // Composite key class
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AccountRoleId implements Serializable {
        private String accountId;
        private Integer roleId;
    }
}
