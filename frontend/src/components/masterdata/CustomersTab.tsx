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
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconPlus,
  IconEdit,
  IconTrash,
  IconAlertCircle,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  masterDataService,
  type Customer,
  type CreateCustomerRequest,
  type UpdateCustomerRequest,
} from "../../services";

interface CustomersTabProps {}

interface CustomerFormData {
  customer_name: string;
}

export default function CustomersTab({}: CustomersTabProps) {
  const queryClient = useQueryClient();
  const [createOpened, { open: openCreate, close: closeCreate }] =
    useDisclosure(false);
  const [editOpened, { open: openEdit, close: closeEdit }] =
    useDisclosure(false);
  const [deleteOpened, { open: openDelete, close: closeDelete }] =
    useDisclosure(false);
  const [selectedCustomer, setSelectedCustomer] =
    React.useState<Customer | null>(null);

  // Fetch customers
  const {
    data: customers = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["customers"],
    queryFn: masterDataService.getCustomers,
  });

  // Create customer mutation
  const createMutation = useMutation({
    mutationFn: (data: CreateCustomerRequest) =>
      masterDataService.createCustomer(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      notifications.show({
        title: "Success",
        message: "Customer created successfully",
        color: "green",
      });
      closeCreate();
      createForm.reset();
    },
    onError: (error: any) => {
      notifications.show({
        title: "Error",
        message: error.response?.data?.detail || "Failed to create customer",
        color: "red",
      });
    },
  });

  // Update customer mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateCustomerRequest }) =>
      masterDataService.updateCustomer(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      notifications.show({
        title: "Success",
        message: "Customer updated successfully",
        color: "green",
      });
      closeEdit();
      setSelectedCustomer(null);
    },
    onError: (error: any) => {
      notifications.show({
        title: "Error",
        message: error.response?.data?.detail || "Failed to update customer",
        color: "red",
      });
    },
  });

  // Delete customer mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => masterDataService.deleteCustomer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      notifications.show({
        title: "Success",
        message: "Customer deleted successfully",
        color: "green",
      });
      closeDelete();
      setSelectedCustomer(null);
    },
    onError: (error: any) => {
      notifications.show({
        title: "Error",
        message: error.response?.data?.detail || "Failed to delete customer",
        color: "red",
      });
    },
  });

  // Forms
  const createForm = useForm<CustomerFormData>({
    initialValues: {
      customer_name: "",
    },
    validate: {
      customer_name: (value) => {
        if (!value.trim()) return "Customer name is required";
        if (
          customers.some(
            (customer: Customer) =>
              customer.customer_name.toLowerCase() ===
              value.trim().toLowerCase()
          )
        ) {
          return "Customer name already exists";
        }
        return null;
      },
    },
  });

  const editForm = useForm<CustomerFormData>({
    initialValues: {
      customer_name: "",
    },
    validate: {
      customer_name: (value) => {
        if (!value.trim()) return "Customer name is required";
        if (
          selectedCustomer &&
          customers.some(
            (customer: Customer) =>
              customer.id !== selectedCustomer.id &&
              customer.customer_name.toLowerCase() ===
                value.trim().toLowerCase()
          )
        ) {
          return "Customer name already exists";
        }
        return null;
      },
    },
  });

  const handleEdit = (customer: Customer) => {
    setSelectedCustomer(customer);
    editForm.setValues({ customer_name: customer.customer_name });
    openEdit();
  };

  const handleDelete = (customer: Customer) => {
    setSelectedCustomer(customer);
    openDelete();
  };

  const handleCreateSubmit = (values: CustomerFormData) => {
    createMutation.mutate(values);
  };

  const handleEditSubmit = (values: CustomerFormData) => {
    if (selectedCustomer) {
      updateMutation.mutate({ id: selectedCustomer.id, data: values });
    }
  };

  const handleDeleteConfirm = () => {
    if (selectedCustomer) {
      deleteMutation.mutate(selectedCustomer.id);
    }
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
        Failed to load customers. Please try again.
      </Alert>
    );
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Text size="lg" fw={600}>
          Customers Management
        </Text>
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={openCreate}
          disabled={createMutation.isPending}
        >
          Add Customer
        </Button>
      </Group>

      <Paper withBorder radius="md">
        {customers.length === 0 ? (
          <Center p="xl">
            <Stack align="center" gap="sm">
              <Text c="dimmed">No customers found</Text>
              <Button
                leftSection={<IconPlus size={16} />}
                onClick={openCreate}
                variant="light"
              >
                Add your first customer
              </Button>
            </Stack>
          </Center>
        ) : (
          <Box style={{ overflowX: "auto" }}>
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Customer Name</Table.Th>
                  <Table.Th>Created At</Table.Th>
                  <Table.Th style={{ width: 120 }}>Actions</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {customers.map((customer: Customer) => (
                  <Table.Tr key={customer.id}>
                    <Table.Td>
                      <Text fw={400}>{customer.customer_name}</Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm" c="dimmed">
                        {new Date(customer.created_at).toLocaleDateString()}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Group gap="xs">
                        <ActionIcon
                          variant="subtle"
                          color="blue"
                          onClick={() => handleEdit(customer)}
                          disabled={updateMutation.isPending}
                        >
                          <IconEdit size={16} />
                        </ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          onClick={() => handleDelete(customer)}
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
        )}
      </Paper>

      {/* Create Modal */}
      <Modal
        opened={createOpened}
        onClose={closeCreate}
        title="Add New Customer"
        centered
      >
        <form onSubmit={createForm.onSubmit(handleCreateSubmit)}>
          <Stack gap="md">
            <TextInput
              label="Customer Name"
              placeholder="Enter customer name"
              required
              {...createForm.getInputProps("customer_name")}
            />
            <Group justify="flex-end" gap="sm">
              <Button variant="light" onClick={closeCreate}>
                Cancel
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                Create Customer
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal
        opened={editOpened}
        onClose={closeEdit}
        title="Edit Customer"
        centered
      >
        <form onSubmit={editForm.onSubmit(handleEditSubmit)}>
          <Stack gap="md">
            <TextInput
              label="Customer Name"
              placeholder="Enter customer name"
              required
              {...editForm.getInputProps("customer_name")}
            />
            <Group justify="flex-end" gap="sm">
              <Button variant="light" onClick={closeEdit}>
                Cancel
              </Button>
              <Button type="submit" loading={updateMutation.isPending}>
                Update Customer
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal
        opened={deleteOpened}
        onClose={closeDelete}
        title="Delete Customer"
        centered
      >
        <Stack gap="md">
          <Text>
            Are you sure you want to delete the customer "
            {selectedCustomer?.customer_name}"? This action cannot be undone.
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
              Delete Customer
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
