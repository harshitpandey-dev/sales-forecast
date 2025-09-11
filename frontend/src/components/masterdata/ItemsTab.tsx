import React from "react";
import {
  Table,
  Button,
  ActionIcon,
  Modal,
  TextInput,
  Group,
  Text,
  Stack,
  Alert,
  Paper,
  Box,
  Loader,
  Center,
  NumberInput,
  Badge,
  SimpleGrid,
  Divider,
  Pagination,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useDisclosure, useDebouncedValue } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconPlus,
  IconEdit,
  IconTrash,
  IconAlertCircle,
  IconSearch,
  IconSelector,
  IconChevronUp,
  IconChevronDown,
  IconX,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  masterDataService,
  type Item,
  type CreateItemRequest,
  type UpdateItemRequest,
} from "../../services";

interface ItemsTabProps {}

interface ItemFormData {
  item_name: string;
  item_units: { [key: string]: number };
}

interface UnitsFormProps {
  form: any;
}

function UnitsForm({ form }: UnitsFormProps) {
  const [customUnit, setCustomUnit] = React.useState("");
  const units = form.values.item_units || {};

  const addCustomUnit = () => {
    if (customUnit.trim() && !units[customUnit.trim()]) {
      form.setFieldValue("item_units", {
        ...units,
        [customUnit.trim()]: 1,
      });
      setCustomUnit("");
    }
  };

  const removeUnit = (unitKey: string) => {
    const newUnits = { ...units };
    delete newUnits[unitKey];
    form.setFieldValue("item_units", newUnits);
  };

  const updateUnitValue = (unitKey: string, value: number) => {
    form.setFieldValue("item_units", {
      ...units,
      [unitKey]: Math.max(1, value || 1),
    });
  };

  return (
    <Stack gap="md">
      <Text size="sm" fw={500}>
        Item Units
      </Text>
      <SimpleGrid cols={2} spacing="sm">
        {Object.entries(units).map(([unitKey, value]) => (
          <Group key={unitKey} gap="xs">
            <TextInput
              value={unitKey}
              readOnly={["bag", "pcs", "kg"].includes(unitKey)}
              size="sm"
              style={{ flex: 1 }}
            />
            <NumberInput
              value={value as number}
              onChange={(val) => updateUnitValue(unitKey, val as number)}
              min={1}
              size="sm"
              style={{ width: 80 }}
            />
            {!["bag", "pcs", "kg"].includes(unitKey) && (
              <ActionIcon
                color="red"
                variant="light"
                size="sm"
                onClick={() => removeUnit(unitKey)}
              >
                <IconTrash size={14} />
              </ActionIcon>
            )}
          </Group>
        ))}
      </SimpleGrid>
      <Divider />
      <Group gap="sm">
        <TextInput
          placeholder="Add custom unit"
          value={customUnit}
          onChange={(e) => setCustomUnit(e.target.value)}
          size="sm"
          style={{ flex: 1 }}
        />
        <Button
          size="sm"
          variant="light"
          onClick={addCustomUnit}
          disabled={!customUnit.trim() || !!units[customUnit.trim()]}
        >
          Add Unit
        </Button>
      </Group>
    </Stack>
  );
}

type SortField = "item_name" | "created_at";
type SortDirection = "asc" | "desc";

export default function ItemsTab({}: ItemsTabProps) {
  const queryClient = useQueryClient();
  const [createOpened, { open: openCreate, close: closeCreate }] =
    useDisclosure(false);
  const [editOpened, { open: openEdit, close: closeEdit }] =
    useDisclosure(false);
  const [deleteOpened, { open: openDelete, close: closeDelete }] =
    useDisclosure(false);
  const [selectedItem, setSelectedItem] = React.useState<Item | null>(null);

  // Search, sort, and pagination state
  const [searchQuery, setSearchQuery] = React.useState("");
  const [debouncedSearch] = useDebouncedValue(searchQuery, 300);
  const [sortField, setSortField] = React.useState<SortField>("item_name");
  const [sortDirection, setSortDirection] =
    React.useState<SortDirection>("asc");
  const [activePage, setActivePage] = React.useState(1);
  const recordsPerPage = 30;

  // Fetch items
  const {
    data: items = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["items"],
    queryFn: masterDataService.getItems,
  });

  // Create item mutation
  const createMutation = useMutation({
    mutationFn: (data: CreateItemRequest) => masterDataService.createItem(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      notifications.show({
        title: "Success",
        message: "Item created successfully",
        color: "green",
      });
      closeCreate();
      createForm.reset();
      createForm.setValues({
        item_name: "",
        item_units: { bag: 1, pcs: 1, kg: 1 },
      });
    },
    onError: (error: any) => {
      notifications.show({
        title: "Error",
        message: error.response?.data?.detail || "Failed to create item",
        color: "red",
      });
    },
  });

  // Update item mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateItemRequest }) =>
      masterDataService.updateItem(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      notifications.show({
        title: "Success",
        message: "Item updated successfully",
        color: "green",
      });
      closeEdit();
      setSelectedItem(null);
    },
    onError: (error: any) => {
      notifications.show({
        title: "Error",
        message: error.response?.data?.detail || "Failed to update item",
        color: "red",
      });
    },
  });

  // Delete item mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => masterDataService.deleteItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      notifications.show({
        title: "Success",
        message: "Item deleted successfully",
        color: "green",
      });
      closeDelete();
      setSelectedItem(null);
    },
    onError: (error: any) => {
      notifications.show({
        title: "Error",
        message: error.response?.data?.detail || "Failed to delete item",
        color: "red",
      });
    },
  });

  // Forms
  const createForm = useForm<ItemFormData>({
    initialValues: {
      item_name: "",
      item_units: { bag: 1, pcs: 1, kg: 1 },
    },
    validate: {
      item_name: (value) => {
        if (!value.trim()) return "Item name is required";
        if (
          items.some(
            (item: Item) =>
              item.item_name.toLowerCase() === value.trim().toLowerCase()
          )
        ) {
          return "Item name already exists";
        }
        return null;
      },
    },
  });

  const editForm = useForm<ItemFormData>({
    initialValues: {
      item_name: "",
      item_units: { bag: 1, pcs: 1, kg: 1 },
    },
    validate: {
      item_name: (value) => {
        if (!value.trim()) return "Item name is required";
        if (
          selectedItem &&
          items.some(
            (item: Item) =>
              item.id !== selectedItem.id &&
              item.item_name.toLowerCase() === value.trim().toLowerCase()
          )
        ) {
          return "Item name already exists";
        }
        return null;
      },
    },
  });

  const handleEdit = (item: Item) => {
    setSelectedItem(item);
    editForm.setValues({
      item_name: item.item_name,
      item_units: item.item_units || { bag: 1, pcs: 1, kg: 1 },
    });
    openEdit();
  };

  const handleDelete = (item: Item) => {
    setSelectedItem(item);
    openDelete();
  };

  const handleCreateSubmit = (values: ItemFormData) => {
    createMutation.mutate(values);
  };

  const handleEditSubmit = (values: ItemFormData) => {
    if (selectedItem) {
      updateMutation.mutate({ id: selectedItem.id, data: values });
    }
  };

  const handleDeleteConfirm = () => {
    if (selectedItem) {
      deleteMutation.mutate(selectedItem.id);
    }
  };

  // Reset page when search changes
  React.useEffect(() => {
    setActivePage(1);
  }, [debouncedSearch]);

  // Filtering and sorting logic
  const filteredAndSortedItems = React.useMemo(() => {
    if (!items) return [];

    let filtered = items;

    // Apply search filter
    if (debouncedSearch) {
      filtered = items.filter((item: Item) =>
        item.item_name.toLowerCase().includes(debouncedSearch.toLowerCase())
      );
    }

    // Apply sorting
    filtered.sort((a: Item, b: Item) => {
      let aValue: string | Date;
      let bValue: string | Date;

      if (sortField === "item_name") {
        aValue = a.item_name.toLowerCase();
        bValue = b.item_name.toLowerCase();
      } else {
        aValue = new Date(a.created_at);
        bValue = new Date(b.created_at);
      }

      if (sortDirection === "asc") {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    return filtered;
  }, [items, debouncedSearch, sortField, sortDirection]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredAndSortedItems.length / recordsPerPage);
  const startIndex = (activePage - 1) * recordsPerPage;
  const endIndex = startIndex + recordsPerPage;
  const paginatedItems = filteredAndSortedItems.slice(startIndex, endIndex);

  // Sorting handlers
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
    setActivePage(1); // Reset to first page when sorting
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

  if (isLoading) {
    return (
      <Center h={200}>
        <Loader size="md" />
      </Center>
    );
  }

  if (error) {
    return (
      <Alert
        icon={<IconAlertCircle size="1rem" />}
        title="Error"
        color="red"
        variant="light"
      >
        Failed to load items. Please try again.
      </Alert>
    );
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Text size="lg" fw={600}>
          Items Management
        </Text>
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={openCreate}
          disabled={createMutation.isPending}
        >
          Add Item
        </Button>
      </Group>

      {/* Search Box */}
      <TextInput
        placeholder="Search items by name..."
        leftSection={<IconSearch size={16} />}
        rightSection={
          searchQuery ? (
            <ActionIcon
              variant="subtle"
              color="gray"
              onClick={() => setSearchQuery("")}
              style={{ cursor: "pointer" }}
            >
              <IconX size={14} />
            </ActionIcon>
          ) : null
        }
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        style={{ maxWidth: 400 }}
      />

      <Paper withBorder radius="md">
        {filteredAndSortedItems.length === 0 ? (
          <Center p="xl">
            <Stack align="center" gap="sm">
              <Text c="dimmed">
                {debouncedSearch
                  ? "No items found matching your search"
                  : "No items found"}
              </Text>
              {!debouncedSearch && (
                <Button
                  leftSection={<IconPlus size={16} />}
                  onClick={openCreate}
                  variant="light"
                >
                  Add your first item
                </Button>
              )}
            </Stack>
          </Center>
        ) : (
          <Stack gap="md">
            <Box style={{ overflowX: "auto" }}>
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th
                      style={{ cursor: "pointer", userSelect: "none" }}
                      onClick={() => handleSort("item_name")}
                    >
                      <Group gap="xs">
                        <Text>Item Name</Text>
                        {getSortIcon("item_name")}
                      </Group>
                    </Table.Th>
                    <Table.Th>Units</Table.Th>
                    <Table.Th
                      style={{ cursor: "pointer", userSelect: "none" }}
                      onClick={() => handleSort("created_at")}
                    >
                      <Group gap="xs">
                        <Text>Created At</Text>
                        {getSortIcon("created_at")}
                      </Group>
                    </Table.Th>
                    <Table.Th style={{ width: 120 }}>Actions</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {paginatedItems.map((item: Item) => (
                    <Table.Tr key={item.id}>
                      <Table.Td>
                        <Text fw={400}>{item.item_name}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Group gap="xs">
                          {item.item_units &&
                          Object.keys(item.item_units).length > 0 ? (
                            Object.entries(item.item_units).map(
                              ([unit, value]) => (
                                <Badge key={unit} variant="light" size="sm">
                                  {unit}: {value}
                                </Badge>
                              )
                            )
                          ) : (
                            <Text size="sm" c="dimmed">
                              No units
                            </Text>
                          )}
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          {new Date(item.created_at).toLocaleDateString()}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Group gap="xs">
                          <ActionIcon
                            variant="subtle"
                            color="blue"
                            onClick={() => handleEdit(item)}
                            disabled={updateMutation.isPending}
                          >
                            <IconEdit size={16} />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            onClick={() => handleDelete(item)}
                            disabled={deleteMutation.isPending}
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Box>
            <Text
              size="sm"
              c="dimmed"
              px="md"
              pb="md"
              style={{ textAlign: "right" }}
            >
              Showing {startIndex + 1}-
              {Math.min(endIndex, filteredAndSortedItems.length)} of{" "}
              {filteredAndSortedItems.length} items
            </Text>
            {/* Pagination */}
            {totalPages > 1 && (
              <Center pb="md">
                <Pagination
                  total={totalPages}
                  value={activePage}
                  onChange={setActivePage}
                  size="sm"
                />
              </Center>
            )}
          </Stack>
        )}
      </Paper>

      {/* Create Modal */}
      <Modal
        opened={createOpened}
        onClose={closeCreate}
        title="Add New Item"
        centered
      >
        <form onSubmit={createForm.onSubmit(handleCreateSubmit)}>
          <Stack gap="md">
            <TextInput
              label="Item Name"
              placeholder="Enter item name"
              required
              {...createForm.getInputProps("item_name")}
            />
            <UnitsForm form={createForm} />
            <Group justify="flex-end" gap="sm">
              <Button variant="light" onClick={closeCreate}>
                Cancel
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                Create Item
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal opened={editOpened} onClose={closeEdit} title="Edit Item" centered>
        <form onSubmit={editForm.onSubmit(handleEditSubmit)}>
          <Stack gap="md">
            <TextInput
              label="Item Name"
              placeholder="Enter item name"
              required
              {...editForm.getInputProps("item_name")}
            />
            <UnitsForm form={editForm} />
            <Group justify="flex-end" gap="sm">
              <Button variant="light" onClick={closeEdit}>
                Cancel
              </Button>
              <Button type="submit" loading={updateMutation.isPending}>
                Update Item
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal
        opened={deleteOpened}
        onClose={closeDelete}
        title="Delete Item"
        centered
      >
        <Stack gap="md">
          <Text>
            Are you sure you want to delete the item "{selectedItem?.item_name}
            "? This action cannot be undone.
          </Text>
          <Group justify="flex-end" gap="sm">
            <Button variant="light" onClick={closeDelete}>
              Cancel
            </Button>
            <Button
              color="red"
              onClick={handleDeleteConfirm}
              loading={deleteMutation.isPending}
            >
              Delete Item
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
