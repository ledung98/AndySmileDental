"""Đăng 30 bài viết kiến thức răng miệng qua API, như người thật thao tác.

Luồng:
1. Admin đăng nhập, tạo 5 danh mục con còn thiếu dưới `kien-thuc-nha-khoa`.
2. Lễ tân đăng nhập, với mỗi file trong doc/ke-hoach/noi-dung/bai-viet: đổi Markdown sang JSON TipTap,
   upload ảnh bìa, tạo bài Nháp rồi gửi duyệt. Slug đã có thì bỏ qua để chạy lại không tạo trùng.
3. Admin đăng mọi bài của bộ này đang Chờ duyệt, giờ đăng rải mỗi bài một ngày trong 30 ngày gần nhất
   để danh sách không cùng một giờ; đặt nổi bật hai bài trong FEATURED.

Chạy thử không ghi dữ liệu:   python .\\automation-test\\content\\dang_bai_viet.py --dry-run
Chạy thật trên local:          python .\\automation-test\\content\\dang_bai_viet.py
Chạy trên bản deploy:          python .\\automation-test\\content\\dang_bai_viet.py --base-url https://ten-mien

Không chạy SQL. Tài khoản lấy từ config.py, mật khẩu không in ra màn hình.
"""

import argparse
import json
import os
import re
import sys
from datetime import datetime, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "automation-test"))

# --base-url phải đặt vào biến môi trường trước khi nạp config
_parser = argparse.ArgumentParser(description="Đăng bộ bài viết qua API")
_parser.add_argument("--base-url", default=None, help="URL Backend, mặc định localhost:8080")
_parser.add_argument("--dry-run", action="store_true", help="Chỉ kiểm tra dữ liệu, không gọi API ghi")
ARGS = _parser.parse_args()
if ARGS.base_url:
    os.environ["ANDY_BASE_URL"] = ARGS.base_url

import api_client as ac  # noqa: E402
import config  # noqa: E402

ARTICLE_DIR = os.path.join(ROOT, "doc", "ke-hoach", "noi-dung", "bai-viet")
IMAGE_DIR = os.path.join(ROOT, "doc", "ke-hoach", "noi-dung", "anh")

PARENT_CATEGORY = "kien-thuc-nha-khoa"
NEW_CATEGORIES = [
    ("cham-soc-rang-mieng", "Chăm sóc răng miệng"),
    ("benh-ly-rang-mieng", "Bệnh lý răng miệng"),
    ("dieu-tri-rang-mieng", "Điều trị răng miệng"),
    ("phuc-hinh-tham-my", "Phục hình và thẩm mỹ"),
    ("suc-khoe-rang-mieng-dac-biet", "Sức khỏe răng miệng đặc biệt"),
]
FEATURED = {"chai-rang-dung-cach", "lan-dau-den-andysmile-dental"}

# Node và mark trang công khai dựng được (ArticleContent.tsx)
ALLOWED_NODES = {"doc", "paragraph", "heading", "bulletList", "orderedList", "listItem",
                 "blockquote", "hardBreak", "horizontalRule", "text"}
ALLOWED_MARKS = {"bold", "italic", "link"}


# Đọc file bài viết

def read_article(path):
    """Tách khối thông tin đầu file (YAML đơn giản key: value) và phần thân Markdown."""
    text = open(path, encoding="utf-8").read().replace("\r\n", "\n")
    if not text.startswith("---\n"):
        raise ValueError("thiếu khối thông tin đầu file")
    end = text.index("\n---", 4)
    meta = {}
    for line in text[4:end].splitlines():
        if not line.strip():
            continue
        key, _, value = line.partition(":")
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] == '"':
            value = value[1:-1]
        meta[key.strip()] = value
    body = text[end + 4:].lstrip("\n")
    return meta, body


# Markdown sang JSON TipTap

INLINE = re.compile(r"\[([^\]]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|\*(?!\s)(.+?)(?<!\s)\*")


def inline_nodes(text, marks=None):
    """Đổi một dòng Markdown sang danh sách text node có mark bold, italic, link."""
    marks = marks or []
    nodes, pos = [], 0
    for m in INLINE.finditer(text):
        if m.start() > pos:
            nodes.append(text_node(text[pos:m.start()], marks))
        if m.group(1) is not None:
            nodes += inline_nodes(m.group(1), marks + [{"type": "link", "attrs": {"href": m.group(2)}}])
        elif m.group(3) is not None:
            nodes += inline_nodes(m.group(3), marks + [{"type": "bold"}])
        else:
            nodes += inline_nodes(m.group(4), marks + [{"type": "italic"}])
        pos = m.end()
    if pos < len(text):
        nodes.append(text_node(text[pos:], marks))
    return [n for n in nodes if n.get("text")]


def text_node(text, marks):
    node = {"type": "text", "text": text}
    if marks:
        node["marks"] = [dict(m) for m in marks]
    return node


def paragraph(lines):
    """Các dòng liền nhau trong một đoạn được nối bằng hardBreak."""
    content = []
    for i, line in enumerate(lines):
        if i:
            content.append({"type": "hardBreak"})
        content += inline_nodes(line.strip())
    return {"type": "paragraph", "content": content}


def markdown_to_tiptap(body):
    """Đổi phần thân Markdown sang doc TipTap. H1 bị bỏ vì tiêu đề bài đã là H1."""
    blocks, para, lst, quote = [], [], None, []

    def flush():
        nonlocal para, lst, quote
        if para:
            blocks.append(paragraph(para))
            para = []
        if lst:
            blocks.append(lst)
            lst = None
        if quote:
            blocks.append({"type": "blockquote", "content": [paragraph(quote)]})
            quote = []

    for raw in body.split("\n"):
        line = raw.rstrip()
        if not line.strip():
            flush()
            continue
        heading = re.match(r"^(#{1,6})\s+(.*)$", line)
        bullet = re.match(r"^\s*[-*+]\s+(.*)$", line)
        ordered = re.match(r"^\s*\d+[.)]\s+(.*)$", line)
        if heading:
            flush()
            level = len(heading.group(1))
            if level == 1:
                continue
            blocks.append({"type": "heading", "attrs": {"level": min(max(level, 2), 3)},
                           "content": inline_nodes(heading.group(2).strip())})
        elif re.match(r"^(-{3,}|\*{3,}|_{3,})$", line.strip()):
            flush()
            blocks.append({"type": "horizontalRule"})
        elif line.startswith(">"):
            if para or lst:
                flush()
            quote.append(line.lstrip(">").strip())
        elif bullet or ordered:
            kind = "bulletList" if bullet else "orderedList"
            if para or quote:
                flush()
            if lst and lst["type"] != kind:
                flush()
            if not lst:
                lst = {"type": kind, "content": []}
            item_text = (bullet or ordered).group(1)
            lst["content"].append({"type": "listItem", "content": [paragraph([item_text])]})
        else:
            if lst or quote:
                flush()
            para.append(line)
    flush()
    return {"type": "doc", "content": blocks}


def check_nodes(node, problems):
    """Liệt kê node hoặc mark ngoài danh sách cho phép, link không phải đường dẫn nội bộ hay https."""
    if node.get("type") not in ALLOWED_NODES:
        problems.append(f"node {node.get('type')}")
    if node.get("type") == "heading" and node["attrs"]["level"] not in (2, 3):
        problems.append("heading level")
    for mark in node.get("marks", []):
        if mark["type"] not in ALLOWED_MARKS:
            problems.append(f"mark {mark['type']}")
        if mark["type"] == "link":
            href = mark["attrs"]["href"]
            if not (href.startswith("/") or href.startswith("https://")):
                problems.append(f"link {href}")
    for child in node.get("content", []):
        check_nodes(child, problems)
    return problems


def internal_links(doc):
    """Các link /bai-viet/<slug> trong bài, để kiểm bài được nhắc tới có trong bộ."""
    found = []

    def walk(node):
        for mark in node.get("marks", []):
            if mark["type"] == "link" and mark["attrs"]["href"].startswith("/bai-viet/"):
                found.append(mark["attrs"]["href"].split("/")[2])
        for child in node.get("content", []):
            walk(child)
    walk(doc)
    return found


# Chuẩn bị dữ liệu từ file

def load_all():
    """Đọc 30 file, đổi nội dung, kiểm ảnh. Trả danh sách bài và danh sách lỗi theo slug."""
    items, errors = [], {}
    files = sorted(f for f in os.listdir(ARTICLE_DIR) if f.endswith(".md"))
    for name in files:
        path = os.path.join(ARTICLE_DIR, name)
        try:
            meta, body = read_article(path)
        except ValueError as exc:
            errors[name] = str(exc)
            continue
        slug = meta.get("slug") or name[:-3]
        doc = markdown_to_tiptap(body)
        problems = check_nodes(doc, [])
        for key in ("title", "category_slug", "excerpt", "author_profile_slug",
                    "medical_reviewer_profile_slug", "cover_image_alt"):
            if not meta.get(key):
                problems.append(f"thiếu {key}")
        image = os.path.join(IMAGE_DIR, f"{slug}.jpg")
        if not os.path.isfile(image):
            problems.append("chưa có ảnh bìa")
        items.append({"slug": slug, "meta": meta, "doc": doc, "image": image,
                      "headings": sum(1 for b in doc["content"] if b["type"] == "heading"),
                      "links": internal_links(doc)})
        if problems:
            errors[slug] = ", ".join(problems)
    slugs = {it["slug"] for it in items}
    for it in items:
        missing = [s for s in it["links"] if s not in slugs]
        if missing:
            errors[it["slug"]] = (errors.get(it["slug"], "") + f" link tới bài không có: {missing}").strip()
    return items, errors


def build_request(item, category_id, author_id, reviewer_id, cover_url, featured=None, version=None):
    """Body cho POST/PUT /staff/articles."""
    meta = item["meta"]
    body = {
        "articleType": "POST",
        "title": meta["title"],
        "slug": item["slug"],
        "excerpt": meta.get("excerpt"),
        "contentJson": json.dumps(item["doc"], ensure_ascii=False),
        "categoryId": category_id,
        "authorStaffId": author_id,
        "medicalReviewerStaffId": reviewer_id,
        "coverImageUrl": cover_url,
        "coverImageAlt": meta.get("cover_image_alt"),
        "metaTitle": meta.get("meta_title"),
        "metaDescription": meta.get("meta_description"),
        "focusKeyword": meta.get("focus_keyword"),
    }
    if featured is not None:
        body["featured"] = featured
    if version is not None:
        body["version"] = version
    return body


# Gọi API

def category_map(session, path):
    """Cây danh mục phẳng thành dict slug -> danh mục."""
    tree = ac.require(ac.send(session, "GET", path), "Lấy danh mục") or []
    result = {}

    def walk(nodes):
        for c in nodes:
            result[c["slug"]] = c
            walk(c.get("children") or [])
    walk(tree)
    return result


def existing_articles(admin):
    """Mọi bài chưa xoá, dict slug -> bài (Admin thấy bài của mọi người)."""
    result, page = {}, 0
    while True:
        data = ac.require(ac.send(admin, "GET", "/staff/articles", params={"page": page, "size": 100}),
                          "Lấy danh sách bài")
        for a in data.get("content") or []:
            result[a["slug"]] = a
        if data.get("last", True) or not data.get("content"):
            return result
        page += 1


def ensure_categories(admin, dry_run):
    """Tạo 5 danh mục con còn thiếu. Trả dict slug -> categoryId của mọi danh mục."""
    cats = category_map(admin, "/admin/article-categories")
    parent = cats.get(PARENT_CATEGORY)
    if not parent:
        raise ac.ScenarioError(f"Không có danh mục cha {PARENT_CATEGORY}")
    for order, (slug, name) in enumerate(NEW_CATEGORIES, start=1):
        if slug in cats:
            print(f"  [CÓ SẴN] danh mục {slug}")
            continue
        if dry_run:
            print(f"  [SẼ TẠO] danh mục {slug}")
            cats[slug] = {"categoryId": f"(mới:{slug})", "active": True}
            continue
        created = ac.require(ac.send(admin, "POST", "/admin/article-categories", json={
            "parentId": parent["categoryId"], "name": name, "slug": slug,
            "showInMenu": True, "sortOrder": order, "active": True,
        }), f"Tạo danh mục {slug}")
        cats[slug] = created
        print(f"  [TẠO] danh mục {slug}")
    return {slug: c["categoryId"] for slug, c in cats.items()}


def upload_cover(session, item):
    with open(item["image"], "rb") as f:
        data = ac.require(ac.send(session, "POST", "/staff/articles/images",
                                  files={"file": (f"{item['slug']}.jpg", f, "image/jpeg")},
                                  timeout=120), f"Upload ảnh {item['slug']}")
    return data["url"]


def print_table(rows):
    width = max(len(r[0]) for r in rows) if rows else 10
    print(f"\n{'Slug'.ljust(width)}  Kết quả")
    print(f"{'-' * width}  {'-' * 40}")
    for slug, status in rows:
        print(f"{slug.ljust(width)}  {status}")


def main():
    items, errors = load_all()
    print(f"Backend: {config.BASE_API}")
    print(f"Đọc {len(items)} bài, {len(errors)} bài có vấn đề dữ liệu")

    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)

    print("\n> Danh mục")
    cat_ids = ensure_categories(admin, ARGS.dry_run)

    authors = ac.require(ac.send(receptionist, "GET", "/staff/articles/authors"), "Lấy tác giả") or []
    staff_by_slug = {a.get("profileSlug"): a for a in authors if a.get("profileSlug")}
    existing = existing_articles(admin)

    rows, created = [], []
    print("\n> Lễ tân soạn và gửi duyệt")
    for item in items:
        slug, meta = item["slug"], item["meta"]
        problems = []
        if slug in errors:
            problems.append(errors[slug])
        category_id = cat_ids.get(meta.get("category_slug"))
        if not category_id:
            problems.append(f"không có danh mục {meta.get('category_slug')}")
        author = staff_by_slug.get(meta.get("author_profile_slug"))
        reviewer = staff_by_slug.get(meta.get("medical_reviewer_profile_slug"))
        if not author:
            problems.append(f"không có tác giả {meta.get('author_profile_slug')}")
        if not reviewer or reviewer.get("staffType") != 1:
            problems.append(f"thẩm định không phải bác sĩ {meta.get('medical_reviewer_profile_slug')}")
        if problems:
            rows.append((slug, "LỖI: " + "; ".join(problems)))
            continue
        if slug in existing:
            rows.append((slug, f"bỏ qua, slug đã có (trạng thái {existing[slug].get('status')})"))
            continue
        if ARGS.dry_run:
            rows.append((slug, f"hợp lệ: {item['headings']} H2, {len(item['links'])} link bài khác, ảnh có"))
            continue
        cover = upload_cover(receptionist, item)
        body = build_request(item, category_id, author["staffId"], reviewer["staffId"], cover)
        article = ac.require(ac.send(receptionist, "POST", "/staff/articles", json=body), f"Tạo bài {slug}")
        ac.require(ac.send(receptionist, "POST", f"/staff/articles/{article['articleId']}/submit"),
                   f"Gửi duyệt {slug}")
        created.append(slug)
        rows.append((slug, "đã tạo và gửi duyệt"))
        print(f"  [GỬI DUYỆT] {slug}")

    if not ARGS.dry_run:
        print("\n> Admin đăng bài")
        pending = [a for s, a in existing_articles(admin).items()
                   if s in {it["slug"] for it in items} and a.get("status") == "PENDING_REVIEW"]
        order = {it["slug"]: i for i, it in enumerate(items)}
        pending.sort(key=lambda a: order[a["slug"]])
        base = datetime.now().replace(hour=8, minute=0, second=0, microsecond=0)
        by_slug = {it["slug"]: it for it in items}
        for i, a in enumerate(pending):
            publish_at = base - timedelta(days=len(pending) - 1 - i, minutes=-(i * 17 % 120))
            published = ac.require(ac.send(admin, "POST", f"/admin/articles/{a['articleId']}/publish",
                                           json={"publishAt": publish_at.strftime("%Y-%m-%dT%H:%M:%S")}),
                                   f"Đăng {a['slug']}")
            status = f"đã đăng {publish_at:%d/%m %H:%M}"
            if a["slug"] in FEATURED:
                full = ac.require(ac.send(admin, "GET", f"/staff/articles/{a['articleId']}"), "Đọc bài")
                item = by_slug[a["slug"]]
                body = build_request(item, full["category"]["categoryId"], full["author"]["staffId"],
                                     full["medicalReviewer"]["staffId"], full.get("coverImageUrl"),
                                     featured=True, version=published["version"])
                ac.require(ac.send(admin, "PUT", f"/staff/articles/{a['articleId']}", json=body),
                           f"Đặt nổi bật {a['slug']}")
                status += ", nổi bật"
            print(f"  [ĐĂNG] {a['slug']} {status}")
            rows = [(s, status if s == a["slug"] else r) for s, r in rows]
        if not pending:
            print("  Không có bài nào của bộ này đang chờ duyệt")

    print_table(rows)
    failed = [r for r in rows if r[1].startswith("LỖI")]
    print(f"\nTổng: {len(rows)} bài, {len(failed)} lỗi" + (" (chạy thử, chưa ghi gì)" if ARGS.dry_run else ""))
    return 1 if failed else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except ac.ScenarioError as exc:
        print(f"Dừng: {exc}")
        sys.exit(1)
