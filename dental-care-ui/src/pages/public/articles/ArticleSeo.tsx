// Thẻ SEO cho trang công khai. React 19 tự đưa title, meta, link lên <head>
interface ArticleSeoProps {
  title: string;
  description?: string;
  // Đường dẫn trên site, ví dụ /bai-viet/nieng-rang
  path: string;
  canonicalUrl?: string;
  image?: string;
  noindex?: boolean;
  type?: "website" | "article";
}

const SITE_NAME = "AndySmile Dental";

export default function ArticleSeo({ title, description, path, canonicalUrl, image, noindex, type = "website" }: ArticleSeoProps) {
  const url = canonicalUrl || `${window.location.origin}${path}`;
  const fullTitle = `${title} | ${SITE_NAME}`;
  return (
    <>
      <title>{fullTitle}</title>
      {description && <meta name="description" content={description} />}
      <link rel="canonical" href={url} />
      {noindex && <meta name="robots" content="noindex" />}
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={title} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:url" content={url} />
      {image && <meta property="og:image" content={image} />}
    </>
  );
}
