--
-- PostgreSQL database dump
--

\restrict TjczIrBOiFH01xe6Cdnb2XV076fPEh1jjpcSkqUSGofXqamBWD44dARDUVuE0uK

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: account; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account (
    cancel_count integer NOT NULL,
    consecutive_noshow_count integer NOT NULL,
    failed_login_attempts integer NOT NULL,
    is_active boolean NOT NULL,
    is_deleted boolean NOT NULL,
    is_locked boolean NOT NULL,
    noshow_count integer NOT NULL,
    noshow_unlock_count integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    last_login_at timestamp(6) without time zone,
    locked_until timestamp(6) without time zone,
    password_changed_at timestamp(6) without time zone,
    updated_at timestamp(6) without time zone NOT NULL,
    phone_number character varying(15),
    account_id character varying(36) NOT NULL,
    staff_id character varying(36),
    last_login_ip character varying(45),
    email character varying(255),
    password_hash character varying(255) NOT NULL
);


--
-- Name: account_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account_role (
    role_id integer NOT NULL,
    account_id character varying(36) NOT NULL
);


--
-- Name: account_unlock_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account_unlock_log (
    unlocked_at timestamp(6) without time zone NOT NULL,
    account_id character varying(36) NOT NULL,
    id character varying(36) NOT NULL,
    unlocked_by_account_id character varying(36) NOT NULL,
    reason character varying(500)
);


--
-- Name: article; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.article (
    article_id character varying(36) NOT NULL,
    article_type smallint DEFAULT 0 NOT NULL,
    category_id character varying(36),
    author_staff_id character varying(36),
    medical_reviewer_staff_id character varying(36),
    created_by_account_id character varying(36) NOT NULL,
    updated_by_account_id character varying(36),
    published_by_account_id character varying(36),
    title character varying(255) NOT NULL,
    slug character varying(255) NOT NULL,
    excerpt character varying(1000),
    content_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    content_text text,
    reading_minutes smallint,
    cover_image_url character varying(500),
    cover_image_alt character varying(255),
    meta_title character varying(255),
    meta_description character varying(500),
    focus_keyword character varying(150),
    og_image_url character varying(500),
    canonical_url character varying(500),
    noindex boolean DEFAULT false NOT NULL,
    status smallint DEFAULT 0 NOT NULL,
    review_note text,
    published_at timestamp(6) without time zone,
    is_featured boolean DEFAULT false NOT NULL,
    view_count bigint DEFAULT 0 NOT NULL,
    extra jsonb DEFAULT '{}'::jsonb NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    is_deleted boolean DEFAULT false NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    CONSTRAINT ck_article_content_json_object CHECK ((jsonb_typeof(content_json) = 'object'::text)),
    CONSTRAINT ck_article_extra_object CHECK ((jsonb_typeof(extra) = 'object'::text)),
    CONSTRAINT ck_article_published_at CHECK (((status <> 2) OR (published_at IS NOT NULL))),
    CONSTRAINT ck_article_reading_minutes CHECK (((reading_minutes IS NULL) OR (reading_minutes >= 0))),
    CONSTRAINT ck_article_status CHECK (((status >= 0) AND (status <= 3))),
    CONSTRAINT ck_article_type CHECK ((article_type >= 0)),
    CONSTRAINT ck_article_view_count CHECK ((view_count >= 0))
);


--
-- Name: article_category; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.article_category (
    category_id character varying(36) NOT NULL,
    parent_id character varying(36),
    service_id integer,
    name character varying(150) NOT NULL,
    slug character varying(200) NOT NULL,
    description text,
    icon character varying(100),
    cover_image_url character varying(500),
    cover_image_alt character varying(255),
    meta_title character varying(255),
    meta_description character varying(500),
    noindex boolean DEFAULT false NOT NULL,
    show_in_menu boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by_account_id character varying(36) NOT NULL,
    updated_by_account_id character varying(36),
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    CONSTRAINT ck_article_category_not_self_parent CHECK (((parent_id IS NULL) OR ((parent_id)::text <> (category_id)::text)))
);


--
-- Name: booking; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.booking (
    booking_status integer NOT NULL,
    booking_type integer NOT NULL,
    payment_method integer,
    payment_status integer NOT NULL,
    suggested_date date,
    booked_at timestamp(6) without time zone NOT NULL,
    cancelled_at timestamp(6) without time zone,
    checked_in_at timestamp(6) without time zone,
    completed_at timestamp(6) without time zone,
    created_at timestamp(6) without time zone NOT NULL,
    in_progress_at timestamp(6) without time zone,
    updated_at timestamp(6) without time zone NOT NULL,
    booking_code character varying(20) NOT NULL,
    booking_id character varying(36) NOT NULL,
    cancelled_by character varying(36),
    doctor_schedule_id character varying(36),
    patient_profile_id character varying(36) NOT NULL,
    source_treatment_plan_id character varying(36),
    treatment_plan_id character varying(36),
    cancel_reason character varying(500),
    note character varying(500),
    checked_in_by_account_id character varying(36),
    accepted_by_staff_id character varying(36),
    no_charge_reason smallint,
    no_charge_note text,
    version bigint DEFAULT 0 NOT NULL,
    clinical_completed_at timestamp(6) without time zone,
    CONSTRAINT ck_booking_no_charge_reason CHECK (((no_charge_reason IS NULL) OR ((no_charge_reason >= 0) AND (no_charge_reason <= 5))))
);


--
-- Name: booking_status_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.booking_status_history (
    new_status integer NOT NULL,
    old_status integer,
    created_at timestamp(6) without time zone NOT NULL,
    booking_id character varying(36) NOT NULL,
    changed_by_account_id character varying(36),
    id character varying(36) NOT NULL,
    note character varying(500)
);


--
-- Name: demo_seed_registry; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.demo_seed_registry (
    id bigint NOT NULL,
    table_name character varying(50) NOT NULL,
    row_id character varying(64) NOT NULL,
    action character varying(20) DEFAULT 'insert'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text) NOT NULL
);


--
-- Name: demo_seed_registry_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.demo_seed_registry_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: demo_seed_registry_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.demo_seed_registry_id_seq OWNED BY public.demo_seed_registry.id;


--
-- Name: dental_service; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dental_service (
    department_id integer NOT NULL,
    duration_minutes integer NOT NULL,
    is_active boolean NOT NULL,
    is_deleted boolean NOT NULL,
    price numeric(15,2) NOT NULL,
    service_id integer NOT NULL,
    service_type integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    image_url character varying(500),
    description text,
    service_name character varying(255) NOT NULL
);


--
-- Name: dental_service_service_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.dental_service ALTER COLUMN service_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.dental_service_service_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: department; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.department (
    department_id integer NOT NULL,
    is_active boolean NOT NULL,
    is_deleted boolean NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    department_name character varying(150) NOT NULL,
    image_url character varying(500),
    description text
);


--
-- Name: department_department_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.department ALTER COLUMN department_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.department_department_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: district; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.district (
    district_id integer NOT NULL,
    is_deleted boolean NOT NULL,
    province_id integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    district_name character varying(120) NOT NULL
);


--
-- Name: district_district_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.district ALTER COLUMN district_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.district_district_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: doctor_certificate_image; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.doctor_certificate_image (
    display_order integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    id character varying(36) NOT NULL,
    staff_id character varying(36) NOT NULL,
    caption character varying(200),
    image_url character varying(500) NOT NULL
);


--
-- Name: doctor_schedule; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.doctor_schedule (
    confirm_status integer NOT NULL,
    current_slots integer NOT NULL,
    end_time time(0) without time zone NOT NULL,
    is_active boolean NOT NULL,
    max_slots integer NOT NULL,
    room_id integer,
    service_id integer NOT NULL,
    start_time time(0) without time zone NOT NULL,
    status integer NOT NULL,
    work_date date NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    locked_until timestamp(6) without time zone,
    updated_at timestamp(6) without time zone NOT NULL,
    created_by character varying(36),
    doctor_schedule_id character varying(36) NOT NULL,
    doctor_staff_id character varying(36) NOT NULL,
    reject_reason character varying(500)
);


--
-- Name: idempotency_record; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.idempotency_record (
    idempotency_record_id character varying(36) NOT NULL,
    idempotency_key character varying(100) NOT NULL,
    actor_identity character varying(100) NOT NULL,
    command_type character varying(100) NOT NULL,
    payload_hash character(64) NOT NULL,
    status smallint NOT NULL,
    resource_type character varying(100),
    resource_id character varying(36),
    response_status integer,
    response_body text,
    created_at timestamp(6) without time zone NOT NULL,
    completed_at timestamp(6) without time zone,
    expires_at timestamp(6) without time zone NOT NULL,
    CONSTRAINT ck_idempotency_expiry CHECK ((expires_at > created_at)),
    CONSTRAINT ck_idempotency_payload_hash CHECK ((payload_hash ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT ck_idempotency_status CHECK (((status >= 0) AND (status <= 2)))
);


--
-- Name: invoice; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice (
    discount_amount numeric(15,2) NOT NULL,
    final_amount numeric(15,2) NOT NULL,
    is_deposit boolean NOT NULL,
    payment_method integer,
    status integer NOT NULL,
    total_amount numeric(15,2) NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    paid_at timestamp(6) without time zone,
    updated_at timestamp(6) without time zone NOT NULL,
    booking_id character varying(36) NOT NULL,
    invoice_id character varying(36) NOT NULL,
    paid_by_account_id character varying(36),
    payment_schedule_id character varying(36),
    service_order_id character varying(36),
    treatment_session_id character varying(36),
    note character varying(500),
    collection_flow smallint
);


--
-- Name: invoice_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_item (
    quantity integer NOT NULL,
    service_id integer,
    subtotal numeric(15,2) NOT NULL,
    unit_price numeric(15,2) NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    invoice_id character varying(36) NOT NULL,
    invoice_item_id character varying(36) NOT NULL,
    description character varying(500) NOT NULL
);


--
-- Name: medical_record; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_record (
    edited_after_done boolean NOT NULL,
    re_examination_date date,
    service_type integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    last_edited_at timestamp(6) without time zone,
    updated_at timestamp(6) without time zone NOT NULL,
    booking_id character varying(36) NOT NULL,
    doctor_staff_id character varying(36) NOT NULL,
    medical_record_id character varying(36) NOT NULL,
    patient_profile_id character varying(36) NOT NULL,
    treatment_plan_id character varying(36),
    tooth_position character varying(100),
    initial_diagnosis text,
    final_diagnosis text,
    professional_conclusion text,
    follow_up_note text
);


--
-- Name: medical_record_amendment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_record_amendment (
    medical_record_amendment_id character varying(36) NOT NULL,
    medical_record_id character varying(36) NOT NULL,
    doctor_staff_id character varying(36) NOT NULL,
    reason character varying(1000) NOT NULL,
    edited_at timestamp(6) without time zone NOT NULL,
    CONSTRAINT ck_medical_record_amendment_reason CHECK ((btrim((reason)::text) <> ''::text))
);


--
-- Name: nation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nation (
    nation_id integer NOT NULL,
    nation_name character varying(120) NOT NULL
);


--
-- Name: nation_nation_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.nation ALTER COLUMN nation_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.nation_nation_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: notification; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification (
    is_read boolean NOT NULL,
    notification_type integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    read_at timestamp(6) without time zone,
    account_id character varying(36) NOT NULL,
    notification_id character varying(36) NOT NULL,
    reference_id character varying(36),
    content character varying(1000) NOT NULL,
    title character varying(255) NOT NULL
);


--
-- Name: patient; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient (
    date_of_birth date NOT NULL,
    gender integer NOT NULL,
    is_deleted boolean NOT NULL,
    blood_type character varying(5),
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    phone_number character varying(15),
    identity_number character varying(20),
    patient_code character varying(30) NOT NULL,
    patient_id character varying(36) NOT NULL,
    allergy_note character varying(1000),
    email character varying(255),
    full_name character varying(255) NOT NULL,
    medical_history text
);


--
-- Name: patient_booking_preference; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_booking_preference (
    booking_count integer NOT NULL,
    preferred_day_of_week integer NOT NULL,
    preferred_hour integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    id character varying(36) NOT NULL,
    patient_profile_id character varying(36) NOT NULL
);


--
-- Name: patient_profile; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_profile (
    is_default_profile boolean NOT NULL,
    is_deleted boolean NOT NULL,
    is_self boolean NOT NULL,
    nation_id integer,
    relationship_type integer NOT NULL,
    ward_id integer,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    account_id character varying(36),
    patient_id character varying(36) NOT NULL,
    patient_profile_id character varying(36) NOT NULL,
    street_address character varying(255)
);


--
-- Name: payment_schedule; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_schedule (
    amount numeric(15,2) NOT NULL,
    due_date date NOT NULL,
    status integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    paid_at timestamp(6) without time zone,
    updated_at timestamp(6) without time zone NOT NULL,
    payment_schedule_id character varying(36) NOT NULL,
    treatment_plan_id character varying(36) NOT NULL,
    session_label character varying(100) NOT NULL
);


--
-- Name: payment_transaction; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_transaction (
    payment_transaction_id character varying(36) NOT NULL,
    invoice_id character varying(36) NOT NULL,
    gateway smallint NOT NULL,
    request_reference character varying(100) NOT NULL,
    gateway_transaction_reference character varying(100),
    amount numeric(15,2) NOT NULL,
    currency character varying(3) DEFAULT 'VND'::character varying NOT NULL,
    order_info character varying(255) NOT NULL,
    status smallint NOT NULL,
    response_code character varying(50),
    response_message character varying(500),
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    expires_at timestamp(6) without time zone NOT NULL,
    paid_at timestamp(6) without time zone,
    CONSTRAINT ck_payment_transaction_amount CHECK ((amount > (0)::numeric)),
    CONSTRAINT ck_payment_transaction_currency CHECK (((char_length((currency)::text) = 3) AND ((currency)::text = upper((currency)::text)))),
    CONSTRAINT ck_payment_transaction_expiry CHECK ((expires_at > created_at)),
    CONSTRAINT ck_payment_transaction_gateway CHECK ((gateway = 0)),
    CONSTRAINT ck_payment_transaction_paid_at CHECK (((paid_at IS NULL) OR (paid_at >= created_at))),
    CONSTRAINT ck_payment_transaction_status CHECK ((status = ANY (ARRAY[0, 1, 2, 3]))),
    CONSTRAINT ck_payment_transaction_updated_at CHECK ((updated_at >= created_at))
);


--
-- Name: permission; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permission (
    permission_id integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    permission_code character varying(100) NOT NULL,
    description character varying(500)
);


--
-- Name: permission_permission_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.permission ALTER COLUMN permission_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.permission_permission_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: prescription; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescription (
    prescription_id character varying(36) NOT NULL,
    booking_id character varying(36) NOT NULL,
    doctor_staff_id character varying(36) NOT NULL,
    patient_profile_id character varying(36) NOT NULL,
    diagnosis text NOT NULL,
    advice text,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL
);


--
-- Name: prescription_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescription_item (
    prescription_item_id character varying(36) NOT NULL,
    prescription_id character varying(36) NOT NULL,
    medicine_name character varying(255) NOT NULL,
    dosage character varying(100) NOT NULL,
    morning boolean DEFAULT false NOT NULL,
    noon boolean DEFAULT false NOT NULL,
    afternoon boolean DEFAULT false NOT NULL,
    evening boolean DEFAULT false NOT NULL,
    days integer,
    quantity character varying(50),
    note character varying(255),
    sort_order integer NOT NULL,
    CONSTRAINT ck_prescription_item_days CHECK (((days IS NULL) OR ((days >= 1) AND (days <= 365))))
);


--
-- Name: province; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.province (
    is_deleted boolean NOT NULL,
    province_id integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    province_name character varying(120) NOT NULL
);


--
-- Name: province_province_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.province ALTER COLUMN province_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.province_province_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: queue_audit_event; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.queue_audit_event (
    queue_audit_event_id character varying(36) NOT NULL,
    queue_entry_id character varying(36) NOT NULL,
    booking_id character varying(36) NOT NULL,
    event_type smallint NOT NULL,
    actor_account_id character varying(36),
    actor_staff_id character varying(36),
    old_value text,
    new_value text,
    reason character varying(1000),
    created_at timestamp(6) without time zone NOT NULL,
    CONSTRAINT ck_queue_audit_event_actor CHECK ((num_nonnulls(actor_account_id, actor_staff_id) = 1)),
    CONSTRAINT ck_queue_audit_event_type CHECK (((event_type >= 0) AND (event_type <= 7)))
);


--
-- Name: queue_counter; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.queue_counter (
    queue_counter_id character varying(36) NOT NULL,
    doctor_staff_id character varying(36) NOT NULL,
    queue_date date NOT NULL,
    last_number integer NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    CONSTRAINT ck_queue_counter_last_number CHECK ((last_number >= 0)),
    CONSTRAINT ck_queue_counter_version CHECK ((version >= 0))
);


--
-- Name: queue_entry; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.queue_entry (
    queue_entry_id character varying(36) NOT NULL,
    booking_id character varying(36) NOT NULL,
    doctor_staff_id character varying(36) NOT NULL,
    queue_date date NOT NULL,
    queue_number integer NOT NULL,
    status smallint NOT NULL,
    is_priority boolean DEFAULT false NOT NULL,
    priority_reason character varying(500),
    is_late boolean DEFAULT false NOT NULL,
    late_minutes integer,
    is_walk_in boolean NOT NULL,
    early_check_in_override boolean DEFAULT false NOT NULL,
    early_check_in_reason character varying(500),
    accepted_out_of_order boolean DEFAULT false NOT NULL,
    coordination_reason character varying(500),
    entered_at timestamp(6) without time zone NOT NULL,
    left_at timestamp(6) without time zone,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    CONSTRAINT ck_queue_entry_coordination_reason CHECK (((NOT accepted_out_of_order) OR ((coordination_reason IS NOT NULL) AND (btrim((coordination_reason)::text) <> ''::text)))),
    CONSTRAINT ck_queue_entry_early_reason CHECK (((NOT early_check_in_override) OR ((early_check_in_reason IS NOT NULL) AND (btrim((early_check_in_reason)::text) <> ''::text)))),
    CONSTRAINT ck_queue_entry_late_minutes CHECK (((late_minutes IS NULL) OR (late_minutes >= 0))),
    CONSTRAINT ck_queue_entry_number CHECK ((queue_number > 0)),
    CONSTRAINT ck_queue_entry_priority_reason CHECK (((NOT is_priority) OR ((priority_reason IS NOT NULL) AND (btrim((priority_reason)::text) <> ''::text)))),
    CONSTRAINT ck_queue_entry_status CHECK ((status = ANY (ARRAY[0, 1, 2, 3, 4, 5])))
);


--
-- Name: rating; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rating (
    rating_score integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    booking_id character varying(36) NOT NULL,
    doctor_staff_id character varying(36) NOT NULL,
    patient_profile_id character varying(36) NOT NULL,
    rating_id character varying(36) NOT NULL,
    comment character varying(1000)
);


--
-- Name: record_entry; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.record_entry (
    entry_order integer NOT NULL,
    re_examination_date date,
    visit_date date NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    medical_record_id character varying(36) NOT NULL,
    record_entry_id character varying(36) NOT NULL,
    treatment_session_id character varying(36),
    chief_complaint text,
    examination_note text,
    treatment_note text,
    used_materials text
);


--
-- Name: record_entry_braces; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.record_entry_braces (
    overbite_mm numeric(5,2),
    overjet_mm numeric(5,2),
    record_entry_id character varying(36) NOT NULL,
    arch_wire_size character varying(50),
    bracket_type character varying(100),
    adjustment_note text
);


--
-- Name: record_entry_implant; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.record_entry_implant (
    bone_graft_used boolean NOT NULL,
    stage integer,
    torque_ncm numeric(5,2),
    record_entry_id character varying(36) NOT NULL,
    implant_size character varying(50),
    implant_brand character varying(100)
);


--
-- Name: record_entry_single; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.record_entry_single (
    record_entry_id character varying(36) NOT NULL,
    procedure_code character varying(50),
    procedure_detail text
);


--
-- Name: role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role (
    role_id integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    role_name character varying(100) NOT NULL,
    description character varying(500)
);


--
-- Name: role_role_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.role ALTER COLUMN role_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.role_role_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: room; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.room (
    department_id integer NOT NULL,
    is_active boolean NOT NULL,
    is_deleted boolean NOT NULL,
    room_id integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    room_name character varying(100) NOT NULL,
    description character varying(500)
);


--
-- Name: room_room_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.room ALTER COLUMN room_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.room_room_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: service_order; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_order (
    status integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    booking_id character varying(36) NOT NULL,
    doctor_staff_id character varying(36) NOT NULL,
    service_order_id character varying(36) NOT NULL,
    note text,
    collection_flow smallint
);


--
-- Name: service_order_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_order_item (
    estimated_price numeric(15,2) NOT NULL,
    quantity integer NOT NULL,
    service_id integer,
    subtotal numeric(15,2) NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    service_order_id character varying(36) NOT NULL,
    service_order_item_id character varying(36) NOT NULL,
    description character varying(255) NOT NULL
);


--
-- Name: staff; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff (
    date_of_birth date,
    degree integer,
    department_id integer,
    experience_years integer,
    gender integer NOT NULL,
    hire_date date,
    is_active boolean NOT NULL,
    is_deleted boolean NOT NULL,
    is_head_of_department boolean NOT NULL,
    staff_type integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    phone_number character varying(15) NOT NULL,
    identity_number character varying(20),
    staff_id character varying(36) NOT NULL,
    profile_slug character varying(300),
    avatar_url character varying(500),
    cover_image_url character varying(500),
    bio text,
    certifications text,
    education text,
    email character varying(255),
    full_name character varying(255) NOT NULL,
    future_direction text,
    specialization character varying(255)
);


--
-- Name: system_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.system_config (
    updated_at timestamp(6) without time zone NOT NULL,
    config_key character varying(100) NOT NULL,
    config_value character varying(500) NOT NULL,
    description character varying(500)
);


--
-- Name: temporary_user; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.temporary_user (
    is_used boolean NOT NULL,
    otp_attempt_count integer NOT NULL,
    resend_count integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    last_sent_at timestamp(6) without time zone NOT NULL,
    otp_expires_at timestamp(6) without time zone NOT NULL,
    verified_at timestamp(6) without time zone,
    phone_number character varying(15) NOT NULL,
    temporary_user_id character varying(36) NOT NULL,
    ip_address character varying(45),
    otp_hash character varying(64) NOT NULL,
    user_agent character varying(500),
    email character varying(255),
    password_hash character varying(255) NOT NULL
);


--
-- Name: tooth_record; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tooth_record (
    id bigint NOT NULL,
    medical_record_id character varying(36) NOT NULL,
    tooth_number smallint NOT NULL,
    condition character varying(50) NOT NULL,
    notes text,
    recorded_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: tooth_record_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tooth_record_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tooth_record_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tooth_record_id_seq OWNED BY public.tooth_record.id;


--
-- Name: treatment_plan; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.treatment_plan (
    amount_paid numeric(15,2) NOT NULL,
    completed_sessions integer NOT NULL,
    duration_months integer,
    end_date date,
    initial_deposit numeric(15,2) NOT NULL,
    monthly_payment numeric(15,2),
    next_booking_date date,
    plan_type integer NOT NULL,
    start_date date NOT NULL,
    status integer NOT NULL,
    total_amount numeric(15,2) NOT NULL,
    total_sessions integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    doctor_staff_id character varying(36) NOT NULL,
    patient_profile_id character varying(36) NOT NULL,
    treatment_plan_id character varying(36) NOT NULL,
    description text,
    notes text,
    plan_title character varying(255) NOT NULL
);


--
-- Name: treatment_session; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.treatment_session (
    next_session_interval_days integer,
    planned_date date,
    session_fee numeric(15,2) NOT NULL,
    session_order integer NOT NULL,
    status integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    booking_id character varying(36),
    scheduled_booking_id character varying(36),
    treatment_plan_id character varying(36) NOT NULL,
    treatment_session_id character varying(36) NOT NULL,
    actual_notes text,
    follow_up_notes text,
    notes text,
    planned_description text,
    session_label character varying(255) NOT NULL
);


--
-- Name: ward; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ward (
    district_id integer NOT NULL,
    is_deleted boolean NOT NULL,
    ward_id integer NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    ward_name character varying(120) NOT NULL
);


--
-- Name: ward_ward_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ward ALTER COLUMN ward_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.ward_ward_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: xray_image; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xray_image (
    id bigint NOT NULL,
    medical_record_id character varying(36) NOT NULL,
    image_path character varying(500) NOT NULL,
    caption character varying(255),
    uploaded_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: xray_image_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.xray_image_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: xray_image_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.xray_image_id_seq OWNED BY public.xray_image.id;


--
-- Name: demo_seed_registry id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.demo_seed_registry ALTER COLUMN id SET DEFAULT nextval('public.demo_seed_registry_id_seq'::regclass);


--
-- Name: tooth_record id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tooth_record ALTER COLUMN id SET DEFAULT nextval('public.tooth_record_id_seq'::regclass);


--
-- Name: xray_image id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xray_image ALTER COLUMN id SET DEFAULT nextval('public.xray_image_id_seq'::regclass);


--
-- Name: account account_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_email_key UNIQUE (email);


--
-- Name: account account_phone_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_phone_number_key UNIQUE (phone_number);


--
-- Name: account account_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (account_id);


--
-- Name: account_role account_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_role
    ADD CONSTRAINT account_role_pkey PRIMARY KEY (role_id, account_id);


--
-- Name: account account_staff_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_staff_id_key UNIQUE (staff_id);


--
-- Name: account_unlock_log account_unlock_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_unlock_log
    ADD CONSTRAINT account_unlock_log_pkey PRIMARY KEY (id);


--
-- Name: article_category article_category_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_category
    ADD CONSTRAINT article_category_pkey PRIMARY KEY (category_id);


--
-- Name: article article_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article
    ADD CONSTRAINT article_pkey PRIMARY KEY (article_id);


--
-- Name: booking booking_booking_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT booking_booking_code_key UNIQUE (booking_code);


--
-- Name: booking booking_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT booking_pkey PRIMARY KEY (booking_id);


--
-- Name: booking_status_history booking_status_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking_status_history
    ADD CONSTRAINT booking_status_history_pkey PRIMARY KEY (id);


--
-- Name: demo_seed_registry demo_seed_registry_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.demo_seed_registry
    ADD CONSTRAINT demo_seed_registry_pkey PRIMARY KEY (id);


--
-- Name: dental_service dental_service_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dental_service
    ADD CONSTRAINT dental_service_pkey PRIMARY KEY (service_id);


--
-- Name: department department_department_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_department_name_key UNIQUE (department_name);


--
-- Name: department department_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_pkey PRIMARY KEY (department_id);


--
-- Name: district district_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.district
    ADD CONSTRAINT district_pkey PRIMARY KEY (district_id);


--
-- Name: doctor_certificate_image doctor_certificate_image_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctor_certificate_image
    ADD CONSTRAINT doctor_certificate_image_pkey PRIMARY KEY (id);


--
-- Name: doctor_schedule doctor_schedule_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctor_schedule
    ADD CONSTRAINT doctor_schedule_pkey PRIMARY KEY (doctor_schedule_id);


--
-- Name: idempotency_record idempotency_record_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.idempotency_record
    ADD CONSTRAINT idempotency_record_pkey PRIMARY KEY (idempotency_record_id);


--
-- Name: invoice_item invoice_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_item
    ADD CONSTRAINT invoice_item_pkey PRIMARY KEY (invoice_item_id);


--
-- Name: invoice invoice_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT invoice_pkey PRIMARY KEY (invoice_id);


--
-- Name: medical_record_amendment medical_record_amendment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record_amendment
    ADD CONSTRAINT medical_record_amendment_pkey PRIMARY KEY (medical_record_amendment_id);


--
-- Name: medical_record medical_record_booking_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record
    ADD CONSTRAINT medical_record_booking_id_key UNIQUE (booking_id);


--
-- Name: medical_record medical_record_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record
    ADD CONSTRAINT medical_record_pkey PRIMARY KEY (medical_record_id);


--
-- Name: nation nation_nation_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nation
    ADD CONSTRAINT nation_nation_name_key UNIQUE (nation_name);


--
-- Name: nation nation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nation
    ADD CONSTRAINT nation_pkey PRIMARY KEY (nation_id);


--
-- Name: notification notification_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification
    ADD CONSTRAINT notification_pkey PRIMARY KEY (notification_id);


--
-- Name: patient_booking_preference patient_booking_preference_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_booking_preference
    ADD CONSTRAINT patient_booking_preference_pkey PRIMARY KEY (id);


--
-- Name: patient patient_identity_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient
    ADD CONSTRAINT patient_identity_number_key UNIQUE (identity_number);


--
-- Name: patient patient_patient_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient
    ADD CONSTRAINT patient_patient_code_key UNIQUE (patient_code);


--
-- Name: patient patient_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient
    ADD CONSTRAINT patient_pkey PRIMARY KEY (patient_id);


--
-- Name: patient_profile patient_profile_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_profile
    ADD CONSTRAINT patient_profile_pkey PRIMARY KEY (patient_profile_id);


--
-- Name: payment_schedule payment_schedule_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_schedule
    ADD CONSTRAINT payment_schedule_pkey PRIMARY KEY (payment_schedule_id);


--
-- Name: payment_transaction payment_transaction_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transaction
    ADD CONSTRAINT payment_transaction_pkey PRIMARY KEY (payment_transaction_id);


--
-- Name: permission permission_permission_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permission
    ADD CONSTRAINT permission_permission_code_key UNIQUE (permission_code);


--
-- Name: permission permission_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permission
    ADD CONSTRAINT permission_pkey PRIMARY KEY (permission_id);


--
-- Name: prescription prescription_booking_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription
    ADD CONSTRAINT prescription_booking_id_key UNIQUE (booking_id);


--
-- Name: prescription_item prescription_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_item
    ADD CONSTRAINT prescription_item_pkey PRIMARY KEY (prescription_item_id);


--
-- Name: prescription prescription_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription
    ADD CONSTRAINT prescription_pkey PRIMARY KEY (prescription_id);


--
-- Name: province province_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.province
    ADD CONSTRAINT province_pkey PRIMARY KEY (province_id);


--
-- Name: province province_province_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.province
    ADD CONSTRAINT province_province_name_key UNIQUE (province_name);


--
-- Name: queue_audit_event queue_audit_event_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_audit_event
    ADD CONSTRAINT queue_audit_event_pkey PRIMARY KEY (queue_audit_event_id);


--
-- Name: queue_counter queue_counter_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_counter
    ADD CONSTRAINT queue_counter_pkey PRIMARY KEY (queue_counter_id);


--
-- Name: queue_entry queue_entry_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_entry
    ADD CONSTRAINT queue_entry_pkey PRIMARY KEY (queue_entry_id);


--
-- Name: rating rating_booking_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rating
    ADD CONSTRAINT rating_booking_id_key UNIQUE (booking_id);


--
-- Name: rating rating_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rating
    ADD CONSTRAINT rating_pkey PRIMARY KEY (rating_id);


--
-- Name: record_entry_braces record_entry_braces_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.record_entry_braces
    ADD CONSTRAINT record_entry_braces_pkey PRIMARY KEY (record_entry_id);


--
-- Name: record_entry_implant record_entry_implant_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.record_entry_implant
    ADD CONSTRAINT record_entry_implant_pkey PRIMARY KEY (record_entry_id);


--
-- Name: record_entry record_entry_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.record_entry
    ADD CONSTRAINT record_entry_pkey PRIMARY KEY (record_entry_id);


--
-- Name: record_entry_single record_entry_single_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.record_entry_single
    ADD CONSTRAINT record_entry_single_pkey PRIMARY KEY (record_entry_id);


--
-- Name: role role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role
    ADD CONSTRAINT role_pkey PRIMARY KEY (role_id);


--
-- Name: role role_role_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role
    ADD CONSTRAINT role_role_name_key UNIQUE (role_name);


--
-- Name: room room_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room
    ADD CONSTRAINT room_pkey PRIMARY KEY (room_id);


--
-- Name: service_order_item service_order_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_order_item
    ADD CONSTRAINT service_order_item_pkey PRIMARY KEY (service_order_item_id);


--
-- Name: service_order service_order_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_order
    ADD CONSTRAINT service_order_pkey PRIMARY KEY (service_order_id);


--
-- Name: staff staff_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_email_key UNIQUE (email);


--
-- Name: staff staff_identity_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_identity_number_key UNIQUE (identity_number);


--
-- Name: staff staff_phone_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_phone_number_key UNIQUE (phone_number);


--
-- Name: staff staff_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_pkey PRIMARY KEY (staff_id);


--
-- Name: staff staff_profile_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_profile_slug_key UNIQUE (profile_slug);


--
-- Name: system_config system_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_config
    ADD CONSTRAINT system_config_pkey PRIMARY KEY (config_key);


--
-- Name: temporary_user temporary_user_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.temporary_user
    ADD CONSTRAINT temporary_user_pkey PRIMARY KEY (temporary_user_id);


--
-- Name: tooth_record tooth_record_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tooth_record
    ADD CONSTRAINT tooth_record_pkey PRIMARY KEY (id);


--
-- Name: treatment_plan treatment_plan_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_plan
    ADD CONSTRAINT treatment_plan_pkey PRIMARY KEY (treatment_plan_id);


--
-- Name: treatment_session treatment_session_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_session
    ADD CONSTRAINT treatment_session_pkey PRIMARY KEY (treatment_session_id);


--
-- Name: idempotency_record uk_idempotency_actor_command_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.idempotency_record
    ADD CONSTRAINT uk_idempotency_actor_command_key UNIQUE (actor_identity, command_type, idempotency_key);


--
-- Name: payment_transaction uk_payment_transaction_gateway_reference; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transaction
    ADD CONSTRAINT uk_payment_transaction_gateway_reference UNIQUE (gateway, gateway_transaction_reference);


--
-- Name: payment_transaction uk_payment_transaction_request_reference; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transaction
    ADD CONSTRAINT uk_payment_transaction_request_reference UNIQUE (request_reference);


--
-- Name: queue_counter uk_queue_counter_doctor_date; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_counter
    ADD CONSTRAINT uk_queue_counter_doctor_date UNIQUE (doctor_staff_id, queue_date);


--
-- Name: queue_entry uk_queue_entry_doctor_date_number; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_entry
    ADD CONSTRAINT uk_queue_entry_doctor_date_number UNIQUE (doctor_staff_id, queue_date, queue_number);


--
-- Name: patient_booking_preference uq_patient_preference; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_booking_preference
    ADD CONSTRAINT uq_patient_preference UNIQUE (patient_profile_id, preferred_day_of_week, preferred_hour);


--
-- Name: ward ward_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward
    ADD CONSTRAINT ward_pkey PRIMARY KEY (ward_id);


--
-- Name: xray_image xray_image_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xray_image
    ADD CONSTRAINT xray_image_pkey PRIMARY KEY (id);


--
-- Name: idx_article_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_article_category ON public.article USING btree (category_id);


--
-- Name: idx_article_category_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_article_category_parent ON public.article_category USING btree (parent_id);


--
-- Name: idx_article_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_article_created_by ON public.article USING btree (created_by_account_id);


--
-- Name: idx_article_public_list; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_article_public_list ON public.article USING btree (article_type, status, published_at DESC) WHERE (is_deleted = false);


--
-- Name: idx_booking_schedule_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_booking_schedule_status ON public.booking USING btree (doctor_schedule_id, booking_status);


--
-- Name: idx_doctor_schedule_work_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_doctor_schedule_work_date ON public.doctor_schedule USING btree (work_date);


--
-- Name: idx_idempotency_expires_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_idempotency_expires_at ON public.idempotency_record USING btree (expires_at);


--
-- Name: idx_invoice_paid_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_paid_at ON public.invoice USING btree (paid_at) WHERE (status = 2);


--
-- Name: idx_invoice_status_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_status_created ON public.invoice USING btree (status, created_at);


--
-- Name: idx_medical_record_amendment_record_edited; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_record_amendment_record_edited ON public.medical_record_amendment USING btree (medical_record_id, edited_at DESC);


--
-- Name: idx_patient_profile_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_profile_created ON public.patient_profile USING btree (created_at);


--
-- Name: idx_payment_transaction_invoice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_transaction_invoice ON public.payment_transaction USING btree (invoice_id);


--
-- Name: idx_payment_transaction_pending_expiry; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_transaction_pending_expiry ON public.payment_transaction USING btree (expires_at) WHERE (status = 0);


--
-- Name: idx_payment_transaction_status_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_transaction_status_created ON public.payment_transaction USING btree (status, created_at);


--
-- Name: idx_prescription_item_prescription; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescription_item_prescription ON public.prescription_item USING btree (prescription_id);


--
-- Name: idx_prescription_patient_profile; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescription_patient_profile ON public.prescription USING btree (patient_profile_id);


--
-- Name: idx_queue_audit_event_booking_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_queue_audit_event_booking_created ON public.queue_audit_event USING btree (booking_id, created_at DESC);


--
-- Name: idx_queue_entry_doctor_date_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_queue_entry_doctor_date_status ON public.queue_entry USING btree (doctor_staff_id, queue_date, status);


--
-- Name: idx_queue_entry_sort; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_queue_entry_sort ON public.queue_entry USING btree (doctor_staff_id, queue_date, is_priority DESC, entered_at, queue_number) WHERE (status = 0);


--
-- Name: idx_tooth_record_medical_record; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tooth_record_medical_record ON public.tooth_record USING btree (medical_record_id);


--
-- Name: idx_xray_image_medical_record; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xray_image_medical_record ON public.xray_image USING btree (medical_record_id);


--
-- Name: uk_queue_entry_active_booking; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uk_queue_entry_active_booking ON public.queue_entry USING btree (booking_id) WHERE (status = ANY (ARRAY[0, 1]));


--
-- Name: uk_record_entry_medical_record_order; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uk_record_entry_medical_record_order ON public.record_entry USING btree (medical_record_id, entry_order);


--
-- Name: ux_article_category_slug_alive; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_article_category_slug_alive ON public.article_category USING btree (slug) WHERE (is_deleted = false);


--
-- Name: ux_article_slug_alive; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_article_slug_alive ON public.article USING btree (slug) WHERE (is_deleted = false);


--
-- Name: account_role fk1f8y4iy71kb1arff79s71j0dh; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_role
    ADD CONSTRAINT fk1f8y4iy71kb1arff79s71j0dh FOREIGN KEY (account_id) REFERENCES public.account(account_id);


--
-- Name: treatment_plan fk269xuthtqamdqsod1q850incn; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_plan
    ADD CONSTRAINT fk269xuthtqamdqsod1q850incn FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profile(patient_profile_id);


--
-- Name: district fk276utu38g5lgqeth6pwfm3rw2; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.district
    ADD CONSTRAINT fk276utu38g5lgqeth6pwfm3rw2 FOREIGN KEY (province_id) REFERENCES public.province(province_id);


--
-- Name: treatment_session fk2nn28g6mi7ui9hqk4bwnskhw9; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_session
    ADD CONSTRAINT fk2nn28g6mi7ui9hqk4bwnskhw9 FOREIGN KEY (scheduled_booking_id) REFERENCES public.booking(booking_id);


--
-- Name: medical_record fk38q4n88825vewxjwp7xcnnnaa; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record
    ADD CONSTRAINT fk38q4n88825vewxjwp7xcnnnaa FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profile(patient_profile_id);


--
-- Name: payment_schedule fk3xp6bduyisuaq0c2vtgmm1tqx; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_schedule
    ADD CONSTRAINT fk3xp6bduyisuaq0c2vtgmm1tqx FOREIGN KEY (treatment_plan_id) REFERENCES public.treatment_plan(treatment_plan_id);


--
-- Name: invoice fk4jd6uuk7w0d72riyre2w14fl7; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT fk4jd6uuk7w0d72riyre2w14fl7 FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id);


--
-- Name: record_entry fk4oa3ruojrcn4qujvx6okolf21; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.record_entry
    ADD CONSTRAINT fk4oa3ruojrcn4qujvx6okolf21 FOREIGN KEY (medical_record_id) REFERENCES public.medical_record(medical_record_id);


--
-- Name: patient_profile fk5931n74bvjxiu94nngqxd2y5k; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_profile
    ADD CONSTRAINT fk5931n74bvjxiu94nngqxd2y5k FOREIGN KEY (account_id) REFERENCES public.account(account_id);


--
-- Name: invoice fk5cunrih62757jqqm6m2o76viy; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT fk5cunrih62757jqqm6m2o76viy FOREIGN KEY (treatment_session_id) REFERENCES public.treatment_session(treatment_session_id);


--
-- Name: booking fk5d27gr5397abh00v2veeajd1t; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT fk5d27gr5397abh00v2veeajd1t FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profile(patient_profile_id);


--
-- Name: account_unlock_log fk5jbgxiqnqvmeed8re9u117jlk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_unlock_log
    ADD CONSTRAINT fk5jbgxiqnqvmeed8re9u117jlk FOREIGN KEY (account_id) REFERENCES public.account(account_id);


--
-- Name: invoice fk5ye72hviyql7xw5ipgt4ruf82; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT fk5ye72hviyql7xw5ipgt4ruf82 FOREIGN KEY (paid_by_account_id) REFERENCES public.account(account_id);


--
-- Name: staff fk686rqn8cpu4ncey4odd8cw3hm; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT fk686rqn8cpu4ncey4odd8cw3hm FOREIGN KEY (department_id) REFERENCES public.department(department_id);


--
-- Name: rating fk6env65gabkbnarp62bgkx8ra0; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rating
    ADD CONSTRAINT fk6env65gabkbnarp62bgkx8ra0 FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profile(patient_profile_id);


--
-- Name: treatment_plan fk6ro3oksfp6esntp3tlx9aq5a0; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_plan
    ADD CONSTRAINT fk6ro3oksfp6esntp3tlx9aq5a0 FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id);


--
-- Name: patient_profile fk7fionecmaocg9yo81non522v4; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_profile
    ADD CONSTRAINT fk7fionecmaocg9yo81non522v4 FOREIGN KEY (nation_id) REFERENCES public.nation(nation_id);


--
-- Name: doctor_certificate_image fk7ga2fjr9svod0un4mi73thc7j; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctor_certificate_image
    ADD CONSTRAINT fk7ga2fjr9svod0un4mi73thc7j FOREIGN KEY (staff_id) REFERENCES public.staff(staff_id);


--
-- Name: account_unlock_log fk88pmnqtfdj6yqnmnvrbeolet2; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_unlock_log
    ADD CONSTRAINT fk88pmnqtfdj6yqnmnvrbeolet2 FOREIGN KEY (unlocked_by_account_id) REFERENCES public.account(account_id);


--
-- Name: doctor_schedule fk9k5tfe7i4606g7e5h4ah83hk8; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctor_schedule
    ADD CONSTRAINT fk9k5tfe7i4606g7e5h4ah83hk8 FOREIGN KEY (service_id) REFERENCES public.dental_service(service_id);


--
-- Name: article fk_article_author; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article
    ADD CONSTRAINT fk_article_author FOREIGN KEY (author_staff_id) REFERENCES public.staff(staff_id);


--
-- Name: article fk_article_category; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article
    ADD CONSTRAINT fk_article_category FOREIGN KEY (category_id) REFERENCES public.article_category(category_id);


--
-- Name: article_category fk_article_category_created_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_category
    ADD CONSTRAINT fk_article_category_created_by FOREIGN KEY (created_by_account_id) REFERENCES public.account(account_id);


--
-- Name: article_category fk_article_category_parent; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_category
    ADD CONSTRAINT fk_article_category_parent FOREIGN KEY (parent_id) REFERENCES public.article_category(category_id);


--
-- Name: article_category fk_article_category_service; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_category
    ADD CONSTRAINT fk_article_category_service FOREIGN KEY (service_id) REFERENCES public.dental_service(service_id);


--
-- Name: article_category fk_article_category_updated_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_category
    ADD CONSTRAINT fk_article_category_updated_by FOREIGN KEY (updated_by_account_id) REFERENCES public.account(account_id);


--
-- Name: article fk_article_created_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article
    ADD CONSTRAINT fk_article_created_by FOREIGN KEY (created_by_account_id) REFERENCES public.account(account_id);


--
-- Name: article fk_article_medical_reviewer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article
    ADD CONSTRAINT fk_article_medical_reviewer FOREIGN KEY (medical_reviewer_staff_id) REFERENCES public.staff(staff_id);


--
-- Name: article fk_article_published_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article
    ADD CONSTRAINT fk_article_published_by FOREIGN KEY (published_by_account_id) REFERENCES public.account(account_id);


--
-- Name: article fk_article_updated_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article
    ADD CONSTRAINT fk_article_updated_by FOREIGN KEY (updated_by_account_id) REFERENCES public.account(account_id);


--
-- Name: booking fk_booking_accepted_by_staff; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT fk_booking_accepted_by_staff FOREIGN KEY (accepted_by_staff_id) REFERENCES public.staff(staff_id) ON DELETE RESTRICT;


--
-- Name: booking fk_booking_checked_in_by_account; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT fk_booking_checked_in_by_account FOREIGN KEY (checked_in_by_account_id) REFERENCES public.account(account_id) ON DELETE RESTRICT;


--
-- Name: medical_record_amendment fk_medical_record_amendment_doctor; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record_amendment
    ADD CONSTRAINT fk_medical_record_amendment_doctor FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id) ON DELETE RESTRICT;


--
-- Name: medical_record_amendment fk_medical_record_amendment_record; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record_amendment
    ADD CONSTRAINT fk_medical_record_amendment_record FOREIGN KEY (medical_record_id) REFERENCES public.medical_record(medical_record_id) ON DELETE RESTRICT;


--
-- Name: payment_transaction fk_payment_transaction_invoice; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transaction
    ADD CONSTRAINT fk_payment_transaction_invoice FOREIGN KEY (invoice_id) REFERENCES public.invoice(invoice_id) ON DELETE RESTRICT;


--
-- Name: prescription fk_prescription_booking; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription
    ADD CONSTRAINT fk_prescription_booking FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id);


--
-- Name: prescription fk_prescription_doctor; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription
    ADD CONSTRAINT fk_prescription_doctor FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id);


--
-- Name: prescription_item fk_prescription_item_prescription; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_item
    ADD CONSTRAINT fk_prescription_item_prescription FOREIGN KEY (prescription_id) REFERENCES public.prescription(prescription_id) ON DELETE CASCADE;


--
-- Name: prescription fk_prescription_patient_profile; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription
    ADD CONSTRAINT fk_prescription_patient_profile FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profile(patient_profile_id);


--
-- Name: queue_audit_event fk_queue_audit_event_account; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_audit_event
    ADD CONSTRAINT fk_queue_audit_event_account FOREIGN KEY (actor_account_id) REFERENCES public.account(account_id) ON DELETE RESTRICT;


--
-- Name: queue_audit_event fk_queue_audit_event_booking; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_audit_event
    ADD CONSTRAINT fk_queue_audit_event_booking FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id) ON DELETE RESTRICT;


--
-- Name: queue_audit_event fk_queue_audit_event_entry; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_audit_event
    ADD CONSTRAINT fk_queue_audit_event_entry FOREIGN KEY (queue_entry_id) REFERENCES public.queue_entry(queue_entry_id) ON DELETE RESTRICT;


--
-- Name: queue_audit_event fk_queue_audit_event_staff; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_audit_event
    ADD CONSTRAINT fk_queue_audit_event_staff FOREIGN KEY (actor_staff_id) REFERENCES public.staff(staff_id) ON DELETE RESTRICT;


--
-- Name: queue_counter fk_queue_counter_doctor; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_counter
    ADD CONSTRAINT fk_queue_counter_doctor FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id) ON DELETE RESTRICT;


--
-- Name: queue_entry fk_queue_entry_booking; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_entry
    ADD CONSTRAINT fk_queue_entry_booking FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id) ON DELETE RESTRICT;


--
-- Name: queue_entry fk_queue_entry_doctor; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_entry
    ADD CONSTRAINT fk_queue_entry_doctor FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id) ON DELETE RESTRICT;


--
-- Name: service_order_item fka3mw659fei9nufwgfclf01r0t; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_order_item
    ADD CONSTRAINT fka3mw659fei9nufwgfclf01r0t FOREIGN KEY (service_order_id) REFERENCES public.service_order(service_order_id);


--
-- Name: booking fkaaeactrpq6jlh2nvh05im5n3q; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT fkaaeactrpq6jlh2nvh05im5n3q FOREIGN KEY (source_treatment_plan_id) REFERENCES public.treatment_plan(treatment_plan_id);


--
-- Name: booking_status_history fkapa8lf2cfut6lbtoc59s9stry; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking_status_history
    ADD CONSTRAINT fkapa8lf2cfut6lbtoc59s9stry FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id);


--
-- Name: treatment_session fkaxlp0dvl3xdjnh7quo7gr7icg; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_session
    ADD CONSTRAINT fkaxlp0dvl3xdjnh7quo7gr7icg FOREIGN KEY (treatment_plan_id) REFERENCES public.treatment_plan(treatment_plan_id);


--
-- Name: patient_profile fkb622x0x8inur8rr5oscdflpiy; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_profile
    ADD CONSTRAINT fkb622x0x8inur8rr5oscdflpiy FOREIGN KEY (patient_id) REFERENCES public.patient(patient_id);


--
-- Name: medical_record fkbcsc5oepkn9j9acc21jj620n2; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record
    ADD CONSTRAINT fkbcsc5oepkn9j9acc21jj620n2 FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id);


--
-- Name: invoice_item fkbu6tmpd0mtgu9wrw5bj5uv09v; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_item
    ADD CONSTRAINT fkbu6tmpd0mtgu9wrw5bj5uv09v FOREIGN KEY (invoice_id) REFERENCES public.invoice(invoice_id);


--
-- Name: medical_record fkbxja5fi07ktjk5qql4uv8bgnk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record
    ADD CONSTRAINT fkbxja5fi07ktjk5qql4uv8bgnk FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id);


--
-- Name: medical_record fkd0mvs4mynorwwhkmyu1qxwibp; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record
    ADD CONSTRAINT fkd0mvs4mynorwwhkmyu1qxwibp FOREIGN KEY (treatment_plan_id) REFERENCES public.treatment_plan(treatment_plan_id);


--
-- Name: doctor_schedule fkd56yeq2f65ud4i87a5i2kflfe; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctor_schedule
    ADD CONSTRAINT fkd56yeq2f65ud4i87a5i2kflfe FOREIGN KEY (created_by) REFERENCES public.account(account_id);


--
-- Name: patient_booking_preference fkd7i1elmrdbtyk5rljp4j4x3hw; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_booking_preference
    ADD CONSTRAINT fkd7i1elmrdbtyk5rljp4j4x3hw FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profile(patient_profile_id);


--
-- Name: doctor_schedule fkdxt1nwhmj0xyd3gwgsl25xcr4; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctor_schedule
    ADD CONSTRAINT fkdxt1nwhmj0xyd3gwgsl25xcr4 FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id);


--
-- Name: invoice_item fke29xa4hm2wbnyd9cf9vp26kky; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_item
    ADD CONSTRAINT fke29xa4hm2wbnyd9cf9vp26kky FOREIGN KEY (service_id) REFERENCES public.dental_service(service_id);


--
-- Name: service_order fke8bo4feo5sem7qtapytmomrgp; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_order
    ADD CONSTRAINT fke8bo4feo5sem7qtapytmomrgp FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id);


--
-- Name: booking_status_history fkf1ydo2lt382cebesyw0dm1r7y; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking_status_history
    ADD CONSTRAINT fkf1ydo2lt382cebesyw0dm1r7y FOREIGN KEY (changed_by_account_id) REFERENCES public.account(account_id);


--
-- Name: room fkfbxs68qt7hfp6rkqan2eqbtyq; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room
    ADD CONSTRAINT fkfbxs68qt7hfp6rkqan2eqbtyq FOREIGN KEY (department_id) REFERENCES public.department(department_id);


--
-- Name: record_entry fkh4s258soiic3q2ayq2ni4lt5e; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.record_entry
    ADD CONSTRAINT fkh4s258soiic3q2ayq2ni4lt5e FOREIGN KEY (treatment_session_id) REFERENCES public.treatment_session(treatment_session_id);


--
-- Name: invoice fkh5g42mhgiax0jeyixrm016vit; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT fkh5g42mhgiax0jeyixrm016vit FOREIGN KEY (service_order_id) REFERENCES public.service_order(service_order_id);


--
-- Name: service_order_item fkh8labsloxykcwxglrud28wp9i; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_order_item
    ADD CONSTRAINT fkh8labsloxykcwxglrud28wp9i FOREIGN KEY (service_id) REFERENCES public.dental_service(service_id);


--
-- Name: service_order fkh9dumgfnyrwvv8d96i3j02hn0; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_order
    ADD CONSTRAINT fkh9dumgfnyrwvv8d96i3j02hn0 FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id);


--
-- Name: notification fkj0b1ncedmpl7sx7t7o54t26v2; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification
    ADD CONSTRAINT fkj0b1ncedmpl7sx7t7o54t26v2 FOREIGN KEY (account_id) REFERENCES public.account(account_id);


--
-- Name: patient_profile fkj93i25fgdrsq3m63vsul7t1ep; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_profile
    ADD CONSTRAINT fkj93i25fgdrsq3m63vsul7t1ep FOREIGN KEY (ward_id) REFERENCES public.ward(ward_id);


--
-- Name: booking fkjobqk7viejxo7v74ftc4h4myo; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT fkjobqk7viejxo7v74ftc4h4myo FOREIGN KEY (treatment_plan_id) REFERENCES public.treatment_plan(treatment_plan_id);


--
-- Name: rating fkkb6anuu408a7njo1apxc8ykd4; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rating
    ADD CONSTRAINT fkkb6anuu408a7njo1apxc8ykd4 FOREIGN KEY (doctor_staff_id) REFERENCES public.staff(staff_id);


--
-- Name: record_entry_single fkkely0c1yy88ypy8ha29j6tlc7; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.record_entry_single
    ADD CONSTRAINT fkkely0c1yy88ypy8ha29j6tlc7 FOREIGN KEY (record_entry_id) REFERENCES public.record_entry(record_entry_id);


--
-- Name: dental_service fklhyx671tahp2hvqqv2euukc8y; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dental_service
    ADD CONSTRAINT fklhyx671tahp2hvqqv2euukc8y FOREIGN KEY (department_id) REFERENCES public.department(department_id);


--
-- Name: booking fklpwl2k6d7obp0qlqb802xpw82; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT fklpwl2k6d7obp0qlqb802xpw82 FOREIGN KEY (cancelled_by) REFERENCES public.account(account_id);


--
-- Name: account fknawek0e0lorgo4u32eylhm522; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT fknawek0e0lorgo4u32eylhm522 FOREIGN KEY (staff_id) REFERENCES public.staff(staff_id);


--
-- Name: doctor_schedule fko2e9jigbkyqg9pi37kw3o9f66; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctor_schedule
    ADD CONSTRAINT fko2e9jigbkyqg9pi37kw3o9f66 FOREIGN KEY (room_id) REFERENCES public.room(room_id);


--
-- Name: treatment_session fkqwguscoius2e9vge7r2tbvjy; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_session
    ADD CONSTRAINT fkqwguscoius2e9vge7r2tbvjy FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id);


--
-- Name: invoice fkrch2yjeojq0tfujs4ksjh7qpf; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT fkrch2yjeojq0tfujs4ksjh7qpf FOREIGN KEY (payment_schedule_id) REFERENCES public.payment_schedule(payment_schedule_id);


--
-- Name: booking fkrdlfw8dlowcde75tamyuqfsc9; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT fkrdlfw8dlowcde75tamyuqfsc9 FOREIGN KEY (doctor_schedule_id) REFERENCES public.doctor_schedule(doctor_schedule_id);


--
-- Name: record_entry_implant fkrlage8qy5q1u75t2vu8k2rjg4; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.record_entry_implant
    ADD CONSTRAINT fkrlage8qy5q1u75t2vu8k2rjg4 FOREIGN KEY (record_entry_id) REFERENCES public.record_entry(record_entry_id);


--
-- Name: account_role fkrs2s3m3039h0xt8d5yhwbuyam; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_role
    ADD CONSTRAINT fkrs2s3m3039h0xt8d5yhwbuyam FOREIGN KEY (role_id) REFERENCES public.role(role_id);


--
-- Name: ward fkslko72wj5nauqvsgefqkvwpsb; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ward
    ADD CONSTRAINT fkslko72wj5nauqvsgefqkvwpsb FOREIGN KEY (district_id) REFERENCES public.district(district_id);


--
-- Name: rating fksxjfkf3kxooiimj82b64wmgrx; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rating
    ADD CONSTRAINT fksxjfkf3kxooiimj82b64wmgrx FOREIGN KEY (booking_id) REFERENCES public.booking(booking_id);


--
-- Name: record_entry_braces fkt85rpt7m0ic26m930s5g3wvur; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.record_entry_braces
    ADD CONSTRAINT fkt85rpt7m0ic26m930s5g3wvur FOREIGN KEY (record_entry_id) REFERENCES public.record_entry(record_entry_id);


--
-- Name: tooth_record tooth_record_medical_record_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tooth_record
    ADD CONSTRAINT tooth_record_medical_record_id_fkey FOREIGN KEY (medical_record_id) REFERENCES public.medical_record(medical_record_id);


--
-- Name: xray_image xray_image_medical_record_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xray_image
    ADD CONSTRAINT xray_image_medical_record_id_fkey FOREIGN KEY (medical_record_id) REFERENCES public.medical_record(medical_record_id);


--
-- PostgreSQL database dump complete
--

\unrestrict TjczIrBOiFH01xe6Cdnb2XV076fPEh1jjpcSkqUSGofXqamBWD44dARDUVuE0uK

