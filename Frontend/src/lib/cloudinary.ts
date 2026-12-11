import { apiFetch } from "./api";

interface SignatureResponse {
  /** Exactly the fields Cloudinary requires — append them verbatim. */
  uploadParams: Record<string, string>;
  cloudName: string;
  resourceType: string;
}

export interface UploadedVideoResult {
  videoUrl: string;
  videoPublicId: string;
  durationSeconds: number;
}

async function uploadToCloudinary(
  path: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<{ url: string; publicId: string; duration: number }> {
  const sig = await apiFetch<SignatureResponse>(path, { method: "POST" });

  const formData = new FormData();
  formData.append("file", file);
  // Send the signed params as one block so nothing can drift out of sync.
  for (const [key, value] of Object.entries(sig.uploadParams)) {
    formData.append(key, value);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${sig.cloudName}/${sig.resourceType}/upload`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText) as {
            secure_url?: string;
            public_id?: string;
            duration?: number;
          };
          if (!data.secure_url || !data.public_id) {
            reject(new Error("Cloudinary did not return an asset id"));
            return;
          }
          resolve({
            url: data.secure_url,
            publicId: data.public_id,
            duration: Math.round(data.duration ?? 0),
          });
        } catch {
          reject(new Error("Invalid response from Cloudinary"));
        }
      } else {
        let message = "Cloudinary upload failed";
        try {
          const parsed = JSON.parse(xhr.responseText) as { error?: { message?: string } };
          if (parsed.error?.message) message = parsed.error.message;
        } catch {
          // Keep the generic message when the body is not JSON.
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(formData);
  });
}

export interface UploadedImageResult {
  url: string;
  publicId: string;
}

export async function uploadImageToCloudinary(
  file: File,
  onProgress: (percent: number) => void,
): Promise<UploadedImageResult> {
  const result = await uploadToCloudinary("/media/image-upload-signature", file, onProgress);
  return { url: result.url, publicId: result.publicId };
}

export async function uploadVideoToCloudinary(
  file: File,
  onProgress: (percent: number) => void,
): Promise<UploadedVideoResult> {
  const result = await uploadToCloudinary("/media/upload-signature", file, onProgress);
  return {
    videoUrl: result.url,
    videoPublicId: result.publicId,
    durationSeconds: result.duration,
  };
}
