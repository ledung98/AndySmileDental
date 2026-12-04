package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.PrescriptionItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PrescriptionItemRepository extends JpaRepository<PrescriptionItem, String> {

    // Gợi ý tối đa 20 tên thuốc đã kê, không phân biệt chữ hoa và chữ thường.
    @Query(value = """
            SELECT DISTINCT medicine_name
            FROM public.prescription_item
            WHERE medicine_name ILIKE '%' || :keyword || '%'
            ORDER BY medicine_name
            LIMIT 20
            """, nativeQuery = true)
    List<String> findDistinctMedicineNames(@Param("keyword") String keyword);
}
