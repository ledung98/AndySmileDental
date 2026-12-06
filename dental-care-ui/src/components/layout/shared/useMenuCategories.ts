// Danh mục bài viết bật "Hiện trên menu" để dựng menu Bài viết ở header công khai.
// Tải một lần cho cả phiên và dùng lại khi chuyển trang, tránh gọi API mỗi lần header render
import { useEffect, useState } from "react";
import { getPublicArticleCategories } from "../../../api/publicArticleApi";
import type { ArticleCategory } from "../../../types/article";

export interface MenuCategory {
  name: string;
  slug: string;
  // Danh mục con hiện thụt vào dưới danh mục cha trong menu
  level: 0 | 1;
}

let cache: MenuCategory[] | null = null;
let pending: Promise<MenuCategory[]> | null = null;

// Gốc bật menu thì hiện, kèm các con cũng bật menu; con bật menu mà gốc tắt thì vẫn hiện ở cấp đầu
function toMenu(tree: ArticleCategory[]): MenuCategory[] {
  const items: MenuCategory[] = [];
  for (const root of tree) {
    const children = root.children.filter((c) => c.showInMenu);
    if (root.showInMenu) {
      items.push({ name: root.name, slug: root.slug, level: 0 });
      children.forEach((c) => items.push({ name: c.name, slug: c.slug, level: 1 }));
    } else {
      children.forEach((c) => items.push({ name: c.name, slug: c.slug, level: 0 }));
    }
  }
  return items;
}

function loadMenu(): Promise<MenuCategory[]> {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = getPublicArticleCategories()
      .then((res) => {
        cache = toMenu(res.data.data ?? []);
        return cache;
      })
      .catch(() => {
        // Lỗi thì menu chỉ còn link Bài viết; lần mở trang sau thử lại
        pending = null;
        return [];
      });
  }
  return pending;
}

export default function useMenuCategories() {
  const [items, setItems] = useState<MenuCategory[]>(cache ?? []);
  useEffect(() => {
    if (cache) return;
    let cancelled = false;
    loadMenu().then((list) => { if (!cancelled) setItems(list); });
    return () => { cancelled = true; };
  }, []);
  return items;
}
