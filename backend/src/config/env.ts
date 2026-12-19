import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const envPath = fileURLToPath(new URL("../../.env", import.meta.url));

// Load backend/.env once relative to this file before any module reads process.env
dotenv.config({ path: envPath, quiet: true });
