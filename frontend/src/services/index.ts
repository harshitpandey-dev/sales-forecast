// Service exports for centralized import
export { default as authService } from "./auth.service";
export { default as uploadService } from "./upload.service";
export { default as forecastService } from "./forecast.service";
export { default as dataHistoryService } from "./dataHistory.service";
export { masterDataService } from "./masterData.service";

// Export types for convenience
export type {
  User,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from "./auth.service";

export type {
  SalesRecord,
  UploadResult,
  UploadHistory as UploadHistoryRecord,
  UploadError,
  UploadSummariesResponse,
  UploadErrorsResponse,
} from "./upload.service";

export type {
  ItemForecast,
  CustomerForecast,
  ForecastResult,
  ForecastGenerationRequest,
  ForecastGenerationResponse,
  ForecastSummary,
  ForecastFilters,
  HistoricalSales,
  ItemForecastAnalytics,
  CustomerForecastAnalytics,
  HistoricalVsForecastData,
} from "./forecast.service";

export type {
  UploadHistory,
  DataRecord,
  HistoryFilters,
  DataRecordFilters,
  HistoryStats,
} from "./dataHistory.service";

export type {
  Item,
  Customer,
  CreateItemRequest,
  CreateCustomerRequest,
  UpdateItemRequest,
  UpdateCustomerRequest,
} from "./masterData.service";
