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

// Additional interfaces for Historical Sales
export interface HistoricalSalesRecord {
  id: number;
  date: string;
  inv_no: string;
  customer: { customer_name: string };
  item: { item_name: string; item_units: { [key: string]: number } };
  qty: number;
  unit: string;
  rate: number;
  total_value: number;
  created_at: string;
}

export interface HistoricalSalesFilters {
  item?: string;
  customer?: string;
  start_date?: string;
  end_date?: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

class DataHistoryService {
  /**
   * Helper method to fetch all paginated data
   */
  private async fetchAllPages<T>(
    baseUrl: string,
    params?: URLSearchParams
  ): Promise<T[]> {
    const allResults: T[] = [];
    let nextUrl: string | null = baseUrl;

    // Add params to the base URL if provided
    if (params && params.toString()) {
      nextUrl = `${baseUrl}?${params.toString()}`;
    }

    while (nextUrl) {
      try {
        // Handle pagination URLs that already include /api prefix
        let urlToFetch = nextUrl;
        if (nextUrl.startsWith("/api/")) {
          // Remove the /api prefix since apiUtils.get will add it back
          urlToFetch = nextUrl.substring(4);
        }

        const response: any = await apiUtils.get<PaginatedResponse<T>>(
          urlToFetch
        );
        const data: any = response.data || response;

        if (data.results && Array.isArray(data.results)) {
          allResults.push(...data.results);
          nextUrl = data.next;
        } else {
          // If response is not paginated, return it directly
          return Array.isArray(data) ? data : [data];
        }
      } catch (error) {
        console.error(`Error fetching page from ${nextUrl}:`, error);
        throw error;
      }
    }

    return allResults;
  }

  /**
   * Get historical sales records with optional filters - fetches all pages
   */
  async getHistoricalSales(
    filters?: HistoricalSalesFilters
  ): Promise<HistoricalSalesRecord[]> {
    try {
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            params.append(key, String(value));
          }
        });
      }

      return await this.fetchAllPages<HistoricalSalesRecord>(
        "/historical-sales/",
        params
      );
    } catch (error: any) {
      console.error("Get historical sales error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to fetch historical sales data.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Update historical sales record
   */
  async updateHistoricalSales(
    id: number,
    data: Partial<HistoricalSalesRecord>
  ): Promise<HistoricalSalesRecord> {
    try {
      // Validate input
      if (!id || id <= 0) {
        throw new Error("Invalid sales record ID");
      }

      if (!data || Object.keys(data).length === 0) {
        throw new Error("No data provided for update");
      }

      // Validate numeric fields
      if (data.qty !== undefined && (isNaN(data.qty) || data.qty < 0)) {
        throw new Error("Quantity must be a valid non-negative number");
      }

      if (data.rate !== undefined && (isNaN(data.rate) || data.rate < 0)) {
        throw new Error("Rate must be a valid non-negative number");
      }

      const response = await apiUtils.patch<HistoricalSalesRecord>(
        `/historical-sales/${id}/`,
        data
      );
      const result = response.data || (response as any);

      // Validate response structure
      if (!result || !result.id) {
        throw new Error("Invalid update response format");
      }

      return result;
    } catch (error: any) {
      console.error("Update historical sales error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to update historical sales record.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Delete historical sales record
   */
  async deleteHistoricalSales(id: number): Promise<void> {
    try {
      // Validate input
      if (!id || id <= 0) {
        throw new Error("Invalid sales record ID");
      }

      await apiUtils.delete(`/historical-sales/${id}/`);
    } catch (error: any) {
      console.error("Delete historical sales error:", error);

      // Handle specific HTTP status codes
      if (error.response?.status === 404) {
        throw new Error("Sales record not found");
      } else if (error.response?.status === 403) {
        throw new Error("You don't have permission to delete this record");
      }

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to delete historical sales record.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Export historical sales to CSV
   */
  async exportHistoricalSalesToCSV(
    records: HistoricalSalesRecord[]
  ): Promise<void> {
    try {
      // Validate input
      if (!Array.isArray(records)) {
        throw new Error("Invalid records data");
      }

      if (records.length === 0) {
        throw new Error("No records to export");
      }

      const safeNumber = (val: any, digits = 2) => {
        const num = parseFloat(val);
        return isNaN(num) ? "0.00" : num.toFixed(digits);
      };

      const headers = [
        "Date",
        "Invoice",
        "Customer",
        "Item",
        "Quantity",
        "Unit",
        "Rate",
        "Total",
      ];

      const csvContent = [
        headers.join(","),
        ...records
          .map((record) => {
            // Validate record structure
            if (
              !record ||
              !record.customer?.customer_name ||
              !record.item?.item_name
            ) {
              console.warn("Invalid record skipped during export:", record);
              return null;
            }

            console.log("Processing record:", record);

            return [
              record.date || "",
              `"${(record.inv_no || "").replace(/"/g, '""')}"`,
              `"${record.customer.customer_name.replace(/"/g, '""')}"`,
              `"${record.item.item_name.replace(/"/g, '""')}"`,
              record.qty || 0,
              `"${(record.unit || "").replace(/"/g, '""')}"`,
              safeNumber(record.rate, 2),
              safeNumber(record.total_value, 2),
            ].join(",");
          })
          .filter((row) => row !== null), // Remove null rows
      ].join("\n");

      if (csvContent.split("\n").length <= 1) {
        throw new Error("No valid records to export");
      }

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `sales_history_${
        new Date().toISOString().split("T")[0]
      }.csv`;

      // Trigger download
      document.body.appendChild(link);
      link.click();

      // Cleanup
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error: any) {
      console.error("Export historical sales error:", error);
      const errorMessage =
        error.message || "Failed to export historical sales data.";
      throw new Error(errorMessage);
    }
  }
}

// Export singleton instance
export const dataHistoryService = new DataHistoryService();
export default dataHistoryService;
