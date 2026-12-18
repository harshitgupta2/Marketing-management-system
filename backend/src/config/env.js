import "./loadEnv.js";

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || "development",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  llmApiKey: process.env.LLM_API_KEY || "",
  llmApiUrl: process.env.LLM_API_URL || "",
  llmModel: process.env.LLM_MODEL || "",
  groqApiKey: process.env.GROQ_API_KEY || "",
};

export function assertRuntimeEnv() {
  if (process.env.VITEST) return;
  const required = ["DATABASE_URL", "JWT_SECRET", "DEMO_MARKETING_PASSWORD", "DEMO_ADVISOR_PASSWORD"];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}`);
  }
}
