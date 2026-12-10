"use client";

import { useState, type ChangeEvent } from "react";
import { uploadVideoToCloudinary, type UploadedVideoResult } from "@/lib/cloudinary";

export function LessonUploader({
  onUploaded,
}: {
  onUploaded: (result: UploadedVideoResult) => void;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError("");
    setProgress(0);
    try {
      const result = await uploadVideoToCloudinary(file, setProgress);
      onUploaded(result);
      setProgress(100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setProgress(null);
    }
  };

  return (
    <div>
      <input
        type="file"
        accept="video/*"
        onChange={handleFile}
        className="input"
      />
      {progress !== null && (
        <div className="mt-1">
          <div className="between">
            <span className="muted">Uploading to Cloudinary...</span>
            <span>{progress}%</span>
          </div>
          <div className="progress-track mt-1">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}
      {error && <div className="alert alert-error mt-1">{error}</div>}
    </div>
  );
}
