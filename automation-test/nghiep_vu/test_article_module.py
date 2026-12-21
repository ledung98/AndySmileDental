"""Module Bài viết (doc/04_Ke_hoach_tien_do/ke-hoach/article-module.md): lưu jsonb, quyền lễ tân và Admin, duyệt, đăng, trang công khai.

Chạy: python .\\automation-test\\nghiep_vu\\test_article_module.py

Precondition:
- Đã chạy database/migration_2026-12-05_article.sql (có 7 danh mục mẫu và trang gioi-thieu ở trạng thái Nháp).
- Backend IntelliJ chạy bản code có ArticleServiceImpl, ArticleCategoryServiceImpl và 3 controller bài viết.

Testcase:
- TC1  Cây danh mục công khai có 3 danh mục gốc, "kien-thuc-nha-khoa" có 4 danh mục con.
- TC2  Lễ tân tạo bài Nháp: slug tự sinh không dấu, readingMinutes >= 1, featured bị bỏ qua.
- TC3  Nội dung jsonb đọc lại khớp từng node với bản đã gửi.
- TC4  Link javascript: trong nội dung bị chặn 400; nội dung không phải doc của TipTap bị chặn 400.
- TC5  Tạo bài trùng tiêu đề: slug tự thêm đuôi -2; nhập tay slug đã có người dùng bị 409.
- TC6  Sửa với version cũ bị 409; version đúng thì 200 và version tăng.
- TC7  Bệnh nhân gọi API nội bộ bị 403, chưa đăng nhập bị 401. Lễ tân tạo trang tĩnh bị 403.
- TC8  Lễ tân gửi duyệt, sau đó không sửa được nữa (409).
- TC9  Admin trả bài thiếu lý do bị 400; có lý do thì bài về Nháp kèm reviewNote.
- TC10 Admin đăng bài: trang danh mục cha có bài của danh mục con, chi tiết công khai không lộ version.
- TC11 Hai lượt xem làm viewCount tăng 2 nhưng version không đổi.
- TC12 Hẹn giờ đăng ở tương lai thì công khai chưa thấy; ẩn bài đã đăng thì công khai trả 404.
- TC13 Xoá danh mục còn bài bị 409. Trang gioi-thieu đang Nháp thì /pages/gioi-thieu trả 404.
Cuối script Admin xoá mềm các bài đã tạo.

Dữ liệu tạo ra: các bài có tiêu đề bắt đầu bằng ARTICLE_TEST, bị xoá mềm khi kết thúc.

SQL xác nhận (chỉ đọc):
SELECT slug, status, version, view_count, is_deleted, jsonb_typeof(content_json),
       content_json->'content'->0->'content'->0->>'text' AS h2
FROM article WHERE title LIKE 'ARTICLE_TEST%' ORDER BY created_at DESC;
"""

import json
import sys
from datetime import datetime, timedelta
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare
import test_h9_follow_up_slot as h9

BASE_API = prepare.BASE_API
TIMEOUT = 15
TAG = "ARTICLE_TEST"
CHILD_CATEGORY_ID = "a1c00000-0000-4000-8000-000000000011"  # Niềng răng, con của Kiến thức nha khoa
PARENT_CATEGORY_SLUG = "kien-thuc-nha-khoa"

results = []
created_ids = []


def check(label, ok, detail=""):
    """Ghi lại một testcase."""
    results.append(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {label}{': ' + detail if detail else ''}")


def body(response):
    """Phần JSON của response, rỗng nếu không parse được."""
    try:
        return response.json()
    except ValueError:
        return {}


def data(response):
    """Phần data trong ApiResponse."""
    return body(response).get("data")


def msg(response):
    """Thông báo lỗi trong ApiResponse để in khi testcase hỏng."""
    return f"HTTP {response.status_code} {body(response).get('message', '')}"


def tiptap_doc(heading, paragraph, link="https://andysmile.vn", image="https://res.cloudinary.com/demo/image/upload/sample.jpg"):
    """Nội dung TipTap mẫu: một H2, một đoạn có link, một ảnh."""
    return {
        "type": "doc",
        "content": [
            {"type": "heading", "attrs": {"level": 2}, "content": [{"type": "text", "text": heading}]},
            {"type": "paragraph", "content": [
                {"type": "text", "text": paragraph + " "},
                {"type": "text", "text": "Xem thêm", "marks": [{"type": "link", "attrs": {"href": link}}]},
            ]},
            {"type": "image", "attrs": {"src": image, "alt": "Ảnh minh hoạ"}},
        ],
    }


def article_payload(title, doc, **extra):
    """Body tạo hoặc sửa bài."""
    payload = {
        "title": title,
        "contentJson": json.dumps(doc, ensure_ascii=False),
        "categoryId": CHILD_CATEGORY_ID,
        "excerpt": "Bài kiểm thử tự động",
        "metaDescription": "Bài kiểm thử tự động cho module bài viết",
    }
    payload.update(extra)
    return payload


def create(session, title, doc, **extra):
    """Tạo bài, lưu id để dọn cuối script."""
    r = session.post(f"{BASE_API}/staff/articles", json=article_payload(title, doc, **extra), timeout=TIMEOUT)
    if r.status_code == 200:
        created_ids.append(data(r)["articleId"])
    return r


def main():
    print("Đăng nhập...")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionist = prepare.login(h9.RECEPTIONIST_PHONE, h9.RECEPTIONIST_PASSWORD, "lễ tân")
    patient = prepare.login(h9.PATIENT_PHONE, prepare.PATIENT_PASSWORD, "bệnh nhân")
    anonymous = requests.Session()
    run_id = uuid4().hex[:6]
    title = f"{TAG} {run_id} Niềng răng mắc cài: giá bao nhiêu?"
    expected_slug = f"article-test-{run_id}-nieng-rang-mac-cai-gia-bao-nhieu"

    print("\nTC1 cây danh mục công khai")
    r = anonymous.get(f"{BASE_API}/public/article-categories", timeout=TIMEOUT)
    tree = data(r) or []
    knowledge = next((c for c in tree if c.get("slug") == PARENT_CATEGORY_SLUG), None)
    check("TC1 có 3 danh mục gốc", r.status_code == 200 and len(tree) >= 3, f"{msg(r)}, {len(tree)} gốc")
    check("TC1 kien-thuc-nha-khoa có 4 danh mục con", knowledge is not None and len(knowledge.get("children", [])) >= 4)

    print("\nTC2, TC3 lễ tân tạo bài Nháp và đọc lại jsonb")
    doc = tiptap_doc("Niềng răng là gì?", "Niềng răng giúp răng đều và khớp cắn đúng. " * 30)
    r = create(receptionist, title, doc, featured=True)
    a = data(r) or {}
    print(f"  articleId={a.get('articleId')} slug={a.get('slug')} version={a.get('version')}")
    check("TC2 tạo bài 200, trạng thái DRAFT", r.status_code == 200 and a.get("status") == "DRAFT", msg(r))
    check("TC2 slug tự sinh không dấu", a.get("slug") == expected_slug, str(a.get("slug")))
    check("TC2 readingMinutes >= 1", (a.get("readingMinutes") or 0) >= 1, str(a.get("readingMinutes")))
    check("TC2 lễ tân gửi featured=true bị bỏ qua", a.get("featured") is False, str(a.get("featured")))
    if r.status_code != 200:
        return
    article_id, version = a["articleId"], a["version"]
    r = receptionist.get(f"{BASE_API}/staff/articles/{article_id}", timeout=TIMEOUT)
    stored = json.loads((data(r) or {}).get("contentJson") or "{}")
    check("TC3 nội dung jsonb đọc lại khớp bản đã gửi", stored == doc)

    print("\nTC4 chặn nội dung nguy hiểm hoặc sai định dạng")
    r = create(receptionist, f"{TAG} {run_id} xss", tiptap_doc("A", "B", link="javascript:alert(1)"))
    check("TC4 link javascript: bị 400", r.status_code == 400, msg(r))
    r = receptionist.post(f"{BASE_API}/staff/articles",
                          json=article_payload(f"{TAG} {run_id} sai", {"hello": "world"}), timeout=TIMEOUT)
    check("TC4 nội dung không phải doc bị 400", r.status_code == 400, msg(r))

    print("\nTC5 slug trùng")
    r = create(receptionist, title, doc)
    check("TC5 trùng tiêu đề thì slug thêm -2", (data(r) or {}).get("slug") == expected_slug + "-2",
          str((data(r) or {}).get("slug")))
    r = create(receptionist, f"{TAG} {run_id} khác", doc, slug=expected_slug)
    check("TC5 nhập tay slug đã có bị 409", r.status_code == 409, msg(r))

    print("\nTC6 khoá lạc quan bằng version")
    r = receptionist.put(f"{BASE_API}/staff/articles/{article_id}",
                         json=article_payload(title, doc, version=version + 5), timeout=TIMEOUT)
    check("TC6 version cũ bị 409", r.status_code == 409, msg(r))
    r = receptionist.put(f"{BASE_API}/staff/articles/{article_id}",
                         json=article_payload(title, doc, version=version, excerpt="Đã sửa"), timeout=TIMEOUT)
    check("TC6 version đúng thì 200 và version tăng",
          r.status_code == 200 and (data(r) or {}).get("version") == version + 1, msg(r))

    print("\nTC7 phân quyền")
    r = patient.get(f"{BASE_API}/staff/articles", timeout=TIMEOUT)
    check("TC7 bệnh nhân bị 403", r.status_code == 403, msg(r))
    r = anonymous.get(f"{BASE_API}/staff/articles", timeout=TIMEOUT)
    check("TC7 chưa đăng nhập bị 401", r.status_code == 401, msg(r))
    r = create(receptionist, f"{TAG} {run_id} page", doc, articleType="PAGE")
    check("TC7 lễ tân tạo trang tĩnh bị 403", r.status_code == 403, msg(r))

    print("\nTC8 gửi duyệt")
    r = receptionist.post(f"{BASE_API}/staff/articles/{article_id}/submit", timeout=TIMEOUT)
    check("TC8 gửi duyệt thành PENDING_REVIEW", (data(r) or {}).get("status") == "PENDING_REVIEW", msg(r))
    version = (data(r) or {}).get("version", version)
    r = receptionist.put(f"{BASE_API}/staff/articles/{article_id}",
                         json=article_payload(title, doc, version=version), timeout=TIMEOUT)
    check("TC8 lễ tân sửa bài đang chờ duyệt bị 409", r.status_code == 409, msg(r))

    print("\nTC9 Admin trả bài")
    r = admin.post(f"{BASE_API}/admin/articles/{article_id}/reject", json={"note": ""}, timeout=TIMEOUT)
    check("TC9 thiếu lý do bị 400", r.status_code == 400, msg(r))
    r = admin.post(f"{BASE_API}/admin/articles/{article_id}/reject", json={"note": "Thêm ảnh bìa"}, timeout=TIMEOUT)
    rb = data(r) or {}
    check("TC9 bài về DRAFT kèm reviewNote", rb.get("status") == "DRAFT" and rb.get("reviewNote") == "Thêm ảnh bìa", msg(r))

    print("\nTC10 Admin đăng và trang công khai")
    receptionist.post(f"{BASE_API}/staff/articles/{article_id}/submit", timeout=TIMEOUT)
    r = admin.post(f"{BASE_API}/admin/articles/{article_id}/publish", timeout=TIMEOUT)
    published = data(r) or {}
    check("TC10 đăng bài thành PUBLISHED", published.get("status") == "PUBLISHED", msg(r))
    r = anonymous.get(f"{BASE_API}/public/articles", params={"category": PARENT_CATEGORY_SLUG, "size": 50}, timeout=TIMEOUT)
    slugs = [x.get("slug") for x in ((data(r) or {}).get("content") or [])]
    check("TC10 trang danh mục cha có bài của danh mục con", expected_slug in slugs, msg(r))
    r = anonymous.get(f"{BASE_API}/public/articles/{expected_slug}", timeout=TIMEOUT)
    pub = data(r) or {}
    check("TC10 chi tiết công khai 200 có contentJson", r.status_code == 200 and bool(pub.get("contentJson")), msg(r))
    check("TC10 bản công khai không lộ version và người tạo",
          "version" not in pub and "createdByAccountId" not in pub and "status" not in pub)

    print("\nTC11 lượt xem không đụng version")
    before = data(admin.get(f"{BASE_API}/staff/articles/{article_id}", timeout=TIMEOUT)) or {}
    for _ in range(2):
        anonymous.post(f"{BASE_API}/public/articles/{expected_slug}/view", timeout=TIMEOUT)
    after = data(admin.get(f"{BASE_API}/staff/articles/{article_id}", timeout=TIMEOUT)) or {}
    check("TC11 viewCount tăng 2", after.get("viewCount") == (before.get("viewCount") or 0) + 2,
          f"{before.get('viewCount')} -> {after.get('viewCount')}")
    check("TC11 version giữ nguyên", after.get("version") == before.get("version"),
          f"{before.get('version')} -> {after.get('version')}")

    print("\nTC12 hẹn giờ và ẩn bài")
    r = create(admin, f"{TAG} {run_id} hẹn giờ", doc)
    future = data(r) or {}
    publish_at = (datetime.now() + timedelta(days=2)).replace(microsecond=0).isoformat()
    r = admin.post(f"{BASE_API}/admin/articles/{future.get('articleId')}/publish",
                   json={"publishAt": publish_at}, timeout=TIMEOUT)
    check("TC12 hẹn giờ trả PUBLISHED", (data(r) or {}).get("status") == "PUBLISHED", msg(r))
    r = anonymous.get(f"{BASE_API}/public/articles/{future.get('slug')}", timeout=TIMEOUT)
    check("TC12 bài hẹn giờ chưa hiện ra ngoài (404)", r.status_code == 404, msg(r))
    r = admin.post(f"{BASE_API}/admin/articles/{article_id}/hide", timeout=TIMEOUT)
    check("TC12 ẩn bài thành HIDDEN", (data(r) or {}).get("status") == "HIDDEN", msg(r))
    r = anonymous.get(f"{BASE_API}/public/articles/{expected_slug}", timeout=TIMEOUT)
    check("TC12 bài đã ẩn trả 404", r.status_code == 404, msg(r))

    print("\nTC13 ràng buộc danh mục và trang tĩnh")
    r = admin.delete(f"{BASE_API}/admin/article-categories/{CHILD_CATEGORY_ID}", timeout=TIMEOUT)
    check("TC13 xoá danh mục còn bài bị 409", r.status_code == 409, msg(r))
    r = anonymous.get(f"{BASE_API}/public/pages/gioi-thieu", timeout=TIMEOUT)
    check("TC13 trang gioi-thieu đang Nháp trả 404", r.status_code == 404, msg(r))

    print("\nDọn dữ liệu")
    for aid in created_ids:
        r = admin.delete(f"{BASE_API}/admin/articles/{aid}", timeout=TIMEOUT)
        print(f"  xoá mềm {aid}: {msg(r)}")


if __name__ == "__main__":
    try:
        main()
    except requests.RequestException as e:
        print(f"Lỗi kết nối Backend: {e}")
        sys.exit(2)
    passed = sum(results)
    print(f"\nKết quả: {passed}/{len(results)} PASS")
    sys.exit(0 if results and all(results) else 1)
