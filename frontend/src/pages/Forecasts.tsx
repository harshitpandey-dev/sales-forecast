import React, { useState } from "react";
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
  ActionIcon,
  Box,
  SimpleGrid,
  LoadingOverlay,
  Tabs,
  Paper,
  ScrollArea,
} from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import {
  IconBolt,
  IconDownload,
  IconTrendingUp,
  IconTrendingDown,
  IconMinus,
  IconRefresh,
  IconChevronLeft,
  IconChevronRight,
  IconPackage,
  IconUsers,
  IconCurrencyRupee,
  IconChartBar,
  IconTable,
} from "@tabler/icons-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
  PieChart,
  Pie,
  Cell,
  Line,
} from "recharts";
import ForecastDataTable from "../components/ForecastDataTable";

// Dummy sales data for forecasting
const dummySalesData = [
  {
    date: "2024-01-15",
    customer_name: "ABC Corp",
    item: "Hex Bolt M8x40",
    qty: 100,
    rate: 5.5,
    inv_no: "INV001",
  },
  {
    date: "2024-01-20",
    customer_name: "XYZ Ltd",
    item: "Hex Nut M10",
    qty: 200,
    rate: 3.25,
    inv_no: "INV002",
  },
  {
    date: "2024-02-10",
    customer_name: "Tech Industries",
    item: "Washer M8",
    qty: 150,
    rate: 2.75,
    inv_no: "INV003",
  },
  {
    date: "2024-02-15",
    customer_name: "ABC Corp",
    item: "Hex Bolt M10x50",
    qty: 80,
    rate: 7.5,
    inv_no: "INV004",
  },
  {
    date: "2024-03-05",
    customer_name: "Steel Works",
    item: "Hex Bolt M8x40",
    qty: 300,
    rate: 5.5,
    inv_no: "INV005",
  },
  {
    date: "2024-03-12",
    customer_name: "XYZ Ltd",
    item: "Hex Nut M8",
    qty: 250,
    rate: 2.5,
    inv_no: "INV006",
  },
  {
    date: "2024-04-02",
    customer_name: "Manufacturing Co",
    item: "Washer M10",
    qty: 180,
    rate: 3.0,
    inv_no: "INV007",
  },
  {
    date: "2024-04-18",
    customer_name: "Tech Industries",
    item: "Hex Bolt M10x50",
    qty: 120,
    rate: 7.5,
    inv_no: "INV008",
  },
  {
    date: "2024-05-08",
    customer_name: "ABC Corp",
    item: "Hex Nut M10",
    qty: 220,
    rate: 3.25,
    inv_no: "INV009",
  },
  {
    date: "2024-05-25",
    customer_name: "Steel Works",
    item: "Hex Bolt M8x40",
    qty: 400,
    rate: 5.5,
    inv_no: "INV010",
  },
];

// Dummy forecast data
const dummyItemForecasts = [
  {
    item: "Hex Bolt M8x40",
    month: "2024-07",
    predicted_qty: 350,
    confidence: 0.85,
    trend: "increasing",
  },
  {
    item: "Hex Nut M10",
    month: "2024-07",
    predicted_qty: 280,
    confidence: 0.78,
    trend: "stable",
  },
  {
    item: "Washer M8",
    month: "2024-07",
    predicted_qty: 200,
    confidence: 0.72,
    trend: "decreasing",
  },
  {
    item: "Hex Bolt M10x50",
    month: "2024-07",
    predicted_qty: 160,
    confidence: 0.68,
    trend: "stable",
  },
  {
    item: "Hex Bolt M8x40",
    month: "2024-08",
    predicted_qty: 380,
    confidence: 0.82,
    trend: "increasing",
  },
  {
    item: "Hex Nut M10",
    month: "2024-08",
    predicted_qty: 290,
    confidence: 0.75,
    trend: "stable",
  },
  {
    item: "Washer M8",
    month: "2024-08",
    predicted_qty: 180,
    confidence: 0.7,
    trend: "decreasing",
  },
  {
    item: "Hex Bolt M10x50",
    month: "2024-08",
    predicted_qty: 170,
    confidence: 0.65,
    trend: "stable",
  },
];

const dummyCustomerForecasts = [
  {
    customer_name: "ABC Corp",
    month: "2024-07",
    predicted_value: 45000,
    confidence: 0.88,
    trend: "increasing",
  },
  {
    customer_name: "XYZ Ltd",
    month: "2024-07",
    predicted_value: 38000,
    confidence: 0.82,
    trend: "stable",
  },
  {
    customer_name: "Tech Industries",
    month: "2024-07",
    predicted_value: 32000,
    confidence: 0.75,
    trend: "decreasing",
  },
  {
    customer_name: "Steel Works",
    month: "2024-07",
    predicted_value: 55000,
    confidence: 0.9,
    trend: "increasing",
  },
  {
    customer_name: "ABC Corp",
    month: "2024-08",
    predicted_value: 48000,
    confidence: 0.85,
    trend: "increasing",
  },
  {
    customer_name: "XYZ Ltd",
    month: "2024-08",
    predicted_value: 40000,
    confidence: 0.8,
    trend: "stable",
  },
  {
    customer_name: "Tech Industries",
    month: "2024-08",
    predicted_value: 28000,
    confidence: 0.72,
    trend: "decreasing",
  },
  {
    customer_name: "Steel Works",
    month: "2024-08",
    predicted_value: 58000,
    confidence: 0.88,
    trend: "increasing",
  },
];

interface Filters {
  customer: string;
  item: string;
  dateRange: {
    start: Date | null;
    end: Date | null;
  };
}

export default function ForecastsPage() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isFilterCollapsed, setIsFilterCollapsed] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    customer: "all",
    item: "all",
    dateRange: { start: null, end: null },
  });

  const uniqueCustomers = Array.from(
    new Set(dummySalesData.map((record) => record.customer_name))
  ).sort();
  const uniqueItems = Array.from(
    new Set(dummySalesData.map((record) => record.item))
  ).sort();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Prepare analytics data
  const itemDistributionData = uniqueItems.map((item) => {
    const itemSales = dummySalesData.filter((record) => record.item === item);
    const totalQty = itemSales.reduce((sum, record) => sum + record.qty, 0);
    const totalRevenue = itemSales.reduce(
      (sum, record) => sum + record.qty * record.rate,
      0
    );

    return {
      item,
      quantity: totalQty,
      revenue: totalRevenue,
      percentage: (
        (totalQty /
          dummySalesData.reduce((sum, record) => sum + record.qty, 0)) *
        100
      ).toFixed(1),
    };
  });

  const customerRevenueData = uniqueCustomers.map((customer) => {
    const customerSales = dummySalesData.filter(
      (record) => record.customer_name === customer
    );
    const totalRevenue = customerSales.reduce(
      (sum, record) => sum + record.qty * record.rate,
      0
    );
    const totalQty = customerSales.reduce((sum, record) => sum + record.qty, 0);

    return {
      customer: customer,
      revenue: totalRevenue,
      quantity: totalQty,
      orders: customerSales.length,
    };
  });

  // Colors for charts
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

  // Render Analytics Function
  const renderAnalytics = () => (
    <Stack gap="xl">
      <Title order={3} c="dark">
        Analytics Overview
      </Title>

      <Grid>
        {/* Item Distribution Pie Chart */}
        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Card shadow="sm" padding="lg" radius="md">
            <Title order={4} mb="md">
              Item Distribution
            </Title>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={itemDistributionData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ item, percentage }) => `${item}: ${percentage}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="quantity"
                >
                  {itemDistributionData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [`${value} pieces`, "Quantity"]}
                />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </Grid.Col>

        {/* Customer Revenue Bar Chart */}
        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Card shadow="sm" padding="lg" radius="md">
            <Title order={4} mb="md">
              Customer Revenue
            </Title>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={customerRevenueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="customer"
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis />
                <Tooltip
                  formatter={(value) => [
                    `₹${value.toLocaleString()}`,
                    "Revenue",
                  ]}
                />
                <Bar dataKey="revenue" fill="#8b5cf6" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Grid.Col>

        {/* Total Revenue per Customer Line Chart */}
        <Grid.Col span={12}>
          <Card shadow="sm" padding="lg" radius="md">
            <Title order={4} mb="md">
              Customer Performance Analysis
            </Title>
            <ResponsiveContainer width="100%" height={400}>
              <ComposedChart data={customerRevenueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="customer"
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip
                  formatter={(value, name) => [
                    name === "revenue" ? `₹${value.toLocaleString()}` : value,
                    name === "revenue"
                      ? "Revenue"
                      : name === "quantity"
                      ? "Quantity"
                      : "Orders",
                  ]}
                />
                <Bar
                  yAxisId="left"
                  dataKey="revenue"
                  fill="#8b5cf6"
                  name="revenue"
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="quantity"
                  stroke="#10b981"
                  strokeWidth={3}
                  name="quantity"
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="orders"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  name="orders"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </Card>
        </Grid.Col>

        {/* Analytics Summary Cards */}
        <Grid.Col span={12}>
          <SimpleGrid cols={{ base: 2, md: 4 }}>
            <Card shadow="sm" padding="md" radius="md">
              <Stack align="center" gap="xs">
                <IconPackage size={32} color="#8b5cf6" />
                <Text size="lg" fw={700}>
                  {itemDistributionData.length}
                </Text>
                <Text size="sm" c="dimmed">
                  Total Items
                </Text>
              </Stack>
            </Card>

            <Card shadow="sm" padding="md" radius="md">
              <Stack align="center" gap="xs">
                <IconUsers size={32} color="#10b981" />
                <Text size="lg" fw={700}>
                  {customerRevenueData.length}
                </Text>
                <Text size="sm" c="dimmed">
                  Active Customers
                </Text>
              </Stack>
            </Card>

            <Card shadow="sm" padding="md" radius="md">
              <Stack align="center" gap="xs">
                <IconCurrencyRupee size={32} color="#f59e0b" />
                <Text size="lg" fw={700}>
                  {formatCurrency(
                    customerRevenueData.reduce((sum, c) => sum + c.revenue, 0)
                  )}
                </Text>
                <Text size="sm" c="dimmed">
                  Total Revenue
                </Text>
              </Stack>
            </Card>

            <Card shadow="sm" padding="md" radius="md">
              <Stack align="center" gap="xs">
                <IconChartBar size={32} color="#ef4444" />
                <Text size="lg" fw={700}>
                  {customerRevenueData.reduce((sum, c) => sum + c.orders, 0)}
                </Text>
                <Text size="sm" c="dimmed">
                  Total Orders
                </Text>
              </Stack>
            </Card>
          </SimpleGrid>
        </Grid.Col>
      </Grid>
    </Stack>
  );

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "increasing":
        return <IconTrendingUp size={16} style={{ color: "#10b981" }} />;
      case "decreasing":
        return <IconTrendingDown size={16} style={{ color: "#ef4444" }} />;
      default:
        return <IconMinus size={16} style={{ color: "#6b7280" }} />;
    }
  };

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case "increasing":
        return "green";
      case "decreasing":
        return "red";
      default:
        return "gray";
    }
  };

  const generateForecasts = () => {
    setIsGenerating(true);
    // Simulate forecast generation
    setTimeout(() => {
      setIsGenerating(false);
    }, 3000);
  };

  const resetFilters = () => {
    setFilters({
      customer: "all",
      item: "all",
      dateRange: { start: null, end: null },
    });
  };

  const MetricsCard = ({ title, value, icon, growth, trend, format }: any) => (
    <Card shadow="sm" padding="lg" radius="md">
      <Group justify="space-between" align="flex-start">
        <Stack gap="xs" style={{ flex: 1 }}>
          <Text size="sm" c="dimmed" fw={500}>
            {title}
          </Text>
          <Text size="xl" fw={700} c="dark">
            {format ? format(value) : value?.toLocaleString() || "0"}
          </Text>
          {growth !== undefined && (
            <Group gap={4}>
              {getTrendIcon(trend)}
              <Text size="sm" c={getTrendColor(trend)}>
                {Math.abs(growth).toFixed(1)}%
              </Text>
            </Group>
          )}
        </Stack>
        <ActionIcon
          variant="light"
          size="xl"
          radius="md"
          style={{ backgroundColor: "#f3f4f6" }}
        >
          {icon}
        </ActionIcon>
      </Group>
    </Card>
  );

  return (
    <Box
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(to bottom right, #f8fafc, #ffffff, #eff6ff)",
        display: "flex",
      }}
    >
      {/* Left Sidebar - Filters */}
      <Box
        style={{
          width: isFilterCollapsed ? "64px" : "280px",
          backgroundColor: "white",
          borderRight: "1px solid #e5e7eb",
          transition: "width 0.3s ease",
          flexShrink: 0,
        }}
      >
        <Group
          justify="space-between"
          p="md"
          style={{ borderBottom: "1px solid #e5e7eb" }}
        >
          {!isFilterCollapsed && (
            <Text size="sm" fw={600} tt="uppercase" c="dimmed">
              Forecast Filters
            </Text>
          )}
          <ActionIcon
            variant="subtle"
            onClick={() => setIsFilterCollapsed(!isFilterCollapsed)}
          >
            {isFilterCollapsed ? (
              <IconChevronRight size={18} />
            ) : (
              <IconChevronLeft size={18} />
            )}
          </ActionIcon>
        </Group>

        {!isFilterCollapsed && (
          <ScrollArea style={{ height: "calc(100vh - 80px)" }}>
            <Stack p="md" gap="md">
              <Stack gap="xs">
                <Text size="xs" fw={500} c="dimmed">
                  Customer Name
                </Text>
                <Select
                  value={filters.customer}
                  onChange={(value) =>
                    setFilters((prev) => ({
                      ...prev,
                      customer: value || "all",
                    }))
                  }
                  data={[
                    { value: "all", label: "All Customers" },
                    ...uniqueCustomers.map((customer) => ({
                      value: customer,
                      label: customer,
                    })),
                  ]}
                  placeholder="Select customer"
                  size="sm"
                />
              </Stack>

              <Stack gap="xs">
                <Text size="xs" fw={500} c="dimmed">
                  Item Name
                </Text>
                <Select
                  value={filters.item}
                  onChange={(value) =>
                    setFilters((prev) => ({ ...prev, item: value || "all" }))
                  }
                  data={[
                    { value: "all", label: "All Items" },
                    ...uniqueItems.map((item) => ({
                      value: item,
                      label: item,
                    })),
                  ]}
                  placeholder="Select item"
                  size="sm"
                />
              </Stack>

              <Stack gap="xs">
                <Text size="xs" fw={500} c="dimmed">
                  Date Range
                </Text>
                <DatePickerInput
                  placeholder="Start date"
                  value={filters.dateRange.start}
                  onChange={(value) =>
                    setFilters((prev) => ({
                      ...prev,
                      dateRange: { ...prev.dateRange, start: value },
                    }))
                  }
                  size="sm"
                />
                <DatePickerInput
                  placeholder="End date"
                  value={filters.dateRange.end}
                  onChange={(value) =>
                    setFilters((prev) => ({
                      ...prev,
                      dateRange: { ...prev.dateRange, end: value },
                    }))
                  }
                  size="sm"
                />
              </Stack>

              <Button
                variant="outline"
                onClick={resetFilters}
                size="sm"
                leftSection={<IconRefresh size={16} />}
                fullWidth
              >
                Reset Filters
              </Button>
            </Stack>
          </ScrollArea>
        )}
      </Box>

      {/* Main Content */}
      <Box style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        {/* Header */}
        <Box
          style={{
            backgroundColor: "white",
            borderBottom: "1px solid #e5e7eb",
            padding: "1rem 1.5rem",
          }}
        >
          <Group justify="space-between" align="flex-start">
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
              >
                Export
              </Button>
            </Group>
          </Group>
        </Box>

        {/* Content Area */}
        <Box style={{ flex: 1, overflowY: "auto", padding: "1.5rem" }}>
          <Container size="xl" px={0}>
            <LoadingOverlay
              visible={isGenerating}
              overlayProps={{ radius: "sm", blur: 2 }}
            />

            <Stack gap="xl">
              {/* Key Metrics */}
              <SimpleGrid cols={{ base: 2, md: 4 }} spacing="md">
                <MetricsCard
                  title="Forecasted Quantity"
                  value={3500}
                  icon={<IconPackage size={24} />}
                  growth={12.5}
                  trend="increasing"
                />
                <MetricsCard
                  title="Forecasted Revenue"
                  value={450000}
                  icon={<IconCurrencyRupee size={24} />}
                  growth={8.3}
                  trend="increasing"
                  format={formatCurrency}
                />
                <MetricsCard
                  title="Active Items"
                  value={uniqueItems.length}
                  icon={<IconChartBar size={24} />}
                />
                <MetricsCard
                  title="Active Customers"
                  value={uniqueCustomers.length}
                  icon={<IconUsers size={24} />}
                />
              </SimpleGrid>

              {/* Analytics and Forecast Tabs */}
              <Box mt="xl">
                <Paper shadow="sm" radius="md" withBorder>
                  <Tabs defaultValue="analytics" variant="outline">
                    <Tabs.List style={{ padding: "16px 16px 0 16px" }}>
                      <Tabs.Tab
                        value="analytics"
                        leftSection={<IconChartBar size={16} />}
                      >
                        Analytics
                      </Tabs.Tab>
                      <Tabs.Tab
                        value="forecasts"
                        leftSection={<IconTable size={16} />}
                      >
                        Forecast Data
                      </Tabs.Tab>
                    </Tabs.List>

                    <Tabs.Panel value="analytics" p="md">
                      {renderAnalytics()}
                    </Tabs.Panel>

                    <Tabs.Panel value="forecasts" p={0}>
                      <Box style={{ height: "700px" }}>
                        <ForecastDataTable
                          salesData={dummySalesData}
                          itemForecasts={dummyItemForecasts}
                          customerForecasts={dummyCustomerForecasts}
                          filters={filters}
                          onForecastUpdate={() => {
                            // Refresh forecasts if needed
                            console.log("Forecast updated");
                          }}
                        />
                      </Box>
                    </Tabs.Panel>
                  </Tabs>
                </Paper>
              </Box>
            </Stack>
          </Container>
        </Box>
      </Box>
    </Box>
  );
}
