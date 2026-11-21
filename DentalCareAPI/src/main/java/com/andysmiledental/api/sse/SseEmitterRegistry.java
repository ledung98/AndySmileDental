package com.andysmiledental.api.sse;

import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import lombok.extern.slf4j.Slf4j;

import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Component
@Slf4j
public class SseEmitterRegistry {
    private final ConcurrentHashMap<String, CopyOnWriteArrayList<SseEmitter>> emitters = new ConcurrentHashMap<>();
    private final Set<SseEmitter> closed = Collections.synchronizedSet(
            Collections.newSetFromMap(new WeakHashMap<>()));

    // Đăng ký kết nối và gỡ đúng object khi kết nối kết thúc hoặc gặp lỗi.
    public void register(String key, SseEmitter emitter) {
        synchronized (emitter) {
            if (closed.contains(emitter)) return;
            emitter.onCompletion(() -> remove(emitter));
            emitter.onTimeout(() -> remove(emitter));
            emitter.onError(error -> remove(emitter));
            emitters.compute(key, (ignored, current) -> {
                CopyOnWriteArrayList<SseEmitter> list = current == null ? new CopyOnWriteArrayList<>() : current;
                list.addIfAbsent(emitter);
                return list;
            });
        }
    }

    // Gửi sự kiện JSON tới các kết nối của một tài khoản.
    public void send(String accountId, Object payload) {
        sendByKey(accountId, payload);
    }

    // Gửi sự kiện JSON tới các kết nối đăng ký theo role.
    public void sendToRole(String roleKey, Object payload) {
        sendByKey(roleKey, payload);
    }

    // Gửi một lần cho mỗi object emitter dù tài khoản có nhiều role đích.
    public void sendDistinct(Object payload, String... keys) {
        Set<SseEmitter> unique = Collections.newSetFromMap(new IdentityHashMap<>());
        for (String key : keys) {
            if (key == null) continue;
            CopyOnWriteArrayList<SseEmitter> list = emitters.get(key);
            if (list != null) unique.addAll(list);
        }
        for (SseEmitter emitter : unique) {
            sendPayload(emitter, payload);
        }
    }

    // Gửi comment giữ kết nối, mỗi object chỉ nhận một ping dù đăng ký dưới nhiều key.
    public void heartbeat() {
        Set<SseEmitter> unique = Collections.newSetFromMap(new IdentityHashMap<>());
        emitters.values().forEach(unique::addAll);
        for (SseEmitter emitter : unique) {
            sendPing(emitter);
        }
    }

    // Gửi ping mở đầu và dọn kết nối nếu trình duyệt đã ngắt.
    public void sendPing(SseEmitter emitter) {
        try {
            emitter.send(SseEmitter.event().comment("ping"));
        } catch (Exception error) {
            log.debug("Đóng kết nối SSE sau lỗi heartbeat", error);
            remove(emitter);
        }
    }

    // Xóa emitter khỏi mọi key để một kết nối lỗi không còn nằm ở role khác.
    private void remove(SseEmitter emitter) {
        synchronized (emitter) {
            closed.add(emitter);
            emitters.forEach((key, ignored) -> emitters.computeIfPresent(key, (k, list) -> {
                list.remove(emitter);
                return list.isEmpty() ? null : list;
            }));
        }
    }

    // Cô lập lỗi gửi khỏi transaction nghiệp vụ.
    private void sendByKey(String key, Object payload) {
        CopyOnWriteArrayList<SseEmitter> list = emitters.get(key);
        if (list == null) return;
        for (SseEmitter emitter : list) {
            sendPayload(emitter, payload);
        }
    }

    // Cô lập lỗi của một kết nối để các kết nối khác vẫn nhận sự kiện.
    private void sendPayload(SseEmitter emitter, Object payload) {
        try {
            emitter.send(SseEmitter.event().data(payload, MediaType.APPLICATION_JSON));
        } catch (Exception error) {
            log.warn("Đóng kết nối SSE sau lỗi gửi sự kiện", error);
            remove(emitter);
        }
    }
}
