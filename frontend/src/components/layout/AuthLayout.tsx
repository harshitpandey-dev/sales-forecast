import { ReactNode } from "react";
import { Container, Paper, Stack, Title, Text } from "@mantine/core";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "white",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
    >
      <Container size="sm">
        <Stack gap="xl" align="center">
          <div style={{ textAlign: "center", marginBottom: "2rem" }}>
            <Title
              order={1}
              style={{
                color: "var(--mantine-primary-color-filled)",
                fontSize: "2.5rem",
                marginBottom: "0.5rem",
                fontWeight: 700,
              }}
            >
              Sales Forecast Platform
            </Title>
            <Text
              size="lg"
              style={{
                color: "var(--mantine-color-gray-6)",
                fontSize: "1.1rem",
              }}
            >
              AI-Powered Sales Forecasting for Your Business
            </Text>
          </div>

          <Paper
            shadow="md"
            p="xl"
            radius="lg"
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "white",
              border: "1px solid var(--mantine-color-gray-3)",
            }}
          >
            {children}
          </Paper>

          <Text
            size="sm"
            style={{
              color: "var(--mantine-color-gray-5)",
              textAlign: "center",
            }}
          >
            © 2024 Sales Forecast Platform. All rights reserved.
          </Text>
        </Stack>
      </Container>
    </div>
  );
}
