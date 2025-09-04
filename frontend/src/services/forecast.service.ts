import apiUtils from "../utils/api.util";

// Types for Forecast Service
export interface ForecastData {
  id: number;
  productName: string;
  category: string;
  region: string;
  date: string;
  actualSales: number;
  forecastedSales: number;
  accuracy?: number;
  confidence?: number;
  trend?: "increasing" | "decreasing" | "stable";
  seasonality?: "high" | "medium" | "low";
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface ForecastRequest {
  uploadId?: number;
  products?: string[];
  regions?: string[];
  categories?: string[];
  dateRange?: {
    start: string;
    end: string;
  };
  forecastHorizon?: number; // Number of periods to forecast
  model?: "arima" | "linear_regression" | "prophet" | "auto";
  includeSeasonality?: boolean;
  confidenceLevel?: number; // 0.8, 0.9, 0.95, 0.99
}

export interface ForecastResponse {
  jobId: string;
  status: "pending" | "processing" | "completed" | "failed";
  message: string;
  forecasts?: ForecastData[];
  metadata?: {
    totalRecords: number;
    accuracy: number;
    model: string;
    processingTime: number;
    errors?: string[];
    warnings?: string[];
  };
}

export interface ForecastJob {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  progress: number; // 0-100
  startedAt: string;
  completedAt?: string;
  errorMessage?: string;
  metadata?: Record<string, any>;
}

export interface ForecastFilters {
  productName?: string;
  category?: string;
  region?: string;
  dateRange?: {
    start: string;
    end: string;
  };
  accuracy?: {
    min: number;
    max: number;
  };
  confidence?: {
    min: number;
    max: number;
  };
  trend?: "increasing" | "decreasing" | "stable";
  seasonality?: "high" | "medium" | "low";
}

export interface ForecastExportOptions {
  format: "xlsx" | "csv" | "json";
  includeMetadata?: boolean;
  includeCharts?: boolean;
  filters?: ForecastFilters;
}

export interface ForecastMetrics {
  totalForecasts: number;
  averageAccuracy: number;
  accuracyDistribution: {
    high: number; // >90%
    medium: number; // 70-90%
    low: number; // <70%
  };
  trendsDistribution: {
    increasing: number;
    decreasing: number;
    stable: number;
  };
  topPerformingProducts: {
    productName: string;
    accuracy: number;
  }[];
  topPerformingRegions: {
    region: string;
    accuracy: number;
  }[];
}

class ForecastService {
  /**
   * Generate forecasts
   */
  async generateForecast(request: ForecastRequest): Promise<ForecastResponse> {
    try {
      const response = await apiUtils.post<ForecastResponse>(
        "/api/forecasts/generate/",
        request
      );

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Generate forecast error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to generate forecast.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get forecast job status
   */
  async getForecastJobStatus(jobId: string): Promise<ForecastJob> {
    try {
      const response = await apiUtils.get<ForecastJob>(
        `/api/forecasts/jobs/${jobId}/`
      );

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get forecast job status error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to get forecast job status.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get all forecasts with pagination and filters
   */
  async getForecasts(
    page: number = 1,
    pageSize: number = 20,
    filters?: ForecastFilters
  ): Promise<{
    forecasts: ForecastData[];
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
        if (filters.accuracy) {
          params.append("accuracy_min", filters.accuracy.min.toString());
          params.append("accuracy_max", filters.accuracy.max.toString());
        }
        if (filters.confidence) {
          params.append("confidence_min", filters.confidence.min.toString());
          params.append("confidence_max", filters.confidence.max.toString());
        }
        if (filters.trend) {
          params.append("trend", filters.trend);
        }
        if (filters.seasonality) {
          params.append("seasonality", filters.seasonality);
        }
      }

      const response = await apiUtils.get(
        `/api/forecasts/?${params.toString()}`
      );

      const result = response.data || (response as any);

      return {
        forecasts: result.results || result.forecasts || [],
        total: result.count || result.total || 0,
        page: page,
        pageSize: pageSize,
        totalPages: Math.ceil((result.count || result.total || 0) / pageSize),
      };
    } catch (error: any) {
      console.error("Get forecasts error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch forecasts.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get forecast by ID
   */
  async getForecastById(id: number): Promise<ForecastData> {
    try {
      const response = await apiUtils.get<ForecastData>(
        `/api/forecasts/${id}/`
      );

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get forecast by ID error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch forecast.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Update forecast
   */
  async updateForecast(
    id: number,
    data: Partial<ForecastData>
  ): Promise<ForecastData> {
    try {
      const response = await apiUtils.patch<ForecastData>(
        `/api/forecasts/${id}/`,
        data
      );

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Update forecast error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to update forecast.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Delete forecast
   */
  async deleteForecast(id: number): Promise<void> {
    try {
      await apiUtils.delete(`/api/forecasts/${id}/`);
    } catch (error: any) {
      console.error("Delete forecast error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to delete forecast.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Bulk delete forecasts
   */
  async bulkDeleteForecasts(ids: number[]): Promise<void> {
    try {
      await apiUtils.post("/api/forecasts/bulk-delete/", { ids });
    } catch (error: any) {
      console.error("Bulk delete forecasts error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to delete forecasts.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Export forecasts
   */
  async exportForecasts(options: ForecastExportOptions): Promise<Blob> {
    try {
      const params = new URLSearchParams({
        format: options.format,
        include_metadata: (options.includeMetadata || false).toString(),
        include_charts: (options.includeCharts || false).toString(),
      });

      // Add filters to params
      if (options.filters) {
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
        if (options.filters.accuracy) {
          params.append(
            "accuracy_min",
            options.filters.accuracy.min.toString()
          );
          params.append(
            "accuracy_max",
            options.filters.accuracy.max.toString()
          );
        }
        if (options.filters.confidence) {
          params.append(
            "confidence_min",
            options.filters.confidence.min.toString()
          );
          params.append(
            "confidence_max",
            options.filters.confidence.max.toString()
          );
        }
        if (options.filters.trend) {
          params.append("trend", options.filters.trend);
        }
        if (options.filters.seasonality) {
          params.append("seasonality", options.filters.seasonality);
        }
      }

      const response = await apiUtils.downloadFile(
        `/api/forecasts/export/?${params.toString()}`
      );

      return response;
    } catch (error: any) {
      console.error("Export forecasts error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to export forecasts.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get forecast metrics/analytics
   */
  async getForecastMetrics(
    filters?: ForecastFilters
  ): Promise<ForecastMetrics> {
    try {
      const params = new URLSearchParams();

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
      }

      const response = await apiUtils.get<ForecastMetrics>(
        `/api/forecasts/metrics/?${params.toString()}`
      );

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get forecast metrics error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch forecast metrics.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Get available forecast models
   */
  async getAvailableModels(): Promise<{
    models: {
      id: string;
      name: string;
      description: string;
      performance: number;
    }[];
  }> {
    try {
      const response = await apiUtils.get("/api/forecasts/models/");

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get available models error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch available models.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Validate forecast data
   */
  async validateForecastData(data: Partial<ForecastData>[]): Promise<{
    isValid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    try {
      const response = await apiUtils.post("/api/forecasts/validate/", {
        data,
      });

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Validate forecast data error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to validate forecast data.";

      throw new Error(errorMessage);
    }
  }
}

// Export singleton instance
export const forecastService = new ForecastService();
export default forecastService;
