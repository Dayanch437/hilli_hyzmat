import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const TOKEN_KEY = "saylan_crm_jwt_token";
const USER_KEY = "saylan_crm_auth_user";

export const sessionStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    }
    return AsyncStorage.getItem(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(key, value);
        return;
      } catch {
        // fall through
      }
    }
    await AsyncStorage.setItem(key, value);
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(key);
        return;
      } catch {
        // fall through
      }
    }
    await AsyncStorage.removeItem(key);
  },

  async saveSession(token: string, userJson: string): Promise<void> {
    await Promise.all([
      this.setItem(TOKEN_KEY, token),
      this.setItem(USER_KEY, userJson),
    ]);
  },

  async loadSession(): Promise<{ token: string | null; userJson: string | null }> {
    const [token, userJson] = await Promise.all([
      this.getItem(TOKEN_KEY),
      this.getItem(USER_KEY),
    ]);
    return { token, userJson };
  },

  async clearSession(): Promise<void> {
    await Promise.all([
      this.removeItem(TOKEN_KEY),
      this.removeItem(USER_KEY),
    ]);
  },
};
