import { useState, useEffect, useMemo } from "react";
import {
  Grid,
  Card,
  Title,
  Text,
  Button,
  Group,
  Stack,
  Select,
  Box,
  LoadingOverlay,
  Tabs,
} from "@mantine/core";
import {
  IconBolt,
  IconDownload,
  IconChartBar,
  IconUsers,
  IconPackage,
  IconAlertCircle,
  IconTrendingUp,
} from "@tabler/icons-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  ComposedChart,
  Line,
} from "recharts";
import { notifications } from "@mantine/notifications";
import { dataHistoryService, forecastService } from "../services";
import { RenderTable } from "../components/forecast/RenderTable";
import type {
  ItemForecast,
  CustomerForecast,
  ItemForecastAnalytics,
  CustomerForecastAnalytics,
} from "../services/forecast.service";
import { HistoricalSalesRecord } from "../services/dataHistory.service";

const COLORS = [
  "#8b5cf6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#3b82f6",
  "#06b6d4",
  "#84cc16",
  "#f97316",
];

export default function ForecastsPage() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("analytics");

  const [itemForecasts, setItemForecasts] = useState<ItemForecast[]>([]);
  const [customerForecasts, setCustomerForecasts] = useState<
    CustomerForecast[]
  >([]);
  const [historicalSales, setHistoricalSales] = useState<
    HistoricalSalesRecord[]
  >([]);
  const [itemAnalytics, setItemAnalytics] = useState<ItemForecastAnalytics[]>(
    []
  );
  const [customerAnalytics, setCustomerAnalytics] = useState<
    CustomerForecastAnalytics[]
  >([]);

  // Filter state for trend analysis
  const [selectedFilter, setSelectedFilter] = useState<{
    type: "item" | "customer";
    value: string;
  }>({ type: "item", value: "" });
  const [historicalForecasts, setHistoricalForecasts] = useState<any[]>([]);
  const [currentForecastVersion, setCurrentForecastVersion] =
    useState<string>("");
  const [
    selectedItemForCustomerRequirements,
    setSelectedItemForCustomerRequirements,
  ] = useState<string>("all");

  // Get unique items and customers for filters
  const uniqueItems = Array.from(
    new Set([
      ...itemForecasts.filter((f) => f?.item_name).map((f) => f.item_name),
      ...customerForecasts.filter((f) => f?.item_name).map((f) => f.item_name),
    ])
  ).sort();
  const uniqueCustomers = Array.from(
    new Set(
      customerForecasts
        .filter((f) => f?.customer_name)
        .map((f) => f.customer_name)
    )
  ).sort();

  // Transform data for the table component (to match legacy format)
  const salesData = historicalSales
    .filter(
      (sale) =>
        sale?.date && sale?.customer?.customer_name && sale?.item?.item_name
    )
    .map((sale) => ({
      date: sale.date || new Date().toISOString().substring(0, 10),
      customer_name: sale.customer?.customer_name || "",
      item: sale.item?.item_name || "",
      qty: sale.qty || 0,
      rate: sale.rate || 0,
      unit: sale.unit || "Pieces",
    }));

  // Handle cell edit for forecast data - currently disabled as per new requirements
  const handleCellEdit = async (row: any, field: string, value: number) => {
    try {
      // Only handle editing for forecast fields
      if (!field.startsWith("forecast_")) {
        return;
      }

      // Extract month from field name (format: forecast_2024-01)
      const month = field.replace("forecast_", "");
      const itemName = row.name || row.item_name;

      // Find the corresponding ItemForecast record
      const itemForecast = itemForecasts.find(
        (forecast) =>
          forecast.item_name === itemName &&
          forecast.forecast_month.substring(0, 7) === month
      );

      if (!itemForecast) {
        notifications.show({
          title: "Update Failed",
          message: "Could not find the forecast record to update",
          color: "red",
        });
        return;
      }

      // Update the forecast using the service
      await forecastService.updateItemForecast(itemForecast.id, {
        edited_quantity: value,
      });

      // Refresh the data to show the update
      await refreshForecasts();

      notifications.show({
        title: "Forecast Updated",
        message: `Updated forecast for ${itemName} in ${month}`,
        color: "green",
      });
    } catch (error: any) {
      console.error("Error updating forecast:", error);
      notifications.show({
        title: "Update Failed",
        message: error.message || "Failed to update forecast",
        color: "red",
      });
    }
  };

  // Process data for item table - shows total item forecasts for different months in kg
  const itemTableData = useMemo(() => {
    const itemData: Record<string, any> = {};

    // Process historical sales data (aggregated across all customers)
    salesData.forEach((record) => {
      const month = record.date.substring(0, 7);
      if (!itemData[record.item]) {
        itemData[record.item] = {
          name: record.item,
          unit: "kg",
          total_forecast: 0,
        };
      }
      if (!itemData[record.item][month]) {
        itemData[record.item][month] = 0;
      }
      itemData[record.item][month] += record.qty;
    });

    // Process item forecast data
    itemForecasts.forEach((forecast) => {
      if (!forecast?.item_name || !forecast?.forecast_month) return;

      const item = forecast.item_name;
      const month = forecast.forecast_month.substring(0, 7);

      if (!itemData[item]) {
        itemData[item] = {
          name: item,
          unit: "kg",
          total_forecast: 0,
          id: forecast.id,
        };
      }

      if (!itemData[item][`forecast_${month}`]) {
        itemData[item][`forecast_${month}`] = 0;
      }

      itemData[item][`forecast_${month}`] = forecast.final_quantity || 0;
      itemData[item].total_forecast += forecast.final_quantity || 0;
    });

    return Object.values(itemData);
  }, [itemForecasts]);

  // Process data for customer table - shows item requirements for each customer
  const customerTableData = useMemo(() => {
    const customerData: Record<string, any> = {};

    // Apply item filter to sales data
    const filteredSales =
      selectedItemForCustomerRequirements !== "all"
        ? salesData.filter(
            (record) => record.item === selectedItemForCustomerRequirements
          )
        : salesData;

    // Process historical sales data
    filteredSales.forEach((record) => {
      const month = record.date.substring(0, 7);
      if (!customerData[record.customer_name]) {
        customerData[record.customer_name] = {
          customer: record.customer_name,
          total_forecast: 0,
          unit: "kg",
        };
      }
      if (!customerData[record.customer_name][month]) {
        customerData[record.customer_name][month] = 0;
      }
      customerData[record.customer_name][month] += record.qty;
    });

    // Process customer forecast data (filtered by selected item)
    customerForecasts.forEach((forecast) => {
      if (!forecast?.customer_name || !forecast?.forecast_month) return;

      // Apply item filter to forecasts
      if (
        selectedItemForCustomerRequirements !== "all" &&
        forecast.item_name !== selectedItemForCustomerRequirements
      )
        return;

      const customer = forecast.customer_name;
      const month = forecast.forecast_month.substring(0, 7);

      if (!customerData[customer]) {
        customerData[customer] = {
          customer: customer,
          total_forecast: 0,
          unit: "kg",
        };
      }

      if (!customerData[customer][`forecast_${month}`]) {
        customerData[customer][`forecast_${month}`] = 0;
      }

      customerData[customer][`forecast_${month}`] +=
        forecast.final_quantity || 0;
      customerData[customer].total_forecast += forecast.final_quantity || 0;
    });

    return Object.values(customerData);
  }, [customerForecasts, selectedItemForCustomerRequirements]);

  // Component for Items Forecast Table
  const ItemsForecastTable = () => {
    return (
      <div style={{ height: "600px" }}>
        <Stack gap="xl">
          <Title order={3} c="dark">
            Items Forecast
          </Title>
          <RenderTable
            data={itemTableData}
            isItemTable={true}
            isEditable={true}
            onCellEdit={handleCellEdit}
          />
        </Stack>
      </div>
    );
  };

  const CustomerForecastTable = () => {
    return (
      <div style={{ height: "600px" }}>
        <Stack gap="xl">
          <Group>
            <Title order={3} c="dark">
              Customer Forecasts
            </Title>

            <Select
              value={selectedItemForCustomerRequirements}
              onChange={(value) =>
                setSelectedItemForCustomerRequirements(value || "all")
              }
              data={[
                { value: "all", label: "All Items" },
                ...uniqueItems.map((item) => ({
                  value: item,
                  label: item,
                })),
              ]}
              placeholder="Select Item"
              style={{ minWidth: 200 }}
              searchable
            />
          </Group>
          <RenderTable
            data={customerTableData}
            isItemTable={false}
            isEditable={false}
          />
        </Stack>
      </div>
    );
  };

  // Load initial data
  useEffect(() => {
    loadData();
  }, []);

  // Update analytics when forecasts change
  useEffect(() => {
    if (itemForecasts.length > 0) {
      // Convert itemForecasts to the legacy format for analytics processing
      const itemForecastsLegacy = itemForecasts.map((forecast) => ({
        ...forecast,
        customer_name: "All Customers", // For item-level analytics
      }));
      setItemAnalytics(
        forecastService.processItemAnalytics(itemForecastsLegacy)
      );
    }

    if (customerForecasts.length > 0) {
      setCustomerAnalytics(
        forecastService.processCustomerAnalytics(customerForecasts)
      );
    }
  }, [itemForecasts, customerForecasts]);

  const loadData = async () => {
    try {
      setLoading(true);

      // Load all data in parallel
      const [
        itemForecastResults,
        customerForecastResults,
        salesData,
        forecastHistory,
      ] = await Promise.all([
        forecastService.getItemForecastResults(),
        forecastService.getCustomerForecastResults(),
        dataHistoryService.getHistoricalSales(),
        forecastService.getHistoricalForecastList(),
      ]);

      // Set the data
      setItemForecasts(itemForecastResults || []);
      setCustomerForecasts(customerForecastResults || []);
      setHistoricalSales(salesData || []);
      setHistoricalForecasts(forecastHistory || []);

      // Set default filter to first item if available
      if (itemForecastResults && itemForecastResults.length > 0) {
        const firstItem = itemForecastResults[0].item_name;
        setSelectedFilter({ type: "item", value: firstItem });
      }
    } catch (err: any) {
      console.error("Error loading data:", err);
      setItemForecasts([]);
      setCustomerForecasts([]);
      setHistoricalSales([]);
      setHistoricalForecasts([]);
    } finally {
      setLoading(false);
    }
  };

  // Efficient update function that doesn't show loading overlay
  const refreshForecasts = async () => {
    try {
      const [itemForecastResults, customerForecastResults] = await Promise.all([
        forecastService.getItemForecastResults(),
        forecastService.getCustomerForecastResults(),
      ]);
      setItemForecasts(itemForecastResults || []);
      setCustomerForecasts(customerForecastResults || []);
    } catch (err: any) {
      console.error("Error refreshing forecasts:", err);
      // Don't show error for background refresh
    }
  };

  const generateForecasts = async () => {
    try {
      setIsGenerating(true);

      const result = await forecastService.generateForecasts({
        months_to_forecast: 3,
      });

      if (result.success) {
        notifications.show({
          title: "Success",
          message: `Successfully generated ${
            result.total_forecasts_created || 0
          } forecasts!`,
          color: "green",
          icon: <IconTrendingUp size={16} />,
        });

        // Reload data after generation
        await loadData();
      } else {
        throw new Error(result.message || "Forecast generation failed");
      }
    } catch (err: any) {
      console.error("Error generating forecasts:", err);
      const errorMessage = err.message || "Failed to generate forecasts";
      notifications.show({
        title: "Error",
        message: errorMessage,
        color: "red",
        icon: <IconAlertCircle size={16} />,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const exportForecasts = async () => {
    try {
      // Export current view data as CSV
      let dataToExport: any[] = [];
      let filename = "";

      if (activeTab === "item-forecasts") {
        dataToExport = itemTableData;
        filename = `item_forecasts_${
          new Date().toISOString().split("T")[0]
        }.csv`;
      } else if (activeTab === "customer-forecasts") {
        dataToExport = customerTableData;
        filename = `customer_forecasts_${
          selectedItemForCustomerRequirements !== "all"
            ? selectedItemForCustomerRequirements + "_"
            : ""
        }${new Date().toISOString().split("T")[0]}.csv`;
      } else {
        // Export analytics data - combine both types
        const itemData = itemAnalytics.map((item) => ({
          type: "Item",
          name: item.item_name,
          total_predicted_quantity: item.total_predicted_quantity,
          forecast_count: item.forecast_count,
          customers: item.customers.join("; "),
        }));
        const customerData = customerAnalytics.map((customer) => ({
          type: "Customer",
          name: customer.customer_name,
          total_predicted_quantity: customer.total_predicted_quantity,
          forecast_count: customer.forecast_count,
          customers: customer.items.join("; "), // Items for customers
        }));
        dataToExport = [...itemData, ...customerData];
        filename = `forecast_analytics_${
          new Date().toISOString().split("T")[0]
        }.csv`;
      }

      if (dataToExport.length === 0) {
        throw new Error("No data available to export");
      }

      // Convert data to CSV
      const headers = Object.keys(dataToExport[0]).join(",");
      const rows = dataToExport.map((row) =>
        Object.values(row)
          .map((value) =>
            typeof value === "string" && value.includes(",")
              ? `"${value}"`
              : value
          )
          .join(",")
      );
      const csvContent = [headers, ...rows].join("\n");

      // Create and download file
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();

      // Cleanup
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      notifications.show({
        title: "Success",
        message: "Current view exported successfully!",
        color: "green",
        icon: <IconDownload size={16} />,
      });
    } catch (err: any) {
      console.error("Error exporting forecasts:", err);
      const errorMessage = err.message || "Failed to export forecasts";
      notifications.show({
        title: "Error",
        message: errorMessage,
        color: "red",
        icon: <IconAlertCircle size={16} />,
      });
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const renderItemDistribution = () => {
    const chartData = itemAnalytics.slice(0, 8).map((item, index) => ({
      ...item,
      fill: COLORS[index % COLORS.length],
    }));

    return (
      <Box
        style={{
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
          padding: "1rem",
          borderRadius: 8,
        }}
      >
        <Title order={4} mb="md">
          Item Distribution (Next 3 Months)
        </Title>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ item_name, total_predicted_quantity }) =>
                `${item_name}: ${total_predicted_quantity.toFixed(0)}`
              }
              outerRadius={80}
              fill="#8884d8"
              dataKey="total_predicted_quantity"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => [
                `${Number(value).toFixed(0)} units`,
                "Predicted Quantity",
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
      </Box>
    );
  };

  const renderTopCustomers = () => {
    const chartData = customerAnalytics.slice(0, 6);

    return (
      <Box
        style={{
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
          padding: "1rem",
          borderRadius: 8,
        }}
      >
        <Title order={4} mb="md">
          Top Customers by Quantity (Next 3 Months)
        </Title>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="customer_name"
              angle={45}
              textAnchor="start"
              height={80}
            />
            <YAxis />
            <Tooltip
              formatter={(value) => [
                `${Number(value).toFixed(0)} units`,
                "Predicted Quantity",
              ]}
            />
            <Bar dataKey="total_predicted_quantity" fill="#8b5cf6" />
          </BarChart>
        </ResponsiveContainer>
      </Box>
    );
  };

  const renderTrendAnalysis = () => {
    // If no specific filter is selected, process all data
    const filterItem =
      selectedFilter.type === "item" && selectedFilter.value
        ? selectedFilter.value
        : undefined;
    const filterCustomer =
      selectedFilter.type === "customer" && selectedFilter.value
        ? selectedFilter.value
        : undefined;

    const trendData =
      historicalSales.length > 0 && customerForecasts.length > 0
        ? forecastService.processHistoricalVsForecastData(
            historicalSales,
            customerForecasts,
            filterItem,
            filterCustomer
          )
        : [];
    if (trendData.length === 0) {
      return (
        <Box
          style={{
            boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
            padding: "1rem",
            borderRadius: 8,
          }}
        >
          <Group justify="space-between" mb="md">
            <Title order={4}>Historical vs Forecast Trend</Title>
            <Group gap="xs">
              <Select
                size="sm"
                value={selectedFilter.type}
                onChange={(value) =>
                  setSelectedFilter((prev) => ({
                    ...prev,
                    type: value as "item" | "customer",
                    value: "",
                  }))
                }
                data={[
                  { value: "item", label: "By Item" },
                  { value: "customer", label: "By Customer" },
                ]}
                w={120}
              />
              <Select
                size="sm"
                placeholder={`Select ${selectedFilter.type}`}
                value={selectedFilter.value}
                onChange={(value) =>
                  setSelectedFilter((prev) => ({ ...prev, value: value || "" }))
                }
                data={[
                  { value: "", label: `All ${selectedFilter.type}s` },
                  ...(selectedFilter.type === "item"
                    ? uniqueItems.map((item) => ({ value: item, label: item }))
                    : uniqueCustomers.map((customer) => ({
                        value: customer,
                        label: customer,
                      }))),
                ]}
                searchable
                w={200}
              />
            </Group>
          </Group>
          <Text c="dimmed" ta="center" py="xl">
            {historicalSales.length === 0 || customerForecasts.length === 0
              ? "No historical sales or forecast data available"
              : "No data available for the selected filter"}
          </Text>
        </Box>
      );
    }

    // Combine historical and forecast data for the selected filter
    const combinedData = trendData
      .flatMap((item) => {
        const historical = item.historical_data.map((h) => ({
          month: h.month,
          quantity: h.quantity,
          value: h.value,
          type: "Historical",
          item_customer: `${item.item_name} - ${item.customer_name}`,
        }));

        const forecast = item.forecast_data.map((f) => ({
          month: f.month,
          quantity: f.quantity,
          value: f.value,
          type: "Forecast",
          item_customer: `${item.item_name} - ${item.customer_name}`,
        }));

        return [...historical, ...forecast];
      })
      .sort((a, b) => a.month.localeCompare(b.month));

    // Get unique months for the chart
    const monthlyData = Array.from(
      new Map(
        combinedData.map((item) => [
          item.month,
          combinedData
            .filter((d) => d.month === item.month)
            .reduce(
              (acc, curr) => ({
                month: item.month,
                historical_quantity:
                  acc.historical_quantity +
                  (curr.type === "Historical" ? curr.quantity : 0),
                forecast_quantity:
                  acc.forecast_quantity +
                  (curr.type === "Forecast" ? curr.quantity : 0),
                historical_value:
                  acc.historical_value +
                  (curr.type === "Historical" ? curr.value : 0),
                forecast_value:
                  acc.forecast_value +
                  (curr.type === "Forecast" ? curr.value : 0),
              }),
              {
                month: item.month,
                historical_quantity: 0,
                forecast_quantity: 0,
                historical_value: 0,
                forecast_value: 0,
              }
            ),
        ])
      ).values()
    );

    if (!monthlyData || monthlyData.length === 0) {
      return (
        <Card shadow="sm" padding="lg" radius="md">
          <Group justify="space-between" mb="md">
            <Title order={4}>Historical vs Forecast Trend</Title>
          </Group>
          <Text c="dimmed" ta="center" py="xl">
            No data available for trend analysis
          </Text>
        </Card>
      );
    }

    return (
      <Card shadow="sm" padding="lg" radius="md">
        <Group justify="space-between" mb="md">
          <Title order={4}>Historical vs Forecast Trend</Title>
          <Group gap="xs">
            <Select
              size="sm"
              value={selectedFilter.type}
              onChange={(value) =>
                setSelectedFilter((prev) => ({
                  ...prev,
                  type: value as "item" | "customer",
                  value: "",
                }))
              }
              data={[
                { value: "item", label: "By Item" },
                { value: "customer", label: "By Customer" },
              ]}
              w={120}
            />
            <Select
              size="sm"
              placeholder={`Select ${selectedFilter.type}`}
              value={selectedFilter.value}
              onChange={(value) =>
                setSelectedFilter((prev) => ({ ...prev, value: value || "" }))
              }
              data={[
                { value: "", label: `All ${selectedFilter.type}s` },
                ...(selectedFilter.type === "item"
                  ? uniqueItems.map((item) => ({ value: item, label: item }))
                  : uniqueCustomers.map((customer) => ({
                      value: customer,
                      label: customer,
                    }))),
              ]}
              searchable
              w={200}
            />
          </Group>
        </Group>
        <ResponsiveContainer width="100%" height={400}>
          <ComposedChart data={monthlyData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis yAxisId="left" />
            <YAxis yAxisId="right" orientation="right" />
            <Tooltip
              formatter={(value, name) => [
                typeof name === "string" && name.includes("quantity")
                  ? `${Number(value).toFixed(0)} units`
                  : formatCurrency(Number(value)),
                typeof name === "string"
                  ? name
                      .replace("_", " ")
                      .replace(/\b\w/g, (l: string) => l.toUpperCase())
                  : String(name),
              ]}
            />
            <Bar
              yAxisId="left"
              dataKey="historical_quantity"
              fill="#10b981"
              name="historical_quantity"
            />
            <Bar
              yAxisId="left"
              dataKey="forecast_quantity"
              fill="#8b5cf6"
              name="forecast_quantity"
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="historical_value"
              stroke="#10b981"
              strokeWidth={2}
              name="historical_value"
              dot={{ r: 4 }}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="forecast_value"
              stroke="#8b5cf6"
              strokeWidth={2}
              name="forecast_value"
              dot={{ r: 4 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </Card>
    );
  };

  const renderAnalytics = () => (
    <Stack gap="xl">
      <Title order={3} c="dark">
        Forecast Analytics
      </Title>

      <Grid>
        {/* Item Distribution and Top Customers */}
        <Grid.Col span={{ base: 12, lg: 6 }}>
          {renderItemDistribution()}
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 6 }}>{renderTopCustomers()}</Grid.Col>

        {/* Trend Analysis */}
        <Grid.Col span={12}>{renderTrendAnalysis()}</Grid.Col>
      </Grid>
    </Stack>
  );

  if (loading) {
    return (
      <Box style={{ position: "relative", minHeight: "100vh" }}>
        <LoadingOverlay
          visible={true}
          overlayProps={{ radius: "sm", blur: 2 }}
        />
      </Box>
    );
  }

  return (
    <Box
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(to bottom right, #f8fafc, #ffffff, #eff6ff)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header */}
      <Box
        style={{
          backgroundColor: "white",
          borderBottom: "1px solid #e5e7eb",
          padding: "1rem 1.5rem",
        }}
      >
        <Group justify="space-between" align="center" mb="md">
          <Stack gap="xs">
            <Title order={1} c="dark" fw={700}>
              Sales Forecasts
            </Title>
            <Text c="dimmed">
              AI-powered demand forecasting and analytics for manufacturing
              operations
            </Text>
          </Stack>
          <Group>
            <Select
              value={currentForecastVersion}
              onChange={(value) => setCurrentForecastVersion(value || "")}
              data={[
                ...historicalForecasts.map((forecast) => ({
                  value: forecast.generation_batch_id,
                  label: `${new Date(
                    forecast.created_at
                  ).toLocaleDateString()} - ${new Date(
                    forecast.created_at
                  ).toLocaleTimeString()}`,
                })),
              ]}
              placeholder="Select Forecast Version"
              style={{ minWidth: 250 }}
              searchable
            />
            <Button
              onClick={generateForecasts}
              loading={isGenerating}
              leftSection={<IconBolt size={16} />}
              style={{
                background: "linear-gradient(45deg, #8b5cf6, #6366f1)",
              }}
            >
              {isGenerating ? "Generating..." : "Generate Forecasts"}
            </Button>
            <Button
              variant="outline"
              leftSection={<IconDownload size={16} />}
              onClick={exportForecasts}
            >
              Export
            </Button>
          </Group>
        </Group>

        {/* Tabs moved to header */}
        <Tabs
          value={activeTab}
          onChange={(value) => setActiveTab(value || "analytics")}
          variant="outline"
        >
          <Tabs.List>
            <Tabs.Tab
              value="analytics"
              leftSection={<IconChartBar size={16} />}
            >
              Analytics
            </Tabs.Tab>
            <Tabs.Tab
              value="item-forecasts"
              leftSection={<IconPackage size={16} />}
            >
              Items Forecasts
            </Tabs.Tab>
            <Tabs.Tab
              value="customer-forecasts"
              leftSection={<IconUsers size={16} />}
            >
              Customer Forecasts
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>
      </Box>

      <Box style={{ flex: 1, overflowY: "auto", padding: "1.5rem" }}>
        {activeTab === "analytics" && renderAnalytics()}
        {activeTab === "item-forecasts" && <ItemsForecastTable />}
        {activeTab === "customer-forecasts" && <CustomerForecastTable />}
      </Box>
    </Box>
  );
}
