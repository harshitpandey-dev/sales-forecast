import React, { useState, useEffect } from "react";
import {
  Grid,
  Paper,
  Title,
  Text,
  Card,
  Group,
  Stack,
  Badge,
  ActionIcon,
  Button,
  Container,
  Skeleton,
  SegmentedControl,
  Box,
  SimpleGrid,
} from "@mantine/core";
import {
  IconTrendingUp,
  IconUsers,
  IconShoppingCart,
  IconCurrencyRupee,
  IconRefresh,
  IconArrowUp,
  IconArrowDown,
  IconPackage,
  IconReceipt,
} from "@tabler/icons-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useAuth } from "../store/AuthContext";

// Dummy data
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

const chartData = [
  { month: "Jan 2024", sales: 850000, quantity: 320, orders: 12 },
  { month: "Feb 2024", sales: 950000, quantity: 380, orders: 15 },
  { month: "Mar 2024", sales: 1200000, quantity: 450, orders: 18 },
  { month: "Apr 2024", sales: 1100000, quantity: 420, orders: 16 },
  { month: "May 2024", sales: 1350000, quantity: 520, orders: 22 },
  { month: "Jun 2024", sales: 1500000, quantity: 580, orders: 25 },
];

interface DashboardStats {
  totalSales: number;
  totalItems: number;
  totalCustomers: number;
  totalOrders: number;
  revenueGrowth: number;
  salesGrowth: number;
}

export default function Dashboard() {
  const [loading, setLoading] = useState(false);
  const [timeframe, setTimeframe] = useState("6months");
  const { user } = useAuth();

  // Calculate stats from dummy data
  const calculateStats = (): DashboardStats => {
    const totalSales = dummySalesData.reduce(
      (sum, record) => sum + record.qty * record.rate,
      0
    );
    const totalItems = new Set(dummySalesData.map((record) => record.item))
      .size;
    const totalCustomers = new Set(
      dummySalesData.map((record) => record.customer_name)
    ).size;
    const totalOrders = new Set(dummySalesData.map((record) => record.inv_no))
      .size;

    return {
      totalSales,
      totalItems,
      totalCustomers,
      totalOrders,
      revenueGrowth: 12.5,
      salesGrowth: 8.3,
    };
  };

  const stats = calculateStats();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const StatCard = ({ title, value, icon, growth, color, format }: any) => (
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
          <Text size="xl" fw={700} c="dark">
            {format ? format(value) : value?.toLocaleString() || "0"}
          </Text>
          {growth !== undefined && (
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

  const TopItemsCard = () => {
    const topItems = dummySalesData.reduce((acc: any, record) => {
      if (!acc[record.item]) {
        acc[record.item] = { name: record.item, total: 0, qty: 0 };
      }
      acc[record.item].total += record.qty * record.rate;
      acc[record.item].qty += record.qty;
      return acc;
    }, {});

    const sortedItems = Object.values(topItems)
      .sort((a: any, b: any) => b.total - a.total)
      .slice(0, 5);

    return (
      <Card shadow="sm" padding="lg" radius="md" h="100%">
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
          {sortedItems.map((item: any, index) => (
            <Group key={index} justify="space-between">
              <Stack gap={4} style={{ flex: 1 }}>
                <Text size="sm" fw={500} lineClamp={1}>
                  {item.name}
                </Text>
                <Text size="xs" c="dimmed">
                  {item.qty} units
                </Text>
              </Stack>
              <Text size="sm" fw={600} c="green">
                {formatCurrency(item.total)}
              </Text>
            </Group>
          ))}
        </Stack>
      </Card>
    );
  };

  const TopCustomersCard = () => {
    const topCustomers = dummySalesData.reduce((acc: any, record) => {
      if (!acc[record.customer_name]) {
        acc[record.customer_name] = {
          name: record.customer_name,
          total: 0,
          orders: new Set(),
        };
      }
      acc[record.customer_name].total += record.qty * record.rate;
      acc[record.customer_name].orders.add(record.inv_no);
      return acc;
    }, {});

    const sortedCustomers = Object.values(topCustomers)
      .map((customer: any) => ({ ...customer, orders: customer.orders.size }))
      .sort((a: any, b: any) => b.total - a.total)
      .slice(0, 5);

    return (
      <Card shadow="sm" padding="lg" radius="md" h="100%">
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
          {sortedCustomers.map((customer: any, index) => (
            <Group key={index} justify="space-between">
              <Stack gap={4} style={{ flex: 1 }}>
                <Text size="sm" fw={500} lineClamp={1}>
                  {customer.name}
                </Text>
                <Text size="xs" c="dimmed">
                  {customer.orders} orders
                </Text>
              </Stack>
              <Text size="sm" fw={600} c="green">
                {formatCurrency(customer.total)}
              </Text>
            </Group>
          ))}
        </Stack>
      </Card>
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
          <Group justify="space-between" align="flex-start">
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
              >
                Refresh
              </Button>
            </Group>
          </Group>

          {/* Stats Overview */}
          <SimpleGrid cols={{ base: 2, md: 4 }} spacing="md">
            <StatCard
              title="Total Sales"
              value={stats.totalSales}
              icon={<IconCurrencyRupee size={24} />}
              growth={stats.revenueGrowth}
              color="green"
              format={formatCurrency}
            />
            <StatCard
              title="Items Sold"
              value={chartData.reduce((sum, item) => sum + item.quantity, 0)}
              icon={<IconPackage size={24} />}
              growth={stats.salesGrowth}
              color="blue"
            />
            <StatCard
              title="Customers"
              value={stats.totalCustomers}
              icon={<IconUsers size={24} />}
              color="orange"
            />
            <StatCard
              title="Orders"
              value={stats.totalOrders}
              icon={<IconReceipt size={24} />}
              color="grape"
            />
          </SimpleGrid>

          {/* Main Dashboard Layout */}
          <Grid gutter="xl" style={{ minHeight: "600px" }}>
            {/* Left Column - Charts */}
            <Grid.Col span={{ base: 12, lg: 8 }}>
              <Stack gap="md" h="100%">
                {/* Sales Chart */}
                <Card shadow="sm" padding="lg" radius="md" style={{ flex: 1 }}>
                  <Group justify="space-between" mb="md">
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
                  <Box h={300}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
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
                  </Box>
                </Card>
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

          {/* Recent Activity - Full Width */}
          <Card shadow="sm" padding="lg" radius="md">
            <Group justify="space-between" mb="md">
              <Title order={4} c="dark">
                Recent Activity
              </Title>
              <Button variant="subtle" size="sm">
                View All
              </Button>
            </Group>
            <Stack gap="xs">
              {dummySalesData.slice(0, 5).map((record, index) => (
                <Group
                  key={index}
                  justify="space-between"
                  p="sm"
                  style={{
                    borderRadius: "8px",
                    backgroundColor:
                      index % 2 === 0 ? "#f8fafc" : "transparent",
                  }}
                >
                  <Group>
                    <Text size="sm" fw={500}>
                      {record.inv_no}
                    </Text>
                    <Text size="sm" c="dimmed">
                      •
                    </Text>
                    <Text size="sm">{record.customer_name}</Text>
                    <Text size="sm" c="dimmed">
                      •
                    </Text>
                    <Text size="sm">{record.item}</Text>
                  </Group>
                  <Group gap="md">
                    <Text size="sm" c="dimmed">
                      {new Date(record.date).toLocaleDateString()}
                    </Text>
                    <Badge color="green" variant="light">
                      {formatCurrency(record.qty * record.rate)}
                    </Badge>
                  </Group>
                </Group>
              ))}
            </Stack>
          </Card>
        </Stack>
      </Container>
    </Box>
  );
}
