import {
  createContext,
  useContext,
  useReducer,
  useEffect,
  ReactNode,
} from "react";
import { notifications } from "@mantine/notifications";
import { apiClient } from "../utils/api.util";

// Types
interface User {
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

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

type AuthAction =
  | { type: "AUTH_START" }
  | {
      type: "AUTH_SUCCESS";
      payload: { user: User; accessToken: string; refreshToken: string };
    }
  | { type: "AUTH_ERROR" }
  | { type: "LOGOUT" }
  | {
      type: "SET_TOKENS";
      payload: { accessToken: string; refreshToken: string };
    };

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<boolean>;
  register: (userData: RegisterData) => Promise<boolean>;
  logout: () => void;
  refreshAuth: () => Promise<boolean>;
}

interface RegisterData {
  username?: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName: string;
}

// Initial state
const initialState: AuthState = {
  user: null,
  accessToken: localStorage.getItem("accessToken"),
  refreshToken: localStorage.getItem("refreshToken"),
  isAuthenticated: !!localStorage.getItem("accessToken"), // Set to true if token exists
  isLoading: true, // Start with loading true to check token validity
};

// Reducer
function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case "AUTH_START":
      return {
        ...state,
        isLoading: true,
      };
    case "AUTH_SUCCESS":
      return {
        ...state,
        user: action.payload.user,
        accessToken: action.payload.accessToken,
        refreshToken: action.payload.refreshToken,
        isAuthenticated: true,
        isLoading: false,
      };
    case "AUTH_ERROR":
      return {
        ...state,
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isLoading: false,
      };
    case "LOGOUT":
      return {
        ...state,
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isLoading: false,
      };
    case "SET_TOKENS":
      return {
        ...state,
        accessToken: action.payload.accessToken,
        refreshToken: action.payload.refreshToken,
        isAuthenticated: true,
        isLoading: false, // Stop loading when tokens are set
      };
    default:
      return state;
  }
}

// Context
const AuthContext = createContext<AuthContextType | null>(null);

// Provider
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Initialize authentication on app start
  useEffect(() => {
    const initializeAuth = async () => {
      const storedAccessToken = localStorage.getItem("accessToken");
      const storedRefreshToken = localStorage.getItem("refreshToken");

      if (storedAccessToken && storedRefreshToken) {
        // Try to fetch user profile to verify token validity
        try {
          const response = await apiClient.get("/auth/profile/");

          dispatch({
            type: "AUTH_SUCCESS",
            payload: {
              user: response.data,
              accessToken: storedAccessToken,
              refreshToken: storedRefreshToken,
            },
          });
        } catch (error) {
          // Token might be invalid, try to refresh
          console.log("Access token expired, attempting refresh...");
          const refreshSuccess = await refreshAuth();
          if (!refreshSuccess) {
            // Refresh failed, clear tokens and show as logged out
            dispatch({ type: "AUTH_ERROR" });
          }
        }
      } else {
        // No tokens found, user is not authenticated
        dispatch({ type: "AUTH_ERROR" });
      }
    };

    initializeAuth();
  }, []);

  // Update localStorage when tokens change
  useEffect(() => {
    if (state.accessToken) {
      localStorage.setItem("accessToken", state.accessToken);
    } else {
      localStorage.removeItem("accessToken");
    }

    if (state.refreshToken) {
      localStorage.setItem("refreshToken", state.refreshToken);
    } else {
      localStorage.removeItem("refreshToken");
    }
  }, [state.accessToken, state.refreshToken]);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      dispatch({ type: "AUTH_START" });

      console.log("Attempting login with:", {
        email,
        baseURL: apiClient.defaults.baseURL,
      });

      const response = await apiClient.post("/auth/login/", {
        username: email, // Backend expects username field, but we're using email as username
        password,
      });

      console.log("Login response:", response.data);

      const { user, tokens } = response.data;

      dispatch({
        type: "AUTH_SUCCESS",
        payload: {
          user,
          accessToken: tokens.access,
          refreshToken: tokens.refresh,
        },
      });

      notifications.show({
        title: "Login Successful",
        message: `Welcome back, ${user.firstName}!`,
        color: "green",
      });

      return true;
    } catch (error: any) {
      dispatch({ type: "AUTH_ERROR" });
      console.error("Login error:", error.response?.data || error.message);

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Login failed. Please check your credentials.";

      notifications.show({
        title: "Login Failed",
        message: errorMessage,
        color: "red",
      });

      return false;
    }
  };

  const register = async (userData: RegisterData): Promise<boolean> => {
    try {
      dispatch({ type: "AUTH_START" });

      // Backend expects username field, using email as username
      const registrationData = {
        ...userData,
        username: userData.email, // Use email as username
        company_name: userData.companyName, // Backend expects snake_case
        first_name: userData.firstName, // Backend expects snake_case
        last_name: userData.lastName, // Backend expects snake_case
      };

      const response = await apiClient.post(
        "/auth/register/",
        registrationData
      );

      const { user, tokens } = response.data;

      dispatch({
        type: "AUTH_SUCCESS",
        payload: {
          user,
          accessToken: tokens.access,
          refreshToken: tokens.refresh,
        },
      });

      notifications.show({
        title: "Registration Successful",
        message: `Welcome to Sales Forecast Platform, ${user.firstName}!`,
        color: "green",
      });

      return true;
    } catch (error: any) {
      dispatch({ type: "AUTH_ERROR" });

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Registration failed. Please try again.";

      notifications.show({
        title: "Registration Failed",
        message: errorMessage,
        color: "red",
      });

      return false;
    }
  };

  const logout = () => {
    dispatch({ type: "LOGOUT" });
    notifications.show({
      title: "Logged Out",
      message: "You have been successfully logged out.",
      color: "blue",
    });
  };

  const refreshAuth = async (): Promise<boolean> => {
    try {
      const currentRefreshToken =
        state.refreshToken || localStorage.getItem("refreshToken");
      if (!currentRefreshToken) {
        console.log("No refresh token available");
        return false;
      }

      console.log("Attempting to refresh access token...");
      const response = await apiClient.post("/auth/refresh/", {
        refresh: currentRefreshToken,
      });

      const newAccessToken = response.data.access;

      // Update localStorage immediately
      localStorage.setItem("accessToken", newAccessToken);

      // Try to get user profile with new token
      try {
        const profileResponse = await apiClient.get("/auth/profile/", {
          headers: { Authorization: `Bearer ${newAccessToken}` },
        });

        dispatch({
          type: "AUTH_SUCCESS",
          payload: {
            user: profileResponse.data,
            accessToken: newAccessToken,
            refreshToken: currentRefreshToken,
          },
        });

        console.log("Token refresh and profile fetch successful");
        return true;
      } catch (profileError) {
        console.error(
          "Failed to fetch profile after token refresh:",
          profileError
        );
        dispatch({
          type: "SET_TOKENS",
          payload: {
            accessToken: newAccessToken,
            refreshToken: currentRefreshToken,
          },
        });
        return true; // Token refresh succeeded even if profile fetch failed
      }
    } catch (error) {
      console.error("Token refresh failed:", error);
      dispatch({ type: "AUTH_ERROR" });
      return false;
    }
  };

  const contextValue: AuthContextType = {
    ...state,
    login,
    register,
    logout,
    refreshAuth,
  };

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  );
}

// Hook
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
