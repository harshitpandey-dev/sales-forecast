import apiUtils from "../utils/api.util";

// Types for Upload Service
export interface SalesRecord {
  date: string;
  invoice_number: string;
  customer_name: string;
  item_name: string;
  quantity: number;
  unit: string;
  rate: number;
  total_value: number;
}

export interface UploadResult {
  success: boolean;
  audit_log_id?: number;
  total_rows: number;
  valid_rows: number;
  error_rows: number;
  records_created: number;
  records_updated: number;
  message: string;
  has_errors: boolean;
  accepted_data?: SalesRecord[];
  error?: string;
}

export interface UploadHistory {
  id: number;
  filename: string;
  created_at: string;
  user: string;
  total_rows: number;
  accepted_rows: number;
  rejected_rows: number;
  has_original_file: boolean;
}

export interface UploadError {
  row_number: number;
  error_reason: string;
  row_data: any;
}

export interface UploadSummariesResponse {
  summaries: UploadHistory[];
}

export interface UploadErrorsResponse {
  errors: UploadError[];
}

class UploadService {
  /**
   * Download Excel template
   */
  async downloadTemplate(): Promise<void> {
    try {
      await apiUtils.downloadFile(
        "/template/excel/",
        "sales_data_template.xlsx"
      );
    } catch (error) {
      console.error("Error downloading template:", error);
      throw new Error("Failed to download template");
    }
  }

  /**
   * Upload Excel file
   */
  async uploadFile(
    file: File,
    onUploadProgress?: (progressEvent: any) => void
  ): Promise<UploadResult> {
    try {
      const response = await apiUtils.uploadFile<UploadResult>(
        "/upload/",
        file,
        onUploadProgress
      );

      // The response should be the direct data from the backend
      return response as any as UploadResult;
    } catch (error: any) {
      console.error("Error uploading file:", error);

      // Extract error message from response
      const errorMessage =
        error.response?.data?.error ||
        error.response?.data?.detail ||
        error.message ||
        "Upload failed";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get upload history/summaries
   */
  async getUploadHistory(): Promise<UploadHistory[]> {
    try {
      const response = await apiUtils.get<UploadSummariesResponse>(
        "/upload/summaries/"
      );

      return response.data?.summaries || (response as any).summaries || [];
    } catch (error: any) {
      console.error("Error fetching upload history:", error);
      throw new Error("Failed to fetch upload history");
    }
  }

  /**
   * Get upload errors for a specific upload
   */
  async getUploadErrors(uploadId: number): Promise<UploadError[]> {
    try {
      const response = await apiUtils.get<UploadErrorsResponse>(
        `/upload/errors/${uploadId}/`
      );

      return response.data?.errors || (response as any).errors || [];
    } catch (error: any) {
      console.error("Error fetching upload errors:", error);
      throw new Error("Failed to fetch upload errors");
    }
  }

  /**
   * Download error report as Excel file
   */
  async downloadErrorReport(uploadId: number): Promise<void> {
    try {
      await apiUtils.downloadFile(
        `/upload/errors/${uploadId}/download/`,
        `error_report_${uploadId}.xlsx`
      );
    } catch (error: any) {
      console.error("Error downloading error report:", error);
      throw new Error("Failed to download error report");
    }
  }

  /**
   * Download original uploaded Excel file
   */
  async downloadOriginalFile(uploadId: number): Promise<void> {
    try {
      await apiUtils.downloadFile(
        `/upload/original/${uploadId}/download/`,
        `original_file_${uploadId}.xlsx`
      );
    } catch (error: any) {
      console.error("Error downloading original file:", error);
      throw new Error("Failed to download original file");
    }
  }

  /**
   * Validate Excel file structure (client-side validation helper)
   */
  validateExcelFile(file: File): Promise<{ valid: boolean; error?: string }> {
    return new Promise((resolve) => {
      // File type validation
      if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
        resolve({
          valid: false,
          error: "Only Excel files (.xlsx, .xls) are allowed.",
        });
        return;
      }

      // File size validation (10MB limit)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        resolve({
          valid: false,
          error: `File size exceeds 10MB limit. Current size: ${(
            file.size /
            1024 /
            1024
          ).toFixed(1)}MB`,
        });
        return;
      }

      // Additional validation can be added here using libraries like xlsx
      // For now, basic validation is sufficient
      resolve({ valid: true });
    });
  }
}

// Export singleton instance
export const uploadService = new UploadService();
export default uploadService;
