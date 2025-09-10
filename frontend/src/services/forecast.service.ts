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
}

export interface CustomerForecastAnalytics {
  customer_name: string;
  total_predicted_quantity: number;
  forecast_count: number;
  items: string[];
}

export interface TrendData {
  month: string;
  historical_quantity: number;
  forecast_quantity: number;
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
   * Get historical forecast list
   */
  async getHistoricalForecastList(): Promise<any[]> {
    try {
      const response = await apiUtils.get("/forecast/history/");

      if (response.success) {
        return response.data;
      } else {
        throw new Error(
          response.message || "Failed to fetch historical forecasts"
        );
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
  processItemAnalytics(forecasts: ItemForecast[]): ItemForecastAnalytics[] {
    try {
      if (!Array.isArray(forecasts) || forecasts.length === 0) {
        return [];
      }

      console.log({ forecasts });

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
        } else {
          itemMap.set(forecast.item_name, {
            item_name: forecast.item_name,
            total_predicted_quantity: forecast.final_quantity,
            forecast_count: 1,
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
   * Process trend data for item-level analysis
   */
  processItemTrendData(
    historicalSales: HistoricalSalesRecord[],
    itemForecasts: ItemForecast[],
    filterItem?: string
  ): Array<{
    month: string;
    historical_quantity: number;
    forecast_quantity: number;
  }> {
    try {
      const monthlyData = new Map<
        string,
        {
          month: string;
          historical_quantity: number;
          forecast_quantity: number;
        }
      >();

      // Process historical sales - aggregate by item and month
      if (Array.isArray(historicalSales)) {
        historicalSales.forEach((sale) => {
          if (!sale?.item?.item_name || !sale?.date) return;
          if (filterItem && sale.item.item_name !== filterItem) return;

          const month = sale.date.substring(0, 7);
          const existing = monthlyData.get(month);

          if (existing) {
            existing.historical_quantity += sale.qty || 0;
          } else {
            monthlyData.set(month, {
              month,
              historical_quantity: sale.qty || 0,
              forecast_quantity: 0,
            });
          }
        });
      }

      console.log({ itemForecasts });

      // Process item forecasts
      if (Array.isArray(itemForecasts)) {
        itemForecasts.forEach((forecast) => {
          if (!forecast?.item_name || !forecast?.forecast_month) return;
          if (filterItem && forecast.item_name !== filterItem) return;

          const month = forecast.forecast_month.substring(0, 7);
          const existing = monthlyData.get(month);

          if (existing) {
            console.log(1, { month });
            existing.forecast_quantity += forecast.final_quantity || 0;
          } else {
            console.log(2, { month });
            monthlyData.set(month, {
              month,
              historical_quantity: 0,
              forecast_quantity: forecast.final_quantity || 0,
            });
          }
        });
      }

      console.log({ monthlyData });

      return Array.from(monthlyData.values()).sort((a, b) =>
        a.month.localeCompare(b.month)
      );
    } catch (error) {
      console.error("Error processing item trend data:", error);
      return [];
    }
  }

  /**
   * Process trend data for customer-level analysis
   */
  processCustomerTrendData(
    historicalSales: HistoricalSalesRecord[],
    customerForecasts: CustomerForecast[],
    filterCustomer?: string
  ): Array<{
    month: string;
    historical_quantity: number;
    forecast_quantity: number;
  }> {
    try {
      const monthlyData = new Map<
        string,
        {
          month: string;
          historical_quantity: number;
          forecast_quantity: number;
        }
      >();

      // Process historical sales - aggregate by customer and month
      if (Array.isArray(historicalSales)) {
        historicalSales.forEach((sale) => {
          if (!sale?.customer?.customer_name || !sale?.date) return;
          if (filterCustomer && sale.customer.customer_name !== filterCustomer)
            return;

          const month = sale.date.substring(0, 7);
          const existing = monthlyData.get(month);

          if (existing) {
            existing.historical_quantity += sale.qty || 0;
          } else {
            monthlyData.set(month, {
              month,
              historical_quantity: sale.qty || 0,
              forecast_quantity: 0,
            });
          }
        });
      }

      // Process customer forecasts - skip N/A customers
      if (Array.isArray(customerForecasts)) {
        customerForecasts.forEach((forecast) => {
          if (!forecast?.customer_name || !forecast?.forecast_month) return;
          if (forecast.customer_name === "N/A") return;
          if (filterCustomer && forecast.customer_name !== filterCustomer)
            return;

          const month = forecast.forecast_month.substring(0, 7);
          const existing = monthlyData.get(month);

          if (existing) {
            existing.forecast_quantity += forecast.final_quantity || 0;
          } else {
            monthlyData.set(month, {
              month,
              historical_quantity: 0,
              forecast_quantity: forecast.final_quantity || 0,
            });
          }
        });
      }

      return Array.from(monthlyData.values()).sort((a, b) =>
        a.month.localeCompare(b.month)
      );
    } catch (error) {
      console.error("Error processing customer trend data:", error);
      return [];
    }
  }
}

export default new ForecastService();
