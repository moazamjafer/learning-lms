import { apiFetch } from "./api";

interface SignatureResponse {
  signature: string;
  timestamp: number;
  folder: string;
  cloudName: string;
  apiKey: string;
}

export interface UploadedVideoResult {
  videoUrl: string;
  videoPublicId: string;
  durationSeconds: number;
}

export async function uploadVideoToCloudinary(
  file: File,
  onProgress: (percent: number) => void,
): Promise<UploadedVideoResult> {
  const sig = await apiFetch<SignatureResponse>("/media/upload-signature", {
    method: "POST",
  });

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", sig.apiKey);
  formData.append("timestamp", String(sig.timestamp));
  formData.append("signature", sig.signature);
  formData.append("folder", sig.folder);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(
      "POST",
      `https://api.cloudinary.com/v1_1/${sig.cloudName}/video/upload`,
    );

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const data = JSON.parse(xhr.responseText) as {
          secure_url: string;
          public_id: string;
          duration?: number;
        };
        resolve({
          videoUrl: data.secure_url,
          videoPublicId: data.public_id,
          durationSeconds: Math.round(data.duration ?? 0),
        });
      } else {
        reject(new Error("Cloudinary upload failed"));
      }
    };

    xhr.onerror = () => reject(new Error("Network error uploading video"));
    xhr.send(formData);
  });
}
