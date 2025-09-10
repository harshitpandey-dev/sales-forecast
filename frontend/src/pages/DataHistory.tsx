import { useState, useEffect } from "react";
import {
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
  Modal,
  NumberInput,
  Center,
  Popover,
  UnstyledButton,
} from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { useDebouncedValue, useDisclosure } from "@mantine/hooks";
import {
  IconSearch,
  IconFilter,
  IconDownload,
  IconTrash,
  IconRefresh,
  IconDeviceFloppy,
  IconX,
  IconChevronUp,
  IconChevronDown,
  IconSelector,
  IconAlertTriangle,
} from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import {
  dataHistoryService,
  HistoricalSalesRecord,
} from "../services/dataHistory.service";
import {
  masterDataService,
  type Item,
  type Customer,
} from "../services/masterData.service";

interface Filters {
  search: string;
  customer: string;
  item: string;
  dateRange: {
    start: Date | null;
    end: Date | null;
  };
}

interface EditedRecord {
  [key: number]: Partial<HistoricalSalesRecord>;
}

type SortField =
  | "date"
  | "inv_no"
  | "customer_name"
  | "item_name"
  | "qty"
  | "unit"
  | "rate";
type SortDirection = "asc" | "desc";

export default function DataHistoryPage() {
  useEffect(() => {
    const spinKeyframes = `
      @keyframes spin {
        from {
          transform: rotate(0deg);
        }
        to {
          transform: rotate(360deg);
        }
      }
    `;

    const styleElement = document.createElement("style");
    styleElement.textContent =
      spinKeyframes +
      `
      .animate-spin {
        animation: spin 1s linear infinite;
      }
    `;
    document.head.appendChild(styleElement);

    return () => {
      document.head.removeChild(styleElement);
    };
  }, []);

  const [records, setRecords] = useState<HistoricalSalesRecord[]>([]);
  const [filteredRecords, setFilteredRecords] = useState<
    HistoricalSalesRecord[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [activePage, setActivePage] = useState(1);
  const [recordsPerPage] = useState(15);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [editedRecords, setEditedRecords] = useState<EditedRecord>({});
  const [editingCell, setEditingCell] = useState<{
    recordId: number;
    field: string;
  } | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [
    warningModalOpened,
    { open: openWarningModal, close: closeWarningModal },
  ] = useDisclosure(false);
  const [
    deleteModalOpened,
    { open: openDeleteModal, close: closeDeleteModal },
  ] = useDisclosure(false);
  const [recordToDelete, setRecordToDelete] = useState<number | null>(null);
  const [pendingPageChange, setPendingPageChange] = useState<number | null>(
    null
  );
  const [filterOpened, setFilterOpened] = useState(false);

  const [filters, setFilters] = useState<Filters>({
    search: "",
    customer: "all",
    item: "all",
    dateRange: { start: null, end: null },
  });

  const [debouncedSearch] = useDebouncedValue(filters.search, 800);

  const [uniqueCustomers, setUniqueCustomers] = useState<string[]>([]);
  const [uniqueItems, setUniqueItems] = useState<string[]>([]);

  // Master data for dropdowns
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  const [allItems, setAllItems] = useState<Item[]>([]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount);
  };

  // Load master data for dropdowns
  const fetchMasterData = async () => {
    try {
      const [customers, items] = await Promise.all([
        masterDataService.getCustomers(),
        masterDataService.getItems(),
      ]);
      setAllCustomers(customers);
      setAllItems(items);
    } catch (error) {
      console.error("Error fetching master data:", error);
    }
  };

  // Load data from backend
  const fetchData = async () => {
    try {
      setLoading(true);

      // Prepare filters for the API call
      const apiFilters: any = {};
      if (filters.customer !== "all") {
        apiFilters.customer = filters.customer;
      }
      if (filters.item !== "all") {
        apiFilters.item = filters.item;
      }
      if (filters.dateRange.start) {
        apiFilters.start_date = filters.dateRange.start
          .toISOString()
          .split("T")[0];
      }
      if (filters.dateRange.end) {
        apiFilters.end_date = filters.dateRange.end.toISOString().split("T")[0];
      }

      const salesData = await dataHistoryService.getHistoricalSales(apiFilters);
      setRecords(salesData || []);

      // Extract unique customers and items from the fetched data
      const customers = Array.from(
        new Set(
          salesData
            .filter((record) => record?.customer?.customer_name)
            .map(
              (record: HistoricalSalesRecord) => record.customer.customer_name
            )
        )
      ).sort();

      const items = Array.from(
        new Set(
          salesData
            .filter((record) => record?.item?.item_name)
            .map((record: HistoricalSalesRecord) => record.item.item_name)
        )
      ).sort();

      setUniqueCustomers(customers);
      setUniqueItems(items);
    } catch (error: any) {
      console.error("Error fetching sales data:", error);
      setRecords([]);
      notifications.show({
        title: "Error",
        message: error.message || "Failed to load sales data",
        color: "red",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchMasterData();
  }, []);

  // Sorting functions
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

  // Filter and sort records
  useEffect(() => {
    if (!records || records.length === 0) {
      setFilteredRecords([]);
      setSearchLoading(false);
      return;
    }

    const filterAndSort = () => {
      setSearchLoading(true);

      // Use requestAnimationFrame for better performance
      requestAnimationFrame(() => {
        try {
          let filtered = records.filter((record) => {
            // Validate record structure
            if (
              !record ||
              !record.customer?.customer_name ||
              !record.item?.item_name
            ) {
              return false;
            }

            // Text search
            if (debouncedSearch) {
              const searchLower = debouncedSearch.toLowerCase();
              const searchableFields = [
                record.inv_no || "",
                record.customer?.customer_name || "",
                record.item?.item_name || "",
                record.date || "",
              ].some((field) =>
                field.toString().toLowerCase().includes(searchLower)
              );

              if (!searchableFields) return false;
            }

            // Customer filter
            if (
              filters.customer !== "all" &&
              record.customer?.customer_name !== filters.customer
            ) {
              return false;
            }

            // Item filter
            if (
              filters.item !== "all" &&
              record.item?.item_name !== filters.item
            ) {
              return false;
            }

            // Date range filter
            if (filters.dateRange.start || filters.dateRange.end) {
              try {
                const recordDate = new Date(record.date);
                if (isNaN(recordDate.getTime())) {
                  return false; // Invalid date
                }

                if (
                  filters.dateRange.start &&
                  recordDate < filters.dateRange.start
                ) {
                  return false;
                }
                if (
                  filters.dateRange.end &&
                  recordDate > filters.dateRange.end
                ) {
                  return false;
                }
              } catch (error) {
                console.warn("Invalid date format:", record.date);
                return false;
              }
            }

            return true;
          });

          // Sort
          filtered = filtered.sort((a, b) => {
            let aValue: any, bValue: any;

            try {
              switch (sortField) {
                case "customer_name":
                  aValue = a.customer?.customer_name || "";
                  bValue = b.customer?.customer_name || "";
                  break;
                case "item_name":
                  aValue = a.item?.item_name || "";
                  bValue = b.item?.item_name || "";
                  break;
                case "date":
                  aValue = new Date(a.date || 0).getTime();
                  bValue = new Date(b.date || 0).getTime();
                  break;
                default:
                  aValue = a[sortField as keyof HistoricalSalesRecord] || "";
                  bValue = b[sortField as keyof HistoricalSalesRecord] || "";
              }

              if (typeof aValue === "string" && typeof bValue === "string") {
                aValue = aValue.toLowerCase();
                bValue = bValue.toLowerCase();
              }

              if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
              if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
              return 0;
            } catch (error) {
              console.warn("Error during sorting:", error);
              return 0;
            }
          });

          setFilteredRecords(filtered);
          setActivePage(1);
          setSearchLoading(false);
        } catch (error) {
          console.error("Error filtering records:", error);
          setFilteredRecords([]);
          setSearchLoading(false);
        }
      });
    };

    filterAndSort();
  }, [records, debouncedSearch, filters, sortField, sortDirection]);

  const handlePageChange = (page: number) => {
    if (hasUnsavedChanges) {
      setPendingPageChange(page);
      openWarningModal();
    } else {
      setActivePage(page);
    }
  };

  const handleSaveChanges = async () => {
    try {
      setLoading(true);

      const editedRecordIds = Object.keys(editedRecords);
      if (editedRecordIds.length === 0) {
        notifications.show({
          title: "Info",
          message: "No changes to save",
          color: "blue",
        });
        return;
      }

      let successCount = 0;
      let errorCount = 0;
      const errors: string[] = [];

      // Send all edited records to backend
      for (const recordIdStr of editedRecordIds) {
        try {
          const recordId = Number(recordIdStr);
          const changes = editedRecords[recordId];

          if (!changes || Object.keys(changes).length === 0) {
            continue;
          }

          // Get the original record to include required fields
          const originalRecord = records.find((r) => r.id === recordId);
          if (!originalRecord) {
            errors.push(`Record with ID ${recordId} not found`);
            errorCount++;
            continue;
          }

          // Merge changes with original record to ensure all required fields are present
          const qty =
            changes.qty !== undefined ? changes.qty : originalRecord.qty;
          const rate =
            changes.rate !== undefined ? changes.rate : originalRecord.rate;
          const total_value = Math.round(qty * rate * 100) / 100; // Round to 2 decimal places

          const updateData: any = {
            date: originalRecord.date,
            inv_no: originalRecord.inv_no || "",
            qty: qty,
            unit:
              changes.unit !== undefined ? changes.unit : originalRecord.unit,
            rate: rate,
            total_value: total_value,
          };

          if (changes.customer) {
            updateData.customer = changes.customer;
          }

          if (changes.item) {
            updateData.item = changes.item;
          }

          await dataHistoryService.updateHistoricalSales(recordId, updateData);
          successCount++;
        } catch (error: any) {
          console.error(`Error updating record ${recordIdStr}:`, error);
          errors.push(`Record ${recordIdStr}: ${error.message}`);
          errorCount++;
        }
      }

      // Show appropriate notification
      if (successCount > 0 && errorCount === 0) {
        notifications.show({
          title: "Success",
          message: `All ${successCount} changes saved successfully`,
          color: "green",
        });
      } else if (successCount > 0 && errorCount > 0) {
        notifications.show({
          title: "Partial Success",
          message: `${successCount} changes saved, ${errorCount} failed`,
          color: "yellow",
        });
      } else {
        notifications.show({
          title: "Error",
          message: `Failed to save changes: ${errors.join(", ")}`,
          color: "red",
        });
      }

      // Clear edited records and refresh data only if some changes were successful
      if (successCount > 0) {
        setEditedRecords({});
        setHasUnsavedChanges(false);
        setEditingCell(null);

        // Refresh data
        await fetchData();
      }

      // Handle pending page change
      if (pendingPageChange !== null) {
        setActivePage(pendingPageChange);
        setPendingPageChange(null);
        closeWarningModal();
      }
    } catch (error: any) {
      console.error("Error saving changes:", error);
      notifications.show({
        title: "Error",
        message: error.message || "Failed to save changes",
        color: "red",
      });
    } finally {
      setLoading(false);
    }
  };
  const handleDiscardChanges = () => {
    setEditedRecords({});
    setHasUnsavedChanges(false);
    setEditingCell(null);

    if (pendingPageChange !== null) {
      setActivePage(pendingPageChange);
      setPendingPageChange(null);
    }
    closeWarningModal();
  };

  const handleCellDoubleClick = (
    record: HistoricalSalesRecord,
    field: string
  ) => {
    if (!["qty", "unit", "rate", "customer_name", "item_name"].includes(field))
      return;

    setEditingCell({ recordId: record.id, field });
  };

  const handleCellChange = (recordId: number, field: string, value: any) => {
    const originalRecord = records.find((r) => r.id === recordId);
    if (!originalRecord) return;

    // Get the original value based on field
    let originalValue: any;
    switch (field) {
      case "qty":
        originalValue = originalRecord.qty;
        break;
      case "unit":
        originalValue = originalRecord.unit;
        break;
      case "rate":
        originalValue = originalRecord.rate;
        break;
      case "customer_name":
        originalValue = originalRecord.customer?.customer_name;
        break;
      case "item_name":
        originalValue = originalRecord.item?.item_name;
        break;
      default:
        originalValue = "";
    }

    // Check if the value actually changed
    const hasChanged = value !== originalValue;

    setEditedRecords((prev) => {
      const newEditedRecords = { ...prev };

      if (hasChanged) {
        if (!newEditedRecords[recordId]) {
          newEditedRecords[recordId] = {} as Partial<HistoricalSalesRecord>;
        }

        if (field === "customer_name") {
          newEditedRecords[recordId].customer = { customer_name: value };
        } else if (field === "item_name") {
          const currentItem =
            newEditedRecords[recordId].item || originalRecord.item;
          newEditedRecords[recordId].item = {
            item_name: value,
            item_units: currentItem.item_units || {},
          };
        } else {
          (newEditedRecords[recordId] as any)[field] = value;
        }
      } else {
        // Value reverted to original, remove from edited records
        if (newEditedRecords[recordId]) {
          if (field === "customer_name") {
            newEditedRecords[recordId] = { ...newEditedRecords[recordId] };
            delete newEditedRecords[recordId].customer;
          } else if (field === "item_name") {
            newEditedRecords[recordId] = { ...newEditedRecords[recordId] };
            delete newEditedRecords[recordId].item;
          } else {
            newEditedRecords[recordId] = { ...newEditedRecords[recordId] };
            delete (newEditedRecords[recordId] as any)[field];
          }

          if (Object.keys(newEditedRecords[recordId]).length === 0) {
            delete newEditedRecords[recordId];
          }
        }
      }

      // Update hasUnsavedChanges based on the new state
      const hasChanges = Object.keys(newEditedRecords).length > 0;
      setHasUnsavedChanges(hasChanges);

      return newEditedRecords;
    });
  };

  const handleDelete = (id: number) => {
    setRecordToDelete(id);
    openDeleteModal();
  };

  const confirmDelete = async () => {
    if (!recordToDelete) return;

    try {
      setLoading(true);
      await dataHistoryService.deleteHistoricalSales(recordToDelete);

      notifications.show({
        title: "Success",
        message: "Record deleted successfully",
        color: "green",
      });

      // Refresh data
      await fetchData();

      closeDeleteModal();
      setRecordToDelete(null);
    } catch (error: any) {
      console.error("Error deleting record:", error);
      notifications.show({
        title: "Error",
        message: error.message || "Failed to delete record",
        color: "red",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = async () => {
    try {
      if (!Array.isArray(filteredRecords) || filteredRecords.length === 0) {
        notifications.show({
          title: "Info",
          message: "No data to export",
          color: "blue",
        });
        return;
      }

      await dataHistoryService.exportHistoricalSalesToCSV(filteredRecords);

      notifications.show({
        title: "Success",
        message: `Exported ${filteredRecords.length} records successfully`,
        color: "green",
      });
    } catch (error: any) {
      console.error("Error exporting CSV:", error);
      notifications.show({
        title: "Error",
        message: error.message || "Failed to export data",
        color: "red",
      });
    }
  };

  const resetFilters = () => {
    setFilters({
      search: "",
      customer: "all",
      item: "all",
      dateRange: { start: null, end: null },
    });
    setFilterOpened(false);
  };

  const getDisplayValue = (
    record: HistoricalSalesRecord,
    field: string
  ): string | number => {
    try {
      const edited = editedRecords[record.id];

      // Handle edited values with proper nested structure
      if (edited) {
        if (field === "customer_name" && edited.customer) {
          return edited.customer.customer_name;
        }
        if (field === "item_name" && edited.item) {
          return edited.item.item_name;
        }
        if (field in edited) {
          return edited[field as keyof HistoricalSalesRecord] as
            | string
            | number;
        }
      }

      // Return original values
      switch (field) {
        case "customer_name":
          return record.customer?.customer_name || "";
        case "item_name":
          return record.item?.item_name || "";
        case "inv_no":
          return record.inv_no || "";
        case "qty":
          return record.qty || 0;
        case "unit":
          return record.unit || "";
        case "rate":
          return record.rate || 0;
        default:
          return "";
      }
    } catch (error) {
      console.warn(`Error getting display value for field ${field}:`, error);
      return "";
    }
  };

  const totalPages = Math.ceil(filteredRecords.length / recordsPerPage);
  const startIndex = (activePage - 1) * recordsPerPage;
  const endIndex = startIndex + recordsPerPage;
  const paginatedRecords = filteredRecords.slice(startIndex, endIndex);

  return (
    <Box
      style={{
        height: "100vh",
        padding: "20px",
        background:
          "linear-gradient(to bottom right, #f8fafc, #ffffff, #eff6ff)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <LoadingOverlay
        visible={loading}
        overlayProps={{ radius: "sm", blur: 2 }}
      />

      <Stack gap="lg" style={{ flex: 1, overflow: "hidden" }}>
        {/* Header */}
        <Group justify="space-between" align="center">
          <Stack gap="xs">
            <Title order={1} c="dark" fw={700}>
              Sales Data History
            </Title>
            <Text c="dimmed">
              View, search, and manage all historical sales records
            </Text>
          </Stack>

          <Group>
            {/* Filter Button */}
            <Popover
              opened={filterOpened}
              onChange={setFilterOpened}
              position="bottom-end"
              width={400}
              shadow="md"
              withArrow
            >
              <Popover.Target>
                <Button
                  variant="outline"
                  leftSection={<IconFilter size={16} />}
                  onClick={() => setFilterOpened((prev) => !prev)}
                >
                  Filters
                </Button>
              </Popover.Target>
              <Popover.Dropdown>
                <Stack gap="md">
                  <Group justify="space-between" align="center">
                    <Text fw={500} size="sm">
                      Filters
                    </Text>
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      onClick={() => setFilterOpened(false)}
                      size="sm"
                    >
                      <IconX size={14} />
                    </ActionIcon>
                  </Group>

                  <Select
                    label="Customer"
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
                    label="Item"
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
                      setFilters((prev) => ({
                        ...prev,
                        item: value || "all",
                      }))
                    }
                  />

                  <DatePickerInput
                    label="Start Date"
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
                    label="End Date"
                    placeholder="End date"
                    value={filters.dateRange.end}
                    onChange={(value) =>
                      setFilters((prev) => ({
                        ...prev,
                        dateRange: { ...prev.dateRange, end: value },
                      }))
                    }
                  />

                  <Group justify="flex-end">
                    <Button variant="subtle" size="xs" onClick={resetFilters}>
                      Reset
                    </Button>
                  </Group>
                </Stack>
              </Popover.Dropdown>
            </Popover>

            <Button
              variant="outline"
              leftSection={<IconRefresh size={16} />}
              onClick={fetchData}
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

        {/* Global Search and Save Button */}
        <Group justify="space-between">
          <TextInput
            placeholder="Search records..."
            leftSection={
              searchLoading ? (
                <IconRefresh size={16} className="animate-spin" />
              ) : (
                <IconSearch size={16} />
              )
            }
            value={filters.search}
            onChange={(event) => {
              console.log(event);
              const value = event?.target?.value || "";
              setSearchLoading(true);
              setFilters((prev) => ({
                ...prev,
                search: value,
              }));
            }}
            style={{ flex: 1, maxWidth: 400 }}
          />

          {hasUnsavedChanges && (
            <Button
              leftSection={<IconDeviceFloppy size={16} />}
              onClick={handleSaveChanges}
              color="green"
            >
              Save Changes
            </Button>
          )}
        </Group>

        {/* Data Table */}
        <Card
          shadow="sm"
          padding="0"
          radius="md"
          style={{ flex: 1, overflow: "hidden", position: "relative" }}
        >
          {searchLoading && (
            <LoadingOverlay
              visible={true}
              overlayProps={{ opacity: 0.1, blur: 1 }}
              loaderProps={{ size: "sm" }}
            />
          )}

          <Group justify="space-between" align="center">
            {searchLoading && (
              <IconRefresh size={16} className="animate-spin" />
            )}
          </Group>

          <ScrollArea style={{ flex: 1 }}>
            <Table striped highlightOnHover style={{ width: "100%" }}>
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
                    <UnstyledButton onClick={() => handleSort("customer_name")}>
                      <Group justify="space-between">
                        <Text fw={500} size="sm">
                          Customer
                        </Text>
                        {getSortIcon("customer_name")}
                      </Group>
                    </UnstyledButton>
                  </Table.Th>
                  <Table.Th>
                    <UnstyledButton onClick={() => handleSort("item_name")}>
                      <Group justify="space-between">
                        <Text fw={500} size="sm">
                          Item
                        </Text>
                        {getSortIcon("item_name")}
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
                    <UnstyledButton onClick={() => handleSort("unit")}>
                      <Group justify="space-between">
                        <Text fw={500} size="sm">
                          Unit
                        </Text>
                        {getSortIcon("unit")}
                      </Group>
                    </UnstyledButton>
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
                  <Table.Th>Total</Table.Th>
                  <Table.Th>Actions</Table.Th>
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
                      {getDisplayValue(record, "inv_no") ? (
                        <Badge variant="light" size="sm">
                          {getDisplayValue(record, "inv_no")}
                        </Badge>
                      ) : (
                        <Text size="sm" c="dimmed">
                          N/A
                        </Text>
                      )}
                    </Table.Td>{" "}
                    <Table.Td
                      onDoubleClick={() =>
                        handleCellDoubleClick(record, "customer_name")
                      }
                    >
                      {editingCell?.recordId === record.id &&
                      editingCell?.field === "customer_name" ? (
                        <Select
                          value={
                            getDisplayValue(record, "customer_name") as string
                          }
                          onChange={(value) =>
                            handleCellChange(
                              record.id,
                              "customer_name",
                              value || ""
                            )
                          }
                          onBlur={() => setEditingCell(null)}
                          data={allCustomers.map((customer) => ({
                            value: customer.customer_name,
                            label: customer.customer_name,
                          }))}
                          searchable
                          autoFocus
                          size="xs"
                        />
                      ) : (
                        <Text
                          size="sm"
                          lineClamp={1}
                          title={
                            getDisplayValue(record, "customer_name") as string
                          }
                          style={{ cursor: "pointer" }}
                        >
                          {getDisplayValue(record, "customer_name")}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td
                      onDoubleClick={() =>
                        handleCellDoubleClick(record, "item_name")
                      }
                    >
                      {editingCell?.recordId === record.id &&
                      editingCell?.field === "item_name" ? (
                        <Select
                          value={getDisplayValue(record, "item_name") as string}
                          onChange={(value) =>
                            handleCellChange(
                              record.id,
                              "item_name",
                              value || ""
                            )
                          }
                          onBlur={() => setEditingCell(null)}
                          data={allItems.map((item) => ({
                            value: item.item_name,
                            label: item.item_name,
                          }))}
                          searchable
                          autoFocus
                          size="xs"
                        />
                      ) : (
                        <Text
                          size="sm"
                          lineClamp={1}
                          title={getDisplayValue(record, "item_name") as string}
                          style={{ cursor: "pointer" }}
                        >
                          {getDisplayValue(record, "item_name")}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td
                      onDoubleClick={() => handleCellDoubleClick(record, "qty")}
                    >
                      {editingCell?.recordId === record.id &&
                      editingCell?.field === "qty" ? (
                        <NumberInput
                          value={getDisplayValue(record, "qty") as number}
                          onChange={(value) =>
                            handleCellChange(
                              record.id,
                              "qty",
                              Math.floor(Number(value)) || 0 // Force whole numbers
                            )
                          }
                          onBlur={() => setEditingCell(null)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") setEditingCell(null);
                          }}
                          decimalScale={0}
                          allowDecimal={false}
                          allowNegative={false}
                          min={0}
                          step={1}
                          autoFocus
                          size="xs"
                        />
                      ) : (
                        <Text
                          size="sm"
                          ta="right"
                          fw={500}
                          style={{ cursor: "pointer" }}
                        >
                          {(
                            getDisplayValue(record, "qty") as number
                          ).toLocaleString()}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td
                      onDoubleClick={() =>
                        handleCellDoubleClick(record, "unit")
                      }
                    >
                      {editingCell?.recordId === record.id &&
                      editingCell?.field === "unit" ? (
                        <Select
                          value={getDisplayValue(record, "unit") as string}
                          onChange={(value) =>
                            handleCellChange(record.id, "unit", value)
                          }
                          onBlur={() => setEditingCell(null)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") setEditingCell(null);
                          }}
                          autoFocus
                          size="xs"
                          data={
                            Object.entries(
                              allItems?.find(
                                (item) =>
                                  item.item_name === record?.item?.item_name
                              )?.item_units!
                            )?.map((item) => ({
                              value: item[0],
                              label: item[0],
                            })) || [{ value: "", label: "No units" }]
                          }
                          searchable
                        />
                      ) : (
                        <Text size="sm" style={{ cursor: "pointer" }}>
                          {getDisplayValue(record, "unit")}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td
                      onDoubleClick={() =>
                        handleCellDoubleClick(record, "rate")
                      }
                    >
                      {editingCell?.recordId === record.id &&
                      editingCell?.field === "rate" ? (
                        <NumberInput
                          value={getDisplayValue(record, "rate") as number}
                          onChange={(value) =>
                            handleCellChange(
                              record.id,
                              "rate",
                              Number(value) || 0
                            )
                          }
                          onBlur={() => setEditingCell(null)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") setEditingCell(null);
                          }}
                          decimalScale={4}
                          fixedDecimalScale={false}
                          allowNegative={false}
                          autoFocus
                          size="xs"
                        />
                      ) : (
                        <Text
                          size="sm"
                          ta="right"
                          fw={500}
                          style={{ cursor: "pointer" }}
                        >
                          {formatCurrency(
                            getDisplayValue(record, "rate") as number
                          )}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm" ta="right" fw={600} c="green">
                        {formatCurrency(
                          (getDisplayValue(record, "qty") as number) *
                            (getDisplayValue(record, "rate") as number)
                        )}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        onClick={() => handleDelete(record.id)}
                      >
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        </Card>
        {totalPages > 1 && (
          <Center>
            <Pagination
              total={totalPages}
              value={activePage}
              onChange={handlePageChange}
              size="sm"
            />
          </Center>
        )}
      </Stack>

      {/* Warning Modal for Unsaved Changes */}
      <Modal
        opened={warningModalOpened}
        onClose={closeWarningModal}
        title="Unsaved Changes"
        centered
      >
        <Stack gap="md">
          <Text>You have unsaved changes. What would you like to do?</Text>

          <Group justify="flex-end">
            <Button variant="outline" onClick={closeWarningModal}>
              Cancel
            </Button>
            <Button
              color="red"
              leftSection={<IconX size={16} />}
              onClick={handleDiscardChanges}
            >
              Discard
            </Button>
            <Button
              color="green"
              leftSection={<IconDeviceFloppy size={16} />}
              onClick={handleSaveChanges}
            >
              Save & Continue
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        opened={deleteModalOpened}
        onClose={closeDeleteModal}
        title="Confirm Deletion"
        centered
      >
        <Stack gap="md">
          <Group>
            <IconAlertTriangle size={24} color="red" />
            <Text>
              Are you sure you want to delete this sales record? This action
              cannot be undone.
            </Text>
          </Group>

          <Group justify="flex-end">
            <Button variant="outline" onClick={closeDeleteModal}>
              Cancel
            </Button>
            <Button
              color="red"
              leftSection={<IconTrash size={16} />}
              onClick={confirmDelete}
            >
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Box>
  );
}
