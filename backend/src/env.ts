import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().default(8080),
  JWT_SECRET: z.string().min(20),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),

  COMETCHAT_APP_ID: z.string().min(1),
  COMETCHAT_REGION: z.string().min(1),
  COMETCHAT_REST_API_KEY: z.string().min(1),
});

export const env = EnvSchema.parse(process.env);

