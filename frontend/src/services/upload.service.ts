import { api } from './axios';

export interface PolicyMetadata {
  policy_name?: string | null;
  insurer?: string | null;
  policy_type?: string | null;
  policy_number?: string | null;
}

export interface UploadResponse {
  success: boolean;
  message: string;
  filename: string;
  chunks_stored: number | null;
  metadata?: PolicyMetadata | null;
}

export const uploadService = {
  /**
   * POST /api/upload — upload a policy PDF and run the ingestion pipeline.
   * Uses a 120s timeout because PDF processing + embedding can take time.
   */
  async uploadPDF(
    file: File,
    onUploadProgress?: (pct: number) => void,
  ): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const { data } = await api.post<UploadResponse>('/api/upload', formData, {
      // Do NOT set Content-Type manually — axios sets it automatically with
      // the correct multipart boundary when the body is FormData
      timeout: 120_000,
      onUploadProgress: (e) => {
        if (onUploadProgress && e.total) {
          onUploadProgress(Math.round((e.loaded * 100) / e.total));
        }
      },
    });
    return data;
  },
};
