import { useState, useMemo } from "react";
import {
  Text,
  TextInput,
  Group,
  ActionIcon,
  Box,
  Tabs,
  Paper,
  Stack,
  NumberInput,
  Select,
  Badge,
} from "@mantine/core";
import {
  IconChevronUp,
  IconChevronDown,
  IconSearch,
} from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import { forecastService } from "../../services";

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
  forecasts: any[]; // Add raw forecast data for editing
  filters: any;
  onForecastUpdate?: () => void;
  showOnlyItems?: boolean;
  showOnlyCustomers?: boolean;
  title?: string;
  customerFilter?: string;
  onCustomerFilterChange?: (customer: string) => void;
  uniqueCustomers?: string[];
}

export default function ForecastDataTable({
  salesData,
  itemForecasts,
  customerForecasts,
  forecasts,
  filters,
  onForecastUpdate,
  showOnlyItems = false,
  showOnlyCustomers = false,
  title,
  customerFilter = "all",
  onCustomerFilterChange,
  uniqueCustomers = [],
}: ForecastDataTableProps) {
  const [activeTab, setActiveTab] = useState<string | null>(
    showOnlyItems ? "items" : showOnlyCustomers ? "customers" : "items"
  );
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
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    columnKey: string;
    value: number;
  } | null>(null);

  const handleCellEdit = async (row: any, field: string, value: number) => {
    try {
      const month = field.replace("forecast_", "");
      const isItemTable = activeTab === "items";

      // Find the corresponding forecast in the original data
      const forecast = forecasts.find((f: any) => {
        if (isItemTable) {
          return (
            f.item_name === row.item &&
            f.forecast_month?.substring(0, 7) === month
          );
        } else {
          return (
            f.customer_name === row.customer_name &&
            f.forecast_month?.substring(0, 7) === month
          );
        }
      });

      if (forecast && forecast.id) {
        // Prepare update data based on table type
        const updateData = isItemTable
          ? { edited_quantity: Number(value) }
          : { edited_value: Number(value) };

        // Call the forecast service to update
        await forecastService.updateForecastResult(forecast.id, updateData);

        notifications.show({
          title: "Forecast Updated",
          message: `${isItemTable ? "Quantity" : "Value"} updated successfully`,
          color: "green",
        });

        // Refresh data
        if (onForecastUpdate) {
          onForecastUpdate();
        }
      } else {
        throw new Error("Forecast not found");
      }
    } catch (error: any) {
      console.error("Error updating forecast:", error);
      notifications.show({
        title: "Update Failed",
        message: error.message || "Failed to update forecast",
        color: "red",
      });
    }
    setEditingCell(null);
  };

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
      // Add customer filter for item table
      if (customerFilter !== "all" && record.customer_name !== customerFilter)
        return false;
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
    customerFilter,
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
    const stickyLeftOffset = isItemTable ? 200 : 200;
    const unitColumnWidth = isItemTable ? 80 : 0;

    return (
      <Stack gap="md" style={{ height: "100%" }}>
        <Group gap="sm">
          <TextInput
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.currentTarget.value)}
            placeholder={`Search ${isItemTable ? "items" : "customers"}...`}
            size="sm"
            style={{ flex: 1, backgroundColor: "#f1f3f5" }}
            leftSection={<IconSearch size={16} color="gray" />}
          />
        </Group>

        {/* Table with horizontal scroll */}
        <div style={{ flex: 1, overflow: "auto", border: "1px solid #e5e7eb" }}>
          <table
            style={{
              borderCollapse: "collapse",
              fontSize: "12px",
              minWidth: `${
                stickyLeftOffset + unitColumnWidth + months.length * 100
              }px`,
            }}
            cellPadding={5}
          >
            <thead
              style={{
                position: "sticky",
                top: 0,
                zIndex: 10,
                backgroundColor: "#f8f9fa",
              }}
            >
              <tr>
                {/* Fixed Name Column */}
                <th
                  style={{
                    border: "1px solid #dee2e6",
                    backgroundColor: "#f8f9fa",
                    position: "sticky",
                    left: 0,
                    zIndex: 20,
                    minWidth: `${stickyLeftOffset}px`,
                    maxWidth: `${stickyLeftOffset}px`,
                  }}
                >
                  <div
                    style={{
                      padding: "8px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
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
                  </div>
                  <div style={{ padding: "0 8px 8px 8px" }}>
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
                    />
                  </div>
                </th>

                {/* Unit Column for Items */}
                {isItemTable && (
                  <th
                    style={{
                      border: "1px solid #dee2e6",
                      backgroundColor: "#f8f9fa",
                      position: "sticky",
                      left: `${stickyLeftOffset}px`,
                      zIndex: 20,
                      minWidth: `${unitColumnWidth}px`,
                      maxWidth: `${unitColumnWidth}px`,
                    }}
                  >
                    <div style={{ padding: "8px", textAlign: "center" }}>
                      <Text fw={600} size="sm">
                        Unit
                      </Text>
                    </div>
                  </th>
                )}

                {/* Month Columns */}
                {months.map((month) => (
                  <th
                    key={month.key}
                    style={{
                      border: "1px solid #dee2e6",
                      backgroundColor: "#f8f9fa",
                      minWidth: "100px",
                      maxWidth: "100px",
                    }}
                  >
                    <Stack gap={2} align="center" style={{ padding: "8px" }}>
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
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row: any, index: number) => (
                <tr
                  key={index}
                  style={{
                    backgroundColor: index % 2 === 0 ? "#ffffff" : "#f8f9fa",
                  }}
                >
                  {/* Fixed Name Column */}
                  <td
                    style={{
                      border: "1px solid #dee2e6",
                      position: "sticky",
                      left: 0,
                      backgroundColor: index % 2 === 0 ? "#ffffff" : "#f8f9fa",
                      zIndex: 5,
                      minWidth: `${stickyLeftOffset}px`,
                      maxWidth: `${stickyLeftOffset}px`,
                    }}
                  >
                    <div
                      style={{
                        padding: "4px",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={isItemTable ? row.item : row.customer_name}
                    >
                      <Text size="sm">
                        {isItemTable ? row.item : row.customer_name}
                      </Text>
                    </div>
                  </td>

                  {/* Unit Column for Items */}
                  {isItemTable && (
                    <td
                      style={{
                        border: "1px solid #dee2e6",
                        position: "sticky",
                        left: `${stickyLeftOffset}px`,
                        backgroundColor:
                          index % 2 === 0 ? "#ffffff" : "#f8f9fa",
                        zIndex: 5,
                        minWidth: `${unitColumnWidth}px`,
                        maxWidth: `${unitColumnWidth}px`,
                      }}
                    >
                      <div style={{ padding: "4px", textAlign: "center" }}>
                        <Text size="sm" c="dimmed">
                          {row.unit}
                        </Text>
                      </div>
                    </td>
                  )}

                  {/* Month Data Columns */}
                  {months.map((month) => {
                    const actualValue = row[month.key] || 0;
                    const forecastValue = row[`forecast_${month.key}`] || 0;
                    const displayValue =
                      month.type === "forecast" ? forecastValue : actualValue;
                    const isForecast = month.type === "forecast";

                    return (
                      <td
                        key={month.key}
                        onClick={() => {
                          if (isForecast) {
                            setEditingCell({
                              rowId: `${index}`,
                              columnKey: month.key,
                              value: displayValue,
                            });
                          }
                        }}
                        style={{
                          border: "1px solid #dee2e6",
                          backgroundColor: isForecast ? "#f0f7ff" : undefined,
                          minWidth: "100px",
                          maxWidth: "100px",
                          cursor: isForecast ? "pointer" : "default",
                        }}
                      >
                        <div style={{ padding: "4px", textAlign: "right" }}>
                          {editingCell &&
                          editingCell.rowId === `${index}` &&
                          editingCell.columnKey === month.key ? (
                            <NumberInput
                              value={editingCell.value}
                              onChange={(value) =>
                                setEditingCell({
                                  ...editingCell,
                                  value: typeof value === "number" ? value : 0,
                                })
                              }
                              onBlur={() =>
                                handleCellEdit(
                                  row,
                                  month.key,
                                  editingCell.value
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  handleCellEdit(
                                    row,
                                    month.key,
                                    editingCell.value
                                  );
                                } else if (e.key === "Escape") {
                                  setEditingCell(null);
                                }
                              }}
                              size="xs"
                              style={{ width: "100%" }}
                              autoFocus
                            />
                          ) : (
                            <Text
                              size="sm"
                              fw={isForecast ? 600 : 400}
                              c={isForecast ? "blue.8" : "dark"}
                            >
                              {displayValue > 0
                                ? isItemTable
                                  ? displayValue.toLocaleString()
                                  : `₹${displayValue.toLocaleString()}`
                                : ""}
                            </Text>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Stack>
    );
  };

  return (
    <Box style={{ flex: 1, overflow: "hidden" }}>
      {showOnlyItems ? (
        renderTable(itemTableData, true)
      ) : showOnlyCustomers ? (
        renderTable(customerTableData, false)
      ) : (
        <></>
      )}
    </Box>
  );
}
