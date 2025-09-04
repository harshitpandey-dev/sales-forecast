import React, { useState, useMemo } from "react";
import {
  Table,
  ScrollArea,
  Text,
  TextInput,
  Group,
  ActionIcon,
  Box,
  Tabs,
  Paper,
  Stack,
  Badge,
} from "@mantine/core";
import {
  IconChevronUp,
  IconChevronDown,
  IconSearch,
} from "@tabler/icons-react";

// Simple date formatter function
const formatDate = (date: Date) => {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const month = months[date.getMonth()];
  const year = date.getFullYear().toString().slice(-2);
  return `${month}-${year}`;
};

interface ForecastDataTableProps {
  salesData: any[];
  itemForecasts: any[];
  customerForecasts: any[];
  filters: any;
  onForecastUpdate?: () => void;
}

export default function ForecastDataTable({
  salesData,
  itemForecasts,
  customerForecasts,
  filters,
  onForecastUpdate,
}: ForecastDataTableProps) {
  const [activeTab, setActiveTab] = useState<string | null>("items");
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc";
  }>({
    key: null,
    direction: "asc",
  });
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>(
    {}
  );
  const [globalFilter, setGlobalFilter] = useState("");

  const handleSort = (columnKey: string) => {
    setSortConfig((prev) => ({
      key: columnKey,
      direction:
        prev.key === columnKey && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const handleColumnFilter = (columnKey: string, value: string) => {
    setColumnFilters((prev) => ({
      ...prev,
      [columnKey]: value,
    }));
  };

  // Generate months for the table (last 6 historical + next 3 forecast)
  const generateMonths = () => {
    const months = [];
    const currentDate = new Date();

    // Add last 6 months (historical)
    for (let i = 5; i >= 0; i--) {
      const date = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() - i,
        1
      );
      months.push({
        key: date.toISOString().substring(0, 7),
        label: formatDate(date),
        type: "actual",
      });
    }

    // Add next 3 months (forecast)
    for (let i = 1; i <= 3; i++) {
      const date = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() + i,
        1
      );
      months.push({
        key: date.toISOString().substring(0, 7),
        label: formatDate(date),
        type: "forecast",
      });
    }

    return months;
  };

  const months = generateMonths();

  const itemTableData = useMemo(() => {
    const itemData: Record<string, any> = {};

    // Apply date range filter to sales data
    const filteredSales = salesData.filter((record) => {
      if (filters.dateRange?.start && record.date < filters.dateRange.start)
        return false;
      if (filters.dateRange?.end && record.date > filters.dateRange.end)
        return false;
      if (
        filters.customer !== "all" &&
        record.customer_name !== filters.customer
      )
        return false;
      if (filters.item !== "all" && record.item !== filters.item) return false;
      return true;
    });

    // Process historical sales data
    filteredSales.forEach((record) => {
      const month = record.date.substring(0, 7);
      if (!itemData[record.item]) {
        itemData[record.item] = {
          item: record.item,
          unit: record.unit || "Pieces",
        };
      }
      if (!itemData[record.item][month]) {
        itemData[record.item][month] = 0;
      }
      itemData[record.item][month] += record.qty;
    });

    // Process forecast data
    itemForecasts.forEach((forecast) => {
      if (!itemData[forecast.item]) {
        itemData[forecast.item] = {
          item: forecast.item,
          unit: "Pieces",
        };
      }
      itemData[forecast.item][`forecast_${forecast.month}`] = Math.round(
        forecast.predicted_qty * (forecast.adjustment_factor || 1)
      );
    });

    let data = Object.values(itemData);

    // Apply global filter
    if (globalFilter) {
      data = data.filter((row: any) =>
        row.item.toLowerCase().includes(globalFilter.toLowerCase())
      );
    }

    // Apply column filters
    if (columnFilters.item) {
      data = data.filter((row: any) =>
        row.item.toLowerCase().includes(columnFilters.item.toLowerCase())
      );
    }

    // Apply sorting
    if (sortConfig.key) {
      data.sort((a: any, b: any) => {
        let aVal = a[sortConfig.key as string];
        let bVal = b[sortConfig.key as string];

        if (typeof aVal === "string") {
          aVal = aVal.toLowerCase();
          bVal = bVal.toLowerCase();
        }

        if (sortConfig.direction === "asc") {
          return aVal > bVal ? 1 : -1;
        }
        return aVal < bVal ? 1 : -1;
      });
    }

    return data.slice(0, 100);
  }, [
    salesData,
    itemForecasts,
    filters,
    globalFilter,
    columnFilters,
    sortConfig,
  ]);

  const customerTableData = useMemo(() => {
    const customerData: Record<string, any> = {};

    // Apply date range filter to sales data
    const filteredSales = salesData.filter((record) => {
      if (filters.dateRange?.start && record.date < filters.dateRange.start)
        return false;
      if (filters.dateRange?.end && record.date > filters.dateRange.end)
        return false;
      if (
        filters.customer !== "all" &&
        record.customer_name !== filters.customer
      )
        return false;
      if (filters.item !== "all" && record.item !== filters.item) return false;
      return true;
    });

    // Process historical sales data
    filteredSales.forEach((record) => {
      const month = record.date.substring(0, 7);
      if (!customerData[record.customer_name]) {
        customerData[record.customer_name] = {
          customer_name: record.customer_name,
        };
      }
      if (!customerData[record.customer_name][month]) {
        customerData[record.customer_name][month] = 0;
      }
      customerData[record.customer_name][month] += record.qty * record.rate;
    });

    // Process forecast data
    customerForecasts.forEach((forecast) => {
      if (!customerData[forecast.customer_name]) {
        customerData[forecast.customer_name] = {
          customer_name: forecast.customer_name,
        };
      }
      customerData[forecast.customer_name][`forecast_${forecast.month}`] =
        Math.round(
          forecast.predicted_value * (forecast.adjustment_factor || 1)
        );
    });

    let data = Object.values(customerData);

    // Apply global filter
    if (globalFilter) {
      data = data.filter((row: any) =>
        row.customer_name.toLowerCase().includes(globalFilter.toLowerCase())
      );
    }

    // Apply column filters
    if (columnFilters.customer_name) {
      data = data.filter((row: any) =>
        row.customer_name
          .toLowerCase()
          .includes(columnFilters.customer_name.toLowerCase())
      );
    }

    // Apply sorting
    if (sortConfig.key) {
      data.sort((a: any, b: any) => {
        let aVal = a[sortConfig.key as string];
        let bVal = b[sortConfig.key as string];

        if (typeof aVal === "string") {
          aVal = aVal.toLowerCase();
          bVal = bVal.toLowerCase();
        }

        if (sortConfig.direction === "asc") {
          return aVal > bVal ? 1 : -1;
        }
        return aVal < bVal ? 1 : -1;
      });
    }

    return data.slice(0, 100);
  }, [
    salesData,
    customerForecasts,
    filters,
    globalFilter,
    columnFilters,
    sortConfig,
  ]);

  const getSortIcon = (columnKey: string) => {
    if (sortConfig.key !== columnKey) {
      return (
        <Group gap={0} style={{ opacity: 0.4 }}>
          <IconChevronUp size={12} />
          <IconChevronDown size={12} style={{ marginTop: -2 }} />
        </Group>
      );
    }

    return sortConfig.direction === "asc" ? (
      <IconChevronUp size={12} color="blue" />
    ) : (
      <IconChevronDown size={12} color="blue" />
    );
  };

  const renderTable = (data: any[], isItemTable: boolean) => {
    return (
      <Stack gap="md" style={{ height: "100%" }}>
        {/* Global Search */}
        <Paper p="sm" withBorder>
          <Group gap="sm">
            <IconSearch size={16} color="gray" />
            <TextInput
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.currentTarget.value)}
              placeholder={`Search ${isItemTable ? "items" : "customers"}...`}
              size="sm"
              style={{ flex: 1 }}
            />
          </Group>
        </Paper>

        {/* Table */}
        <ScrollArea style={{ flex: 1 }}>
          <Table stickyHeader striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                {/* Fixed Columns */}
                <Table.Th
                  style={{
                    minWidth: 200,
                    position: "sticky",
                    left: 0,
                    backgroundColor: "white",
                    zIndex: 10,
                  }}
                >
                  <Group justify="space-between">
                    <Text fw={600} size="sm">
                      {isItemTable ? "ITEM" : "CUSTOMER"}
                    </Text>
                    <ActionIcon
                      variant="subtle"
                      size="sm"
                      onClick={() =>
                        handleSort(isItemTable ? "item" : "customer_name")
                      }
                    >
                      {getSortIcon(isItemTable ? "item" : "customer_name")}
                    </ActionIcon>
                  </Group>
                  <TextInput
                    value={
                      columnFilters[isItemTable ? "item" : "customer_name"] ||
                      ""
                    }
                    onChange={(e) =>
                      handleColumnFilter(
                        isItemTable ? "item" : "customer_name",
                        e.currentTarget.value
                      )
                    }
                    placeholder="Filter..."
                    size="xs"
                    mt="xs"
                  />
                </Table.Th>

                {isItemTable && (
                  <Table.Th style={{ minWidth: 80 }}>
                    <Text fw={600} size="sm" ta="center">
                      Unit
                    </Text>
                  </Table.Th>
                )}

                {/* Month Columns */}
                {months.map((month) => (
                  <Table.Th key={month.key} style={{ minWidth: 100 }}>
                    <Stack gap={2} align="center">
                      <Text fw={600} size="xs">
                        {month.label}
                      </Text>
                      <Badge
                        size="xs"
                        color={month.type === "forecast" ? "blue" : "gray"}
                        variant="light"
                      >
                        {month.type === "forecast" ? "Forecast" : "Actual"}
                      </Badge>
                    </Stack>
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.map((row: any, index: number) => (
                <Table.Tr key={index}>
                  {/* Fixed Name Column */}
                  <Table.Td
                    style={{
                      position: "sticky",
                      left: 0,
                      backgroundColor: "white",
                      zIndex: 5,
                    }}
                  >
                    <Text
                      size="sm"
                      truncate="end"
                      title={isItemTable ? row.item : row.customer_name}
                    >
                      {isItemTable ? row.item : row.customer_name}
                    </Text>
                  </Table.Td>

                  {/* Unit Column for Items */}
                  {isItemTable && (
                    <Table.Td>
                      <Text size="sm" ta="center" c="dimmed">
                        {row.unit}
                      </Text>
                    </Table.Td>
                  )}

                  {/* Month Data Columns */}
                  {months.map((month) => {
                    const actualValue = row[month.key] || 0;
                    const forecastValue = row[`forecast_${month.key}`] || 0;
                    const displayValue =
                      month.type === "forecast" ? forecastValue : actualValue;
                    const isForecast = month.type === "forecast";

                    return (
                      <Table.Td
                        key={month.key}
                        style={{
                          backgroundColor: isForecast ? "#f0f7ff" : undefined,
                        }}
                      >
                        <Text
                          size="sm"
                          ta="right"
                          fw={isForecast ? 600 : 400}
                          c={isForecast ? "blue.8" : "dark"}
                        >
                          {displayValue > 0
                            ? isItemTable
                              ? displayValue.toLocaleString()
                              : `₹${displayValue.toLocaleString()}`
                            : ""}
                        </Text>
                      </Table.Td>
                    );
                  })}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      </Stack>
    );
  };

  return (
    <Paper style={{ height: "100%" }} withBorder>
      <Tabs value={activeTab} onChange={setActiveTab}>
        <Tabs.List
          style={{ borderBottom: "1px solid #e5e7eb", padding: "16px" }}
        >
          <Tabs.Tab value="items">Items Forecast</Tabs.Tab>
          <Tabs.Tab value="customers">Customer Revenue</Tabs.Tab>

          <Group ml="auto" gap="lg">
            <Group gap="sm">
              <Box
                w={16}
                h={16}
                style={{
                  backgroundColor: "#f8f9fa",
                  border: "1px solid #dee2e6",
                }}
              />
              <Text size="xs" c="dimmed">
                Actual
              </Text>
            </Group>
            <Group gap="sm">
              <Box
                w={16}
                h={16}
                style={{
                  backgroundColor: "#f0f7ff",
                  border: "1px solid #dee2e6",
                }}
              />
              <Text size="xs" c="dimmed">
                Forecast
              </Text>
            </Group>
          </Group>
        </Tabs.List>

        <Box p="md" style={{ height: "calc(100% - 60px)" }}>
          <Tabs.Panel value="items">
            {renderTable(itemTableData, true)}
          </Tabs.Panel>

          <Tabs.Panel value="customers">
            {renderTable(customerTableData, false)}
          </Tabs.Panel>
        </Box>
      </Tabs>
    </Paper>
  );
}
