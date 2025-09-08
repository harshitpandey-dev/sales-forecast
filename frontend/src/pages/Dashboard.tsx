import { useState, useEffect } from "react";
import {
  Grid,
  Title,
  Text,
  Card,
  Group,
  Stack,
  ActionIcon,
  Button,
  Container,
  Skeleton,
  SegmentedControl,
  Box,
  SimpleGrid,
  Alert,
} from "@mantine/core";
import {
  IconTrendingUp,
  IconUsers,
  IconCurrencyRupee,
  IconRefresh,
  IconArrowUp,
  IconArrowDown,
  IconPackage,
  IconReceipt,
  IconAlertCircle,
} from "@tabler/icons-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useAuth } from "../store/AuthContext";
import dashboardService, {
  DashboardStats,
  TopItem,
  TopCustomer,
  SalesTrendData,
} from "../services/dashboard.service";
import { ReactNode } from "react";

export default function Dashboard() {
  const [loading, setLoading] = useState(false);
  const [timeframe, setTimeframe] = useState("6months");
  const [dashboardData, setDashboardData] = useState<{
    stats: DashboardStats | null;
    topItems: TopItem[];
    topCustomers: TopCustomer[];
    salesTrend: SalesTrendData[];
  }>({
    stats: null,
    topItems: [],
    topCustomers: [],
    salesTrend: [],
  });
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  // Fetch dashboard data
  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      const months =
        timeframe === "3months" ? 3 : timeframe === "12months" ? 12 : 6;

      const [stats, topItems, topCustomers, salesTrend] = await Promise.all([
        dashboardService.getDashboardStats(months),
        dashboardService.getTopItems(5, months),
        dashboardService.getTopCustomers(5, months),
        dashboardService.getSalesTrend(months),
      ]);

      setDashboardData({
        stats,
        topItems,
        topCustomers,
        salesTrend,
      });
    } catch (err) {
      console.error("Error fetching dashboard data:", err);
      setError("Failed to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Load data on component mount and timeframe change
  useEffect(() => {
    fetchDashboardData();
  }, [timeframe]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const StatCard = ({
    title,
    value,
    icon,
    growth,
    color,
    format,
    isLoading,
  }: any) => (
    <Card
      shadow="sm"
      padding="lg"
      radius="md"
      style={{
        background: "white",
        border: "1px solid #e5e7eb",
        height: "100%",
      }}
    >
      <Group justify="space-between" align="flex-start">
        <Stack gap="xs" style={{ flex: 1 }}>
          <Text size="sm" c="dimmed" fw={500}>
            {title}
          </Text>
          {isLoading ? (
            <Skeleton height={32} width="80%" />
          ) : (
            <Text size="xl" fw={700} c="dark">
              {format ? format(value) : value?.toLocaleString() || "0"}
            </Text>
          )}
          {growth !== undefined && !isLoading && (
            <Group gap={4}>
              {growth > 0 ? (
                <IconArrowUp size={16} style={{ color: "#10b981" }} />
              ) : (
                <IconArrowDown size={16} style={{ color: "#ef4444" }} />
              )}
              <Text size="sm" c={growth > 0 ? "green" : "red"}>
                {Math.abs(growth)}%
              </Text>
            </Group>
          )}
        </Stack>
        <ActionIcon
          variant="light"
          color={color}
          size="xl"
          radius="md"
          style={{
            backgroundColor:
              color === "green"
                ? "#dcfce7"
                : color === "blue"
                ? "#dbeafe"
                : color === "orange"
                ? "#fed7aa"
                : "#f3e8ff",
          }}
        >
          {icon}
        </ActionIcon>
      </Group>
    </Card>
  );

  const TopItemsCard = () => (
    <Box
      style={{
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
        padding: "1rem",
        borderRadius: 8,
      }}
    >
      <Group justify="space-between" mb="md">
        <Title
          order={4}
          c="dark"
          style={{ display: "flex", alignItems: "center", gap: "8px" }}
        >
          <IconPackage size={20} color="#8b5cf6" />
          Top Items
        </Title>
      </Group>
      <Stack gap="md">
        {loading ? (
          Array.from({ length: 5 }).map((_, index) => (
            <Group key={index} justify="space-between">
              <Stack gap={4} style={{ flex: 1 }}>
                <Skeleton height={16} width="70%" />
                <Skeleton height={12} width="40%" />
              </Stack>
              <Skeleton height={16} width="60px" />
            </Group>
          ))
        ) : dashboardData.topItems.length > 0 ? (
          dashboardData.topItems.map((item, index) => (
            <Group key={index} justify="space-between">
              <Stack gap={4} style={{ flex: 1 }}>
                <Text size="sm" fw={500} lineClamp={1}>
                  {item.item_name}
                </Text>
                <Text size="xs" c="dimmed">
                  {item.total_quantity.toLocaleString()} units
                </Text>
              </Stack>
              <Text size="sm" fw={600} c="green">
                {formatCurrency(item.total_revenue)}
              </Text>
            </Group>
          ))
        ) : (
          <Text size="sm" c="dimmed" ta="center">
            No sales data available
          </Text>
        )}
      </Stack>
    </Box>
  );

  const TopCustomersCard = () => (
    <Box
      style={{
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
        padding: "1rem",
        borderRadius: 8,
      }}
    >
      <Group justify="space-between" mb="md">
        <Title
          order={4}
          c="dark"
          style={{ display: "flex", alignItems: "center", gap: "8px" }}
        >
          <IconUsers size={20} color="#f59e0b" />
          Top Customers
        </Title>
      </Group>
      <Stack gap="md">
        {loading ? (
          Array.from({ length: 5 }).map((_, index) => (
            <Group key={index} justify="space-between">
              <Stack gap={4} style={{ flex: 1 }}>
                <Skeleton height={16} width="70%" />
                <Skeleton height={12} width="40%" />
              </Stack>
              <Skeleton height={16} width="60px" />
            </Group>
          ))
        ) : dashboardData.topCustomers.length > 0 ? (
          dashboardData.topCustomers.map((customer, index) => (
            <Group key={index} justify="space-between">
              <Stack gap={4} style={{ flex: 1 }}>
                <Text size="sm" fw={500} lineClamp={1}>
                  {customer.customer_name}
                </Text>
                <Text size="xs" c="dimmed">
                  {customer.order_count} orders
                </Text>
              </Stack>
              <Text size="sm" fw={600} c="green">
                {formatCurrency(customer.total_revenue)}
              </Text>
            </Group>
          ))
        ) : (
          <Text size="sm" c="dimmed" ta="center">
            No customer data available
          </Text>
        )}
      </Stack>
    </Box>
  );

  const DashboardStats = ({
    dashboardData,
    loading,
    formatCurrency,
  }: {
    dashboardData: {
      stats?: {
        total_sales?: number;
        total_customers?: number;
        total_orders?: number;
      } | null;
      salesTrend: { quantity: number }[];
    };
    loading: boolean;
    formatCurrency?: (value: number) => string;
  }) => {
    return (
      <Box
        style={{
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
          padding: "1rem",
          borderRadius: 8,
        }}
      >
        <SimpleGrid cols={{ base: 2, md: 4 }} spacing="md">
          <StatItem
            title="Total Sales"
            value={dashboardData.stats?.total_sales || 0}
            icon={<IconCurrencyRupee size={20} />}
            color="green"
            format={formatCurrency}
            isLoading={loading}
          />
          <StatItem
            title="Items Sold"
            value={dashboardData.salesTrend.reduce(
              (sum, item) => sum + item.quantity,
              0
            )}
            icon={<IconPackage size={20} />}
            color="blue"
            isLoading={loading}
          />
          <StatItem
            title="Customers"
            value={dashboardData.stats?.total_customers || 0}
            icon={<IconUsers size={20} />}
            color="orange"
            isLoading={loading}
          />
          <StatItem
            title="Orders"
            value={dashboardData.stats?.total_orders || 0}
            icon={<IconReceipt size={20} />}
            color="grape"
            isLoading={loading}
          />
        </SimpleGrid>
      </Box>
    );
  };

  const StatItem = ({
    title,
    value,
    icon,
    color,
    format,
    isLoading,
  }: {
    title: string;
    value: number;
    icon: ReactNode;
    color: string;
    format?: (value: number) => string;
    isLoading: boolean;
  }) => {
    return (
      <Group align="center">
        <Box style={{ color }}>{icon}</Box>
        <Box>
          <Text size="sm" c="dimmed">
            {title}
          </Text>
          <Text fw={600} size="lg">
            {isLoading ? "..." : format ? format(value) : value}
          </Text>
        </Box>
      </Group>
    );
  };

  return (
    <Box
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(to bottom right, #f8fafc, #ffffff, #eff6ff)",
        padding: "1rem",
      }}
    >
      <Container size="xl" px="md">
        <Stack gap="xl">
          {/* Header */}
          <Group justify="space-between" align="center">
            <Stack gap="xs">
              <Title order={1} c="dark" fw={700}>
                Sales Dashboard
              </Title>
              <Text c="dimmed">
                Welcome back, {user?.firstName}! Sales performance overview for
                the selected period.
              </Text>
            </Stack>
            <Group>
              <SegmentedControl
                value={timeframe}
                onChange={setTimeframe}
                data={[
                  { label: "3M", value: "3months" },
                  { label: "6M", value: "6months" },
                  { label: "12M", value: "12months" },
                ]}
                bg="white"
                style={{ boxShadow: "0 1px 3px 0 rgb(0 0 0 / 0.1)" }}
              />
              <Button
                leftSection={<IconRefresh size={16} />}
                variant="light"
                loading={loading}
                onClick={fetchDashboardData}
              >
                Refresh
              </Button>
            </Group>
          </Group>

          {/* Error Alert */}
          {error && (
            <Alert
              icon={<IconAlertCircle size={16} />}
              color="red"
              variant="filled"
              onClose={() => setError(null)}
              withCloseButton
            >
              {error}
            </Alert>
          )}

          {/* Stats Overview */}
          <DashboardStats
            dashboardData={dashboardData}
            loading={loading}
            formatCurrency={formatCurrency}
          />

          {/* Main Dashboard Layout */}
          <Grid gutter="xl" style={{ minHeight: "600px" }}>
            {/* Left Column - Charts */}
            <Grid.Col span={{ base: 12, lg: 8 }}>
              <Stack gap="md" h="100%">
                {/* Sales Chart */}
                <Box
                  style={{
                    boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                    padding: "1rem",
                    borderRadius: 8,
                  }}
                >
                  <Group justify="space-between" mb="xl">
                    <Title
                      order={4}
                      c="dark"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <IconTrendingUp size={20} color="#8b5cf6" />
                      Sales Trend
                    </Title>
                  </Group>
                  <Box h={400}>
                    {loading ? (
                      <Stack gap="md" justify="center" h="100%">
                        <Skeleton height={250} />
                      </Stack>
                    ) : dashboardData.salesTrend.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={dashboardData.salesTrend}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                          />
                          <XAxis
                            dataKey="month"
                            stroke="#64748b"
                            fontSize={12}
                          />
                          <YAxis
                            stroke="#64748b"
                            fontSize={12}
                            tickFormatter={(value) =>
                              `₹${(value / 1000).toFixed(0)}k`
                            }
                          />
                          <Tooltip
                            formatter={(value, name) => [
                              name === "sales"
                                ? formatCurrency(Number(value))
                                : value,
                              name === "sales"
                                ? "Sales"
                                : name === "quantity"
                                ? "Quantity"
                                : "Orders",
                            ]}
                          />
                          <Line
                            type="monotone"
                            dataKey="sales"
                            stroke="#8b5cf6"
                            strokeWidth={3}
                            dot={{ fill: "#8b5cf6", strokeWidth: 2, r: 4 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="quantity"
                            stroke="#10b981"
                            strokeWidth={2}
                            dot={{ fill: "#10b981", strokeWidth: 2, r: 3 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <Stack justify="center" align="center" h="100%">
                        <Text size="sm" c="dimmed">
                          No sales data available for the selected period
                        </Text>
                      </Stack>
                    )}
                  </Box>
                </Box>
              </Stack>
            </Grid.Col>

            {/* Right Column - Top Items & Customers */}
            <Grid.Col span={{ base: 12, lg: 4 }}>
              <Stack gap="md" h="100%">
                <TopItemsCard />
                <TopCustomersCard />
              </Stack>
            </Grid.Col>
          </Grid>
        </Stack>
      </Container>
    </Box>
  );
}
