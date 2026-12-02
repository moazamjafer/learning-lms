import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";

function configureCloudinary(): void {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(500, "Cloudinary environment variables are not configured");
  }
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
}

export class MediaService {
  static createVideoUploadSignature(teacherId: string) {
    configureCloudinary();

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `lms-courses/${teacherId}`;

    const signature = cloudinary.utils.api_sign_request(
      { timestamp, folder },
      env.cloudinary.apiSecret,
    );

    return {
      signature,
      timestamp,
      folder,
      cloudName: env.cloudinary.cloudName,
      apiKey: env.cloudinary.apiKey,
      resourceType: "video" as const,
    };
  }

  static async deleteTeacherVideo(teacherId: string, publicId: string) {
    configureCloudinary();

    const expectedPrefix = `lms-courses/${teacherId}/`;
    if (publicId.includes("..") || !publicId.startsWith(expectedPrefix)) {
      throw new AppError(403, "Forbidden: you can only delete your own uploaded videos");
    }

    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "video",
    });
    return result;
  }
}
