import { useState } from "react";
import {
  Text,
  TextInput,
  Group,
  ActionIcon,
  Box,
  Stack,
  NumberInput,
  Badge,
  Table,
  ScrollArea,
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
  const month = months[date.getMonth() - 1];
  const year = date.getFullYear().toString().slice(-2);
  return `${month}-${year}`;
};

interface RenderTableProps {
  data: any[];
  isItemTable: boolean;
  isEditable?: boolean;
  onCellEdit?: (row: any, field: string, value: number) => void;
  refDate?: string;
}

export function RenderTable({
  data,
  isItemTable,
  isEditable = true,
  onCellEdit,
  refDate,
}: RenderTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc";
  }>({
    key: null,
    direction: "asc",
  });
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    columnKey: string;
    value: number;
  } | null>(null);

  const handleSort = (field: string) => {
    if (sortConfig.key === field) {
      setSortConfig({
        key: field,
        direction: sortConfig.direction === "asc" ? "desc" : "asc",
      });
    } else {
      setSortConfig({
        key: field,
        direction: "asc",
      });
    }
  };

  const filteredData = data.filter((row) => {
    if (!searchQuery) return true;
    if (isItemTable) {
      return (
        row.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        row.customer?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    } else {
      return row.customer?.toLowerCase().includes(searchQuery.toLowerCase());
    }
  });

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig.key) return 0;

    let aValue = a[sortConfig.key];
    let bValue = b[sortConfig.key];

    if (typeof aValue === "string") {
      aValue = aValue.toLowerCase();
    }
    if (typeof bValue === "string") {
      bValue = bValue.toLowerCase();
    }

    if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
    if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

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

  const generateMonths = () => {
    const months = [];
    const currentDate = new Date(refDate ? refDate : new Date());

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

  if (data.length === 0) {
    return (
      <Box p="md">
        <Text size="sm" c="dimmed">
          No data available
        </Text>
      </Box>
    );
  }

  const stickyLeftOffset = 200;
  const unitColumnWidth = 80;
  const months = generateMonths();

  return (
    <Stack gap="md" style={{ height: "100%" }}>
      <Group gap="sm">
        <TextInput
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.currentTarget.value)}
          placeholder={`Search ${isItemTable ? "items" : "customers"}...`}
          size="sm"
          style={{ flex: 1, backgroundColor: "#f1f3f5" }}
          leftSection={<IconSearch size={16} color="gray" />}
        />
      </Group>

      {/* Table with horizontal scroll */}
      <ScrollArea style={{ flex: 1, border: "1px solid #e5e7eb" }}>
        <Table
          style={{
            fontSize: "12px",
            minWidth: `${
              stickyLeftOffset + unitColumnWidth + months.length * 100
            }px`,
          }}
          stickyHeader
          stickyHeaderOffset={0}
        >
          <Table.Thead
            style={{
              backgroundColor: "#f8f9fa",
            }}
          >
            <Table.Tr>
              {/* Fixed Name Column */}
              <Table.Th
                style={{
                  border: "1px solid #dee2e6",
                  backgroundColor: "#f8f9fa",
                  position: "sticky",
                  left: 0,
                  zIndex: 20,
                  minWidth: `${stickyLeftOffset}px`,
                  maxWidth: `${stickyLeftOffset}px`,
                  padding: 0,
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
                      handleSort(isItemTable ? "name" : "customer")
                    }
                  >
                    {getSortIcon(isItemTable ? "name" : "customer")}
                  </ActionIcon>
                </div>
              </Table.Th>

              <Table.Th
                style={{
                  border: "1px solid #dee2e6",
                  backgroundColor: "#f8f9fa",
                  position: "sticky",
                  left: `${stickyLeftOffset}px`,
                  zIndex: 20,
                  minWidth: `${unitColumnWidth}px`,
                  maxWidth: `${unitColumnWidth}px`,
                  padding: 0,
                }}
              >
                <div style={{ padding: "8px", textAlign: "center" }}>
                  <Text fw={600} size="sm">
                    Unit
                  </Text>
                </div>
              </Table.Th>

              {/* Month Columns */}
              {months.map((month) => (
                <Table.Th
                  key={month.key}
                  style={{
                    border: "1px solid #dee2e6",
                    backgroundColor: "#f8f9fa",
                    minWidth: "100px",
                    maxWidth: "100px",
                    padding: 0,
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
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sortedData.map((row: any, index: number) => (
              <Table.Tr
                key={index}
                style={{
                  backgroundColor: index % 2 === 0 ? "#ffffff" : "#f8f9fa",
                }}
              >
                {/* Fixed Name Column */}
                <Table.Td
                  style={{
                    border: "1px solid #dee2e6",
                    position: "sticky",
                    left: 0,
                    backgroundColor: index % 2 === 0 ? "#ffffff" : "#f8f9fa",
                    zIndex: 5,
                    minWidth: `${stickyLeftOffset}px`,
                    maxWidth: `${stickyLeftOffset}px`,
                    padding: 0,
                  }}
                >
                  <div
                    style={{
                      padding: "4px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={isItemTable ? row.name : row.customer}
                  >
                    <Text size="sm">
                      {isItemTable ? row.name : row.customer}
                    </Text>
                  </div>
                </Table.Td>

                <Table.Td
                  style={{
                    border: "1px solid #dee2e6",
                    position: "sticky",
                    left: `${stickyLeftOffset}px`,
                    backgroundColor: index % 2 === 0 ? "#ffffff" : "#f8f9fa",
                    zIndex: 5,
                    minWidth: `${unitColumnWidth}px`,
                    maxWidth: `${unitColumnWidth}px`,
                    padding: 0,
                  }}
                >
                  <div style={{ padding: "4px", textAlign: "center" }}>
                    <Text size="sm" c="dimmed">
                      {row.unit}
                    </Text>
                  </div>
                </Table.Td>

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
                      onClick={() => {
                        if (isForecast && isEditable) {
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
                        cursor:
                          isForecast && isEditable ? "pointer" : "default",
                        position: "relative",
                        padding: 4,
                      }}
                    >
                      <div style={{ padding: "4px", textAlign: "right" }}>
                        {editingCell &&
                        editingCell.rowId === `${index}` &&
                        editingCell.columnKey === month.key ? (
                          <NumberInput
                            value={editingCell.value}
                            step={1}
                            decimalScale={0}
                            min={0}
                            hideControls
                            onChange={(value) =>
                              setEditingCell({
                                ...editingCell,
                                value:
                                  typeof value === "number"
                                    ? Math.round(value)
                                    : 0,
                              })
                            }
                            onBlur={() => {
                              if (onCellEdit) {
                                onCellEdit(
                                  row,
                                  `forecast_${month.key}`,
                                  Math.round(editingCell.value)
                                );
                              }
                              setEditingCell(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                if (onCellEdit) {
                                  onCellEdit(
                                    row,
                                    `forecast_${month.key}`,
                                    Math.round(editingCell.value)
                                  );
                                }
                                setEditingCell(null);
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
                              ? displayValue.toLocaleString()
                              : ""}
                          </Text>
                        )}
                      </div>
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
}
