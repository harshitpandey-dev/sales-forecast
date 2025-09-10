import apiUtils from "../utils/api.util";
import { HistoricalSalesRecord } from "./dataHistory.service";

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
   * Get item forecast results
   */
  async getItemForecastResults(
    filters?: ForecastFilters
  ): Promise<ItemForecast[]> {
    try {
      return await this.fetchAllPages<ItemForecast>(
        "/forecast/items/",
        filters
          ? new URLSearchParams(
              Object.entries(filters)
                .filter(([, value]) => value !== undefined && value !== null)
                .map(([key, value]) => [key, String(value)])
            )
          : undefined
      );
    } catch (error: any) {
      console.error("Get item forecast results error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch item forecast results.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get customer forecast results
   */
  async getCustomerForecastResults(
    filters?: ForecastFilters
  ): Promise<CustomerForecast[]> {
    try {
      return await this.fetchAllPages<CustomerForecast>(
        "/forecast/customers/",
        filters
          ? new URLSearchParams(
              Object.entries(filters)
                .filter(([, value]) => value !== undefined && value !== null)
                .map(([key, value]) => [key, String(value)])
            )
          : undefined
      );
    } catch (error: any) {
      console.error("Get customer forecast results error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch customer forecast results.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get historical forecast list
   */
  async getHistoricalForecastList(): Promise<any[]> {
    try {
      const response = await apiUtils.get("/forecast/history/");
      const data = response.data || response;

      if (data.success) {
        return data.data;
      } else {
        throw new Error(data.message || "Failed to fetch historical forecasts");
      }
    } catch (error: any) {
      console.error("Get historical forecast list error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to fetch historical forecast list.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Get forecasts by generation ID
   */
  async getForecastsByGenerationId(generationId: string): Promise<any> {
    try {
      const response = await apiUtils.get(
        `/forecast/generation/${generationId}/`
      );
      const data = response.data || response;

      if (data.success) {
        return data;
      } else {
        throw new Error(
          data.message || "Failed to fetch forecasts by generation ID"
        );
      }
    } catch (error: any) {
      console.error("Get forecasts by generation ID error:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Failed to fetch forecasts by generation ID.";
      throw new Error(errorMessage);
    }
  }

  /**
   * Update item forecast result (edit quantity only)
   */
  async updateItemForecast(
    id: number,
    updates: { edited_quantity: number }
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
   * Process forecast results for analytics
   */
  processItemAnalytics(forecasts: CustomerForecast[]): ItemForecastAnalytics[] {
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
    forecasts: CustomerForecast[]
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
    historicalSales: HistoricalSalesRecord[],
    forecasts: CustomerForecast[],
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
