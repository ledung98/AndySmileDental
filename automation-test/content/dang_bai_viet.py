"""Đăng 46 bài (kiến thức, giới thiệu, khuyến mãi) qua API, như người thật thao tác.

Luồng: Admin tạo chuyên mục còn thiếu -> lễ tân upload ảnh bìa, tạo bài Nháp, gửi duyệt
-> Admin đăng từng bài (hai bài chọn sẵn được đánh dấu nổi bật).

Chạy lại được nhiều lần: bài có slug đã tồn tại thì bỏ qua.

Cách chạy (từ thư mục AndySmileDental):
  Local:   python .\\automation-test\\content\\dang_bai_viet.py --dry-run
           python .\\automation-test\\content\\dang_bai_viet.py
  Online:  đặt mật khẩu bằng biến môi trường (không ghi vào file), rồi
           $env:ANDY_ADMIN_PASSWORD = "..."; $env:ANDY_RECEPTIONIST_PASSWORD = "..."
           python .\\automation-test\\content\\dang_bai_viet.py --base-url https://andysmiledental.onrender.com

Tuỳ chọn: --only slug1,slug2 chỉ xử lý các bài đó; --no-publish dừng ở bước gửi duyệt.
Không in mật khẩu. Không chạy SQL.
"""

import argparse
import json
import os
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE.parent))

# --base-url phải đặt trước khi import config (config đọc biến môi trường lúc import)
_pre = argparse.ArgumentParser(add_help=False)
_pre.add_argument("--base-url")
_known, _ = _pre.parse_known_args()
if _known.base_url:
    os.environ["ANDY_BASE_URL"] = _known.base_url

import requests  # noqa: E402

import api_client as ac  # noqa: E402
import config  # noqa: E402

CONTENT_DIR = ROOT / "doc" / "ke-hoach" / "noi-dung"
ARTICLE_DIR = CONTENT_DIR / "bai-viet"
IMAGE_DIR = CONTENT_DIR / "anh"
PARENT_SLUG = "kien-thuc-nha-khoa"
FEATURED = {"chai-rang-dung-cach", "lan-dau-den-andysmile-dental"}

# Tên hiển thị của chuyên mục con cần tạo thêm dưới Kiến thức nha khoa
NEW_CATEGORIES = {
    "cham-soc-rang-mieng": "Chăm sóc răng miệng",
    "benh-ly-rang-mieng": "Bệnh lý răng miệng",
    "dieu-tri-rang-mieng": "Điều trị răng miệng",
    "phuc-hinh-tham-my": "Phục hình và thẩm mỹ",
    "suc-khoe-rang-mieng-dac-biet": "Sức khỏe răng miệng đặc biệt",
    "thiet-bi": "Thiết bị nha khoa",
}


# ---------- Đọc file và đổi Markdown sang TipTap ----------

def parse_file(path):
    """Tách khối thông tin đầu file (YAML đơn giản) và phần thân Markdown."""
    text = path.read_text(encoding="utf-8").lstrip("﻿")
    match = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", text, re.S)
    if not match:
        raise ValueError(f"{path.name}: thiếu khối thông tin đầu file")
    meta = {}
    for line in match.group(1).splitlines():
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] == '"':
            value = value[1:-1]
        meta[key.strip()] = value
    return meta, match.group(2).strip()


INLINE = re.compile(r"(\*\*(?P<b>.+?)\*\*)|(\*(?P<i>[^*\s][^*]*?)\*)|(\[(?P<lt>[^\]]+)\]\((?P<lu>[^)\s]+)\))")


def inline_nodes(text, marks=()):
    """Đổi chuỗi có **đậm**, *nghiêng*, [chữ](link) thành các node text kèm mark."""
    nodes = []
    pos = 0
    for m in INLINE.finditer(text):
        if m.start() > pos:
            nodes.append(text_node(text[pos:m.start()], marks))
        if m.group("b") is not None:
            nodes.extend(inline_nodes(m.group("b"), marks + ({"type": "bold"},)))
        elif m.group("i") is not None:
            nodes.extend(inline_nodes(m.group("i"), marks + ({"type": "italic"},)))
        else:
            link = {"type": "link", "attrs": {"href": m.group("lu")}}
            nodes.extend(inline_nodes(m.group("lt"), marks + (link,)))
        pos = m.end()
    if pos < len(text):
        nodes.append(text_node(text[pos:], marks))
    return nodes


def text_node(text, marks):
    node = {"type": "text", "text": text}
    if marks:
        node["marks"] = [dict(m) for m in marks]
    return node


def paragraph(text):
    return {"type": "paragraph", "content": inline_nodes(text)}


def markdown_to_doc(body):
    """Chỉ dùng node mà trang công khai dựng được: paragraph, heading 2-3, list, blockquote, hr."""
    content = []
    blocks = re.split(r"\n\s*\n", body.strip())
    for block in blocks:
        lines = [l.rstrip() for l in block.splitlines() if l.strip()]
        if not lines:
            continue
        first = lines[0]
        if re.fullmatch(r"-{3,}", first):
            content.append({"type": "horizontalRule"})
        elif first.startswith("### "):
            content.append(heading(3, first[4:]))
        elif first.startswith("## "):
            content.append(heading(2, first[3:]))
        elif first.startswith("# "):
            raise ValueError("Nội dung không được có H1")
        elif first.startswith("> "):
            quote = " ".join(l[2:] if l.startswith("> ") else l for l in lines)
            content.append({"type": "blockquote", "content": [paragraph(quote)]})
        elif re.match(r"^[-*] ", first):
            content.append(make_list("bulletList", lines, r"^[-*] "))
        elif re.match(r"^\d+\. ", first):
            content.append(make_list("orderedList", lines, r"^\d+\. "))
        else:
            content.append(paragraph_with_breaks(lines))
    return {"type": "doc", "content": content}


def heading(level, text):
    return {"type": "heading", "attrs": {"level": level}, "content": inline_nodes(text.strip())}


def paragraph_with_breaks(lines):
    """Các dòng liền nhau trong một đoạn nối bằng khoảng trắng; hai dấu cách cuối dòng là xuống dòng."""
    nodes = []
    for index, line in enumerate(lines):
        nodes.extend(inline_nodes(line.strip()))
        if index < len(lines) - 1:
            if line.endswith("  "):
                nodes.append({"type": "hardBreak"})
            else:
                nodes.append({"type": "text", "text": " "})
    return {"type": "paragraph", "content": nodes}


def make_list(kind, lines, marker):
    items = []
    for line in lines:
        if re.match(marker, line):
            items.append(re.sub(marker, "", line, count=1))
        elif items:
            items[-1] += " " + line.strip()
    return {"type": kind, "content": [
        {"type": "listItem", "content": [paragraph(item)]} for item in items]}


def load_articles(only):
    articles = []
    for path in sorted(ARTICLE_DIR.glob("*.md")):
        meta, body = parse_file(path)
        slug = meta.get("slug") or path.stem
        if only and slug not in only:
            continue
        articles.append({"path": path, "meta": meta, "slug": slug, "doc": markdown_to_doc(body)})
    return articles


# ---------- Gọi API ----------

def flatten(tree):
    for node in tree or []:
        yield node
        yield from flatten(node.get("children"))


def existing_slugs(admin):
    slugs = set()
    page = 0
    while True:
        resp = ac.send(admin, "GET", "/staff/articles", params={"page": page, "size": 100})
        payload = ac.require(resp, "Lấy danh sách bài hiện có")
        for item in payload.get("content", []):
            slugs.add(item["slug"])
        if payload.get("last", True) or not payload.get("content"):
            return slugs
        page += 1


def ensure_categories(admin, needed, dry_run, log):
    resp = ac.send(admin, "GET", "/admin/article-categories")
    tree = ac.require(resp, "Lấy cây chuyên mục")
    by_slug = {c["slug"]: c for c in flatten(tree)}
    parent = by_slug.get(PARENT_SLUG)
    if not parent:
        raise ac.ScenarioError(f"Chưa có chuyên mục gốc {PARENT_SLUG}. Cần chạy migration bài viết trước.")
    for slug in sorted(needed):
        if slug in by_slug:
            continue
        name = NEW_CATEGORIES.get(slug)
        if not name:
            raise ac.ScenarioError(f"Chuyên mục {slug} chưa có và script không biết tên để tạo")
        if dry_run:
            log(f"[dry-run] sẽ tạo chuyên mục {slug}")
            by_slug[slug] = {"categoryId": f"DRY-{slug}", "slug": slug}
            continue
        resp = ac.send(admin, "POST", "/admin/article-categories",
                       json={"parentId": parent["categoryId"], "name": name, "slug": slug,
                             "showInMenu": False, "active": True})
        by_slug[slug] = ac.require(resp, f"Tạo chuyên mục {slug}")
        log(f"đã tạo chuyên mục {slug}")
    return by_slug


def build_request(item, categories, authors, cover_url):
    meta = item["meta"]
    category = categories.get(meta["category_slug"])
    author = authors.get(meta.get("author_profile_slug"))
    reviewer = authors.get(meta.get("medical_reviewer_profile_slug"))
    problems = []
    if not category:
        problems.append(f"thiếu chuyên mục {meta['category_slug']}")
    if not author:
        problems.append(f"thiếu tác giả {meta.get('author_profile_slug')}")
    if not reviewer:
        problems.append(f"thiếu bác sĩ thẩm định {meta.get('medical_reviewer_profile_slug')}")
    if problems:
        return None, "; ".join(problems)
    request = {
        "articleType": "POST",
        "title": meta["title"],
        "slug": item["slug"],
        "excerpt": meta.get("excerpt"),
        "contentJson": json.dumps(item["doc"], ensure_ascii=False),
        "categoryId": category["categoryId"],
        "authorStaffId": author["staffId"],
        "medicalReviewerStaffId": reviewer["staffId"],
        "coverImageUrl": cover_url,
        "coverImageAlt": meta.get("cover_image_alt") if cover_url else None,
        "metaTitle": meta.get("meta_title"),
        "metaDescription": meta.get("meta_description"),
        "focusKeyword": meta.get("focus_keyword"),
    }
    return request, ""


def upload_cover(session, slug):
    image = IMAGE_DIR / f"{slug}.jpg"
    if not image.exists():
        return None
    with image.open("rb") as handle:
        resp = ac.send(session, "POST", "/staff/articles/images",
                       files={"file": (image.name, handle, "image/jpeg")})
    return ac.require(resp, f"Upload ảnh {slug}")["url"]


def row(slug, create, submit, publish, note=""):
    print(f"{slug:<48} {create:<8} {submit:<8} {publish:<8} {note}")


INTRO_SLUG = "gioi-thieu-andysmile-dental"
PAGE_SLUG = "gioi-thieu"


def update_intro_page(dry_run):
    """Đưa nội dung bài giới thiệu vào trang tĩnh /gioi-thieu (Admin), đăng, rồi ẩn bài trùng."""
    print(f"Backend: {config.BASE_API}  |  {'DRY-RUN' if dry_run else 'GHI THẬT'}  |  trang {PAGE_SLUG}")
    item = next(iter(load_articles({INTRO_SLUG})), None)
    if not item:
        print("Không thấy file bài giới thiệu")
        return 1
    meta = item["meta"]
    admin = ac.login(config.ADMIN)
    resp = ac.send(admin, "GET", "/staff/articles", params={"type": "PAGE", "size": 50})
    pages = ac.require(resp, "Lấy danh sách trang tĩnh").get("content", [])
    page = next((p for p in pages if p["slug"] == PAGE_SLUG), None)
    if not page:
        print(f"Chưa có trang {PAGE_SLUG}. Cần chạy migration bài viết trước.")
        return 1
    detail = ac.require(ac.send(admin, "GET", f"/staff/articles/{page['articleId']}"), "Đọc trang")
    print(f"Trang hiện tại: trạng thái {detail.get('status')}, version {detail.get('version')}")
    cover = detail.get("coverImageUrl")
    image = IMAGE_DIR / f"{INTRO_SLUG}.jpg"
    if dry_run:
        print(f"[dry-run] sẽ cập nhật {len(item['doc']['content'])} khối, ảnh bìa mới: {'có' if image.exists() else 'chưa có file'}")
        return 0
    if image.exists():
        cover = upload_cover(admin, INTRO_SLUG)
    authors = ac.require(ac.send(admin, "GET", "/staff/articles/authors"), "Lấy tác giả")
    by_slug = {a["profileSlug"]: a for a in authors if a.get("profileSlug")}
    body = {
        "articleType": "PAGE",
        "title": meta["title"],
        "slug": PAGE_SLUG,
        "excerpt": meta.get("excerpt"),
        "contentJson": json.dumps(item["doc"], ensure_ascii=False),
        "authorStaffId": (by_slug.get(meta.get("author_profile_slug")) or {}).get("staffId"),
        "medicalReviewerStaffId": (by_slug.get(meta.get("medical_reviewer_profile_slug")) or {}).get("staffId"),
        "coverImageUrl": cover,
        "coverImageAlt": meta.get("cover_image_alt") if cover else None,
        "metaTitle": meta.get("meta_title"),
        "metaDescription": meta.get("meta_description"),
        "focusKeyword": meta.get("focus_keyword"),
        "version": detail.get("version"),
    }
    updated = ac.require(ac.send(admin, "PUT", f"/staff/articles/{page['articleId']}", json=body), "Cập nhật trang")
    print("Đã cập nhật nội dung trang")
    if updated.get("status") != "PUBLISHED":
        ac.require(ac.send(admin, "POST", f"/admin/articles/{page['articleId']}/publish", json={}), "Đăng trang")
        print("Đã đăng trang")
    # Ẩn bài trùng ở Tin phòng khám
    resp = ac.send(admin, "GET", "/staff/articles", params={"keyword": meta["title"], "size": 20})
    for a in ac.require(resp, "Tìm bài trùng").get("content", []):
        if a["slug"] == INTRO_SLUG and a.get("status") == "PUBLISHED":
            ac.require(ac.send(admin, "POST", f"/admin/articles/{a['articleId']}/hide"), "Ẩn bài trùng")
            print("Đã ẩn bài trùng ở Tin phòng khám")
    return 0


def main():
    parser = argparse.ArgumentParser(description="Đăng bài viết tự động qua API")
    parser.add_argument("--base-url", help="Địa chỉ Backend, mặc định http://localhost:8080")
    parser.add_argument("--dry-run", action="store_true", help="Chỉ đổi Markdown sang JSON và kiểm tra, không ghi")
    parser.add_argument("--no-publish", action="store_true", help="Dừng ở bước gửi duyệt, Admin duyệt tay")
    parser.add_argument("--trang-gioi-thieu", action="store_true",
                        help="Cập nhật trang /gioi-thieu bằng bài giới thiệu, đăng trang và ẩn bài trùng")
    parser.add_argument("--only", help="Danh sách slug cách nhau bởi dấu phẩy")
    args = parser.parse_args()
    only = {s.strip() for s in args.only.split(",")} if args.only else None

    if args.trang_gioi_thieu:
        return update_intro_page(args.dry_run)

    print(f"Backend: {config.BASE_API}  |  {'DRY-RUN' if args.dry_run else 'GHI THẬT'}")
    articles = load_articles(only)
    print(f"Đọc {len(articles)} bài từ {ARTICLE_DIR}")
    missing_img = [a["slug"] for a in articles if not (IMAGE_DIR / f"{a['slug']}.jpg").exists()]
    if missing_img:
        print("Chưa có ảnh bìa (bài vẫn đăng, không có ảnh):", ", ".join(missing_img))
    needed = {a["meta"]["category_slug"] for a in articles}

    admin = ac.login(config.ADMIN)
    categories = ensure_categories(admin, needed, args.dry_run, print)
    resp = ac.send(admin, "GET", "/staff/articles/authors")
    authors = {a["profileSlug"]: a for a in ac.require(resp, "Lấy danh sách tác giả") if a.get("profileSlug")}
    have = existing_slugs(admin)

    if args.dry_run:
        print()
        for a in articles:
            _, problem = build_request(a, categories, authors, "https://dry-run/cover.jpg")
            status = "đã có" if a["slug"] in have else ("LỖI: " + problem if problem else "sẵn sàng")
            row(a["slug"], status, "-", "-", f"{len(a['doc']['content'])} khối")
        return 0

    receptionist = ac.login(config.RECEPTIONIST)
    print(f"\n{'slug':<48} {'tạo':<8} {'gửi':<8} {'đăng':<8} ghi chú")
    submitted = []
    failures = 0
    for a in articles:
        slug = a["slug"]
        if slug in have:
            row(slug, "bỏ qua", "-", "-", "slug đã tồn tại")
            continue
        try:
            cover = upload_cover(receptionist, slug)
            request, problem = build_request(a, categories, authors, cover)
            if problem:
                row(slug, "LỖI", "-", "-", problem)
                failures += 1
                continue
            created = ac.require(ac.send(receptionist, "POST", "/staff/articles", json=request), f"Tạo {slug}")
            ac.require(ac.send(receptionist, "POST", f"/staff/articles/{created['articleId']}/submit"), f"Gửi duyệt {slug}")
            submitted.append((slug, created["articleId"], request))
            row(slug, "ok", "ok", "-")
        except (ac.ScenarioError, requests.RequestException) as exc:
            row(slug, "LỖI", "-", "-", str(exc)[:120])
            failures += 1

    if args.no_publish:
        print(f"\nĐã gửi duyệt {len(submitted)} bài, chưa đăng (--no-publish).")
        return 1 if failures else 0

    print("\nAdmin duyệt đăng:")
    for slug, article_id, request in submitted:
        try:
            published = ac.require(ac.send(admin, "POST", f"/admin/articles/{article_id}/publish", json={}), f"Đăng {slug}")
            note = ""
            if slug in FEATURED:
                body = dict(request, featured=True, version=published.get("version"))
                resp = ac.send(admin, "PUT", f"/staff/articles/{article_id}", json=body)
                note = "nổi bật" if resp.status_code == 200 else f"nổi bật lỗi {resp.status_code}: {ac.message(resp)[:80]}"
            row(slug, "-", "-", "ok", note)
        except (ac.ScenarioError, requests.RequestException) as exc:
            row(slug, "-", "-", "LỖI", str(exc)[:120])
            failures += 1

    print(f"\nXong: {len(submitted)} bài mới, {failures} lỗi.")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
