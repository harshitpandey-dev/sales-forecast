import { useState, useCallback, useEffect, useRef } from "react";
import {
  Title,
  Text,
  Button,
  Group,
  Stack,
  Card,
  Badge,
  Table,
  ScrollArea,
  Center,
  ActionIcon,
  Stepper,
  ThemeIcon,
  Grid,
  Alert,
  List,
} from "@mantine/core";
import { Dropzone, MIME_TYPES } from "@mantine/dropzone";
import { notifications } from "@mantine/notifications";
import {
  IconUpload,
  IconX,
  IconCheck,
  IconAlertCircle,
  IconCloudUpload,
  IconDownload,
  IconFileCheck,
  IconFileX,
  IconFileText,
  IconFile,
} from "@tabler/icons-react";
import { useAuth } from "../store/AuthContext";
import * as XLSX from "xlsx";
import { uploadService } from "../services";
import type { UploadResult, UploadHistory } from "../services/upload.service";

export default function UploadPage() {
  const { accessToken } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [uploadHistory, setUploadHistory] = useState<UploadHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processingSteps = [
    "Uploading file...",
    "Checking headers & validations...",
    "Validating row count",
    "Running data checks...",
    "Processing complete",
  ];

  // Load upload history on component mount
  useEffect(() => {
    loadUploadHistory();
  }, []);

  const loadUploadHistory = async () => {
    if (!accessToken) return;

    setHistoryLoading(true);
    try {
      const uploadHistoryData = await uploadService.getUploadHistory();
      setUploadHistory(uploadHistoryData || []);
    } catch (error) {
      console.error("Error loading upload history:", error);
      notifications.show({
        title: "Error",
        message: "Failed to load upload history",
        color: "red",
        icon: <IconX size={16} />,
      });
    } finally {
      setHistoryLoading(false);
    }
  };

  // Validate Excel file structure before upload
  const validateExcelFile = (
    file: File
  ): Promise<{ valid: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: "binary" });

          // Check if 'Sales Data' sheet exists
          if (!workbook.SheetNames.includes("Sales Data")) {
            resolve({
              valid: false,
              error:
                'Missing "Sales Data" sheet. Please use the template from our system.',
            });
            return;
          }

          // Check if metadata sheet exists (template validation)
          if (!workbook.SheetNames.includes("__metadata__")) {
            resolve({
              valid: false,
              error:
                "Invalid template. Please download the template from our system.",
            });
            return;
          }

          const worksheet = workbook.Sheets["Sales Data"];
          const headers = XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
          })[0] as string[];

          console.log({ headers });

          const expectedHeaders = [
            "date",
            "invoice_number",
            "customer",
            "item",
            "quantity",
            "unit",
            "rate",
            "total_value",
          ];

          // Check headers
          const headerMismatch = expectedHeaders.some(
            (expected, index) =>
              headers[index]?.toLowerCase() !== expected.toLowerCase()
          );

          if (headerMismatch) {
            resolve({
              valid: false,
              error:
                "Invalid headers. Please use the exact template structure.",
            });
            return;
          }

          // Check row count (excluding header)
          const allData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          const dataRows = allData
            .slice(1)
            .filter(
              (row) =>
                Array.isArray(row) &&
                row.some((cell) => cell !== null && cell !== "")
            );

          if (dataRows.length > 10000) {
            resolve({
              valid: false,
              error: `Too many rows. Maximum 10,000 rows allowed, found ${dataRows.length} rows.`,
            });
            return;
          }

          resolve({ valid: true });
        } catch (error) {
          resolve({ valid: false, error: "Invalid Excel file format." });
        }
      };
      reader.readAsBinaryString(file);
    });
  };

  const handleFileSelect = useCallback(async (files: File[]) => {
    const selectedFile = files[0];
    setUploadResult(null);
    setActiveStep(0);

    // Validate file type
    if (
      !selectedFile.name.endsWith(".xlsx") &&
      !selectedFile.name.endsWith(".xls")
    ) {
      notifications.show({
        title: "Invalid File Type",
        message: "Only Excel files (.xlsx, .xls) are allowed.",
        color: "red",
        icon: <IconX size={16} />,
      });
      return;
    }

    // Validate file structure
    const validation = await validateExcelFile(selectedFile);
    if (!validation.valid) {
      notifications.show({
        title: "File Validation Failed",
        message: validation.error || "Invalid file structure.",
        color: "red",
        icon: <IconX size={16} />,
      });
      return;
    }

    setFile(selectedFile);
    notifications.show({
      title: "File Selected",
      message: `${selectedFile.name} is ready for upload`,
      color: "green",
      icon: <IconCheck size={16} />,
    });
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect([file]);
    }
  };

  const handleDrop = (files: File[]) => {
    handleFileSelect(files);
  };

  const downloadTemplate = async () => {
    try {
      if (!accessToken) {
        notifications.show({
          title: "Authentication Required",
          message: "Please log in to download the template.",
          color: "red",
          icon: <IconX size={16} />,
        });
        return;
      }

      await uploadService.downloadTemplate();

      notifications.show({
        title: "Template Downloaded",
        message: "Excel template has been downloaded successfully",
        color: "green",
        icon: <IconCheck size={16} />,
      });
    } catch (error) {
      let errorMessage =
        "Error downloading template. Please check your connection.";

      if (error instanceof Error) {
        if (error.message.includes("Authentication failed")) {
          errorMessage =
            "Authentication failed. Please refresh the page and log in again.";
        } else if (error.message.includes("No access token")) {
          errorMessage = "Please log in to download the template.";
        }
      }

      notifications.show({
        title: "Download Error",
        message: errorMessage,
        color: "red",
        icon: <IconX size={16} />,
      });
      console.error("Template download error:", error);
    }
  };

  const uploadFile = async () => {
    if (!file) return;

    if (!accessToken) {
      notifications.show({
        title: "Authentication Required",
        message: "Please log in to upload files.",
        color: "red",
        icon: <IconX size={16} />,
      });
      return;
    }

    setIsProcessing(true);
    setActiveStep(0);

    try {
      // Step 1: Uploading
      setActiveStep(0);
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Step 2: Checking headers
      setActiveStep(1);
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Step 3: Validating row count
      setActiveStep(2);
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Step 4: Running data checks
      setActiveStep(3);
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const result = await uploadService.uploadFile(file);

      // Step 5: Complete
      setActiveStep(4);
      setUploadResult(result);
      loadUploadHistory(); // Refresh history

      notifications.show({
        title: "Upload Successful",
        message: `Processed ${result.total_rows} rows. ${result.valid_rows} accepted, ${result.error_rows} rejected.`,
        color: "green",
        icon: <IconCheck size={16} />,
      });
    } catch (error) {
      setActiveStep(0);

      let errorMessage = "Upload failed. Please try again.";
      if (error instanceof Error) {
        errorMessage = error.message;
      }

      notifications.show({
        title: "Upload Failed",
        message: errorMessage,
        color: "red",
        icon: <IconX size={16} />,
      });
      console.error("Upload error:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadErrorReport = async (uploadId: number) => {
    if (!accessToken) {
      notifications.show({
        title: "Authentication Required",
        message: "Please log in to download error reports.",
        color: "red",
        icon: <IconX size={16} />,
      });
      return;
    }

    try {
      await uploadService.downloadErrorReport(uploadId);

      notifications.show({
        title: "Error Report Downloaded",
        message: "Error report has been downloaded successfully",
        color: "green",
        icon: <IconCheck size={16} />,
      });
    } catch (error) {
      notifications.show({
        title: "Download Failed",
        message: "Error downloading error report. Please try again.",
        color: "red",
        icon: <IconX size={16} />,
      });
      console.error("Error downloading error report:", error);
    }
  };

  const downloadOriginalFile = async (uploadId: number) => {
    if (!accessToken) {
      notifications.show({
        title: "Authentication Required",
        message: "Please log in to download files.",
        color: "red",
        icon: <IconX size={16} />,
      });
      return;
    }

    try {
      await uploadService.downloadOriginalFile(uploadId);

      notifications.show({
        title: "Original File Downloaded",
        message: "Original Excel file has been downloaded successfully",
        color: "green",
        icon: <IconCheck size={16} />,
      });
    } catch (error) {
      notifications.show({
        title: "Download Failed",
        message: "Error downloading original file. Please try again.",
        color: "red",
        icon: <IconX size={16} />,
      });
      console.error("Error downloading original file:", error);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, rgb(248, 250, 252) 0%, rgb(255, 255, 255) 50%, rgb(239, 246, 255) 100%)",
        padding: "24px",
      }}
    >
      <div style={{ maxWidth: "1400px", margin: "0 auto" }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "32px",
          }}
        >
          <div>
            <Title
              order={1}
              style={{
                fontSize: "2rem",
                fontWeight: "bold",
                color: "rgb(15, 23, 42)",
                marginBottom: "4px",
              }}
            >
              Upload Sales Data
            </Title>
            <Text style={{ color: "rgb(100, 116, 139)" }}>
              Import your sales data using our Excel template
            </Text>
          </div>
          <Button
            leftSection={<IconDownload size={16} />}
            variant="outline"
            onClick={downloadTemplate}
            style={{
              borderColor: "rgb(196, 181, 253)",
              color: "rgb(124, 58, 237)",
            }}
          >
            Download Template
          </Button>
        </div>

        {/* Main Content - Two Column Layout */}
        <Grid mb="xl">
          {/* Left Column - Upload Zone */}
          <Grid.Col span={{ base: 12, md: 8 }}>
            {/* Upload Section */}
            <Card
              withBorder
              radius="md"
              mb="xl"
              style={{
                boxShadow:
                  "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
                border: "none",
                backgroundColor: "rgba(255, 255, 255, 0.8)",
                backdropFilter: "blur(8px)",
              }}
            >
              <Card.Section p="lg" pb="sm">
                <Group gap="sm" mb="sm">
                  <IconFileText
                    size={20}
                    style={{ color: "rgb(124, 58, 237)" }}
                  />
                  <Text fw={600} size="xl">
                    Sales Register Upload
                  </Text>
                </Group>
                <Text size="sm" c="dimmed" mb="md">
                  Upload an Excel file using our template format. The file will
                  be validated for correct structure and data types before
                  processing.
                </Text>
              </Card.Section>

              <Card.Section p="lg">
                {/* File Upload Zone */}
                {!file ? (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={handleFileInput}
                      style={{ display: "none" }}
                    />
                    <Dropzone
                      onDrop={handleDrop}
                      onReject={(files) =>
                        notifications.show({
                          title: "File Rejected",
                          message: `File rejected: ${files[0].errors[0].message}`,
                          color: "red",
                          icon: <IconX size={16} />,
                        })
                      }
                      maxSize={10 * 1024 * 1024} // 10MB
                      accept={[MIME_TYPES.xlsx, "application/vnd.ms-excel"]}
                      multiple={false}
                      disabled={isProcessing}
                      style={{
                        border: "2px dashed rgb(196, 181, 253)",
                        borderRadius: "12px",
                        padding: "48px",
                        textAlign: "center",
                        cursor: "pointer",
                        transition: "border-color 0.2s",
                      }}
                    >
                      <Group justify="center" style={{ pointerEvents: "none" }}>
                        <div style={{ textAlign: "center" }}>
                          <div
                            style={{
                              width: "64px",
                              height: "64px",
                              backgroundColor: "rgb(239, 233, 255)",
                              borderRadius: "50%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              margin: "0 auto 16px",
                            }}
                          >
                            <IconUpload
                              size={32}
                              style={{ color: "rgb(124, 58, 237)" }}
                            />
                          </div>
                          <Text
                            size="lg"
                            fw={600}
                            style={{
                              color: "rgb(51, 65, 85)",
                              marginBottom: "8px",
                            }}
                          >
                            Upload Sales Register Excel
                          </Text>
                          <Text size="sm" c="dimmed" mb="lg">
                            Drag and drop your Excel file here, or click to
                            browse
                          </Text>
                          <Button
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                            style={{
                              borderColor: "rgb(124, 58, 237)",
                              color: "rgb(124, 58, 237)",
                            }}
                          >
                            Choose File
                          </Button>
                        </div>
                      </Group>
                    </Dropzone>
                  </div>
                ) : (
                  <Card
                    style={{
                      border: "2px solid rgb(196, 181, 253)",
                      backgroundColor: "rgb(239, 233, 255)",
                    }}
                  >
                    <Card.Section p="md">
                      <Group justify="space-between">
                        <Group gap="sm">
                          <IconFileCheck
                            size={32}
                            style={{ color: "rgb(124, 58, 237)" }}
                          />
                          <div>
                            <Text fw={600} style={{ color: "rgb(51, 65, 85)" }}>
                              {file.name}
                            </Text>
                            <Text size="sm" c="dimmed">
                              {(file.size / 1024).toFixed(1)} KB
                            </Text>
                          </div>
                        </Group>
                        {!isProcessing && (
                          <ActionIcon
                            variant="ghost"
                            onClick={() => setFile(null)}
                            style={{ color: "rgb(124, 58, 237)" }}
                          >
                            <IconX size={16} />
                          </ActionIcon>
                        )}
                      </Group>
                    </Card.Section>
                  </Card>
                )}

                {/* Upload Button */}
                {file && !isProcessing && (
                  <Center mt="lg">
                    <Button
                      size="lg"
                      onClick={uploadFile}
                      disabled={!file || isProcessing}
                      loading={isProcessing}
                      leftSection={<IconCloudUpload size={20} />}
                      style={{
                        background:
                          "linear-gradient(to right, rgb(124, 58, 237), rgb(37, 99, 235))",
                        border: "none",
                      }}
                    >
                      {isProcessing ? "Processing..." : "Upload & Process File"}
                    </Button>
                  </Center>
                )}
              </Card.Section>
            </Card>

            {/* Results Section */}
            {uploadResult && (
              <Grid mb="xl">
                {/* Accepted Data */}
                <Grid.Col span={{ base: 12, md: 6 }}>
                  <Card withBorder radius="md" p="lg" h="100%">
                    <Group justify="space-between" mb="md">
                      <Group gap="xs">
                        <ThemeIcon color="green" variant="light" size="lg">
                          <IconCheck size={16} />
                        </ThemeIcon>
                        <Text fw={600} size="lg">
                          Accepted Data
                        </Text>
                      </Group>
                    </Group>

                    <Stack gap="md">
                      <Group justify="space-between">
                        <Text size="sm" c="dimmed">
                          Rows accepted:
                        </Text>
                        <Badge color="green" variant="light">
                          {uploadResult.valid_rows}
                        </Badge>
                      </Group>

                      <Group justify="space-between">
                        <Text size="sm" c="dimmed">
                          Records created:
                        </Text>
                        <Badge color="blue" variant="light">
                          {uploadResult.records_created}
                        </Badge>
                      </Group>

                      <Group justify="space-between">
                        <Text size="sm" c="dimmed">
                          Records updated:
                        </Text>
                        <Badge color="orange" variant="light">
                          {uploadResult.records_updated}
                        </Badge>
                      </Group>

                      <Text size="sm" mt="md" c="green">
                        {uploadResult.message}
                      </Text>
                    </Stack>
                  </Card>
                </Grid.Col>

                {/* Rejected Data */}
                <Grid.Col span={{ base: 12, md: 6 }}>
                  <Card withBorder radius="md" p="lg" h="100%">
                    <Group justify="space-between" mb="md">
                      <Group gap="xs">
                        <ThemeIcon color="red" variant="light" size="lg">
                          <IconFileX size={16} />
                        </ThemeIcon>
                        <Text fw={600} size="lg">
                          Rejected Data
                        </Text>
                      </Group>
                    </Group>

                    <Stack gap="md">
                      <Group justify="space-between">
                        <Text size="sm" c="dimmed">
                          Rows rejected:
                        </Text>
                        <Badge color="red" variant="light">
                          {uploadResult.error_rows}
                        </Badge>
                      </Group>

                      {uploadResult.has_errors && uploadResult.audit_log_id && (
                        <Button
                          variant="outline"
                          size="sm"
                          leftSection={<IconDownload size={14} />}
                          onClick={() =>
                            downloadErrorReport(uploadResult.audit_log_id!)
                          }
                        >
                          Download Error Report
                        </Button>
                      )}

                      {uploadResult.error_rows === 0 && (
                        <Text size="sm" c="green">
                          No errors found - all data was accepted!
                        </Text>
                      )}
                    </Stack>
                  </Card>
                </Grid.Col>
              </Grid>
            )}
          </Grid.Col>

          {/* Right Column - Sidebar */}
          <Grid.Col span={{ base: 12, md: 4 }}>
            <Card
              withBorder
              radius="md"
              p="lg"
              style={{
                position: "sticky",
                top: "24px",
                backgroundColor: "rgba(255, 255, 255, 0.9)",
                backdropFilter: "blur(8px)",
              }}
            >
              {isProcessing ? (
                <>
                  <Text fw={600} mb="md">
                    Processing Steps
                  </Text>
                  <Stepper active={activeStep} orientation="vertical">
                    {processingSteps.map((step, index) => (
                      <Stepper.Step
                        key={index}
                        label={step}
                        description={
                          index === activeStep
                            ? "Processing..."
                            : index < activeStep
                            ? "Completed"
                            : "Pending"
                        }
                      />
                    ))}
                  </Stepper>
                </>
              ) : (
                <>
                  <Text fw={600} mb="md">
                    Upload Instructions
                  </Text>
                  <Alert
                    color="blue"
                    icon={<IconAlertCircle size={16} />}
                    mb="md"
                  >
                    <Text size="sm" fw={500} mb="xs">
                      How to Upload:
                    </Text>
                    <List spacing="xs" size="sm">
                      <List.Item>
                        Download the Excel template using the button above
                      </List.Item>
                      <List.Item>
                        Fill in your sales data in the provided format
                      </List.Item>
                      <List.Item>Upload the completed file below</List.Item>
                      <List.Item>
                        Review the results and fix any errors if needed
                      </List.Item>
                    </List>
                  </Alert>
                </>
              )}

              {/* Quick Help */}
              <div style={{ marginTop: "24px" }}>
                <Text fw={600} mb="sm" size="sm">
                  Need Help?
                </Text>
                <Text size="xs" c="dimmed" mb="sm">
                  Make sure your Excel file follows the template structure
                  exactly. All headers must match and data types must be
                  correct.
                </Text>
                <Alert color="yellow">
                  <Text size="xs">
                    <strong>Hard Stops:</strong> Wrong headers, &gt;10k rows,
                    invalid data types
                  </Text>
                </Alert>
              </div>
            </Card>
          </Grid.Col>
        </Grid>

        {/* Upload History - Full Width */}
        <Card withBorder radius="md" p="lg">
          <Group justify="space-between" mb="md">
            <Text fw={600} size="lg">
              Upload History
            </Text>
            <Button variant="subtle" size="sm" onClick={loadUploadHistory}>
              Refresh
            </Button>
          </Group>

          {historyLoading ? (
            <Center py="xl">
              <Text>Loading history...</Text>
            </Center>
          ) : uploadHistory.length === 0 ? (
            <Center py="xl">
              <Text c="dimmed">No upload history found</Text>
            </Center>
          ) : (
            <ScrollArea>
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Filename</Table.Th>
                    <Table.Th>Uploaded By</Table.Th>
                    <Table.Th>Date</Table.Th>
                    <Table.Th>Total Rows</Table.Th>
                    <Table.Th>Accepted</Table.Th>
                    <Table.Th>Rejected</Table.Th>
                    <Table.Th>Actions</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {uploadHistory.map((upload) => (
                    <Table.Tr key={upload.id}>
                      <Table.Td>{upload.filename}</Table.Td>
                      <Table.Td>{upload.user}</Table.Td>
                      <Table.Td>
                        {new Date(upload.created_at).toLocaleDateString()}
                      </Table.Td>
                      <Table.Td>{upload.total_rows}</Table.Td>
                      <Table.Td>
                        <Badge color="green" variant="light">
                          {upload.accepted_rows}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Badge color="red" variant="light">
                          {upload.rejected_rows}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Group gap="xs">
                          {upload.has_original_file && (
                            <ActionIcon
                              variant="outline"
                              size="sm"
                              onClick={() => downloadOriginalFile(upload.id)}
                              title="Download Original File"
                              color="blue"
                            >
                              <IconFile size={14} />
                            </ActionIcon>
                          )}
                          {upload.rejected_rows > 0 && (
                            <ActionIcon
                              variant="outline"
                              size="sm"
                              onClick={() => downloadErrorReport(upload.id)}
                              title="Download Error Report"
                              color="red"
                            >
                              <IconDownload size={14} />
                            </ActionIcon>
                          )}
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </ScrollArea>
          )}
        </Card>
      </div>
    </div>
  );
}
