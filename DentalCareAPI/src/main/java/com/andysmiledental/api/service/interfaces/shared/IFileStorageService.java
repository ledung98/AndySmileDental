package com.andysmiledental.api.service.interfaces.shared;

import org.springframework.web.multipart.MultipartFile;

public interface IFileStorageService {

    // Luu 1 file anh public (vd: avatar bac si) vao thu muc uploads/public/{subDir}/,
    // sinh ten file random UUID de tranh trung/doan duoc, tra ve duong dan public de FE truy cap (dang /files/public/{subDir}/xxx.jpg)
    String storePublicImage(MultipartFile file, String subDir);

    // Xoa 1 file public theo duong dan da luu truoc do (vd khi thay avatar moi, xoa avatar cu de khong rac dia).
    // Khong throw loi neu file khong ton tai - xoa la best-effort, khong lam gian doan luong chinh
    void deletePublicFile(String publicPath);
}
