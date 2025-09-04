import axios, {
  AxiosInstance,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";

// Types
export interface User {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  company: {
    id: number;
    name: string;
  };
}

export interface HistoricalSalesRecord {
  id: number;
  date: string;
  invNo: string;
  customerName: string;
  itemName: string;
  qty: number;
  unit: string;
  rate: number;
  totalValue: number;
}

export interface ForecastResult {
  id: number;
  item: {
    id: number;
    itemName: string;
  };
  customer: {
    id: number;
    customerName: string;
  };
  forecastMonth: string;
  predictedQuantity: number;
  predictedValue: number;
  isEditedByUser: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalSales: number;
  totalItems: number;
  totalCustomers: number;
  totalOrders: number;
  recentSales: number;
  totalForecasts: number;
  userEditedForecasts: number;
}

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem("refreshToken");
        if (refreshToken) {
          const response = await axios.post(
            `${import.meta.env.VITE_API_URL || "/api"}/auth/refresh/`,
            { refresh: refreshToken }
          );

          const { access } = response.data;
          localStorage.setItem("accessToken", access);

          // Retry the original request with new token
          originalRequest.headers.Authorization = `Bearer ${access}`;
          return apiClient(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, redirect to login
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

// API service class
class ApiService {
  // Authentication
  async login(email: string, password: string) {
    const response = await apiClient.post("/auth/login/", { email, password });
    return response.data;
  }

  async register(userData: {
    username: string;
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    companyName: string;
  }) {
    const response = await apiClient.post("/auth/register/", userData);
    return response.data;
  }

  async getUserProfile() {
    const response = await apiClient.get("/auth/profile/");
    return response.data;
  }

  // Data Management
  async downloadTemplate() {
    const response = await apiClient.get("/template/", {
      responseType: "blob",
    });
    return response;
  }

  async uploadFile(file: File) {
    const formData = new FormData();
    formData.append("file", file);

    const response = await apiClient.post("/upload/", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  }

  // Forecasting
  async generateForecasts(monthsToForecast: number = 3) {
    const response = await apiClient.post("/forecast/generate/", {
      months_to_forecast: monthsToForecast,
    });
    return response.data;
  }

  async getForecastResults(filters?: {
    item?: string;
    customer?: string;
    month?: string;
  }) {
    const params = new URLSearchParams();
    if (filters?.item) params.append("item", filters.item);
    if (filters?.customer) params.append("customer", filters.customer);
    if (filters?.month) params.append("month", filters.month);

    const response = await apiClient.get(
      `/forecast/results/?${params.toString()}`
    );
    return response.data;
  }

  async updateForecastResult(
    id: number,
    data: {
      predictedQuantity?: number;
      predictedValue?: number;
    }
  ) {
    const response = await apiClient.patch(`/forecast/results/${id}/`, data);
    return response.data;
  }

  async downloadForecasts() {
    const response = await apiClient.get("/forecast/download/", {
      responseType: "blob",
    });
    return response;
  }

  // Master Data
  async getItems() {
    const response = await apiClient.get("/items/");
    return response.data;
  }

  async getCustomers() {
    const response = await apiClient.get("/customers/");
    return response.data;
  }

  async getHistoricalSales(filters?: {
    item?: string;
    customer?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const params = new URLSearchParams();
    if (filters?.item) params.append("item", filters.item);
    if (filters?.customer) params.append("customer", filters.customer);
    if (filters?.startDate) params.append("start_date", filters.startDate);
    if (filters?.endDate) params.append("end_date", filters.endDate);

    const response = await apiClient.get(
      `/historical-sales/?${params.toString()}`
    );
    return response.data;
  }

  // Dashboard
  async getDashboardStats() {
    const response = await apiClient.get("/dashboard/stats/");
    return response.data;
  }
}

export const apiService = new ApiService();
export { apiClient };
export const api = apiClient; // For backward compatibility
