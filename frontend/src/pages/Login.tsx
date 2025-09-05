import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Stack,
  TextInput,
  PasswordInput,
  Button,
  Text,
  Anchor,
  Alert,
  Title,
  Group,
  Checkbox,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { IconAlertCircle } from "@tabler/icons-react";
import AuthLayout from "../components/layout/AuthLayout";
import { useAuth } from "../store/AuthContext";

interface LoginForm {
  email: string;
  password: string;
  rememberMe: boolean;
}

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();

  const form = useForm<LoginForm>({
    initialValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
    validate: {
      email: (value) => (/^\S+@\S+$/.test(value) ? null : "Invalid email"),
      password: (value) =>
        value.length < 6 ? "Password must be at least 6 characters" : null,
    },
  });

  const handleSubmit = async (values: LoginForm) => {
    setLoading(true);
    setError("");

    try {
      await login(values.email, values.password);
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <Stack gap="lg">
        <Title
          order={2}
          ta="center"
          mb="md"
          c="var(--mantine-primary-color-filled)"
        >
          Sign In
        </Title>

        {error && (
          <Alert
            icon={<IconAlertCircle size={16} />}
            color="red"
            variant="filled"
          >
            {error}
          </Alert>
        )}

        <form onSubmit={form.onSubmit(handleSubmit)}>
          <Stack gap="md">
            <TextInput
              label="Email"
              placeholder="your@email.com"
              required
              {...form.getInputProps("email")}
            />

            <PasswordInput
              label="Password"
              placeholder="Your password"
              required
              {...form.getInputProps("password")}
            />

            {/* <Group justify="space-between" mt="md">
              <Checkbox
                label="Remember me"
                {...form.getInputProps("rememberMe", { type: "checkbox" })}
              />
              <Anchor component={Link} to="/forgot-password" size="sm">
                Forgot password?
              </Anchor>
            </Group> */}

            <Button type="submit" fullWidth mt="md" loading={loading} size="md">
              Sign In
            </Button>
          </Stack>
        </form>

        {/* <Text ta="center" mt="md">
          Don't have an account?{" "}
          <Anchor component={Link} to="/register" fw={500}>
            Sign up
          </Anchor>
        </Text> */}

        {/* Demo credentials */}
        {/* <Alert color="blue" variant="light" mt="lg">
          <Text size="sm" fw={500} mb="xs">
            Demo Credentials:
          </Text>
          <Text size="sm">Email: test@example.com</Text>
          <Text size="sm">Password: password</Text>
        </Alert> */}
      </Stack>
    </AuthLayout>
  );
}
