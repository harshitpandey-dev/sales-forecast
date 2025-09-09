import { useState } from "react";
import { Title, Tabs, Stack, Box, Group, Text } from "@mantine/core";
import { IconPackage, IconUsers } from "@tabler/icons-react";
import ItemsTab from "../components/masterdata/ItemsTab";
import CustomersTab from "../components/masterdata/CustomersTab";

export default function MasterData() {
  const [activeTab, setActiveTab] = useState("items");

  return (
    <Box
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(to bottom right, #f8fafc, #ffffff, #eff6ff)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header */}
      <Box
        style={{
          backgroundColor: "white",
          borderBottom: "1px solid #e5e7eb",
          padding: "1rem 1.5rem",
        }}
      >
        <Group justify="space-between" align="center" mb="md">
          <Stack gap="xs">
            <Title order={1} c="dark" fw={700}>
              Master Data Management
            </Title>
            <Text c="dimmed">
              Manage your items, customers, and their configurations for
              accurate forecasting
            </Text>
          </Stack>
        </Group>

        {/* Tabs moved to header */}
        <Tabs
          value={activeTab}
          onChange={(value) => setActiveTab(value || "items")}
          variant="outline"
        >
          <Tabs.List>
            <Tabs.Tab value="items" leftSection={<IconPackage size={16} />}>
              Items
            </Tabs.Tab>
            <Tabs.Tab value="customers" leftSection={<IconUsers size={16} />}>
              Customers
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>
      </Box>

      {/* Content Area */}
      <Box style={{ flex: 1, overflowY: "auto", padding: "1.5rem" }}>
        {/* Tab Content */}
        {activeTab === "items" && <ItemsTab />}
        {activeTab === "customers" && <CustomersTab />}
      </Box>
    </Box>
  );
}
