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
  item: { item_name: string };
  qty: number;
  unit: string;
  rate: number;
  total_value: number;
}

class DataHistoryService {
  /**
   * Get historical sales records
   */
  async getHistoricalSales(): Promise<HistoricalSalesRecord[]> {
    try {
      const response = await apiUtils.get<HistoricalSalesRecord[]>(
        "/historical-sales/"
      );
      //@ts-ignore
      return response.data || response?.results || [];
    } catch (error: any) {
      console.error("Get historical sales error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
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
      const response = await apiUtils.put<HistoricalSalesRecord>(
        `/historical-sales/${id}/`,
        data
      );
      return response.data || (response as any);
    } catch (error: any) {
      console.error("Update historical sales error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to update historical sales record.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Delete historical sales record
   */
  async deleteHistoricalSales(id: number): Promise<void> {
    try {
      await apiUtils.delete(`/historical-sales/${id}/`);
    } catch (error: any) {
      console.error("Delete historical sales error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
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
        ...records.map((record) =>
          [
            record.date,
            record.inv_no,
            `"${record.customer.customer_name}"`,
            `"${record.item.item_name}"`,
            record.qty,
            record.unit,
            record.rate,
            record.total_value.toFixed(2),
          ].join(",")
        ),
      ].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `sales_history_${
        new Date().toISOString().split("T")[0]
      }.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error: any) {
      console.error("Export historical sales error:", error);
      throw new Error("Failed to export historical sales data.");
    }
  }
}

// Export singleton instance
export const dataHistoryService = new DataHistoryService();
export default dataHistoryService;
