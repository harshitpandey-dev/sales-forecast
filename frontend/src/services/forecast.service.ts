import apiUtils from "../utils/api.util";

export interface ItemForecast {
  id: number;
  item_name: string;
  forecast_month: string; // Date string in YYYY-MM-DD format
  predicted_quantity: number;
  edited_quantity?: number | null;
  final_quantity: number;
  is_edited_by_user: boolean;
  edited_by_username?: string | null;
  generation_month: string;
  generation_batch_id: string;
  history_months_used: number;
  created_at: string;
  updated_at: string;
}

export interface CustomerForecast {
  id: number;
  item_name: string;
  customer_name: string;
  forecast_month: string; // Date string in YYYY-MM-DD format
  predicted_quantity: number;
  edited_quantity?: number | null;
  final_quantity: number;
  is_edited_by_user: boolean;
  edited_by_username?: string | null;
  generation_month: string;
  generation_batch_id: string;
  history_months_used: number;
  created_at: string;
  updated_at: string;
}

// Legacy interface - updated to match new quantity-only structure
export interface ForecastResult {
  id: number;
  item_name: string;
  customer_name: string;
  forecast_month: string; // Date string in YYYY-MM-DD format
  predicted_quantity: number;
  edited_quantity?: number | null;
  final_quantity: number;
  is_edited_by_user: boolean;
  edited_by_username?: string | null;
  generation_month: string;
  generation_batch_id: string;
  history_months_used: number;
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
  item_forecasts_created: number;
  customer_forecasts_created: number;
  total_forecasts_created: number;
  regression_forecasts: number;
  cold_start_forecasts: number;
  generation_batch_id: string;
  generation_month: string;
}

export interface ForecastSummary {
  total_forecasts: number;
  regression_forecasts: number;
  cold_start_forecasts: number;
  edited_forecasts: number;
  total_predicted_quantity: number;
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

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface HistoricalSalesFilters {
  item?: string;
  customer?: string;
  start_date?: string;
  end_date?: string;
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
  forecast_count: number;
  customers: string[];
}

export interface CustomerForecastAnalytics {
  customer_name: string;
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
        const response: any = await apiUtils.get<PaginatedResponse<T>>(nextUrl);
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
      const data = response.data || (response as any);

      // Validate the response has required fields
      if (!data.success) {
        throw new Error(data.message || "Forecast generation failed");
      }

      return data;
    } catch (error: any) {
      console.error("Generate forecasts error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to generate forecasts.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get forecast results with optional filters - combines item and customer forecasts for backward compatibility
   */
  async getForecastResults(
    filters?: ForecastFilters
  ): Promise<ForecastResult[]> {
    try {
      // Fetch both item and customer forecasts in parallel
      const [, customerForecasts] = await Promise.all([
        this.fetchAllPages<ItemForecast>(
          "/forecast/items/",
          filters
            ? new URLSearchParams(
                Object.entries(filters)
                  .filter(([, value]) => value !== undefined && value !== null)
                  .map(([key, value]) => [key, String(value)])
              )
            : undefined
        ),
        this.fetchAllPages<CustomerForecast>(
          "/forecast/customers/",
          filters
            ? new URLSearchParams(
                Object.entries(filters)
                  .filter(([, value]) => value !== undefined && value !== null)
                  .map(([key, value]) => [key, String(value)])
              )
            : undefined
        ),
      ]);

      // Convert customer forecasts to legacy format
      const combinedResults: ForecastResult[] = customerForecasts.map(
        (forecast) => ({
          id: forecast.id,
          item_name: forecast.item_name,
          customer_name: forecast.customer_name,
          forecast_month: forecast.forecast_month,
          predicted_quantity: forecast.predicted_quantity,
          edited_quantity: forecast.edited_quantity,
          final_quantity: forecast.final_quantity,
          is_edited_by_user: forecast.is_edited_by_user,
          edited_by_username: forecast.edited_by_username,
          generation_month: forecast.generation_month,
          generation_batch_id: forecast.generation_batch_id,
          history_months_used: forecast.history_months_used,
          created_at: forecast.created_at,
          updated_at: forecast.updated_at,
        })
      );

      return combinedResults;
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

      const url = `/forecast/summary/${
        params.toString() ? `?${params.toString()}` : ""
      }`;
      const response = await apiUtils.get<ForecastSummary>(url);
      const data = response.data || (response as any);

      // Validate response structure
      if (typeof data !== "object" || data === null) {
        throw new Error("Invalid summary response format");
      }

      return data;
    } catch (error: any) {
      console.error("Get forecast summary error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to fetch forecast summary.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get item forecasts
   */
  async getItemForecasts(
    filters?: ForecastFilters
  ): Promise<PaginatedResponse<ItemForecast>> {
    try {
      const params = new URLSearchParams();

      if (filters) {
        if (filters.item_name) params.append("item", filters.item_name);
        if (filters.forecast_month)
          params.append("month", filters.forecast_month);
        if (filters.generation_month)
          params.append("generation_month", filters.generation_month);
        if (filters.batch_id) params.append("batch_id", filters.batch_id);
        if (filters.edit_status)
          params.append(
            "is_edited",
            filters.edit_status === "edited" ? "true" : "false"
          );
      }

      const url = `/forecast/items/${
        params.toString() ? `?${params.toString()}` : ""
      }`;
      const response = await apiUtils.get<PaginatedResponse<ItemForecast>>(url);
      const data = response.data || (response as any);

      if (!data || !Array.isArray(data.results)) {
        throw new Error("Invalid item forecasts response format");
      }

      return data;
    } catch (error: any) {
      console.error("Get item forecasts error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to fetch item forecasts.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get customer forecasts
   */
  async getCustomerForecasts(
    filters?: ForecastFilters
  ): Promise<PaginatedResponse<CustomerForecast>> {
    try {
      const params = new URLSearchParams();

      if (filters) {
        if (filters.item_name) params.append("item", filters.item_name);
        if (filters.customer_name)
          params.append("customer", filters.customer_name);
        if (filters.forecast_month)
          params.append("month", filters.forecast_month);
        if (filters.generation_month)
          params.append("generation_month", filters.generation_month);
        if (filters.batch_id) params.append("batch_id", filters.batch_id);
        if (filters.edit_status)
          params.append(
            "is_edited",
            filters.edit_status === "edited" ? "true" : "false"
          );
      }

      const url = `/forecast/customers/${
        params.toString() ? `?${params.toString()}` : ""
      }`;
      const response = await apiUtils.get<PaginatedResponse<CustomerForecast>>(
        url
      );
      const data = response.data || (response as any);

      if (!data || !Array.isArray(data.results)) {
        throw new Error("Invalid customer forecasts response format");
      }

      return data;
    } catch (error: any) {
      console.error("Get customer forecasts error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to fetch customer forecasts.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Update item forecast result (edit quantity/value)
   */
  async updateItemForecast(
    id: number,
    updates: { edited_quantity?: number; edited_value?: number }
  ): Promise<ItemForecast> {
    try {
      if (!id || id <= 0) {
        throw new Error("Invalid item forecast ID");
      }

      if (!updates || Object.keys(updates).length === 0) {
        throw new Error("No updates provided");
      }

      const response = await apiUtils.patch<ItemForecast>(
        `/forecast/items/${id}/`,
        updates
      );
      const result = response.data || (response as any);

      if (!result || !result.id) {
        throw new Error("Invalid update response format");
      }

      return result;
    } catch (error: any) {
      console.error("Update item forecast error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to update item forecast.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Update customer forecast result (edit quantity/value)
   */
  async updateCustomerForecast(
    id: number,
    updates: { edited_quantity?: number; edited_value?: number }
  ): Promise<CustomerForecast> {
    try {
      if (!id || id <= 0) {
        throw new Error("Invalid customer forecast ID");
      }

      if (!updates || Object.keys(updates).length === 0) {
        throw new Error("No updates provided");
      }

      const response = await apiUtils.patch<CustomerForecast>(
        `/forecast/customers/${id}/`,
        updates
      );
      const result = response.data || (response as any);

      if (!result || !result.id) {
        throw new Error("Invalid update response format");
      }

      return result;
    } catch (error: any) {
      console.error("Update customer forecast error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to update customer forecast.";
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
      // Validate input
      if (!id || id <= 0) {
        throw new Error("Invalid forecast ID");
      }

      if (
        !updates ||
        (updates.edited_quantity === undefined &&
          updates.edited_value === undefined)
      ) {
        throw new Error(
          "At least one field (edited_quantity or edited_value) must be provided"
        );
      }

      // Validate numeric values
      if (
        updates.edited_quantity !== undefined &&
        (isNaN(updates.edited_quantity) || updates.edited_quantity < 0)
      ) {
        throw new Error("Edited quantity must be a valid non-negative number");
      }

      if (
        updates.edited_value !== undefined &&
        (isNaN(updates.edited_value) || updates.edited_value < 0)
      ) {
        throw new Error("Edited value must be a valid non-negative number");
      }

      const response = await apiUtils.patch<ForecastResult>(
        `/forecast/results/${id}/`,
        updates
      );
      const data = response.data || (response as any);

      // Validate response structure
      if (!data || !data.id) {
        throw new Error("Invalid update response format");
      }

      return data;
    } catch (error: any) {
      console.error("Update forecast result error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to update forecast result.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get historical sales data with optional filters - fetches all pages
   */
  async getHistoricalSales(
    filters?: HistoricalSalesFilters
  ): Promise<HistoricalSales[]> {
    try {
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            params.append(key, String(value));
          }
        });
      }

      return await this.fetchAllPages<HistoricalSales>(
        "/historical-sales/",
        params
      );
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
      const blob = response.data || (response as any);

      // Validate blob response
      if (!(blob instanceof Blob)) {
        throw new Error("Invalid export response format");
      }

      // Check if blob is empty
      if (blob.size === 0) {
        throw new Error("Export file is empty");
      }

      return blob;
    } catch (error: any) {
      console.error("Export forecasts error:", error);

      // Handle blob error responses
      if (error.response && error.response.data instanceof Blob) {
        try {
          const text = await error.response.data.text();
          const errorData = JSON.parse(text);
          throw new Error(
            errorData.error || errorData.message || "Export failed"
          );
        } catch (parseError) {
          throw new Error("Failed to export forecasts - server error");
        }
      }

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to export forecasts.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Process forecast results for analytics
   */
  processItemAnalytics(forecasts: ForecastResult[]): ItemForecastAnalytics[] {
    try {
      if (!Array.isArray(forecasts) || forecasts.length === 0) {
        return [];
      }

      const itemMap = new Map<string, ItemForecastAnalytics>();

      forecasts.forEach((forecast) => {
        // Validate forecast data
        if (
          !forecast ||
          !forecast.item_name ||
          typeof forecast.final_quantity !== "number"
        ) {
          console.warn("Invalid forecast data skipped:", forecast);
          return;
        }

        const existing = itemMap.get(forecast.item_name);
        if (existing) {
          existing.total_predicted_quantity += forecast.final_quantity;
          existing.forecast_count += 1;
          if (!existing.customers.includes(forecast.customer_name)) {
            existing.customers.push(forecast.customer_name);
          }
        } else {
          itemMap.set(forecast.item_name, {
            item_name: forecast.item_name,
            total_predicted_quantity: forecast.final_quantity,
            forecast_count: 1,
            customers: [forecast.customer_name],
          });
        }
      });

      return Array.from(itemMap.values()).sort(
        (a, b) => b.total_predicted_quantity - a.total_predicted_quantity
      );
    } catch (error) {
      console.error("Error processing item analytics:", error);
      return [];
    }
  }

  /**
   * Process forecast results for customer analytics
   */
  processCustomerAnalytics(
    forecasts: ForecastResult[]
  ): CustomerForecastAnalytics[] {
    try {
      if (!Array.isArray(forecasts) || forecasts.length === 0) {
        return [];
      }

      const customerMap = new Map<string, CustomerForecastAnalytics>();

      forecasts.forEach((forecast) => {
        // Validate forecast data
        if (
          !forecast ||
          !forecast.customer_name ||
          typeof forecast.final_quantity !== "number"
        ) {
          console.warn("Invalid forecast data skipped:", forecast);
          return;
        }

        const existing = customerMap.get(forecast.customer_name);
        if (existing) {
          existing.total_predicted_quantity += forecast.final_quantity;
          existing.forecast_count += 1;
          if (!existing.items.includes(forecast.item_name)) {
            existing.items.push(forecast.item_name);
          }
        } else {
          customerMap.set(forecast.customer_name, {
            customer_name: forecast.customer_name,
            total_predicted_quantity: forecast.final_quantity,
            forecast_count: 1,
            items: [forecast.item_name],
          });
        }
      });

      return Array.from(customerMap.values()).sort(
        (a, b) => b.total_predicted_quantity - a.total_predicted_quantity
      );
    } catch (error) {
      console.error("Error processing customer analytics:", error);
      return [];
    }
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
    try {
      if (!Array.isArray(historicalSales) && !Array.isArray(forecasts)) {
        return [];
      }

      const combinedMap = new Map<string, HistoricalVsForecastData>();

      // Process historical data
      if (Array.isArray(historicalSales)) {
        historicalSales.forEach((sale) => {
          // Validate sale data
          if (
            !sale ||
            !sale.item?.item_name ||
            !sale.customer?.customer_name ||
            !sale.date
          ) {
            console.warn("Invalid historical sales data skipped:", sale);
            return;
          }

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
              existingMonth.quantity += sale.qty || 0;
              existingMonth.value += sale.total_value || 0;
            } else {
              existing.historical_data.push({
                month,
                quantity: sale.qty || 0,
                value: sale.total_value || 0,
              });
            }
          } else {
            combinedMap.set(key, {
              item_name: sale.item.item_name,
              customer_name: sale.customer.customer_name,
              historical_data: [
                {
                  month,
                  quantity: sale.qty || 0,
                  value: sale.total_value || 0,
                },
              ],
              forecast_data: [],
            });
          }
        });
      }

      // Process forecast data
      if (Array.isArray(forecasts)) {
        forecasts.forEach((forecast) => {
          // Validate forecast data
          if (
            !forecast ||
            !forecast.item_name ||
            !forecast.customer_name ||
            !forecast.forecast_month
          ) {
            console.warn("Invalid forecast data skipped:", forecast);
            return;
          }

          const key = `${forecast.item_name}|${forecast.customer_name}`;

          if (filterItem && forecast.item_name !== filterItem) return;
          if (filterCustomer && forecast.customer_name !== filterCustomer)
            return;

          const existing = combinedMap.get(key);
          const month = forecast.forecast_month.substring(0, 7); // YYYY-MM

          if (existing) {
            existing.forecast_data.push({
              month,
              quantity: forecast.final_quantity || 0,
              value: 0, // Value calculation removed - can be computed real-time if needed
              is_edited: forecast.is_edited_by_user || false,
            });
          } else {
            combinedMap.set(key, {
              item_name: forecast.item_name,
              customer_name: forecast.customer_name,
              historical_data: [],
              forecast_data: [
                {
                  month,
                  quantity: forecast.final_quantity || 0,
                  value: 0, // Value calculation removed - can be computed real-time if needed
                  is_edited: forecast.is_edited_by_user || false,
                },
              ],
            });
          }
        });
      }

      return Array.from(combinedMap.values()).map((data) => ({
        ...data,
        historical_data: data.historical_data.sort((a, b) =>
          a.month.localeCompare(b.month)
        ),
        forecast_data: data.forecast_data.sort((a, b) =>
          a.month.localeCompare(b.month)
        ),
      }));
    } catch (error) {
      console.error("Error processing historical vs forecast data:", error);
      return [];
    }
  }
}

export default new ForecastService();
