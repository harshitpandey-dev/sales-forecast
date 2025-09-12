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
  Modal,
} from "@mantine/core";
import {
  IconChevronUp,
  IconChevronDown,
  IconSearch,
  IconArrowsMaximize,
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

  const [modalOpened, setModalOpened] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<{
    name: string;
    items: Array<{
      name: string;
      quantity: number;
      unit: string;
      monthlyBreakdown?: Record<string, number>;
    }>;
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
  const itemsColumnWidth = isItemTable ? 0 : 200; // Only for customer tables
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
              stickyLeftOffset +
              unitColumnWidth +
              itemsColumnWidth +
              months.length * 100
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

              {/* Items Column - Only for customer tables */}
              {!isItemTable && (
                <Table.Th
                  style={{
                    border: "1px solid #dee2e6",
                    backgroundColor: "#f8f9fa",
                    position: "sticky",
                    left: `${stickyLeftOffset + unitColumnWidth}px`,
                    zIndex: 20,
                    minWidth: `${itemsColumnWidth}px`,
                    maxWidth: `${itemsColumnWidth}px`,
                    padding: 0,
                  }}
                >
                  <div style={{ padding: "8px", textAlign: "center" }}>
                    <Text fw={600} size="sm">
                      Items
                    </Text>
                  </div>
                </Table.Th>
              )}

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

                {/* Items Column - Only for customer tables */}
                {!isItemTable && (
                  <Table.Td
                    style={{
                      border: "1px solid #dee2e6",
                      position: "sticky",
                      left: `${stickyLeftOffset + unitColumnWidth}px`,
                      backgroundColor: index % 2 === 0 ? "#ffffff" : "#f8f9fa",
                      zIndex: 5,
                      minWidth: `${itemsColumnWidth}px`,
                      maxWidth: `${itemsColumnWidth}px`,
                      padding: 0,
                    }}
                  >
                    <div
                      style={{
                        padding: "4px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <div
                        style={{
                          flex: 1,
                          overflow: "hidden",
                          marginRight: "4px",
                        }}
                      >
                        {row.items && row.items.length > 0 ? (
                          <Stack gap={2}>
                            {row.items
                              .slice(0, 2)
                              .map((item: any, itemIndex: number) => (
                                <Text
                                  key={itemIndex}
                                  size="xs"
                                  c="dark"
                                  fw={500}
                                  style={{
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    marginBottom: 4,
                                  }}
                                >
                                  {item.name} - {item.quantity.toLocaleString()}
                                </Text>
                              ))}
                            {row.items.length > 2 && (
                              <Text
                                size="xs"
                                c="dimmed"
                                style={{ fontStyle: "italic" }}
                              >
                                +{row.items.length - 2} more...
                              </Text>
                            )}
                          </Stack>
                        ) : (
                          <Text size="xs" c="dimmed">
                            No items
                          </Text>
                        )}
                      </div>
                      {row.items && row.items.length > 0 && (
                        <ActionIcon
                          size="sm"
                          variant="subtle"
                          onClick={() => {
                            setSelectedCustomer({
                              name: row.customer,
                              items: row.items,
                            });
                            setModalOpened(true);
                          }}
                        >
                          <IconArrowsMaximize size={14} />
                        </ActionIcon>
                      )}
                    </div>
                  </Table.Td>
                )}

                {/* Month Data Columns */}
                {months.map((month) => {
                  const actualValue = row[month.key] || 0;
                  const forecastValue = row[`forecast_${month.key}`] || 0;
                  const displayValue =
                    month.type === "forecast" ? forecastValue : actualValue;
                  const isForecast = month.type === "forecast";
                  const isUserEdited =
                    isForecast &&
                    isItemTable &&
                    row.userEditedFields?.[`forecast_${month.key}`];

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
                        backgroundColor: isUserEdited
                          ? "#fff7ed" // Light orange background for user-edited cells
                          : isForecast
                          ? "#f0f7ff"
                          : undefined,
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
                            c={
                              isUserEdited
                                ? "orange.8"
                                : isForecast
                                ? "blue.8"
                                : "dark"
                            }
                          >
                            {displayValue.toLocaleString()}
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

      {/* Items Distribution Modal */}
      <Modal
        opened={modalOpened}
        onClose={() => setModalOpened(false)}
        title={`Item distribution for ${selectedCustomer?.name || ""}`}
        size="xl"
        scrollAreaComponent={ScrollArea.Autosize}
        centered
      >
        {selectedCustomer?.items && selectedCustomer.items.length > 0 ? (
          <ScrollArea>
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Item</Table.Th>
                  {months.map((month) =>
                    month.type === "forecast" ? (
                      <Table.Th key={month.key}>{month.label}</Table.Th>
                    ) : (
                      <></>
                    )
                  )}
                  <Table.Th>Total</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {selectedCustomer.items.map((item: any, index: number) => {
                  const monthlyData = item.monthlyBreakdown || {};
                  const months = Object.keys(monthlyData).sort();
                  const month1 = months[0]
                    ? Math.round(monthlyData[months[0]])
                    : 0;
                  const month2 = months[1]
                    ? Math.round(monthlyData[months[1]])
                    : 0;
                  const month3 = months[2]
                    ? Math.round(monthlyData[months[2]])
                    : 0;
                  const total = item.quantity;

                  return (
                    <Table.Tr key={index}>
                      <Table.Td>
                        <Text size="sm" fw={500}>
                          {item.name}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" ta="right">
                          {month1 > 0 ? `${month1.toLocaleString()} kg` : "-"}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" ta="right">
                          {month2 > 0 ? `${month2.toLocaleString()} kg` : "-"}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" ta="right">
                          {month3 > 0 ? `${month3.toLocaleString()} kg` : "-"}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" fw={600} ta="right">
                          {total.toLocaleString()} kg
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        ) : (
          <Text size="sm" c="dimmed" ta="center" p="xl">
            No items found for this customer
          </Text>
        )}
      </Modal>
    </Stack>
  );
}
