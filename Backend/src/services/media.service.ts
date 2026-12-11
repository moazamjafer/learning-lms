import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";

function configureCloudinary(): void {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(500, "Cloudinary environment variables are not configured");
  }

  // Catch redacted/placeholder secrets early: a masked value like "abc*****"
  // produces a valid-looking signature that Cloudinary always rejects with
  // "Invalid Signature" — impossible to diagnose from the browser otherwise.
  if (apiSecret.includes("*") || apiSecret.length < 20) {
    throw new AppError(
      500,
      "CLOUDINARY_API_SECRET looks invalid (masked or truncated). Paste the real 27-character secret from the Cloudinary dashboard.",
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
}

/** Videos are stored with the `authenticated` delivery type: no public URL exists. */
const PROTECTED_DELIVERY_TYPE = "authenticated" as const;

export class MediaService {
  static createVideoUploadSignature(teacherId: string) {
    configureCloudinary();

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `lms-courses/${teacherId}`;
    const type = PROTECTED_DELIVERY_TYPE;

    // `type` MUST be included in the signed params, otherwise the browser upload
    // would land as the default public `upload` type.
    const signature = cloudinary.utils.api_sign_request(
      { timestamp, folder, type },
      env.cloudinary.apiSecret,
    );

    return {
      // The client appends these verbatim. Returning one object keeps the browser
      // from omitting a signed field — the cause of "Invalid Signature".
      uploadParams: {
        api_key: env.cloudinary.apiKey,
        timestamp: String(timestamp),
        signature,
        folder,
        type,
      },
      cloudName: env.cloudinary.cloudName,
      resourceType: "video" as const,
    };
  }

  /**
   * Upload signature for course thumbnails. Unlike videos these are public
   * marketing assets (default `upload` delivery type is fine and required —
   * a catalog <img> cannot use an authenticated URL).
   */
  static createImageUploadSignature(teacherId: string) {
    configureCloudinary();

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `lms-thumbnails/${teacherId}`;
    const signature = cloudinary.utils.api_sign_request(
      { timestamp, folder },
      env.cloudinary.apiSecret,
    );

    return {
      uploadParams: {
        api_key: env.cloudinary.apiKey,
        timestamp: String(timestamp),
        signature,
        folder,
      },
      cloudName: env.cloudinary.cloudName,
      resourceType: "image" as const,
    };
  }

  /**
   * Mints a signed playback URL for an authenticated asset.
   * The caller must have already verified the viewer's entitlement.
   *
   * `expiresAt` is only meaningful when token-based auth is configured; a
   * signature-only URL is unguessable but does not expire.
   */
  static getSignedPlaybackUrl(publicId: string): { url: string; expiresAt: Date | null } {
    configureCloudinary();

    const ttl = Math.max(60, env.cloudinary.playbackTtlSeconds);

    const baseUrl = cloudinary.url(publicId, {
      resource_type: "video",
      type: PROTECTED_DELIVERY_TYPE,
      sign_url: true,
      secure: true,
    });

    if (!env.cloudinary.authTokenKey) {
      // Signed + authenticated (never public), but NOT time-limited.
      // Enable token-based authentication in Cloudinary and set
      // CLOUDINARY_AUTH_TOKEN_KEY to make copied links expire.
      return { url: baseUrl, expiresAt: null };
    }

    const token = cloudinary.utils.generate_auth_token({
      key: env.cloudinary.authTokenKey,
      // `acl` scopes the token to this asset's path so it cannot be reused elsewhere.
      acl: publicId,
      duration: ttl,
    });
    const separator = baseUrl.includes("?") ? "&" : "?";
    return {
      url: `${baseUrl}${separator}__cld_token__=${token}`,
      expiresAt: new Date(Date.now() + ttl * 1000),
    };
  }

  /** Flips an already-uploaded public video to the `authenticated` delivery type. */
  static async makeVideoAuthenticated(publicId: string) {
    configureCloudinary();
    return cloudinary.uploader.rename(publicId, publicId, {
      resource_type: "video",
      type: "upload",
      to_type: PROTECTED_DELIVERY_TYPE,
      overwrite: true,
      invalidate: true,
    });
  }

  static async deleteTeacherVideo(teacherId: string, publicId: string) {
    configureCloudinary();

    const expectedPrefix = `lms-courses/${teacherId}/`;
    if (publicId.includes("..") || !publicId.startsWith(expectedPrefix)) {
      throw new AppError(403, "Forbidden: you can only delete your own uploaded videos");
    }

    try {
      return await cloudinary.uploader.destroy(publicId, {
        resource_type: "video",
        type: PROTECTED_DELIVERY_TYPE,
        invalidate: true,
      });
    } catch {
      // Legacy assets may still live under the public `upload` type.
      return cloudinary.uploader.destroy(publicId, {
        resource_type: "video",
        invalidate: true,
      });
    }
  }
}
