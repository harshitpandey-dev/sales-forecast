import React, { ReactNode } from "react";
import { Container, Paper, Stack, Title, Text, Center } from "@mantine/core";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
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
                color: "white",
                fontSize: "2.5rem",
                marginBottom: "0.5rem",
                fontWeight: 700,
                textShadow: "0 2px 4px rgba(0, 0, 0, 0.1)",
              }}
            >
              Sales Forecast Platform
            </Title>
            <Text
              size="lg"
              style={{
                color: "rgba(255, 255, 255, 0.9)",
                fontSize: "1.1rem",
              }}
            >
              AI-Powered Sales Forecasting for Your Business
            </Text>
          </div>

          <Paper
            shadow="xl"
            p="xl"
            radius="lg"
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "rgba(255, 255, 255, 0.95)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255, 255, 255, 0.2)",
            }}
          >
            {children}
          </Paper>

          <Text
            size="sm"
            style={{
              color: "rgba(255, 255, 255, 0.7)",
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
