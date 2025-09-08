import { useState, useEffect } from "react";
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
import ForecastDataTable from "../components/forecast/ForecastDataTable";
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

  // Default filters for the table components
  const defaultFilters = {
    customer: "all",
    item: "all",
    dateRange: { start: null as string | null, end: null as string | null },
  };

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

  const itemForecasts = forecasts
    .filter((f) => f?.item_name && f?.forecast_month)
    .map((forecast) => ({
      item: forecast.item_name,
      month: forecast.forecast_month?.substring(0, 7) || "",
      predicted_qty: forecast.final_quantity || 0,
      adjustment_factor: 1.0,
      forecast_type: "item" as const,
      confidence: 0.8,
      trend: "stable" as const,
    }));

  const customerForecasts = forecasts
    .filter((f) => f?.customer_name && f?.forecast_month)
    .map((forecast) => ({
      customer_name: forecast.customer_name,
      month: forecast.forecast_month?.substring(0, 7) || "",
      predicted_value: forecast.final_value || 0,
      adjustment_factor: 1.0,
      forecast_type: "customer" as const,
      confidence: 0.8,
      trend: "stable" as const,
    }));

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
          <ForecastDataTable
            salesData={salesData}
            itemForecasts={itemForecasts}
            customerForecasts={[]}
            forecasts={forecasts}
            filters={defaultFilters}
            onForecastUpdate={loadData}
            showOnlyItems={true}
            customerFilter={selectedCustomerForRequirements}
            onCustomerFilterChange={setSelectedCustomerForRequirements}
            uniqueCustomers={uniqueCustomers}
          />
        </Stack>
      </div>
    );
  };

  // Component for Customer Revenue Forecast Table
  const CustomerRevenueForecastTable = () => {
    return (
      <div style={{ height: "600px" }}>
        <Stack gap="xl">
          <Title order={3} c="dark">
            Customer Revenue Forecast
          </Title>
          <ForecastDataTable
            salesData={salesData}
            itemForecasts={[]}
            customerForecasts={customerForecasts}
            forecasts={forecasts}
            filters={defaultFilters}
            onForecastUpdate={loadData}
            showOnlyCustomers={true}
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
