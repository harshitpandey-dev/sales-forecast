import apiUtils from "../utils/api.util";

// Types for Data History Service
export interface UploadHistory {
  id: number;
  filename: string;
  uploadDate: string;
  status: "pending" | "processing" | "completed" | "failed";
  recordCount: number;
  errorCount: number;
  warningCount: number;
  successCount: number;
  fileSize: number;
  uploadedBy: {
    id: number;
    username: string;
    email: string;
  };
  processingTime?: number;
  errorDetails?: string[];
  warningDetails?: string[];
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface DataRecord {
  id: number;
  uploadId: number;
  rowNumber: number;
  productName: string;
  category: string;
  region: string;
  date: string;
  sales: number;
  isValid: boolean;
  errors?: string[];
  warnings?: string[];
  originalData: Record<string, any>;
  processedData: Record<string, any>;
  createdAt: string;
}

export interface HistoryFilters {
  status?: "pending" | "processing" | "completed" | "failed";
  dateRange?: {
    start: string;
    end: string;
  };
  filename?: string;
  uploadedBy?: string;
  hasErrors?: boolean;
  hasWarnings?: boolean;
  minRecordCount?: number;
  maxRecordCount?: number;
}

export interface DataRecordFilters {
  uploadId?: number;
  productName?: string;
  category?: string;
  region?: string;
  dateRange?: {
    start: string;
    end: string;
  };
  isValid?: boolean;
  hasErrors?: boolean;
  hasWarnings?: boolean;
  salesRange?: {
    min: number;
    max: number;
  };
}

export interface HistoryStats {
  totalUploads: number;
  totalRecords: number;
  successfulUploads: number;
  failedUploads: number;
  averageRecordsPerUpload: number;
  averageProcessingTime: number;
  totalFileSize: number;
  errorRate: number;
  warningRate: number;
  topUsers: {
    username: string;
    uploadCount: number;
  }[];
  topErrors: {
    error: string;
    count: number;
  }[];
  uploadTrends: {
    date: string;
    count: number;
    records: number;
  }[];
}

export interface ExportHistoryOptions {
  format: "xlsx" | "csv" | "json";
  includeMetadata?: boolean;
  includeErrorDetails?: boolean;
  filters?: HistoryFilters;
}

export interface ExportDataOptions {
  format: "xlsx" | "csv" | "json";
  includeOriginalData?: boolean;
  includeProcessedData?: boolean;
  includeValidationInfo?: boolean;
  filters?: DataRecordFilters;
}

class DataHistoryService {
  /**
   * Get upload history with pagination and filters
   */
  async getUploadHistory(
    page: number = 1,
    pageSize: number = 20,
    filters?: HistoryFilters
  ): Promise<{
    uploads: UploadHistory[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
      });

      // Add filters to params
      if (filters) {
        if (filters.status) {
          params.append("status", filters.status);
        }
        if (filters.filename) {
          params.append("filename", filters.filename);
        }
        if (filters.uploadedBy) {
          params.append("uploaded_by", filters.uploadedBy);
        }
        if (filters.dateRange) {
          params.append("date_start", filters.dateRange.start);
          params.append("date_end", filters.dateRange.end);
        }
        if (filters.hasErrors !== undefined) {
          params.append("has_errors", filters.hasErrors.toString());
        }
        if (filters.hasWarnings !== undefined) {
          params.append("has_warnings", filters.hasWarnings.toString());
        }
        if (filters.minRecordCount !== undefined) {
          params.append("min_record_count", filters.minRecordCount.toString());
        }
        if (filters.maxRecordCount !== undefined) {
          params.append("max_record_count", filters.maxRecordCount.toString());
        }
      }

      const response = await apiUtils.get(
        `/api/uploads/history/?${params.toString()}`
      );

      const result = response.data || (response as any);

      return {
        uploads: result.results || result.uploads || [],
        total: result.count || result.total || 0,
        page: page,
        pageSize: pageSize,
        totalPages: Math.ceil((result.count || result.total || 0) / pageSize),
      };
    } catch (error: any) {
      console.error("Get upload history error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch upload history.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get upload by ID
   */
  async getUploadById(id: number): Promise<UploadHistory> {
    try {
      const response = await apiUtils.get<UploadHistory>(`/api/uploads/${id}/`);

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get upload by ID error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch upload details.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get data records for an upload
   */
  async getDataRecords(
    uploadId: number,
    page: number = 1,
    pageSize: number = 50,
    filters?: DataRecordFilters
  ): Promise<{
    records: DataRecord[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
      });

      // Add filters to params
      if (filters) {
        if (filters.productName) {
          params.append("product_name", filters.productName);
        }
        if (filters.category) {
          params.append("category", filters.category);
        }
        if (filters.region) {
          params.append("region", filters.region);
        }
        if (filters.dateRange) {
          params.append("date_start", filters.dateRange.start);
          params.append("date_end", filters.dateRange.end);
        }
        if (filters.isValid !== undefined) {
          params.append("is_valid", filters.isValid.toString());
        }
        if (filters.hasErrors !== undefined) {
          params.append("has_errors", filters.hasErrors.toString());
        }
        if (filters.hasWarnings !== undefined) {
          params.append("has_warnings", filters.hasWarnings.toString());
        }
        if (filters.salesRange) {
          params.append("sales_min", filters.salesRange.min.toString());
          params.append("sales_max", filters.salesRange.max.toString());
        }
      }

      const response = await apiUtils.get(
        `/api/uploads/${uploadId}/records/?${params.toString()}`
      );

      const result = response.data || (response as any);

      return {
        records: result.results || result.records || [],
        total: result.count || result.total || 0,
        page: page,
        pageSize: pageSize,
        totalPages: Math.ceil((result.count || result.total || 0) / pageSize),
      };
    } catch (error: any) {
      console.error("Get data records error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch data records.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get all data records with filters (across all uploads)
   */
  async getAllDataRecords(
    page: number = 1,
    pageSize: number = 50,
    filters?: DataRecordFilters
  ): Promise<{
    records: DataRecord[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
      });

      // Add filters to params
      if (filters) {
        if (filters.uploadId) {
          params.append("upload_id", filters.uploadId.toString());
        }
        if (filters.productName) {
          params.append("product_name", filters.productName);
        }
        if (filters.category) {
          params.append("category", filters.category);
        }
        if (filters.region) {
          params.append("region", filters.region);
        }
        if (filters.dateRange) {
          params.append("date_start", filters.dateRange.start);
          params.append("date_end", filters.dateRange.end);
        }
        if (filters.isValid !== undefined) {
          params.append("is_valid", filters.isValid.toString());
        }
        if (filters.hasErrors !== undefined) {
          params.append("has_errors", filters.hasErrors.toString());
        }
        if (filters.hasWarnings !== undefined) {
          params.append("has_warnings", filters.hasWarnings.toString());
        }
        if (filters.salesRange) {
          params.append("sales_min", filters.salesRange.min.toString());
          params.append("sales_max", filters.salesRange.max.toString());
        }
      }

      const response = await apiUtils.get(
        `/api/data/records/?${params.toString()}`
      );

      const result = response.data || (response as any);

      return {
        records: result.results || result.records || [],
        total: result.count || result.total || 0,
        page: page,
        pageSize: pageSize,
        totalPages: Math.ceil((result.count || result.total || 0) / pageSize),
      };
    } catch (error: any) {
      console.error("Get all data records error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch data records.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Delete upload and associated data
   */
  async deleteUpload(id: number): Promise<void> {
    try {
      await apiUtils.delete(`/api/uploads/${id}/`);
    } catch (error: any) {
      console.error("Delete upload error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to delete upload.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Bulk delete uploads
   */
  async bulkDeleteUploads(ids: number[]): Promise<void> {
    try {
      await apiUtils.post("/api/uploads/bulk-delete/", { ids });
    } catch (error: any) {
      console.error("Bulk delete uploads error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to delete uploads.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Reprocess upload
   */
  async reprocessUpload(id: number): Promise<UploadHistory> {
    try {
      const response = await apiUtils.post<UploadHistory>(
        `/api/uploads/${id}/reprocess/`
      );

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Reprocess upload error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to reprocess upload.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get history statistics
   */
  async getHistoryStats(filters?: HistoryFilters): Promise<HistoryStats> {
    try {
      const params = new URLSearchParams();

      // Add filters to params
      if (filters) {
        if (filters.status) {
          params.append("status", filters.status);
        }
        if (filters.dateRange) {
          params.append("date_start", filters.dateRange.start);
          params.append("date_end", filters.dateRange.end);
        }
        if (filters.uploadedBy) {
          params.append("uploaded_by", filters.uploadedBy);
        }
      }

      const response = await apiUtils.get<HistoryStats>(
        `/api/uploads/stats/?${params.toString()}`
      );

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get history stats error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch history statistics.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Export upload history
   */
  async exportHistory(options: ExportHistoryOptions): Promise<Blob> {
    try {
      const params = new URLSearchParams({
        format: options.format,
        include_metadata: (options.includeMetadata || false).toString(),
        include_error_details: (
          options.includeErrorDetails || false
        ).toString(),
      });

      // Add filters to params
      if (options.filters) {
        if (options.filters.status) {
          params.append("status", options.filters.status);
        }
        if (options.filters.filename) {
          params.append("filename", options.filters.filename);
        }
        if (options.filters.uploadedBy) {
          params.append("uploaded_by", options.filters.uploadedBy);
        }
        if (options.filters.dateRange) {
          params.append("date_start", options.filters.dateRange.start);
          params.append("date_end", options.filters.dateRange.end);
        }
        if (options.filters.hasErrors !== undefined) {
          params.append("has_errors", options.filters.hasErrors.toString());
        }
        if (options.filters.hasWarnings !== undefined) {
          params.append("has_warnings", options.filters.hasWarnings.toString());
        }
      }

      const response = await apiUtils.downloadFile(
        `/api/uploads/export/?${params.toString()}`
      );

      return response;
    } catch (error: any) {
      console.error("Export history error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to export history.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Export data records
   */
  async exportDataRecords(options: ExportDataOptions): Promise<Blob> {
    try {
      const params = new URLSearchParams({
        format: options.format,
        include_original_data: (
          options.includeOriginalData || false
        ).toString(),
        include_processed_data: (
          options.includeProcessedData || false
        ).toString(),
        include_validation_info: (
          options.includeValidationInfo || false
        ).toString(),
      });

      // Add filters to params
      if (options.filters) {
        if (options.filters.uploadId) {
          params.append("upload_id", options.filters.uploadId.toString());
        }
        if (options.filters.productName) {
          params.append("product_name", options.filters.productName);
        }
        if (options.filters.category) {
          params.append("category", options.filters.category);
        }
        if (options.filters.region) {
          params.append("region", options.filters.region);
        }
        if (options.filters.dateRange) {
          params.append("date_start", options.filters.dateRange.start);
          params.append("date_end", options.filters.dateRange.end);
        }
        if (options.filters.isValid !== undefined) {
          params.append("is_valid", options.filters.isValid.toString());
        }
        if (options.filters.hasErrors !== undefined) {
          params.append("has_errors", options.filters.hasErrors.toString());
        }
        if (options.filters.hasWarnings !== undefined) {
          params.append("has_warnings", options.filters.hasWarnings.toString());
        }
        if (options.filters.salesRange) {
          params.append("sales_min", options.filters.salesRange.min.toString());
          params.append("sales_max", options.filters.salesRange.max.toString());
        }
      }

      const response = await apiUtils.downloadFile(
        `/api/data/export/?${params.toString()}`
      );

      return response;
    } catch (error: any) {
      console.error("Export data records error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to export data records.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get unique values for filter dropdowns
   */
  async getFilterOptions(): Promise<{
    productNames: string[];
    categories: string[];
    regions: string[];
    uploadUsers: { id: number; username: string; email: string }[];
  }> {
    try {
      const response = await apiUtils.get("/api/data/filter-options/");

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get filter options error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch filter options.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Search across all data
   */
  async searchData(
    query: string,
    filters?: DataRecordFilters,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{
    records: DataRecord[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    try {
      const params = new URLSearchParams({
        q: query,
        page: page.toString(),
        page_size: pageSize.toString(),
      });

      // Add filters to params
      if (filters) {
        if (filters.uploadId) {
          params.append("upload_id", filters.uploadId.toString());
        }
        if (filters.productName) {
          params.append("product_name", filters.productName);
        }
        if (filters.category) {
          params.append("category", filters.category);
        }
        if (filters.region) {
          params.append("region", filters.region);
        }
        if (filters.dateRange) {
          params.append("date_start", filters.dateRange.start);
          params.append("date_end", filters.dateRange.end);
        }
        if (filters.isValid !== undefined) {
          params.append("is_valid", filters.isValid.toString());
        }
      }

      const response = await apiUtils.get(
        `/api/data/search/?${params.toString()}`
      );

      const result = response.data || (response as any);

      return {
        records: result.results || result.records || [],
        total: result.count || result.total || 0,
        page: page,
        pageSize: pageSize,
        totalPages: Math.ceil((result.count || result.total || 0) / pageSize),
      };
    } catch (error: any) {
      console.error("Search data error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to search data.";

      throw new Error(errorMessage);
    }
  }
}

// Export singleton instance
export const dataHistoryService = new DataHistoryService();
export default dataHistoryService;
