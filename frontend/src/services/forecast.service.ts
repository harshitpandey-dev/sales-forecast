import apiUtils from "../utils/api.util";

export interface ForecastResult {
  id: number;
  item_name: string;
  customer_name: string;
  forecast_month: string; // Date string in YYYY-MM-DD format
  predicted_quantity: number;
  predicted_value: number;
  edited_quantity?: number | null;
  edited_value?: number | null;
  final_quantity: number;
  final_value: number;
  is_edited_by_user: boolean;
  edited_by_username?: string | null;
  generation_month: string;
  generation_batch_id: string;
  history_months_used: number;
  rate_reference_date?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ForecastGenerationRequest {
  months_to_forecast?: number; // Default: 3
  run_month?: string; // Optional date string YYYY-MM-DD, defaults to current month
}

export interface ForecastGenerationResponse {
  success: boolean;
  message: string;
  forecasts_created: number;
  regression_forecasts: number;
  cold_start_forecasts: number;
  total_combinations: number;
  generation_batch_id: string;
  generation_month: string;
}

export interface ForecastSummary {
  total_forecasts: number;
  regression_forecasts: number;
  cold_start_forecasts: number;
  edited_forecasts: number;
  total_predicted_quantity: number;
  total_predicted_value: number;
  unique_items: number;
  unique_customers: number;
}

export interface ForecastFilters {
  batch_id?: string;
  generation_month?: string;
  edit_status?: "edited" | "original";
  item_name?: string;
  customer_name?: string;
  forecast_month?: string;
}

export interface HistoricalSales {
  id: number;
  date: string;
  inv_no?: string | null;
  item: {
    item_name: string;
  };
  customer: {
    customer_name: string;
  };
  qty: number;
  unit: string;
  rate: number;
  total_value: number;
  created_at: string;
}

// Analytics types for aggregated data
export interface ItemForecastAnalytics {
  item_name: string;
  total_predicted_quantity: number;
  total_predicted_value: number;
  forecast_count: number;
  customers: string[];
}

export interface CustomerForecastAnalytics {
  customer_name: string;
  total_predicted_value: number;
  total_predicted_quantity: number;
  forecast_count: number;
  items: string[];
}

export interface HistoricalVsForecastData {
  item_name: string;
  customer_name: string;
  historical_data: Array<{
    month: string;
    quantity: number;
    value: number;
  }>;
  forecast_data: Array<{
    month: string;
    quantity: number;
    value: number;
    is_edited: boolean;
  }>;
}

class ForecastService {
  /**
   * Generate new forecasts
   */
  async generateForecasts(
    request: ForecastGenerationRequest
  ): Promise<ForecastGenerationResponse> {
    try {
      const response = await apiUtils.post<ForecastGenerationResponse>(
        "/forecast/generate/",
        request
      );
      return response.data || (response as any);
    } catch (error: any) {
      console.error("Generate forecasts error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to generate forecasts.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get forecast results with optional filters
   */
  async getForecastResults(
    filters?: ForecastFilters
  ): Promise<ForecastResult[]> {
    try {
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            params.append(key, String(value));
          }
        });
      }

      const response = await apiUtils.get<ForecastResult[]>(
        `/forecast/results/?${params.toString()}`
      );
      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get forecast results error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch forecast results.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get forecast summary statistics
   */
  async getForecastSummary(batchId?: string): Promise<ForecastSummary> {
    try {
      const params = new URLSearchParams();
      if (batchId) {
        params.append("batch_id", batchId);
      }

      const response = await apiUtils.get<ForecastSummary>(
        `/forecast/summary/?${params.toString()}`
      );
      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get forecast summary error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch forecast summary.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Update forecast result (edit quantity/value)
   */
  async updateForecastResult(
    id: number,
    updates: { edited_quantity?: number; edited_value?: number }
  ): Promise<ForecastResult> {
    try {
      const response = await apiUtils.patch<ForecastResult>(
        `/forecast/results/${id}/`,
        updates
      );
      return response.data || (response as any);
    } catch (error: any) {
      console.error("Update forecast result error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to update forecast result.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get historical sales data
   */
  async getHistoricalSales(): Promise<HistoricalSales[]> {
    try {
      const response = await apiUtils.get<HistoricalSales[]>(
        "/historical-sales/"
      );
      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get historical sales error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch historical sales.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Export forecasts as CSV
   */
  async exportForecasts(): Promise<Blob> {
    try {
      const response = await apiUtils.get("/forecast/download/", {
        responseType: "blob",
      });
      return response.data || (response as any);
    } catch (error: any) {
      console.error("Export forecasts error:", error);
      const errorMessage = "Failed to export forecasts.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Process forecast results for analytics
   */
  processItemAnalytics(forecasts: ForecastResult[]): ItemForecastAnalytics[] {
    const itemMap = new Map<string, ItemForecastAnalytics>();

    forecasts.forEach((forecast) => {
      const existing = itemMap.get(forecast.item_name);
      if (existing) {
        existing.total_predicted_quantity += forecast.final_quantity;
        existing.total_predicted_value += forecast.final_value;
        existing.forecast_count += 1;
        if (!existing.customers.includes(forecast.customer_name)) {
          existing.customers.push(forecast.customer_name);
        }
      } else {
        itemMap.set(forecast.item_name, {
          item_name: forecast.item_name,
          total_predicted_quantity: forecast.final_quantity,
          total_predicted_value: forecast.final_value,
          forecast_count: 1,
          customers: [forecast.customer_name],
        });
      }
    });

    return Array.from(itemMap.values()).sort(
      (a, b) => b.total_predicted_value - a.total_predicted_value
    );
  }

  /**
   * Process forecast results for customer analytics
   */
  processCustomerAnalytics(
    forecasts: ForecastResult[]
  ): CustomerForecastAnalytics[] {
    const customerMap = new Map<string, CustomerForecastAnalytics>();

    forecasts.forEach((forecast) => {
      const existing = customerMap.get(forecast.customer_name);
      if (existing) {
        existing.total_predicted_quantity += forecast.final_quantity;
        existing.total_predicted_value += forecast.final_value;
        existing.forecast_count += 1;
        if (!existing.items.includes(forecast.item_name)) {
          existing.items.push(forecast.item_name);
        }
      } else {
        customerMap.set(forecast.customer_name, {
          customer_name: forecast.customer_name,
          total_predicted_value: forecast.final_value,
          total_predicted_quantity: forecast.final_quantity,
          forecast_count: 1,
          items: [forecast.item_name],
        });
      }
    });

    return Array.from(customerMap.values()).sort(
      (a, b) => b.total_predicted_value - a.total_predicted_value
    );
  }

  /**
   * Combine historical and forecast data for trend analysis
   */
  processHistoricalVsForecastData(
    historicalSales: HistoricalSales[],
    forecasts: ForecastResult[],
    filterItem?: string,
    filterCustomer?: string
  ): HistoricalVsForecastData[] {
    const combinedMap = new Map<string, HistoricalVsForecastData>();

    // Process historical data
    historicalSales.forEach((sale) => {
      const key = `${sale.item.item_name}|${sale.customer.customer_name}`;

      if (filterItem && sale.item.item_name !== filterItem) return;
      if (filterCustomer && sale.customer.customer_name !== filterCustomer)
        return;

      const existing = combinedMap.get(key);
      const month = sale.date.substring(0, 7); // YYYY-MM

      if (existing) {
        const existingMonth = existing.historical_data.find(
          (h) => h.month === month
        );
        if (existingMonth) {
          existingMonth.quantity += sale.qty;
          existingMonth.value += sale.total_value;
        } else {
          existing.historical_data.push({
            month,
            quantity: sale.qty,
            value: sale.total_value,
          });
        }
      } else {
        combinedMap.set(key, {
          item_name: sale.item.item_name,
          customer_name: sale.customer.customer_name,
          historical_data: [
            {
              month,
              quantity: sale.qty,
              value: sale.total_value,
            },
          ],
          forecast_data: [],
        });
      }
    });

    // Process forecast data
    forecasts.forEach((forecast) => {
      const key = `${forecast.item_name}|${forecast.customer_name}`;

      if (filterItem && forecast.item_name !== filterItem) return;
      if (filterCustomer && forecast.customer_name !== filterCustomer) return;

      const existing = combinedMap.get(key);
      const month = forecast.forecast_month.substring(0, 7); // YYYY-MM

      if (existing) {
        existing.forecast_data.push({
          month,
          quantity: forecast.final_quantity,
          value: forecast.final_value,
          is_edited: forecast.is_edited_by_user,
        });
      } else {
        combinedMap.set(key, {
          item_name: forecast.item_name,
          customer_name: forecast.customer_name,
          historical_data: [],
          forecast_data: [
            {
              month,
              quantity: forecast.final_quantity,
              value: forecast.final_value,
              is_edited: forecast.is_edited_by_user,
            },
          ],
        });
      }
    });

    return Array.from(combinedMap.values()).map((data) => ({
      ...data,
      historical_data: data.historical_data.sort((a, b) =>
        a.month.localeCompare(b.month)
      ),
      forecast_data: data.forecast_data.sort((a, b) =>
        a.month.localeCompare(b.month)
      ),
    }));
  }
}

export default new ForecastService();
