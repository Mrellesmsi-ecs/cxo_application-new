/**
 * GLOBAL API DEBUGGING
 *
 * Logs failed API requests in the Expo / Metro terminal.
 */

import axios from "node_modules/axios/index.cjs";

axios.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (axios.isAxiosError(error)) {
      const config = error.config;

      const method = (config?.method || "GET").toUpperCase();

      const endpoint = `${config?.baseURL || ""}${config?.url || ""}`;

      const status = error.response?.status;

      if (status === 404) {
        console.error("\n================================");
        console.error("API ERROR: 404 NOT FOUND");
        console.error("================================");
        console.error("Method:", method);
        console.error("Endpoint:", endpoint);
        console.error("Status:", status);
        console.error("Server Response:", error.response?.data);
        console.error("================================\n");
      } else if (error.response) {
        console.error("\n================================");
        console.error("API REQUEST FAILED");
        console.error("================================");
        console.error("Method:", method);
        console.error("Endpoint:", endpoint);
        console.error("Status:", status);
        console.error("Response:", error.response.data);
        console.error("================================\n");
      } else {
        console.error("\n================================");
        console.error("API CONNECTION ERROR");
        console.error("================================");
        console.error("Method:", method);
        console.error("Endpoint:", endpoint);
        console.error("Message:", error.message);
        console.error("================================\n");
      }
    }

    return Promise.reject(error);
  },
);
