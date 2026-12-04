-- Tạo hai bảng đơn thuốc đã được duyệt cho mỗi ca khám.
-- Chạy file này trên database hiện có trước khi bật Backend vì ddl-auto=validate.
-- Có thể chạy lại file, các bảng và index đã tồn tại sẽ được giữ nguyên.

CREATE TABLE IF NOT EXISTS public.prescription (
    prescription_id varchar(36) CONSTRAINT prescription_pkey PRIMARY KEY,
    booking_id varchar(36) NOT NULL CONSTRAINT prescription_booking_id_key UNIQUE,
    doctor_staff_id varchar(36) NOT NULL,
    patient_profile_id varchar(36) NOT NULL,
    diagnosis text NOT NULL,
    advice text,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    CONSTRAINT fk_prescription_booking FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id),
    CONSTRAINT fk_prescription_doctor FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id),
    CONSTRAINT fk_prescription_patient_profile FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profile(patient_profile_id)
);

CREATE TABLE IF NOT EXISTS public.prescription_item (
    prescription_item_id varchar(36) CONSTRAINT prescription_item_pkey PRIMARY KEY,
    prescription_id varchar(36) NOT NULL,
    medicine_name varchar(255) NOT NULL,
    dosage varchar(100) NOT NULL,
    morning boolean DEFAULT false NOT NULL,
    noon boolean DEFAULT false NOT NULL,
    afternoon boolean DEFAULT false NOT NULL,
    evening boolean DEFAULT false NOT NULL,
    days integer,
    quantity varchar(50),
    note varchar(255),
    sort_order integer NOT NULL,
    CONSTRAINT ck_prescription_item_days CHECK (days IS NULL OR days BETWEEN 1 AND 365),
    CONSTRAINT fk_prescription_item_prescription FOREIGN KEY (prescription_id)
        REFERENCES public.prescription(prescription_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_prescription_patient_profile
    ON public.prescription USING btree (patient_profile_id);

CREATE INDEX IF NOT EXISTS idx_prescription_item_prescription
    ON public.prescription_item USING btree (prescription_id);
