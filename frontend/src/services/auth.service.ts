import apiUtils from "../utils/api.util";
import { setTokens, clearTokens } from "../utils/api.util";

// Types for Auth Service
export interface User {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  company: {
    id: number;
    name: string;
  };
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  tokens: {
    access: string;
    refresh: string;
  };
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName: string;
}

export interface RegisterResponse {
  user: User;
  tokens: {
    access: string;
    refresh: string;
  };
}

export interface RefreshTokenRequest {
  refresh: string;
}

export interface RefreshTokenResponse {
  access: string;
}

export interface PasswordResetRequest {
  email: string;
}

export interface PasswordResetConfirmRequest {
  token: string;
  password: string;
}

export interface ChangePasswordRequest {
  old_password: string;
  new_password: string;
}

class AuthService {
  /**
   * Login user
   */
  async login(
    credentials: LoginRequest
  ): Promise<{ user: User; tokens: { access: string; refresh: string } }> {
    try {
      const response = await apiUtils.post<LoginResponse>(
        "/auth/login/",
        credentials
      );

      const result = response.data || (response as any);

      // Store tokens in localStorage
      if (result.tokens) {
        setTokens(result.tokens.access, result.tokens.refresh);
      }

      return result;
    } catch (error: any) {
      console.error("Login error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.data?.detail ||
        "Login failed. Please check your credentials.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Register new user
   */
  async register(
    userData: RegisterRequest
  ): Promise<{ user: User; tokens: { access: string; refresh: string } }> {
    try {
      // Backend expects username field, using email as username
      const registrationData = {
        ...userData,
        username: userData.email, // Use email as username
        company_name: userData.companyName, // Backend expects snake_case
        first_name: userData.firstName, // Backend expects snake_case
        last_name: userData.lastName, // Backend expects snake_case
      };

      const response = await apiUtils.post<RegisterResponse>(
        "/auth/register/",
        registrationData
      );

      const result = response.data || (response as any);

      // Store tokens in localStorage
      if (result.tokens) {
        setTokens(result.tokens.access, result.tokens.refresh);
      }

      return result;
    } catch (error: any) {
      console.error("Registration error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.data?.detail ||
        "Registration failed. Please try again.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Logout user
   */
  async logout(): Promise<void> {
    try {
      // Clear tokens from localStorage
      clearTokens();

      // Optionally call logout endpoint if available
      // await apiUtils.post('/auth/logout/');
    } catch (error: any) {
      console.error("Logout error:", error);
      // Even if API call fails, clear local tokens
      clearTokens();
    }
  }

  /**
   * Refresh access token
   */
  async refreshToken(refreshToken: string): Promise<string> {
    try {
      const response = await apiUtils.post<RefreshTokenResponse>(
        "/auth/refresh/",
        {
          refresh: refreshToken,
        }
      );

      const result = response.data || (response as any);
      const newAccessToken = result.access;

      // Update access token in localStorage
      setTokens(newAccessToken);

      return newAccessToken;
    } catch (error: any) {
      console.error("Token refresh error:", error);

      // Clear tokens if refresh fails
      clearTokens();

      throw new Error("Token refresh failed. Please log in again.");
    }
  }

  /**
   * Get user profile
   */
  async getUserProfile(): Promise<User> {
    try {
      const response = await apiUtils.get<User>("/auth/profile/");

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Get profile error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to fetch user profile.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Update user profile
   */
  async updateProfile(profileData: Partial<User>): Promise<User> {
    try {
      const response = await apiUtils.patch<User>(
        "/auth/profile/",
        profileData
      );

      return response.data || (response as any);
    } catch (error: any) {
      console.error("Update profile error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to update profile.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Change password
   */
  async changePassword(passwordData: ChangePasswordRequest): Promise<void> {
    try {
      await apiUtils.post("/auth/change-password/", passwordData);
    } catch (error: any) {
      console.error("Change password error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to change password.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Request password reset
   */
  async requestPasswordReset(email: string): Promise<void> {
    try {
      await apiUtils.post("/auth/password-reset/", { email });
    } catch (error: any) {
      console.error("Password reset request error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to send password reset email.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Confirm password reset
   */
  async confirmPasswordReset(token: string, password: string): Promise<void> {
    try {
      await apiUtils.post("/auth/password-reset-confirm/", { token, password });
    } catch (error: any) {
      console.error("Password reset confirm error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to reset password.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Verify email
   */
  async verifyEmail(token: string): Promise<void> {
    try {
      await apiUtils.post("/auth/verify-email/", { token });
    } catch (error: any) {
      console.error("Email verification error:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to verify email.";

      throw new Error(errorMessage);
    }
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    const token = localStorage.getItem("accessToken");
    return !!token;
  }

  /**
   * Get current access token
   */
  getAccessToken(): string | null {
    return localStorage.getItem("accessToken");
  }

  /**
   * Get current refresh token
   */
  getRefreshToken(): string | null {
    return localStorage.getItem("refreshToken");
  }
}

// Export singleton instance
export const authService = new AuthService();
export default authService;
