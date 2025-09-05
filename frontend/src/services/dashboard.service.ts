import { apiUtils } from "../utils/api.util";
import {
  DashboardStats,
  TopItem,
  TopCustomer,
  SalesTrendData,
  DashboardData,
} from "../types/dashboard.types";

class DashboardService {
  private baseUrl = "/dashboard";

  /**
   * Get basic dashboard statistics
   */
  async getDashboardStats(months?: number): Promise<DashboardStats> {
    try {
      const response = await apiUtils.get<DashboardStats>(
        `${this.baseUrl}/stats/`
      );
      const stats = response.data || response;

      // If months filter is provided, we need to calculate filtered stats
      if (months) {
        const sales = await this.fetchFilteredSalesData(months);

        // Calculate filtered stats
        const filteredTotalSales = sales.reduce(
          (sum: number, sale: any) => sum + parseFloat(sale.total_value || 0),
          0
        );
        const filteredItems = new Set(
          sales.map((sale: any) => sale.item?.item_name)
        ).size;
        const filteredCustomers = new Set(
          sales.map((sale: any) => sale.customer?.customer_name)
        ).size;
        const filteredOrders = new Set(
          sales.map((sale: any) => sale.inv_no).filter(Boolean)
        ).size;

        return {
          ...stats,
          total_sales: filteredTotalSales,
          total_items: filteredItems,
          total_customers: filteredCustomers,
          total_orders: filteredOrders,
        };
      }

      return stats;
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      throw new Error("Failed to fetch dashboard statistics");
    }
  }

  /**
   * Get top items by revenue (from historical sales data)
   */
  async getTopItems(limit: number = 5, months?: number): Promise<TopItem[]> {
    try {
      // Fetch historical sales data with optional time filtering
      const sales = months
        ? await this.fetchFilteredSalesData(months)
        : await this.fetchAllSalesData();

      // Group by item and calculate totals
      const itemMap = new Map<string, TopItem>();

      sales.forEach((sale: any) => {
        // Backend returns item as nested object: { item: { item_name: "..." } }
        const itemName = sale.item?.item_name;
        if (!itemName) return;

        const existing = itemMap.get(itemName) || {
          item_name: itemName,
          total_revenue: 0,
          total_quantity: 0,
          order_count: 0,
        };

        existing.total_revenue += parseFloat(sale.total_value || 0);
        existing.total_quantity += parseFloat(sale.qty || 0);
        existing.order_count += 1;

        itemMap.set(itemName, existing);
      });

      // Convert to array and sort by revenue
      return Array.from(itemMap.values())
        .sort((a, b) => b.total_revenue - a.total_revenue)
        .slice(0, limit);
    } catch (error) {
      console.error("Error fetching top items:", error);
      throw new Error("Failed to fetch top items");
    }
  }

  /**
   * Get top customers by revenue
   */
  async getTopCustomers(
    limit: number = 5,
    months?: number
  ): Promise<TopCustomer[]> {
    try {
      // Fetch historical sales data with optional time filtering
      const sales = months
        ? await this.fetchFilteredSalesData(months)
        : await this.fetchAllSalesData();

      // Group by customer and calculate totals
      const customerMap = new Map<string, TopCustomer>();

      sales.forEach((sale: any) => {
        // Backend returns customer as nested object: { customer: { customer_name: "..." } }
        const customerName = sale.customer?.customer_name;
        if (!customerName) return;

        const existing = customerMap.get(customerName) || {
          customer_name: customerName,
          total_revenue: 0,
          total_quantity: 0,
          order_count: 0,
        };

        existing.total_revenue += parseFloat(sale.total_value || 0);
        existing.total_quantity += parseFloat(sale.qty || 0);
        existing.order_count += 1;

        customerMap.set(customerName, existing);
      });

      // Convert to array and sort by revenue
      return Array.from(customerMap.values())
        .sort((a, b) => b.total_revenue - a.total_revenue)
        .slice(0, limit);
    } catch (error) {
      console.error("Error fetching top customers:", error);
      throw new Error("Failed to fetch top customers");
    }
  }

  /**
   * Get sales trend data for the chart
   */
  async getSalesTrend(months: number = 6): Promise<SalesTrendData[]> {
    try {
      // Fetch filtered historical sales data
      const sales = await this.fetchFilteredSalesData(months);

      // Create month map for the last N months
      const monthMap = new Map<string, SalesTrendData>();
      const currentDate = new Date();

      // Initialize last N months
      for (let i = months - 1; i >= 0; i--) {
        const date = new Date(currentDate);
        date.setMonth(date.getMonth() - i);
        const monthKey = date.toISOString().slice(0, 7); // YYYY-MM format
        const monthLabel = date.toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
        });

        monthMap.set(monthKey, {
          month: monthLabel,
          sales: 0,
          quantity: 0,
          orders: 0,
        });
      }

      // Group sales by month
      const orderCounts = new Map<string, Set<string>>();

      sales.forEach((sale: any) => {
        const saleDate = new Date(sale.date);
        const monthKey = saleDate.toISOString().slice(0, 7);

        if (monthMap.has(monthKey)) {
          const existing = monthMap.get(monthKey)!;
          existing.sales += parseFloat(sale.total_value || 0);
          existing.quantity += parseFloat(sale.qty || 0);

          // Count unique orders per month
          if (!orderCounts.has(monthKey)) {
            orderCounts.set(monthKey, new Set());
          }
          if (sale.inv_no) {
            orderCounts.get(monthKey)!.add(sale.inv_no);
          }
        }
      });

      // Update order counts
      orderCounts.forEach((orderSet, monthKey) => {
        const monthData = monthMap.get(monthKey);
        if (monthData) {
          monthData.orders = orderSet.size;
        }
      });

      return Array.from(monthMap.values());
    } catch (error) {
      console.error("Error fetching sales trend:", error);
      throw new Error("Failed to fetch sales trend data");
    }
  }

  /**
   * Get all dashboard data in one call
   */
  async getAllDashboardData(months?: number): Promise<DashboardData> {
    try {
      const [stats, topItems, topCustomers, salesTrend] = await Promise.all([
        this.getDashboardStats(months),
        this.getTopItems(5, months),
        this.getTopCustomers(5, months),
        this.getSalesTrend(months || 6),
      ]);

      return {
        stats,
        topItems,
        topCustomers,
        salesTrend,
      };
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      throw new Error("Failed to fetch dashboard data");
    }
  }

  /**
   * Helper method to fetch all historical sales data with pagination handling
   */
  private async fetchAllSalesData(): Promise<any[]> {
    const allSales: any[] = [];
    let nextUrl: string | null = "/historical-sales/?ordering=-date";

    while (nextUrl) {
      try {
        const response: any = await apiUtils.get<{
          results: any[];
          next: string | null;
        }>(nextUrl);

        const data: any = response.data || response;
        const results = data.results || [];
        allSales.push(...results);

        // Update nextUrl for pagination
        nextUrl = data.next;
        if (nextUrl && nextUrl.startsWith("http")) {
          // Extract only the path part if it's a full URL
          const urlObj: URL = new URL(nextUrl);
          nextUrl = urlObj.pathname + urlObj.search;
        }
      } catch (error) {
        console.error(`Error fetching page from ${nextUrl}:`, error);
        break;
      }
    }

    return allSales;
  }

  /**
   * Helper method to fetch historical sales data filtered by timeframe
   */
  private async fetchFilteredSalesData(months: number): Promise<any[]> {
    // Calculate start date for filtering
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);
    const startDateStr = startDate.toISOString().split("T")[0]; // YYYY-MM-DD format

    const allSales: any[] = [];
    let nextUrl:
      | string
      | null = `/historical-sales/?ordering=-date&start_date=${startDateStr}`;

    while (nextUrl) {
      try {
        const response: any = await apiUtils.get<{
          results: any[];
          next: string | null;
        }>(nextUrl);

        const data: any = response.data || response;
        const results = data.results || [];

        // Additional client-side filtering to ensure we only get data within the timeframe
        const filteredResults = results.filter((sale: any) => {
          const saleDate = new Date(sale.date);
          return saleDate >= startDate;
        });

        allSales.push(...filteredResults);

        // Update nextUrl for pagination
        nextUrl = data.next;
        if (nextUrl && nextUrl.startsWith("http")) {
          // Extract only the path part if it's a full URL
          const urlObj: URL = new URL(nextUrl);
          nextUrl = urlObj.pathname + urlObj.search;
        }
      } catch (error) {
        console.error(`Error fetching filtered page from ${nextUrl}:`, error);
        break;
      }
    }

    return allSales;
  }
}

export const dashboardService = new DashboardService();
export default dashboardService;

// Re-export types for convenience
export type {
  DashboardStats,
  TopItem,
  TopCustomer,
  SalesTrendData,
  DashboardData,
};
