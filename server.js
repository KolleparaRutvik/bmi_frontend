import express from "express";
import cors from "cors";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, "data", "patients.json");
const PORT = process.env.PORT || 8080;

const app = express();

app.use(cors());
app.use(express.json());

async function readPatients() {
  try {
    const data = await fs.readFile(DATA_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    if (error.code === "ENOENT") {
      await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
      await fs.writeFile(DATA_FILE, "[]", "utf8");
      return [];
    }
    throw error;
  }
}

async function writePatients(patients) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(patients, null, 2), "utf8");
}

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/patients", async (_req, res) => {
  try {
    const patients = await readPatients();
    res.json(patients);
  } catch (error) {
    console.error("Failed to read patients:", error);
    res.status(500).json({ error: "Unable to load patients" });
  }
});

app.post("/api/patients", async (req, res) => {
  try {
    const payload = req.body || {};
    const patient = {
      id: payload.id || Date.now(),
      name: payload.name || "Anonymous",
      age: payload.age ?? "—",
      gender: payload.gender ?? "Unknown",
      bmi: payload.bmi ?? null,
      category: payload.category ?? "Unknown",
      risk: payload.risk ?? "Routine",
      date: payload.date ?? new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      createdAt: new Date().toISOString(),
      ...payload,
    };

    const patients = await readPatients();
    const updatedPatients = [patient, ...patients].slice(0, 50);
    await writePatients(updatedPatients);

    res.status(201).json(patient);
  } catch (error) {
    console.error("Failed to save patient:", error);
    res.status(500).json({ error: "Unable to save patient" });
  }
});

app.listen(PORT, () => {
  console.log(`BMI backend running on http://localhost:${PORT}`);
});
