-- Tạo hai bảng cho module Bài viết: article_category (danh mục) và article (bài viết, trang).
-- Thiết kế chi tiết: doc/ke-hoach/article-module.md mục 4.
-- Chạy file này trên database hiện có (local và Neon) TRƯỚC khi push code Backend có entity mới, vì ddl-auto=validate.
-- Có thể chạy lại file: bảng, index và dữ liệu mẫu đã tồn tại sẽ được giữ nguyên.

-- Dữ liệu mẫu có tiếng Việt: ép UTF8 để psql trên Windows không đọc file theo bảng mã WIN1258
SET client_encoding = 'UTF8';

BEGIN;

-- Danh mục bài viết, tối đa 2 cấp (kiểm ở Java). show_in_menu dùng cho menu header mức 2.
CREATE TABLE IF NOT EXISTS public.article_category (
    category_id varchar(36) CONSTRAINT article_category_pkey PRIMARY KEY,
    parent_id varchar(36),
    service_id integer,
    name varchar(150) NOT NULL,
    slug varchar(200) NOT NULL,
    description text,
    icon varchar(100),
    cover_image_url varchar(500),
    cover_image_alt varchar(255),
    meta_title varchar(255),
    meta_description varchar(500),
    noindex boolean DEFAULT false NOT NULL,
    show_in_menu boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    is_deleted boolean DEFAULT false NOT NULL,
    created_by_account_id varchar(36) NOT NULL,
    updated_by_account_id varchar(36),
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    CONSTRAINT ck_article_category_not_self_parent CHECK (parent_id IS NULL OR parent_id <> category_id),
    CONSTRAINT fk_article_category_parent FOREIGN KEY (parent_id) REFERENCES public.article_category(category_id),
    CONSTRAINT fk_article_category_service FOREIGN KEY (service_id) REFERENCES public.dental_service(service_id),
    CONSTRAINT fk_article_category_created_by FOREIGN KEY (created_by_account_id) REFERENCES public.account(account_id),
    CONSTRAINT fk_article_category_updated_by FOREIGN KEY (updated_by_account_id) REFERENCES public.account(account_id)
);

-- Slug không trùng trong các danh mục chưa xoá; danh mục đã xoá mềm nhả slug cho bản mới
CREATE UNIQUE INDEX IF NOT EXISTS ux_article_category_slug_alive
    ON public.article_category USING btree (slug) WHERE (is_deleted = false);

CREATE INDEX IF NOT EXISTS idx_article_category_parent
    ON public.article_category USING btree (parent_id);

-- Bài viết (article_type 0) và trang tĩnh như Giới thiệu (article_type 1).
-- status: 0 Nháp, 1 Chờ duyệt, 2 Đã đăng, 3 Ẩn. Hẹn giờ đăng = status 2 với published_at ở tương lai.
CREATE TABLE IF NOT EXISTS public.article (
    article_id varchar(36) CONSTRAINT article_pkey PRIMARY KEY,
    article_type smallint DEFAULT 0 NOT NULL,
    category_id varchar(36),
    author_staff_id varchar(36),
    medical_reviewer_staff_id varchar(36),
    created_by_account_id varchar(36) NOT NULL,
    updated_by_account_id varchar(36),
    published_by_account_id varchar(36),
    title varchar(255) NOT NULL,
    slug varchar(255) NOT NULL,
    excerpt varchar(1000),
    content_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    content_text text,
    reading_minutes smallint,
    cover_image_url varchar(500),
    cover_image_alt varchar(255),
    meta_title varchar(255),
    meta_description varchar(500),
    focus_keyword varchar(150),
    og_image_url varchar(500),
    canonical_url varchar(500),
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
    CONSTRAINT ck_article_type CHECK (article_type >= 0),
    CONSTRAINT ck_article_status CHECK (status >= 0 AND status <= 3),
    CONSTRAINT ck_article_published_at CHECK (status <> 2 OR published_at IS NOT NULL),
    CONSTRAINT ck_article_view_count CHECK (view_count >= 0),
    CONSTRAINT ck_article_reading_minutes CHECK (reading_minutes IS NULL OR reading_minutes >= 0),
    CONSTRAINT ck_article_content_json_object CHECK (jsonb_typeof(content_json) = 'object'),
    CONSTRAINT ck_article_extra_object CHECK (jsonb_typeof(extra) = 'object'),
    CONSTRAINT fk_article_category FOREIGN KEY (category_id) REFERENCES public.article_category(category_id),
    CONSTRAINT fk_article_author FOREIGN KEY (author_staff_id) REFERENCES public.staff(staff_id),
    CONSTRAINT fk_article_medical_reviewer FOREIGN KEY (medical_reviewer_staff_id) REFERENCES public.staff(staff_id),
    CONSTRAINT fk_article_created_by FOREIGN KEY (created_by_account_id) REFERENCES public.account(account_id),
    CONSTRAINT fk_article_updated_by FOREIGN KEY (updated_by_account_id) REFERENCES public.account(account_id),
    CONSTRAINT fk_article_published_by FOREIGN KEY (published_by_account_id) REFERENCES public.account(account_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_article_slug_alive
    ON public.article USING btree (slug) WHERE (is_deleted = false);

-- Trang danh sách công khai: lọc loại, trạng thái, sắp theo ngày đăng mới nhất
CREATE INDEX IF NOT EXISTS idx_article_public_list
    ON public.article USING btree (article_type, status, published_at DESC) WHERE (is_deleted = false);

CREATE INDEX IF NOT EXISTS idx_article_category
    ON public.article USING btree (category_id);

CREATE INDEX IF NOT EXISTS idx_article_created_by
    ON public.article USING btree (created_by_account_id);

-- Dữ liệu mẫu: danh mục và trang Giới thiệu ở trạng thái Nháp.
-- Người tạo là tài khoản Admin đầu tiên (role_id = 1), để chạy được cả trên local và Neon.
-- service_id để trống, Admin tự gắn dịch vụ trong màn hình quản lý danh mục.
INSERT INTO public.article_category
    (category_id, parent_id, name, slug, description, show_in_menu, sort_order, created_by_account_id, created_at, updated_at)
SELECT v.category_id, v.parent_id, v.name, v.slug, v.description, v.show_in_menu, v.sort_order,
       admin.account_id, now(), now()
FROM (VALUES
    ('a1c00000-0000-4000-8000-000000000001', NULL::varchar, 'Kiến thức nha khoa', 'kien-thuc-nha-khoa',
        'Kiến thức chăm sóc răng miệng và các phương pháp điều trị nha khoa.', true, 1),
    ('a1c00000-0000-4000-8000-000000000002', NULL, 'Tin phòng khám', 'tin-phong-kham',
        'Tin tức và hoạt động của phòng khám.', false, 2),
    ('a1c00000-0000-4000-8000-000000000003', NULL, 'Khuyến mãi', 'khuyen-mai',
        'Chương trình ưu đãi đang áp dụng.', false, 3),
    ('a1c00000-0000-4000-8000-000000000011', 'a1c00000-0000-4000-8000-000000000001', 'Niềng răng', 'nieng-rang',
        'Niềng răng mắc cài và niềng trong suốt.', false, 1),
    ('a1c00000-0000-4000-8000-000000000012', 'a1c00000-0000-4000-8000-000000000001', 'Implant', 'implant',
        'Trồng răng Implant và phục hình trên Implant.', false, 2),
    ('a1c00000-0000-4000-8000-000000000013', 'a1c00000-0000-4000-8000-000000000001', 'Tẩy trắng răng', 'tay-trang-rang',
        'Tẩy trắng và thẩm mỹ răng.', false, 3),
    ('a1c00000-0000-4000-8000-000000000014', 'a1c00000-0000-4000-8000-000000000001', 'Nha khoa trẻ em', 'nha-khoa-tre-em',
        'Chăm sóc răng sữa và răng cho trẻ.', false, 4)
) AS v(category_id, parent_id, name, slug, description, show_in_menu, sort_order)
CROSS JOIN (
    SELECT ar.account_id FROM public.account_role ar WHERE ar.role_id = 1 ORDER BY ar.account_id LIMIT 1
) AS admin
ON CONFLICT DO NOTHING;

INSERT INTO public.article
    (article_id, article_type, title, slug, excerpt, content_json, status, created_by_account_id, created_at, updated_at)
SELECT 'a1a00000-0000-4000-8000-000000000001', 1, 'Giới thiệu AndySmile Dental', 'gioi-thieu',
       'Câu chuyện, đội ngũ và cơ sở vật chất của phòng khám.',
       '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Câu chuyện của chúng tôi"}]},{"type":"paragraph","content":[{"type":"text","text":"Nội dung đang được cập nhật."}]}]}'::jsonb,
       0, admin.account_id, now(), now()
FROM (
    SELECT ar.account_id FROM public.account_role ar WHERE ar.role_id = 1 ORDER BY ar.account_id LIMIT 1
) AS admin
ON CONFLICT DO NOTHING;

COMMIT;

-- Kiểm tra sau khi chạy (chỉ đọc):
-- SELECT category_id, parent_id, name, slug, show_in_menu FROM public.article_category ORDER BY parent_id NULLS FIRST, sort_order;
-- SELECT article_id, article_type, slug, status, jsonb_typeof(content_json) FROM public.article;
