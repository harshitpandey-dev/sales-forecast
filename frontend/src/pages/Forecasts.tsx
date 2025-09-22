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

  // Handle cell edit for forecast data
  const handleCellEdit = async (row: any, field: string, value: number) => {
    try {
      // Only handle editing for forecast fields
      if (!field.startsWith("forecast_")) {
        return;
      }

      // Extract month from field name (format: forecast_2024-01)
      const month = field.replace("forecast_", "");
      const itemName = row.name; // Use row.name for item name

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
      await refreshForecasts(currentForecastVersion);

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
    historicalSales.forEach((record) => {
      const month = record.date.substring(0, 7);
      const currentMonth = new Date(`${month}-01`);
      const currentForecastMonth = new Date(
        `${historicalForecasts
          ?.find((his) => his?.generation_batch_id === currentForecastVersion)
          ?.generation_month?.substring(0, 7)}-01`
      );

      if (currentMonth < currentForecastMonth) {
        if (!itemData[record.item?.item_name]) {
          itemData[record.item?.item_name] = {
            name: record.item?.item_name,
            unit: "kg",
            total_forecast: 0,
          };
        }
        if (!itemData[record.item?.item_name][month]) {
          itemData[record.item?.item_name][month] = 0;
        }

        const convertedQty =
          record.qty *
          (record?.item?.item_units["kg"] /
            record?.item?.item_units[record?.unit] || 1);

        itemData[record.item?.item_name][month] += convertedQty;
      }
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
          userEditedFields: {}, // Track which forecast fields are user-edited
        };
      }

      // Ensure userEditedFields exists even if item was created from historical data
      if (!itemData[item].userEditedFields) {
        itemData[item].userEditedFields = {};
      }

      if (!itemData[item][`forecast_${month}`]) {
        itemData[item][`forecast_${month}`] = 0;
      }

      itemData[item][`forecast_${month}`] = forecast.final_quantity || 0;
      itemData[item].total_forecast += forecast.final_quantity || 0;

      // Track if this forecast month is user-edited
      if (forecast.is_edited_by_user) {
        itemData[item].userEditedFields[`forecast_${month}`] = true;
      }
    });

    return Object.values(itemData);
  }, [itemForecasts]);

  // Process data for customer table - shows item requirements for each customer
  const customerTableData = useMemo(() => {
    const customerData: Record<string, any> = {};

    // Apply item filter to sales data
    const filteredSales =
      selectedItemForCustomerRequirements !== "all"
        ? historicalSales.filter(
            (record) =>
              record.item?.item_name === selectedItemForCustomerRequirements
          )
        : historicalSales;

    // Process historical sales data
    filteredSales.forEach((record) => {
      const month = record.date.substring(0, 7);

      const currentMonth = new Date(`${month}-01`);
      const currentForecastMonth = new Date(
        `${historicalForecasts
          ?.find((his) => his?.generation_batch_id === currentForecastVersion)
          ?.generation_month?.substring(0, 7)}-01`
      );
      if (currentMonth < currentForecastMonth) {
        if (!customerData[record?.customer?.customer_name]) {
          customerData[record?.customer.customer_name] = {
            customer: record?.customer.customer_name,
            total_forecast: 0,
            unit: "kg",
            items: [], // Initialize items array
          };
        }
        if (!customerData[record?.customer.customer_name][month]) {
          customerData[record?.customer.customer_name][month] = 0;
        }
        const convertedQty =
          record.qty *
          (record?.item?.item_units["kg"] /
            record?.item?.item_units[record?.unit] || 1);

        customerData[record?.customer.customer_name][month] += convertedQty;
      }
    });

    // Track items with monthly breakdowns for each customer
    const customerItemForecasts: Record<
      string,
      Record<string, Record<string, number>>
    > = {};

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
      const item = forecast.item_name;

      if (!customerData[customer]) {
        customerData[customer] = {
          customer: customer,
          total_forecast: 0,
          unit: "kg",
          items: [],
        };
      }

      if (!customerData[customer][`forecast_${month}`]) {
        customerData[customer][`forecast_${month}`] = 0;
      }

      customerData[customer][`forecast_${month}`] +=
        forecast.final_quantity || 0;
      customerData[customer].total_forecast += forecast.final_quantity || 0;

      // Track item monthly breakdowns for this customer
      if (!customerItemForecasts[customer]) {
        customerItemForecasts[customer] = {};
      }
      if (!customerItemForecasts[customer][item]) {
        customerItemForecasts[customer][item] = {};
      }
      if (!customerItemForecasts[customer][item][month]) {
        customerItemForecasts[customer][item][month] = 0;
      }
      customerItemForecasts[customer][item][month] +=
        forecast.final_quantity || 0;
    });

    // Add items with monthly breakdowns to each customer
    Object.keys(customerData).forEach((customerName) => {
      if (customerItemForecasts[customerName]) {
        const itemsWithMonthlyData = Object.entries(
          customerItemForecasts[customerName]
        )
          .map(([itemName, monthlyData]) => {
            const totalQuantity = Object.values(monthlyData).reduce(
              (sum, qty) => sum + qty,
              0
            );
            if (totalQuantity <= 0) return null;

            return {
              name: itemName,
              quantity: Math.round(totalQuantity),
              unit: "kg",
              monthlyBreakdown: monthlyData,
            };
          })
          .filter((item) => item !== null)
          .sort((a, b) => a!.name.localeCompare(b!.name));

        customerData[customerName].items = itemsWithMonthlyData;
      }
    });

    // Filter out customers with N/A names and return the data
    return Object.values(customerData).filter(
      (customer: any) => customer.customer && customer.customer !== "N/A"
    );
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
            refDate={
              historicalForecasts?.find(
                (his) => his?.generation_batch_id === currentForecastVersion
              )?.generation_month
            }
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
            refDate={
              historicalForecasts?.find(
                (his) => his?.generation_batch_id === currentForecastVersion
              )?.generation_month
            }
          />
        </Stack>
      </div>
    );
  };

  const refreshForecasts = async (forecastGenerationId: string) => {
    if (!forecastGenerationId) return;
    try {
      const [forecastResults] = await Promise.all([
        forecastService.getForecastsByGenerationId(forecastGenerationId),
      ]);

      // Set the data
      setItemForecasts(forecastResults?.item_forecasts || []);
      setCustomerForecasts(forecastResults?.customer_forecasts || []);

      if (
        forecastResults?.item_forecasts &&
        forecastResults?.item_forecasts.length > 0
      ) {
        const firstItem = forecastResults?.item_forecasts[0].item_name;
        setSelectedFilter({ type: "item", value: firstItem });

        setItemAnalytics(
          forecastService.processItemAnalytics(forecastResults?.item_forecasts)
        );
      }

      if (
        forecastResults?.customer_forecasts &&
        forecastResults?.customer_forecasts?.length > 0
      ) {
        setCustomerAnalytics(
          forecastService.processCustomerAnalytics(
            forecastResults?.customer_forecasts
          )
        );
      }
    } catch (err: any) {
      console.error("Error refreshing forecasts:", err);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);

      // Load all data in parallel
      const [salesData, forecastHistory] = await Promise.all([
        dataHistoryService.getHistoricalSales(),
        forecastService.getHistoricalForecastList(),
      ]);

      setHistoricalSales(salesData || []);
      setHistoricalForecasts(forecastHistory || []);

      const latestForecast = forecastHistory.reduce(
        (latest: any, current: any) => {
          const latestDate = new Date(latest.created_at);
          const currentDate = new Date(current.created_at);
          return currentDate > latestDate ? current : latest;
        }
      );

      setCurrentForecastVersion(latestForecast?.generation_batch_id);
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

  // Load initial data
  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    refreshForecasts(currentForecastVersion);
  }, [currentForecastVersion]);

  const generateForecasts = async () => {
    try {
      setIsGenerating(true);

      const currentMonth = new Date().toISOString().substring(0, 7) + "-01";

      const result = await forecastService.generateForecasts({
        months_to_forecast: 3,
        run_month: currentMonth,
      });

      if (result.success) {
        notifications.show({
          title: "Success",
          message: `Successfully generated ${
            result.total_forecasts_created || 0
          } forecasts for the next 3 months!`,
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
                `${item_name}: ${total_predicted_quantity.toFixed(0)} kg`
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
                `${Number(value).toFixed(0)} kg`,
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
                `${Number(value).toFixed(0)} kg`,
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
    // Get the trend data based on filter type
    let trendData: Array<{
      month: string;
      historical_quantity: number;
      forecast_quantity: number;
    }> = [];

    if (selectedFilter.type === "item") {
      // Use item forecasts when filtering by item
      const filterItem = selectedFilter.value || undefined;
      trendData = forecastService.processItemTrendData(
        historicalSales,
        itemForecasts,
        filterItem
      );
    } else {
      // Use customer forecasts when filtering by customer
      const filterCustomer = selectedFilter.value || undefined;
      trendData = forecastService.processCustomerTrendData(
        historicalSales,
        customerForecasts,
        filterCustomer
      );
    }

    const hasData =
      trendData.length > 0 &&
      trendData.some(
        (d) => d.historical_quantity > 0 || d.forecast_quantity > 0
      );

    return (
      <Card shadow="sm" padding="lg" radius="md">
        <Group justify="space-between" mb="md">
          <Title order={4}>
            Historical vs Forecast Trend -{" "}
            {selectedFilter.type === "item" ? "By Item" : "By Customer"}
          </Title>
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
                  : uniqueCustomers
                      .filter((customer) => customer !== "N/A")
                      .map((customer) => ({
                        value: customer,
                        label: customer,
                      }))),
              ]}
              searchable
              w={200}
            />
          </Group>
        </Group>

        {!hasData ? (
          <Text c="dimmed" ta="center" py="xl">
            {historicalSales.length === 0
              ? "No historical sales data available"
              : selectedFilter.value
              ? `No data available for ${selectedFilter.type}: ${selectedFilter.value}`
              : `No ${selectedFilter.type} data available`}
          </Text>
        ) : (
          <ResponsiveContainer width="100%" height={400}>
            <ComposedChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="month"
                tickFormatter={(value) => {
                  const date = new Date(value + "-01");
                  return `${date.toLocaleString("default", {
                    month: "short",
                  })} ${date.getFullYear()}`;
                }}
              />
              <YAxis />
              <Tooltip
                formatter={(value, name) => [
                  `${Number(value).toFixed(0)} kg`,
                  name === "historical_quantity" ? "Historical" : "Forecast",
                ]}
                labelFormatter={(label) => {
                  const date = new Date(label + "-01");
                  return `${date.toLocaleString("default", {
                    month: "long",
                  })} ${date.getFullYear()}`;
                }}
              />
              <Bar
                dataKey="historical_quantity"
                fill="#10b981"
                name="Historical"
                fillOpacity={0.8}
              />
              <Bar
                dataKey="forecast_quantity"
                fill="#8b5cf6"
                name="Forecast"
                fillOpacity={0.8}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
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
