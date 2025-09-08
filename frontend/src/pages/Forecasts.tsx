import { useState, useEffect, useMemo } from "react";
import {
  Container,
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
  Alert,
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
import { forecastService } from "../services";
import { RenderTable } from "../components/forecast/RenderTable";
import type {
  ForecastResult,
  ItemForecastAnalytics,
  CustomerForecastAnalytics,
  HistoricalSales,
} from "../services/forecast.service";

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
  // State management
  const [isGenerating, setIsGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("analytics");

  // Data state
  const [forecasts, setForecasts] = useState<ForecastResult[]>([]);
  const [historicalSales, setHistoricalSales] = useState<HistoricalSales[]>([]);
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

  // State for customer item requirements tab
  const [selectedCustomerForRequirements, setSelectedCustomerForRequirements] =
    useState<string>("all");

  // Get unique items and customers for filters
  const uniqueItems = Array.from(
    new Set(forecasts.filter((f) => f?.item_name).map((f) => f.item_name))
  ).sort();
  const uniqueCustomers = Array.from(
    new Set(
      forecasts.filter((f) => f?.customer_name).map((f) => f.customer_name)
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

  // Handle cell edit for forecast data
  const handleCellEdit = async (row: any, field: string, value: number) => {
    try {
      const month = field; // field is already in the correct format (YYYY-MM)
      const isItemTable = activeTab === "item-forecasts";

      let forecastsToUpdate: ForecastResult[] = [];

      if (isItemTable) {
        // For item table, when a specific customer is selected
        if (selectedCustomerForRequirements !== "all") {
          const forecast = forecasts.find((f: any) => {
            return (
              f.item_name === row.name &&
              f.customer_name === selectedCustomerForRequirements &&
              f.forecast_month?.substring(0, 7) === month
            );
          });
          if (forecast) forecastsToUpdate = [forecast];
        } else {
          throw new Error(
            "Please select a specific customer to edit item forecasts"
          );
        }
      } else {
        // For customer table, find all forecasts for this customer-month combination
        const forecasts_for_customer = forecasts.filter((f: any) => {
          return (
            f.customer_name === row.customer &&
            f.forecast_month?.substring(0, 7) === month
          );
        });

        if (forecasts_for_customer.length === 1) {
          forecastsToUpdate = forecasts_for_customer;
        } else if (forecasts_for_customer.length > 1) {
          forecastsToUpdate = [forecasts_for_customer[0]];
          notifications.show({
            title: "Multiple Items Found",
            message:
              "Multiple items found for this customer-month. Only the first item was updated.",
            color: "orange",
          });
        }
      }

      if (forecastsToUpdate.length === 0) {
        throw new Error("No matching forecast found to update");
      }

      // Update each forecast
      for (const forecast of forecastsToUpdate) {
        if (forecast && forecast.id) {
          const updateData = isItemTable
            ? { edited_quantity: Number(value) }
            : { edited_value: Number(value) };

          await forecastService.updateForecastResult(forecast.id, updateData);
        }
      }

      notifications.show({
        title: "Forecast Updated",
        message: `${isItemTable ? "Quantity" : "Value"} updated successfully`,
        color: "green",
      });

      // Refresh data in background
      setTimeout(() => refreshForecasts(), 100);
    } catch (error: any) {
      console.error("Error updating forecast:", error);
      notifications.show({
        title: "Update Failed",
        message: error.message || "Failed to update forecast",
        color: "red",
      });
    }
  };

  // Process data for item table
  const itemTableData = useMemo(() => {
    const itemData: Record<string, any> = {};

    // Apply customer filter to sales data
    const filteredSales = salesData.filter((record) => {
      if (
        selectedCustomerForRequirements !== "all" &&
        record.customer_name !== selectedCustomerForRequirements
      )
        return false;
      return true;
    });

    // Process historical sales data
    filteredSales.forEach((record) => {
      const month = record.date.substring(0, 7);
      if (!itemData[record.item]) {
        itemData[record.item] = {
          name: record.item,
          customer: record.customer_name,
          unit: record.unit || "Pieces",
          total_forecast: 0,
        };
      }
      if (!itemData[record.item][month]) {
        itemData[record.item][month] = 0;
      }
      itemData[record.item][month] += record.qty;
    });

    // Process forecast data
    forecasts.forEach((forecast) => {
      if (!forecast?.item_name || !forecast?.forecast_month) return;

      const item = forecast.item_name;
      const month = forecast.forecast_month.substring(0, 7);

      // Apply customer filter to forecasts
      if (
        selectedCustomerForRequirements !== "all" &&
        forecast.customer_name !== selectedCustomerForRequirements
      )
        return;

      if (!itemData[item]) {
        itemData[item] = {
          name: item,
          customer: forecast.customer_name,
          unit: "Pieces",
          total_forecast: 0,
        };
      }

      if (!itemData[item][`forecast_${month}`]) {
        itemData[item][`forecast_${month}`] = 0;
      }

      itemData[item][`forecast_${month}`] += forecast.final_quantity || 0;
      itemData[item].total_forecast += forecast.final_quantity || 0;
    });

    return Object.values(itemData);
  }, [salesData, forecasts, selectedCustomerForRequirements]);

  // Process data for customer table
  const customerTableData = useMemo(() => {
    const customerData: Record<string, any> = {};

    // Process historical sales data
    salesData.forEach((record) => {
      const month = record.date.substring(0, 7);
      if (!customerData[record.customer_name]) {
        customerData[record.customer_name] = {
          customer: record.customer_name,
          total_forecast: 0,
        };
      }
      if (!customerData[record.customer_name][month]) {
        customerData[record.customer_name][month] = 0;
      }
      customerData[record.customer_name][month] += record.qty * record.rate;
    });

    // Process forecast data
    forecasts.forEach((forecast) => {
      if (!forecast?.customer_name || !forecast?.forecast_month) return;

      const customer = forecast.customer_name;
      const month = forecast.forecast_month.substring(0, 7);

      if (!customerData[customer]) {
        customerData[customer] = {
          customer: customer,
          total_forecast: 0,
        };
      }

      if (!customerData[customer][`forecast_${month}`]) {
        customerData[customer][`forecast_${month}`] = 0;
      }

      customerData[customer][`forecast_${month}`] += forecast.final_value || 0;
      customerData[customer].total_forecast += forecast.final_value || 0;
    });

    return Object.values(customerData);
  }, [salesData, forecasts]);

  // Component for Items Forecast Table
  const ItemsForecastTable = () => {
    return (
      <div style={{ height: "600px" }}>
        <Stack gap="xl">
          <Group>
            <Title order={3} c="dark">
              Items Forecast
            </Title>

            <Select
              value={selectedCustomerForRequirements}
              onChange={(value) =>
                setSelectedCustomerForRequirements(value || "all")
              }
              data={[
                { value: "all", label: "All Customers" },
                ...uniqueCustomers.map((customer) => ({
                  value: customer,
                  label: customer,
                })),
              ]}
              placeholder="Select Customer"
              style={{ minWidth: 200 }}
              searchable
            />
          </Group>
          <RenderTable
            data={itemTableData}
            isItemTable={true}
            isEditable={selectedCustomerForRequirements !== "all"}
            onCellEdit={handleCellEdit}
          />
        </Stack>
      </div>
    );
  };

  const CustomerRevenueForecastTable = () => {
    return (
      <div style={{ height: "600px" }}>
        <Stack gap="xl">
          <Title order={3} c="dark">
            Customer Revenue Forecast
          </Title>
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
    if (forecasts.length > 0) {
      setItemAnalytics(forecastService.processItemAnalytics(forecasts));
      setCustomerAnalytics(forecastService.processCustomerAnalytics(forecasts));
    }
  }, [forecasts]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load all data in parallel
      const [forecastResults, salesData] = await Promise.all([
        forecastService.getForecastResults(),
        forecastService.getHistoricalSales(),
      ]);

      // Set the data directly since the service now handles pagination
      setForecasts(forecastResults || []);
      setHistoricalSales(salesData || []);

      // Set default filter to first item if available
      if (forecastResults && forecastResults.length > 0) {
        const firstItem = forecastResults[0].item_name;
        setSelectedFilter({ type: "item", value: firstItem });
      }
    } catch (err: any) {
      console.error("Error loading data:", err);
      setError(err.message || "Failed to load data");
      setForecasts([]);
      setHistoricalSales([]);
    } finally {
      setLoading(false);
    }
  };

  // Efficient update function that doesn't show loading overlay
  const refreshForecasts = async () => {
    try {
      const forecastResults = await forecastService.getForecastResults();
      setForecasts(forecastResults || []);
    } catch (err: any) {
      console.error("Error refreshing forecasts:", err);
      // Don't show error for background refresh
    }
  };

  const generateForecasts = async () => {
    try {
      setIsGenerating(true);
      setError(null);

      const result = await forecastService.generateForecasts({
        months_to_forecast: 3,
      });

      if (result.success) {
        notifications.show({
          title: "Success",
          message: `Successfully generated ${result.forecasts_created} forecasts!`,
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
      setError(errorMessage);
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
      const blob = await forecastService.exportForecasts();

      // Validate blob
      if (!blob || blob.size === 0) {
        throw new Error("Export file is empty");
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `forecasts_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();

      // Cleanup
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      notifications.show({
        title: "Success",
        message: "Forecasts exported successfully!",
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
          Top Customers by Revenue (Next 3 Months)
        </Title>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="customer_name"
              angle={0}
              textAnchor="middle"
              height={80}
            />
            <YAxis />
            <Tooltip
              formatter={(value) => [
                formatCurrency(Number(value)),
                "Predicted Revenue",
              ]}
            />
            <Bar dataKey="total_predicted_value" fill="#8b5cf6" />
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

    // Get trend data based on current filter
    const trendData =
      historicalSales.length > 0 && forecasts.length > 0
        ? forecastService.processHistoricalVsForecastData(
            historicalSales,
            forecasts,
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
            {historicalSales.length === 0 || forecasts.length === 0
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
              value="customer-revenue"
              leftSection={<IconUsers size={16} />}
            >
              Customer Revenue Forecasts
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>
      </Box>

      {/* Content Area */}
      <Box style={{ flex: 1, overflowY: "auto", padding: "1.5rem" }}>
        <Container size="xl" px={0}>
          {error && (
            <Alert
              variant="light"
              color="red"
              title="Error"
              icon={<IconAlertCircle size={16} />}
              mb="xl"
              onClose={() => setError(null)}
              withCloseButton
            >
              {error}
            </Alert>
          )}

          {/* Tab Content */}
          {activeTab === "analytics" && renderAnalytics()}
          {activeTab === "item-forecasts" && <ItemsForecastTable />}
          {activeTab === "customer-revenue" && <CustomerRevenueForecastTable />}
        </Container>
      </Box>
    </Box>
  );
}
