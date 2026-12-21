package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.service.interfaces.shared.IFileStorageService;
import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
public class FileStorageServiceImpl implements IFileStorageService {

    private final Cloudinary cloudinary;

    // Chi cho phep cac duoi anh thong dung, tranh upload file thuc thi/nguy hiem
    private static final List<String> ALLOWED_EXTENSIONS = List.of("jpg", "jpeg", "png", "webp");

    // Khoi tao Cloudinary tu 3 bien cau hinh trong application.properties
    public FileStorageServiceImpl(
            @Value("${cloudinary.cloud-name}") String cloudName,
            @Value("${cloudinary.api-key}")    String apiKey,
            @Value("${cloudinary.api-secret}") String apiSecret) {
        this.cloudinary = new Cloudinary(ObjectUtils.asMap(
                "cloud_name", cloudName,
                "api_key",    apiKey,
                "api_secret", apiSecret,
                "secure",     true   // luon dung HTTPS cho URL tra ve
        ));
    }

    // Upload anh len Cloudinary:
    // - kiem tra file hop le (khong rong, dung dinh dang)
    // - upload vao folder dental/{subDir}/ tren Cloudinary
    // - tra ve secure_url (HTTPS) de luu vao DB va hien thi tren FE
    @Override
    public String storePublicImage(MultipartFile file, String subDir) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("File anh khong duoc de trong");
        }

        String originalFilename = StringUtils.cleanPath(
                file.getOriginalFilename() != null ? file.getOriginalFilename() : "");
        String extension = getExtension(originalFilename).toLowerCase();
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new BadRequestException("Chi chap nhan file anh dinh dang: jpg, jpeg, png, webp");
        }

        try {
            // Cau hinh upload: dat vao folder dental/{subDir}, Cloudinary tu sinh public_id
            Map<?, ?> options = ObjectUtils.asMap(
                    "folder",          "dental/" + subDir,
                    "resource_type",   "image"
            );
            Map<?, ?> result = cloudinary.uploader().upload(file.getBytes(), options);

            // Lay URL HTTPS tra ve boi Cloudinary, luu vao DB
            String secureUrl = (String) result.get("secure_url");
            if (secureUrl == null || secureUrl.isBlank()) {
                throw new BadRequestException("Cloudinary khong tra ve URL hop le");
            }
            return secureUrl;
        } catch (IOException e) {
            log.error("Loi khi upload anh len Cloudinary", e);
            throw new BadRequestException("Khong the upload anh, vui long thu lai");
        } catch (BadRequestException e) {
            throw e;
        } catch (RuntimeException e) {
            // Cloudinary tu choi tep (vd. khong phai anh that du doi .jpg) thi bao 400 thay vi 500 (DEF-12)
            log.warn("Cloudinary tu choi tep tai len: {}", e.getMessage());
            throw new BadRequestException("Tep tai len khong phai anh hop le");
        }
    }

    // Xoa anh cu tren Cloudinary theo URL da luu:
    // - trich xuat public_id tu URL Cloudinary (phan duong dan sau /upload/.../ va bo duoi file)
    // - goi destroy() - best-effort, khong throw neu that bai de khong lam gian doan luong chinh
    @Override
    public void deletePublicFile(String publicUrl) {
        if (publicUrl == null || publicUrl.isBlank()) {
            return;
        }
        // Chi xu ly URL dang Cloudinary (co chua res.cloudinary.com), bo qua URL khac
        if (!publicUrl.contains("res.cloudinary.com")) {
            return;
        }
        try {
            // Trich xuat public_id: phan sau /upload/ (co the co version v123.../), bo duoi .ext
            // Vi du: https://res.cloudinary.com/andysmile/image/upload/v1234/dental/avatars/abc.jpg
            //         → public_id = dental/avatars/abc
            String marker = "/upload/";
            int idx = publicUrl.indexOf(marker);
            if (idx == -1) return;

            String afterUpload = publicUrl.substring(idx + marker.length());
            // Bo phan version neu co (dang vXXXXXXXX/)
            if (afterUpload.matches("v\\d+/.*")) {
                afterUpload = afterUpload.substring(afterUpload.indexOf('/') + 1);
            }
            // Bo duoi file (.jpg, .png, ...)
            int dotIdx = afterUpload.lastIndexOf('.');
            String publicId = dotIdx >= 0 ? afterUpload.substring(0, dotIdx) : afterUpload;

            cloudinary.uploader().destroy(publicId, ObjectUtils.emptyMap());
        } catch (Exception e) {
            log.warn("Khong the xoa anh cu tren Cloudinary: {}", publicUrl, e);
        }
    }

    private String getExtension(String filename) {
        int dotIndex = filename.lastIndexOf('.');
        return dotIndex >= 0 ? filename.substring(dotIndex + 1) : "";
    }
}
