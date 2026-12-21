"""
Hook chỉ dùng khi chạy qua run_all_doc.py: gặp HTTP 429 thì chờ đúng Retry-After rồi gửi lại.

Backend giới hạn số lần đăng nhập theo IP (bucket nạp lại sau 1 phút). Khi chạy liền nhiều script,
các lần đăng nhập đầu script bị 429 và script dừng trước khi kiểm được gì. Hook này giống
automation-test/api_client.send(), không đổi kỳ vọng hay kết quả của testcase nào.
test_security_p0.py cố ý kiểm 429 nên runner không nạp hook cho file đó.
"""
import time

try:
    import requests
except ImportError:  # script không dùng requests thì bỏ qua
    requests = None

if requests is not None:
    _original_request = requests.Session.request

    def _request_with_429_wait(self, method, url, *args, **kwargs):
        response = _original_request(self, method, url, *args, **kwargs)
        for _ in range(8):
            if response.status_code != 429:
                return response
            wait = int(response.headers.get("Retry-After", "10")) + 1
            print(f"  [WAIT] 429 ở {url}, chờ {wait} giây", flush=True)
            time.sleep(wait)
            response = _original_request(self, method, url, *args, **kwargs)
        return response

    requests.Session.request = _request_with_429_wait
