// Chuyển API cùng domain sang Render để cookie đăng nhập thuộc host Pages.
export async function onRequest({ request, env }) {
  if (!env.BACKEND_ORIGIN || !env.PROXY_SHARED_SECRET) {
    return new Response("Proxy chưa được cấu hình", { status: 503 });
  }

  const backend = new URL(env.BACKEND_ORIGIN);
  if (backend.protocol !== "https:" || backend.pathname !== "/") {
    return new Response("BACKEND_ORIGIN không hợp lệ", { status: 503 });
  }

  const incoming = new URL(request.url);
  const target = new URL(incoming.pathname + incoming.search, backend);
  const headers = new Headers(request.headers);

  // Backend tự nhận cookie; Origin của Pages phải bỏ để Spring không coi đây là CORS khác domain.
  headers.delete("origin");
  headers.delete("x-forwarded-for");
  headers.delete("x-real-ip");
  headers.delete("x-andy-client-ip");
  headers.delete("x-andy-proxy-secret");

  const clientIp = request.headers.get("CF-Connecting-IP");
  if (clientIp) headers.set("x-andy-client-ip", clientIp);
  headers.set("x-andy-proxy-secret", env.PROXY_SHARED_SECRET);

  // Trả nguyên response stream, gồm Set-Cookie và SSE, không đọc body vào bộ nhớ.
  const upstreamRequest = new Request(target.toString(), request);
  return fetch(new Request(upstreamRequest, { headers, redirect: "manual" }));
}
