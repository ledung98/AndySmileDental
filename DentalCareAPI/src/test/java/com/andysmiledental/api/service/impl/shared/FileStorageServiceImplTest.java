package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.exception.BadRequestException;
import com.cloudinary.Cloudinary;
import com.cloudinary.Uploader;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.IOException;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * NT-04 phần 2: kiểm định dạng ảnh và xử lý lỗi Cloudinary của FileStorageServiceImpl
 * (QA-02 TC-XRAY-002, TC-XRAY-003, TC-XRAY-004, TC-NFR-010). Cloudinary được giả lập, không gọi mạng.
 */
class FileStorageServiceImplTest {

    FileStorageServiceImpl service;
    Cloudinary cloudinary;
    Uploader uploader;

    @BeforeEach
    void setUp() {
        service = new FileStorageServiceImpl("demo", "key", "secret");
        cloudinary = mock(Cloudinary.class);
        uploader = mock(Uploader.class);
        when(cloudinary.uploader()).thenReturn(uploader);
        // Thay client Cloudinary thật bằng bản giả để không gọi mạng
        ReflectionTestUtils.setField(service, "cloudinary", cloudinary);
    }

    private MockMultipartFile file(String name) {
        return new MockMultipartFile("file", name, "application/octet-stream", new byte[]{1, 2, 3});
    }

    @ParameterizedTest
    @ValueSource(strings = {"a.gif", "a.pdf", "a.svg", "a.html", "a", "a.jpg.exe"})
    void tcXray002_disallowedExtensionIsRejectedBeforeUpload(String name) throws IOException {
        assertThatThrownBy(() -> service.storePublicImage(file(name), "xray/mr-1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("jpg, jpeg, png, webp");
        verify(uploader, never()).upload(any(), anyMap());
    }

    @ParameterizedTest
    @ValueSource(strings = {"a.jpg", "a.JPEG", "a.png", "a.webp"})
    void tcXray001_allowedExtensionUploadsIntoDentalFolder(String name) throws IOException {
        when(uploader.upload(any(), anyMap())).thenReturn(Map.of("secure_url", "https://res.cloudinary.com/x.jpg"));

        String url = service.storePublicImage(file(name), "xray/mr-1");

        assertThat(url).startsWith("https://");
        verify(uploader).upload(any(), eq(Map.of("folder", "dental/xray/mr-1", "resource_type", "image")));
    }

    @Test
    void emptyFileIsRejected() {
        MockMultipartFile empty = new MockMultipartFile("file", "a.jpg", "image/jpeg", new byte[0]);
        assertThatThrownBy(() -> service.storePublicImage(empty, "xray/mr-1"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void tcNfr010_pathTraversalNameDoesNotChangeTargetFolder() throws IOException {
        when(uploader.upload(any(), anyMap())).thenReturn(Map.of("secure_url", "https://res.cloudinary.com/x.jpg"));

        service.storePublicImage(file("../../c.jpg"), "xray/mr-1");

        // Tên tệp gốc không được dùng làm đường dẫn; thư mục đích chỉ phụ thuộc subDir
        verify(uploader).upload(any(), eq(Map.of("folder", "dental/xray/mr-1", "resource_type", "image")));
    }

    @Test
    void tcXray003_cloudinaryIoErrorBecomesBadRequest() throws IOException {
        when(uploader.upload(any(), anyMap())).thenThrow(new IOException("timeout"));

        assertThatThrownBy(() -> service.storePublicImage(file("a.jpg"), "xray/mr-1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Khong the upload anh");
    }

    @Test
    void tcXray003_missingSecureUrlIsRejected() throws IOException {
        when(uploader.upload(any(), anyMap())).thenReturn(Map.of());

        assertThatThrownBy(() -> service.storePublicImage(file("a.jpg"), "xray/mr-1"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void tcXray004_deleteExtractsPublicIdWithoutVersionAndExtension() throws IOException {
        service.deletePublicFile("https://res.cloudinary.com/demo/image/upload/v1234/dental/xray/mr-1/abc.jpg");

        verify(uploader).destroy(eq("dental/xray/mr-1/abc"), anyMap());
    }

    @Test
    void tcXray004_deleteErrorIsSwallowed() throws IOException {
        when(uploader.destroy(anyString(), anyMap())).thenThrow(new IOException("down"));

        assertThatCode(() -> service.deletePublicFile("https://res.cloudinary.com/demo/image/upload/a.jpg"))
                .doesNotThrowAnyException();
    }

    @Test
    void deleteIgnoresNonCloudinaryUrl() throws IOException {
        service.deletePublicFile("https://example.com/a.jpg");
        service.deletePublicFile(null);

        verify(uploader, never()).destroy(anyString(), anyMap());
    }
}
