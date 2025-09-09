import api from "../utils/api.util";

export interface Item {
  id: number;
  item_name: string;
  item_units: { [key: string]: number };
  created_at: string;
}

export interface Customer {
  id: number;
  customer_name: string;
  created_at: string;
}

export interface CreateItemRequest {
  item_name: string;
  item_units?: { [key: string]: number };
}

export interface CreateCustomerRequest {
  customer_name: string;
}

export interface UpdateItemRequest {
  item_name: string;
  item_units?: { [key: string]: number };
}

export interface UpdateCustomerRequest {
  customer_name: string;
}

class MasterDataService {
  // Item services
  async getItems(): Promise<Item[]> {
    try {
      const response = await api.get("/items/");

      // The apiUtils wraps the response, so we need to check response.data
      const data = response.data || response;

      // Handle paginated response format
      if (data && typeof data === "object" && Array.isArray(data.results)) {
        return data.results;
      }
      // Handle direct array response
      if (Array.isArray(data)) {
        return data;
      }

      return [];
    } catch (error) {
      console.error("Error fetching items:", error);
      throw error;
    }
  }

  async createItem(data: CreateItemRequest): Promise<Item> {
    const response = await api.post("/items/create/", data);
    return response.data;
  }

  async updateItem(id: number, data: UpdateItemRequest): Promise<Item> {
    const response = await api.put(`/items/${id}/`, data);
    return response.data;
  }

  async deleteItem(id: number): Promise<void> {
    await api.delete(`/items/${id}/delete/`);
  }

  async getCustomers(): Promise<Customer[]> {
    try {
      const response = await api.get("/customers/");

      const data = response.data || response;

      // Handle paginated response format
      if (data && typeof data === "object" && Array.isArray(data.results)) {
        return data.results;
      }
      // Handle direct array response
      if (Array.isArray(data)) {
        return data;
      }

      return [];
    } catch (error) {
      console.error("Error fetching customers:", error);
      throw error;
    }
  }

  async createCustomer(data: CreateCustomerRequest): Promise<Customer> {
    const response = await api.post("/customers/create/", data);
    return response.data;
  }

  async updateCustomer(
    id: number,
    data: UpdateCustomerRequest
  ): Promise<Customer> {
    const response = await api.put(`/customers/${id}/`, data);
    return response.data;
  }

  async deleteCustomer(id: number): Promise<void> {
    await api.delete(`/customers/${id}/delete/`);
  }
}

export const masterDataService = new MasterDataService();
