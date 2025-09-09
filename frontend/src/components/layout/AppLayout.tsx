import { ReactNode, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  AppShell,
  Text,
  NavLink,
  Group,
  Avatar,
  Menu,
  ActionIcon,
  Burger,
  Stack,
  Button,
  Box,
  UnstyledButton,
  Image,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconDashboard,
  IconUpload,
  IconChartLine,
  IconHistory,
  IconLogout,
  IconSettings,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react";
import { useAuth } from "../../store/AuthContext";
import LogoImage from "../../assets/Logo_pfpl.jpg";

interface AppLayoutProps {
  children: ReactNode;
}

const navigation = [
  { label: "Dashboard", icon: IconDashboard, path: "/dashboard" },
  { label: "Forecasts", icon: IconChartLine, path: "/forecasts" },
  { label: "Data History", icon: IconHistory, path: "/history" },
  { label: "Upload Data", icon: IconUpload, path: "/upload" },
  { label: "Master Data", icon: IconSettings, path: "/masterdata" },
];

export default function AppLayout({ children }: AppLayoutProps) {
  const [opened, { toggle }] = useDisclosure();
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <AppShell
      navbar={{
        width: collapsed ? 80 : 280,
        breakpoint: "sm",
        collapsed: { mobile: !opened },
      }}
      padding={0}
      style={{
        background:
          "linear-gradient(to bottom right, #f8fafc, #ffffff, #eff6ff)",
        minHeight: "100vh",
      }}
    >
      <AppShell.Navbar
        p={0}
        style={{
          background: "white",
          borderRight: "1px solid #e5e7eb",
          boxShadow: "4px 0 6px -1px rgba(0, 0, 0, 0.05)",
          display: "flex",
          flexDirection: "column",
          height: "100vh",
        }}
      >
        {/* Logo and Brand */}
        <Box
          p="lg"
          style={{ borderBottom: "1px solid #e5e7eb", position: "relative" }}
        >
          <Group
            gap="sm"
            align="center"
            justify={collapsed ? "center" : "space-between"}
          >
            <Group gap="sm">
              <Image
                src={LogoImage}
                alt="PFPL Logo"
                w={collapsed ? 32 : 40}
                h={collapsed ? 32 : 40}
              />
              {!collapsed && (
                <Stack gap={0}>
                  <Text size="lg" fw={700} c="dark">
                    PFPL
                  </Text>
                  <Text size="xs" c="dimmed">
                    Sales Forecast
                  </Text>
                </Stack>
              )}
            </Group>
            {!collapsed && (
              <Tooltip label="Collapse sidebar">
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  onClick={() => setCollapsed(true)}
                  size="sm"
                >
                  <IconChevronLeft size={16} />
                </ActionIcon>
              </Tooltip>
            )}
            {collapsed && (
              <Tooltip label="Expand sidebar" position="right">
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  onClick={() => setCollapsed(false)}
                  size="sm"
                  style={{
                    position: "absolute",
                    right: 8,
                    top: "50%",
                    transform: "translateY(-50%)",
                  }}
                >
                  <IconChevronRight size={16} />
                </ActionIcon>
              </Tooltip>
            )}
          </Group>
        </Box>

        {/* Mobile burger menu */}
        <Box
          p="md"
          hiddenFrom="sm"
          style={{ borderBottom: "1px solid #e5e7eb" }}
        >
          <Burger opened={opened} onClick={toggle} size="sm" />
        </Box>

        {/* Navigation Links */}
        <Box style={{ flex: 1, overflow: "auto" }} p="md">
          <Stack gap="xs">
            {navigation.map((item) => (
              <NavLink
                key={item.path}
                active={location.pathname === item.path}
                label={collapsed ? undefined : item.label}
                leftSection={<item.icon size={20} />}
                onClick={() => navigate(item.path)}
                variant="filled"
                style={{
                  borderRadius: "12px",
                  fontWeight: 500,
                  padding: collapsed ? "12px" : "12px 16px",
                  minHeight: "48px",
                  justifyContent: collapsed ? "center" : "flex-start",
                }}
              />
            ))}
          </Stack>
        </Box>

        {/* Profile and Logout at Bottom */}
        <Box
          p="md"
          style={{ borderTop: "1px solid #e5e7eb", marginTop: "auto" }}
        >
          {collapsed ? (
            <Stack gap="xs" align="center">
              <Menu position="right-start">
                <Menu.Target>
                  <UnstyledButton>
                    <Avatar size="md" radius="xl" color="violet">
                      {user?.firstName?.[0]}
                    </Avatar>
                  </UnstyledButton>
                </Menu.Target>
                {/* <Menu.Dropdown>
                  <Menu.Label>
                    {user?.firstName} {user?.lastName}
                  </Menu.Label>
                  <Menu.Item leftSection={<IconUser size={14} />}>
                    Profile Settings
                  </Menu.Item>
                  <Menu.Divider />
                  <Menu.Item
                    leftSection={<IconLogout size={14} />}
                    onClick={handleLogout}
                    color="red"
                  >
                    Logout
                  </Menu.Item>
                </Menu.Dropdown> */}
              </Menu>
              <ActionIcon
                variant="subtle"
                color="red"
                onClick={handleLogout}
                title="Logout"
              >
                <IconLogout size={16} />
              </ActionIcon>
            </Stack>
          ) : (
            <Stack gap="sm">
              <Group>
                <Avatar size="sm" radius="xl" color="violet">
                  {user?.firstName?.[0]}
                </Avatar>
                <Stack gap={0} style={{ flex: 1 }}>
                  <Group gap="xs" align="center">
                    <Text size="xs" c="dimmed" fw={500}>
                      {user?.firstName?.split(" ")[0] || "User"}
                    </Text>
                    <Text size="sm" fw={500} lineClamp={1}>
                      {user?.firstName} {user?.lastName}
                    </Text>
                  </Group>
                  <Text size="xs" c="dimmed" lineClamp={1}>
                    {user?.email}
                  </Text>
                </Stack>
              </Group>

              <Group grow>
                {/* <Button
                  variant="light"
                  leftSection={<IconSettings size={14} />}
                  size="xs"
                  fullWidth
                >
                  Settings
                </Button> */}
                <Button
                  variant="light"
                  color="red"
                  leftSection={<IconLogout size={14} />}
                  onClick={handleLogout}
                  size="xs"
                  fullWidth
                >
                  Logout
                </Button>
              </Group>
            </Stack>
          )}
        </Box>
      </AppShell.Navbar>

      <AppShell.Main>
        <Box style={{ minHeight: "100vh", background: "transparent" }}>
          {children}
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}
