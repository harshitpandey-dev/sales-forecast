import React, { useState, useEffect } from "react";
import {
  Container,
  Title,
  Text,
  Button,
  Group,
  Stack,
  TextInput,
  Select,
  Card,
  Badge,
  ActionIcon,
  Box,
  Table,
  ScrollArea,
  Pagination,
  LoadingOverlay,
  Menu,
  UnstyledButton,
  Center,
  Modal,
  NumberInput,
} from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { useDebouncedValue } from "@mantine/hooks";
import { useDisclosure } from "@mantine/hooks";
import {
  IconSearch,
  IconFilter,
  IconDownload,
  IconEdit,
  IconTrash,
  IconPlus,
  IconChevronUp,
  IconChevronDown,
  IconSelector,
  IconDots,
  IconFileExport,
  IconRefresh,
} from "@tabler/icons-react";
import { useAuth } from "../store/AuthContext";

// Dummy sales data
const dummySalesHistory = [
  {
    id: 1,
    date: "2024-01-15",
    inv_no: "INV001",
    customer_name: "ABC Corp",
    item: "Hex Bolt M8x40",
    qty: 100,
    unit: "pcs",
    rate: 5.5,
  },
  {
    id: 2,
    date: "2024-01-20",
    inv_no: "INV002",
    customer_name: "XYZ Ltd",
    item: "Hex Nut M10",
    qty: 200,
    unit: "pcs",
    rate: 3.25,
  },
  {
    id: 3,
    date: "2024-02-10",
    inv_no: "INV003",
    customer_name: "Tech Industries",
    item: "Washer M8",
    qty: 150,
    unit: "pcs",
    rate: 2.75,
  },
  {
    id: 4,
    date: "2024-02-15",
    inv_no: "INV004",
    customer_name: "ABC Corp",
    item: "Hex Bolt M10x50",
    qty: 80,
    unit: "pcs",
    rate: 7.5,
  },
  {
    id: 5,
    date: "2024-03-05",
    inv_no: "INV005",
    customer_name: "Steel Works",
    item: "Hex Bolt M8x40",
    qty: 300,
    unit: "pcs",
    rate: 5.5,
  },
  {
    id: 6,
    date: "2024-03-12",
    inv_no: "INV006",
    customer_name: "XYZ Ltd",
    item: "Hex Nut M8",
    qty: 250,
    unit: "pcs",
    rate: 2.5,
  },
  {
    id: 7,
    date: "2024-04-02",
    inv_no: "INV007",
    customer_name: "Manufacturing Co",
    item: "Washer M10",
    qty: 180,
    unit: "pcs",
    rate: 3.0,
  },
  {
    id: 8,
    date: "2024-04-18",
    inv_no: "INV008",
    customer_name: "Tech Industries",
    item: "Hex Bolt M10x50",
    qty: 120,
    unit: "pcs",
    rate: 7.5,
  },
  {
    id: 9,
    date: "2024-05-08",
    inv_no: "INV009",
    customer_name: "ABC Corp",
    item: "Hex Nut M10",
    qty: 220,
    unit: "pcs",
    rate: 3.25,
  },
  {
    id: 10,
    date: "2024-05-25",
    inv_no: "INV010",
    customer_name: "Steel Works",
    item: "Hex Bolt M8x40",
    qty: 400,
    unit: "pcs",
    rate: 5.5,
  },
  {
    id: 11,
    date: "2024-06-05",
    inv_no: "INV011",
    customer_name: "Precision Parts",
    item: "Washer M12",
    qty: 95,
    unit: "pcs",
    rate: 4.25,
  },
  {
    id: 12,
    date: "2024-06-12",
    inv_no: "INV012",
    customer_name: "Industrial Corp",
    item: "Hex Bolt M12x60",
    qty: 65,
    unit: "pcs",
    rate: 9.75,
  },
  {
    id: 13,
    date: "2024-06-18",
    inv_no: "INV013",
    customer_name: "ABC Corp",
    item: "Lock Nut M10",
    qty: 175,
    unit: "pcs",
    rate: 4.5,
  },
  {
    id: 14,
    date: "2024-06-25",
    inv_no: "INV014",
    customer_name: "Tech Industries",
    item: "Flat Washer M8",
    qty: 280,
    unit: "pcs",
    rate: 1.85,
  },
  {
    id: 15,
    date: "2024-07-02",
    inv_no: "INV015",
    customer_name: "Steel Works",
    item: "Hex Bolt M6x30",
    qty: 450,
    unit: "pcs",
    rate: 3.75,
  },
];

interface SalesRecord {
  id: number;
  date: string;
  inv_no: string;
  customer_name: string;
  item: string;
  qty: number;
  unit: string;
  rate: number;
}

interface Filters {
  search: string;
  customer: string;
  item: string;
  dateRange: {
    start: Date | null;
    end: Date | null;
  };
}

type SortField = keyof SalesRecord;
type SortDirection = "asc" | "desc";

export default function DataHistoryPage() {
  const [records, setRecords] = useState<SalesRecord[]>(dummySalesHistory);
  const [filteredRecords, setFilteredRecords] =
    useState<SalesRecord[]>(dummySalesHistory);
  const [loading, setLoading] = useState(false);
  const [activePage, setActivePage] = useState(1);
  const [recordsPerPage] = useState(10);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [editingRecord, setEditingRecord] = useState<SalesRecord | null>(null);
  const [opened, { open, close }] = useDisclosure(false);

  const [filters, setFilters] = useState<Filters>({
    search: "",
    customer: "all",
    item: "all",
    dateRange: { start: null, end: null },
  });

  const [debouncedSearch] = useDebouncedValue(filters.search, 300);
  const { user } = useAuth();

  const uniqueCustomers = Array.from(
    new Set(records.map((record) => record.customer_name))
  ).sort();
  const uniqueItems = Array.from(
    new Set(records.map((record) => record.item))
  ).sort();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount);
  };

  // Filter and sort records
  useEffect(() => {
    let filtered = records.filter((record) => {
      // Text search
      if (debouncedSearch) {
        const searchLower = debouncedSearch.toLowerCase();
        const searchableFields = [
          record.inv_no,
          record.customer_name,
          record.item,
          record.date,
        ].some((field) => field.toLowerCase().includes(searchLower));

        if (!searchableFields) return false;
      }

      // Customer filter
      if (
        filters.customer !== "all" &&
        record.customer_name !== filters.customer
      ) {
        return false;
      }

      // Item filter
      if (filters.item !== "all" && record.item !== filters.item) {
        return false;
      }

      // Date range filter
      if (filters.dateRange.start || filters.dateRange.end) {
        const recordDate = new Date(record.date);
        if (filters.dateRange.start && recordDate < filters.dateRange.start) {
          return false;
        }
        if (filters.dateRange.end && recordDate > filters.dateRange.end) {
          return false;
        }
      }

      return true;
    });

    // Sort
    filtered = filtered.sort((a, b) => {
      let aValue = a[sortField];
      let bValue = b[sortField];

      if (sortField === "date") {
        aValue = new Date(aValue as string).getTime();
        bValue = new Date(bValue as string).getTime();
      }

      if (typeof aValue === "string" && typeof bValue === "string") {
        aValue = aValue.toLowerCase();
        bValue = bValue.toLowerCase();
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

    setFilteredRecords(filtered);
    setActivePage(1);
  }, [records, debouncedSearch, filters, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <IconSelector size={14} />;
    }
    return sortDirection === "asc" ? (
      <IconChevronUp size={14} />
    ) : (
      <IconChevronDown size={14} />
    );
  };

  const handleEdit = (record: SalesRecord) => {
    setEditingRecord({ ...record });
    open();
  };

  const handleSaveEdit = () => {
    if (editingRecord) {
      const updatedRecords = records.map((record) =>
        record.id === editingRecord.id ? editingRecord : record
      );
      setRecords(updatedRecords);
      close();
      setEditingRecord(null);
    }
  };

  const handleDelete = (id: number) => {
    const updatedRecords = records.filter((record) => record.id !== id);
    setRecords(updatedRecords);
  };

  const exportToCSV = () => {
    const headers = [
      "Date",
      "Invoice",
      "Customer",
      "Item",
      "Quantity",
      "Unit",
      "Rate",
      "Total",
    ];
    const csvContent = [
      headers.join(","),
      ...filteredRecords.map((record) =>
        [
          record.date,
          record.inv_no,
          `"${record.customer_name}"`,
          `"${record.item}"`,
          record.qty,
          record.unit,
          record.rate,
          (record.qty * record.rate).toFixed(2),
        ].join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sales_history_${
      new Date().toISOString().split("T")[0]
    }.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setFilters({
      search: "",
      customer: "all",
      item: "all",
      dateRange: { start: null, end: null },
    });
  };

  // Pagination
  const totalPages = Math.ceil(filteredRecords.length / recordsPerPage);
  const startIndex = (activePage - 1) * recordsPerPage;
  const endIndex = startIndex + recordsPerPage;
  const paginatedRecords = filteredRecords.slice(startIndex, endIndex);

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
        <LoadingOverlay
          visible={loading}
          overlayProps={{ radius: "sm", blur: 2 }}
        />

        <Stack gap="lg">
          {/* Header */}
          <Group justify="space-between" align="flex-start">
            <Stack gap="xs">
              <Title order={1} c="dark" fw={700}>
                Sales Data History
              </Title>
              <Text c="dimmed">
                View, search, and manage all historical sales records
              </Text>
            </Stack>
            <Group>
              <Button
                variant="outline"
                leftSection={<IconRefresh size={16} />}
                onClick={() => setLoading(true)}
              >
                Refresh
              </Button>
              <Button
                leftSection={<IconDownload size={16} />}
                onClick={exportToCSV}
                disabled={filteredRecords.length === 0}
              >
                Export CSV
              </Button>
            </Group>
          </Group>

          {/* Filters */}
          <Card shadow="sm" padding="lg" radius="md">
            <Stack gap="md">
              <Group justify="space-between">
                <Text fw={500} size="sm">
                  Filters
                </Text>
                <Button variant="subtle" size="xs" onClick={resetFilters}>
                  Reset
                </Button>
              </Group>

              <Group grow>
                <TextInput
                  placeholder="Search records..."
                  leftSection={<IconSearch size={16} />}
                  value={filters.search}
                  onChange={(event) =>
                    setFilters((prev) => ({
                      ...prev,
                      search: event.currentTarget.value,
                    }))
                  }
                />

                <Select
                  placeholder="All Customers"
                  data={[
                    { value: "all", label: "All Customers" },
                    ...uniqueCustomers.map((customer) => ({
                      value: customer,
                      label: customer,
                    })),
                  ]}
                  value={filters.customer}
                  onChange={(value) =>
                    setFilters((prev) => ({
                      ...prev,
                      customer: value || "all",
                    }))
                  }
                />

                <Select
                  placeholder="All Items"
                  data={[
                    { value: "all", label: "All Items" },
                    ...uniqueItems.map((item) => ({
                      value: item,
                      label: item,
                    })),
                  ]}
                  value={filters.item}
                  onChange={(value) =>
                    setFilters((prev) => ({ ...prev, item: value || "all" }))
                  }
                />
              </Group>

              <Group grow>
                <DatePickerInput
                  placeholder="Start date"
                  value={filters.dateRange.start}
                  onChange={(value) =>
                    setFilters((prev) => ({
                      ...prev,
                      dateRange: { ...prev.dateRange, start: value },
                    }))
                  }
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
                />
              </Group>
            </Stack>
          </Card>

          {/* Data Table */}
          <Card shadow="sm" padding="lg" radius="md">
            <Stack gap="md">
              <Group justify="space-between">
                <Text fw={500}>{filteredRecords.length} records found</Text>
                <Badge variant="light" color="blue">
                  Page {activePage} of {totalPages}
                </Badge>
              </Group>

              <ScrollArea>
                <Table striped highlightOnHover>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>
                        <UnstyledButton onClick={() => handleSort("date")}>
                          <Group justify="space-between">
                            <Text fw={500} size="sm">
                              Date
                            </Text>
                            {getSortIcon("date")}
                          </Group>
                        </UnstyledButton>
                      </Table.Th>
                      <Table.Th>
                        <UnstyledButton onClick={() => handleSort("inv_no")}>
                          <Group justify="space-between">
                            <Text fw={500} size="sm">
                              Invoice
                            </Text>
                            {getSortIcon("inv_no")}
                          </Group>
                        </UnstyledButton>
                      </Table.Th>
                      <Table.Th>
                        <UnstyledButton
                          onClick={() => handleSort("customer_name")}
                        >
                          <Group justify="space-between">
                            <Text fw={500} size="sm">
                              Customer
                            </Text>
                            {getSortIcon("customer_name")}
                          </Group>
                        </UnstyledButton>
                      </Table.Th>
                      <Table.Th>
                        <UnstyledButton onClick={() => handleSort("item")}>
                          <Group justify="space-between">
                            <Text fw={500} size="sm">
                              Item
                            </Text>
                            {getSortIcon("item")}
                          </Group>
                        </UnstyledButton>
                      </Table.Th>
                      <Table.Th>
                        <UnstyledButton onClick={() => handleSort("qty")}>
                          <Group justify="space-between">
                            <Text fw={500} size="sm">
                              Qty
                            </Text>
                            {getSortIcon("qty")}
                          </Group>
                        </UnstyledButton>
                      </Table.Th>
                      <Table.Th>
                        <Text fw={500} size="sm">
                          Unit
                        </Text>
                      </Table.Th>
                      <Table.Th>
                        <UnstyledButton onClick={() => handleSort("rate")}>
                          <Group justify="space-between">
                            <Text fw={500} size="sm">
                              Rate
                            </Text>
                            {getSortIcon("rate")}
                          </Group>
                        </UnstyledButton>
                      </Table.Th>
                      <Table.Th>
                        <Text fw={500} size="sm">
                          Total
                        </Text>
                      </Table.Th>
                      <Table.Th>
                        <Text fw={500} size="sm">
                          Actions
                        </Text>
                      </Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {paginatedRecords.map((record) => (
                      <Table.Tr key={record.id}>
                        <Table.Td>
                          <Text size="sm">
                            {new Date(record.date).toLocaleDateString()}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Badge variant="light" size="sm">
                            {record.inv_no}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          <Text
                            size="sm"
                            lineClamp={1}
                            title={record.customer_name}
                          >
                            {record.customer_name}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm" lineClamp={1} title={record.item}>
                            {record.item}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm" ta="right" fw={500}>
                            {record.qty.toLocaleString()}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm">{record.unit}</Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm" ta="right" fw={500}>
                            {formatCurrency(record.rate)}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm" ta="right" fw={600} c="green">
                            {formatCurrency(record.qty * record.rate)}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Menu shadow="md" width={120}>
                            <Menu.Target>
                              <ActionIcon variant="subtle" color="gray">
                                <IconDots size={16} />
                              </ActionIcon>
                            </Menu.Target>
                            <Menu.Dropdown>
                              <Menu.Item
                                leftSection={<IconEdit size={14} />}
                                onClick={() => handleEdit(record)}
                              >
                                Edit
                              </Menu.Item>
                              <Menu.Item
                                leftSection={<IconTrash size={14} />}
                                color="red"
                                onClick={() => handleDelete(record.id)}
                              >
                                Delete
                              </Menu.Item>
                            </Menu.Dropdown>
                          </Menu>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>

              {totalPages > 1 && (
                <Center>
                  <Pagination
                    total={totalPages}
                    value={activePage}
                    onChange={setActivePage}
                    size="sm"
                  />
                </Center>
              )}
            </Stack>
          </Card>
        </Stack>
      </Container>

      {/* Edit Modal */}
      <Modal opened={opened} onClose={close} title="Edit Sales Record" centered>
        {editingRecord && (
          <Stack gap="md">
            <TextInput
              label="Invoice Number"
              value={editingRecord.inv_no}
              onChange={(e) =>
                setEditingRecord({ ...editingRecord, inv_no: e.target.value })
              }
            />
            <TextInput
              label="Customer Name"
              value={editingRecord.customer_name}
              onChange={(e) =>
                setEditingRecord({
                  ...editingRecord,
                  customer_name: e.target.value,
                })
              }
            />
            <TextInput
              label="Item"
              value={editingRecord.item}
              onChange={(e) =>
                setEditingRecord({ ...editingRecord, item: e.target.value })
              }
            />
            <Group grow>
              <NumberInput
                label="Quantity"
                value={editingRecord.qty}
                onChange={(value) =>
                  setEditingRecord({
                    ...editingRecord,
                    qty: Number(value) || 0,
                  })
                }
              />
              <NumberInput
                label="Rate"
                value={editingRecord.rate}
                decimalScale={2}
                onChange={(value) =>
                  setEditingRecord({
                    ...editingRecord,
                    rate: Number(value) || 0,
                  })
                }
              />
            </Group>
            <TextInput
              label="Unit"
              value={editingRecord.unit}
              onChange={(e) =>
                setEditingRecord({ ...editingRecord, unit: e.target.value })
              }
            />
            <Group justify="flex-end" mt="md">
              <Button variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button onClick={handleSaveEdit}>Save Changes</Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Box>
  );
}
