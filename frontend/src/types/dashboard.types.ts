// Types for dashboard-related API responses and data structures

export interface DashboardStats {
  total_sales: number;
  total_items: number;
  total_customers: number;
  total_orders: number;
  recent_sales: number;
  total_forecasts: number;
  user_edited_forecasts: number;
}

export interface TopItem {
  item_name: string;
  total_revenue: number;
  total_quantity: number;
  order_count: number;
}

export interface TopCustomer {
  customer_name: string;
  total_revenue: number;
  total_quantity: number;
  order_count: number;
}

export interface SalesTrendData {
  month: string;
  sales: number;
  quantity: number;
  orders: number;
}

export interface DashboardData {
  stats: DashboardStats;
  topItems: TopItem[];
  topCustomers: TopCustomer[];
  salesTrend: SalesTrendData[];
}

// Historical sales data structure (from backend API)
export interface HistoricalSalesRecord {
  id: number;
  date: string; // ISO date string
  inv_no?: string;
  item: {
    item_name: string;
  };
  customer: {
    customer_name: string;
  };
  qty: string; // Backend returns as string (decimal field)
  unit: string;
  rate: string; // Backend returns as string (decimal field)
  total_value: string; // Backend returns as string (decimal field)
  created_at: string; // ISO datetime string
}
