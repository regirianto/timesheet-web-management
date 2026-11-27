import { createAuthClient } from "better-auth/react";
import { adminClient, inferAdditionalFields } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    adminClient(),
    inferAdditionalFields({
      user: {
        department: {
          type: "string",
          required: false,
        },
        role: {
          type: "string",
          required: false,
        },
        isActive: {
          type: "boolean",
          required: false,
        },
      },
    }),
  ],
});
