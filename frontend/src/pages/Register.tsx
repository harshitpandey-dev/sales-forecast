import { useState } from "react";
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
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { IconAlertCircle } from "@tabler/icons-react";
import AuthLayout from "../components/layout/AuthLayout";
import { useAuth } from "../store/AuthContext";

interface RegisterForm {
  firstName: string;
  lastName: string;
  email: string;
  companyName: string;
  password: string;
  confirmPassword: string;
}

export default function Register() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { register } = useAuth();

  const form = useForm<RegisterForm>({
    initialValues: {
      firstName: "",
      lastName: "",
      email: "",
      companyName: "",
      password: "",
      confirmPassword: "",
    },
    validate: {
      firstName: (value: string) =>
        value.length < 2 ? "First name must be at least 2 characters" : null,
      lastName: (value: string) =>
        value.length < 2 ? "Last name must be at least 2 characters" : null,
      email: (value: string) =>
        /^\S+@\S+$/.test(value) ? null : "Invalid email",
      companyName: (value: string) =>
        value.length < 2 ? "Company name must be at least 2 characters" : null,
      password: (value: string) =>
        value.length < 6 ? "Password must be at least 6 characters" : null,
      confirmPassword: (value: string, values) =>
        value !== values.password ? "Passwords do not match" : null,
    },
  });

  const handleSubmit = async (values: RegisterForm) => {
    setLoading(true);
    setError("");

    try {
      await register({
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        companyName: values.companyName,
        password: values.password,
      });
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Registration failed. Please try again.");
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
          Create Account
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
            <Group grow>
              <TextInput
                label="First Name"
                placeholder="John"
                required
                {...form.getInputProps("firstName")}
              />
              <TextInput
                label="Last Name"
                placeholder="Doe"
                required
                {...form.getInputProps("lastName")}
              />
            </Group>

            <TextInput
              label="Email"
              placeholder="your@email.com"
              required
              {...form.getInputProps("email")}
            />

            <TextInput
              label="Company Name"
              placeholder="Your Company Inc."
              required
              {...form.getInputProps("companyName")}
            />

            <PasswordInput
              label="Password"
              placeholder="Your password"
              required
              {...form.getInputProps("password")}
            />

            <PasswordInput
              label="Confirm Password"
              placeholder="Confirm your password"
              required
              {...form.getInputProps("confirmPassword")}
            />

            <Button type="submit" fullWidth mt="md" loading={loading} size="md">
              Create Account
            </Button>
          </Stack>
        </form>

        <Text ta="center" mt="md">
          Already have an account?{" "}
          <Anchor component={Link} to="/login" fw={500}>
            Sign in
          </Anchor>
        </Text>
      </Stack>
    </AuthLayout>
  );
}
