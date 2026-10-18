package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "nation")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Nation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "nation_id")
    private Integer nationId;

    @Column(name = "nation_name", nullable = false, unique = true, length = 120)
    private String nationName;
}
