import React, { useEffect, useMemo, useState } from "react";
import { getPatients, savePatient } from "../services/api";

const BMI_THRESHOLDS = {
  general: {
    label: "General population (WHO)",
    underweight: 18.5,
    normal: 25.0,
    overweight: 30.0,
  },
  asian: {
    label: "Asian population (WHO/WPRO)",
    underweight: 18.5,
    normal: 23.0,
    overweight: 25.0,
  },
};

const WAIST_THRESHOLDS_CM = {
  general: { male: 102, female: 88 },
  asian: { male: 90, female: 80 },
};

const FOLLOW_UP = {
  underweight: {
    action: "Nutritional assessment. Refer to a dietitian if weight loss is unintentional or symptoms are present.",
    urgency: "routine",
  },
  normal: {
    action: "No action needed. Continue routine annual screening.",
    urgency: "routine",
  },
  overweight: {
    action: "Lifestyle counselling on diet and activity. Recheck in 6 months.",
    urgency: "routine",
  },
  obese: {
    action: "Clinical referral for a comprehensive weight-management assessment.",
    urgency: "elevated",
  },
};

const FOLLOW_UP_WITH_WAIST_FLAG = {
  overweight: {
    action: "Elevated metabolic risk. Refer for lifestyle intervention and cardiometabolic screening (lipids, glucose).",
    urgency: "elevated",
  },
  obese: {
    action: "High metabolic risk. Priority referral for physician review and metabolic workup.",
    urgency: "high",
  },
};

const BAND_ORDER = ["underweight", "normal", "overweight", "obese"];
const BAND_LABEL = {
  underweight: "Underweight",
  normal: "Normal",
  overweight: "Overweight",
  obese: "Obese",
};
const BAND_COLOR_VAR = {
  underweight: "#0F766E",
  normal: "#14B8A6",
  overweight: "#F59E0B",
  obese: "#EF4444",
};

const PAGE_SIZE = 5;
const INITIAL_HISTORY = [
  { id: 1, name: "Ava Patel", age: 34, gender: "Female", bmi: "23.4", category: "Normal", risk: "Routine", date: "03 Jul 2026" },
  { id: 2, name: "Daniel Lee", age: 41, gender: "Male", bmi: "31.2", category: "Obese", risk: "Elevated", date: "02 Jul 2026" },
];

function toMeters(value, unit, feet, inches) {
  const n = parseFloat(value);
  switch (unit) {
    case "cm":
      return n / 100;
    case "m":
      return n;
    case "ftin": {
      const f = parseFloat(feet) || 0;
      const i = parseFloat(inches) || 0;
      const totalInches = f * 12 + i;
      return totalInches * 0.0254;
    }
    default:
      return NaN;
  }
}

function toKg(value, unit) {
  const n = parseFloat(value);
  if (unit === "kg") return n;
  if (unit === "lb") return n * 0.45359237;
  return NaN;
}

function toCm(value, unit) {
  const n = parseFloat(value);
  if (unit === "cm") return n;
  if (unit === "in") return n * 2.54;
  return NaN;
}

function classifyBmi(bmi, population) {
  const t = BMI_THRESHOLDS[population];
  if (bmi < t.underweight) return "underweight";
  if (bmi < t.normal) return "normal";
  if (bmi < t.overweight) return "overweight";
  return "obese";
}

function isWaistElevated(waistCm, sex, population) {
  if (!Number.isFinite(waistCm)) return null;
  const cutoff = WAIST_THRESHOLDS_CM[population][sex];
  return waistCm >= cutoff;
}

function deriveResult({ heightValue, heightUnit, heightFeet, heightInches, weightValue, weightUnit, waistValue, waistUnit, population, sex }) {
  const heightM = toMeters(heightValue, heightUnit, heightFeet, heightInches);
  const weightKg = toKg(weightValue, weightUnit);
  const waistCm = waistValue === "" ? NaN : toCm(waistValue, waistUnit);
  const bmi = weightKg / (heightM * heightM);
  const band = classifyBmi(bmi, population);
  const waistElevated = isWaistElevated(waistCm, sex, population);
  const metabolicFlag = (band === "overweight" || band === "obese") && waistElevated === true;
  const followUp = metabolicFlag && FOLLOW_UP_WITH_WAIST_FLAG[band] ? FOLLOW_UP_WITH_WAIST_FLAG[band] : FOLLOW_UP[band];
  return { bmi, band, waistCm, waistElevated, metabolicFlag, followUp };
}

function HealthIcon({ type }) {
  if (type === "heart") {
    return (
      <svg viewBox="0 0 24 24" className="icon">
        <path d="M12 21s-6.75-4.35-8.82-8.09C1.7 10.04 2.45 6.96 5.07 5.82c1.85-.82 4.04-.18 5.38 1.36 1.34-1.54 3.53-2.18 5.38-1.36 2.62 1.14 3.37 4.22 1.89 7.09C18.75 16.65 12 21 12 21Z" fill="currentColor" />
      </svg>
    );
  }
  if (type === "pulse") {
    return (
      <svg viewBox="0 0 24 24" className="icon">
        <path d="M3 12h3.2l1.8-4.2 2.2 8 2-5.2 1.5 2.4H21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="icon">
      <path d="M12 3v18M3 12h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function BMIForm() {
  const [patientName, setPatientName] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientGender, setPatientGender] = useState("female");
  const [heightUnit, setHeightUnit] = useState("cm");
  const [heightValue, setHeightValue] = useState("");
  const [heightFeet, setHeightFeet] = useState("");
  const [heightInches, setHeightInches] = useState("");
  const [weightUnit, setWeightUnit] = useState("kg");
  const [weightValue, setWeightValue] = useState("");
  const [waistUnit, setWaistUnit] = useState("cm");
  const [waistValue, setWaistValue] = useState("");
  const [population, setPopulation] = useState("general");
  const [sex, setSex] = useState("female");
  const [submitted, setSubmitted] = useState(false);
  const [history, setHistory] = useState(INITIAL_HISTORY);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    async function loadHistory() {
      try {
        const patients = await getPatients();
        if (Array.isArray(patients) && patients.length > 0) {
          const mapped = patients.map((patient) => ({
            id: patient.id,
            name: patient.name || "Anonymous",
            age: patient.age || "—",
            gender: patient.gender || "Unknown",
            bmi: patient.bmi || "—",
            category: patient.category || "Unknown",
            risk: patient.risk || "Routine",
            date: patient.date || "—",
          }));
          setHistory(mapped);
        }
      } catch (error) {
        console.error("Failed to load patient history", error);
      }
    }

    loadHistory();
  }, []);

  const errors = useMemo(() => {
    const e = [];
    const hM = toMeters(heightValue, heightUnit, heightFeet, heightInches);
    const wKg = toKg(weightValue, weightUnit);
    if (heightUnit === "ftin") {
      if (!(parseFloat(heightFeet) >= 0) && !(parseFloat(heightInches) >= 0)) e.push("Enter height in feet and/or inches.");
    } else if (!(hM > 0)) {
      e.push("Enter a height greater than zero.");
    }
    if (!(wKg > 0)) e.push("Enter a weight greater than zero.");
    if (hM > 2.5) e.push("Height looks implausible — check the unit (cm vs m).");
    if (wKg > 400) e.push("Weight looks implausible — check the unit (kg vs lb).");
    return e;
  }, [heightValue, heightUnit, heightFeet, heightInches, weightValue, weightUnit]);

  const result = useMemo(() => {
    if (!submitted || errors.length > 0) return null;
    return deriveResult({ heightValue, heightUnit, heightFeet, heightInches, weightValue, weightUnit, waistValue, waistUnit, population, sex });
  }, [submitted, errors, heightValue, heightUnit, heightFeet, heightInches, weightValue, weightUnit, waistValue, waistUnit, population, sex]);

  const thresholds = BMI_THRESHOLDS[population];

  const filteredHistory = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return history;
    return history.filter((item) => item.name.toLowerCase().includes(term));
  }, [history, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleHistory = filteredHistory.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  async function handleSubmit(ev) {
    ev.preventDefault();
    setSubmitted(true);

    if (errors.length > 0) return;

    const nextResult = deriveResult({ heightValue, heightUnit, heightFeet, heightInches, weightValue, weightUnit, waistValue, waistUnit, population, sex });
    const category = BAND_LABEL[nextResult.band];
    const record = {
      id: Date.now(),
      name: patientName.trim() || "Anonymous",
      age: patientAge || "—",
      gender: patientGender === "female" ? "Female" : "Male",
      bmi: nextResult.bmi.toFixed(1),
      category,
      risk: nextResult.metabolicFlag ? "Elevated" : "Routine",
      date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    };

    try {
      const savedPatient = await savePatient(record);
      setHistory((prev) => [
        {
          id: savedPatient.id || record.id,
          name: savedPatient.name || record.name,
          age: savedPatient.age || record.age,
          gender: savedPatient.gender || record.gender,
          bmi: savedPatient.bmi || record.bmi,
          category: savedPatient.category || record.category,
          risk: savedPatient.risk || record.risk,
          date: savedPatient.date || record.date,
        },
        ...prev,
      ].slice(0, 12));
      setSearchTerm("");
      setPage(1);
    } catch (error) {
      console.error("Failed to save patient record", error);
    }
  }

  function handleReset() {
    setPatientName("");
    setPatientAge("");
    setPatientGender("female");
    setHeightValue("");
    setHeightFeet("");
    setHeightInches("");
    setWeightValue("");
    setWaistValue("");
    setSubmitted(false);
    setSearchTerm("");
    setPage(1);
  }

  return (
    <div className="dashboard-shell">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap');

        :root {
          --primary: #0F766E;
          --secondary: #14B8A6;
          --bg: #F8FAFC;
          --card: #FFFFFF;
          --text: #1E293B;
          --muted: #64748B;
          --line: #E2E8F0;
          --success: #0F766E;
          --warning: #F59E0B;
          --danger: #EF4444;
          --shadow: 0 20px 50px rgba(15, 23, 42, 0.08);
        }

        * { box-sizing: border-box; }
        body { margin: 0; background: var(--bg); color: var(--text); font-family: 'Poppins', sans-serif; }
        .dashboard-shell {
          min-height: 100vh;
          background: linear-gradient(135deg, #f8fafc 0%, #f0fdfa 100%);
          padding: 30px 20px 40px;
          color: var(--text);
        }
        .dashboard-container {
          max-width: 1400px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }
        .navbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 18px 24px;
          border-radius: 20px;
          background: linear-gradient(90deg, var(--primary) 0%, var(--secondary) 100%);
          color: white;
          box-shadow: var(--shadow);
        }
        .brand-block { display: flex; align-items: center; gap: 12px; }
        .brand-icon { width: 42px; height: 42px; border-radius: 12px; background: rgba(255,255,255,0.18); display: grid; place-items: center; }
        .brand-icon svg { width: 22px; height: 22px; }
        .brand-title { font-size: 1.05rem; font-weight: 700; margin: 0; }
        .brand-subtitle { font-size: 0.78rem; opacity: 0.9; margin-top: 2px; }
        .nav-pill {
          border: 1px solid rgba(255,255,255,0.24);
          padding: 8px 14px;
          border-radius: 999px;
          background: rgba(255,255,255,0.14);
          font-size: 0.88rem;
          font-weight: 500;
        }
        .content-grid {
          display: grid;
          grid-template-columns: 1.05fr 0.95fr;
          gap: 24px;
          align-items: start;
        }
        .card {
          background: var(--card);
          border-radius: 20px;
          padding: 24px;
          box-shadow: var(--shadow);
          border: 1px solid rgba(226,232,240,0.9);
        }
        .section-title {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 18px;
        }
        .section-title .icon-badge {
          width: 40px;
          height: 40px;
          border-radius: 12px;
          background: linear-gradient(135deg, rgba(15,118,110,0.16), rgba(20,184,166,0.12));
          color: var(--primary);
          display: grid;
          place-items: center;
        }
        .section-title h2 { margin: 0; font-size: 1.15rem; font-weight: 700; }
        .section-title p { margin: 2px 0 0; font-size: 0.85rem; color: var(--muted); }
        .section-group {
          border: 1px solid var(--line);
          border-radius: 16px;
          padding: 16px;
          margin-bottom: 16px;
          background: #fcfeff;
        }
        .section-group h3 {
          font-size: 0.95rem;
          margin: 0 0 12px;
          font-weight: 600;
          color: var(--primary);
        }
        .field-grid { display: grid; gap: 12px; }
        .field-grid.two-col { grid-template-columns: 1fr 1fr; }
        .field-grid.three-col { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .field label { font-size: 0.84rem; font-weight: 600; color: var(--text); }
        .input, .select {
          border: 1px solid var(--line);
          border-radius: 12px;
          padding: 12px 14px;
          font-size: 0.95rem;
          background: white;
          color: var(--text);
          transition: 0.2s ease;
          width: 100%;
        }
        .input:focus, .select:focus {
          outline: none;
          border-color: var(--secondary);
          box-shadow: 0 0 0 3px rgba(20,184,166,0.15);
        }
        .input-row { display: flex; gap: 8px; }
        .input-row .input { flex: 1; }
        .radio-group { display: flex; gap: 14px; flex-wrap: wrap; }
        .radio-pill {
          display: flex;
          align-items: center;
          gap: 8px;
          border: 1px solid var(--line);
          border-radius: 999px;
          padding: 9px 12px;
          background: white;
          font-size: 0.9rem;
          color: var(--muted);
          cursor: pointer;
        }
        .radio-pill input { accent-color: var(--secondary); }
        .option-card {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 14px;
          border: 1px solid var(--line);
          border-radius: 14px;
          background: white;
          cursor: pointer;
          transition: transform 0.2s ease, border-color 0.2s ease;
        }
        .option-card:hover { transform: translateY(-1px); border-color: var(--secondary); }
        .option-card input { accent-color: var(--secondary); }
        .btn-row { display: flex; gap: 12px; margin-top: 18px; }
        .btn {
          border: 0;
          border-radius: 14px;
          padding: 12px 16px;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .btn:hover { transform: translateY(-1px); }
        .btn-primary { background: linear-gradient(90deg, var(--primary), var(--secondary)); color: white; box-shadow: 0 12px 24px rgba(15,118,110,0.18); }
        .btn-secondary { background: #f8fafc; color: var(--text); border: 1px solid var(--line); }
        .error-box {
          padding: 12px 14px;
          border-radius: 14px;
          background: #fef2f2;
          color: #b91c1c;
          border: 1px solid #fecaca;
          font-size: 0.9rem;
          margin-bottom: 14px;
        }
        .result-card {
          border-radius: 22px;
          padding: 24px;
          background: linear-gradient(135deg, rgba(15,118,110,0.08), rgba(20,184,166,0.05));
          border: 1px solid rgba(20,184,166,0.15);
        }
        .result-hero {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          margin-bottom: 18px;
        }
        .result-bmi { font-size: 2.7rem; font-weight: 700; color: var(--primary); }
        .result-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          border-radius: 999px;
          color: white;
          font-size: 0.86rem;
          font-weight: 600;
        }
        .result-grid {
          display: grid;
          gap: 12px;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          margin-top: 12px;
        }
        .mini-card {
          background: rgba(255,255,255,0.8);
          border: 1px solid rgba(226,232,240,0.9);
          border-radius: 16px;
          padding: 14px;
        }
        .mini-card .label { font-size: 0.76rem; text-transform: uppercase; color: var(--muted); letter-spacing: 0.08em; font-weight: 600; }
        .mini-card .value { margin-top: 6px; font-weight: 600; color: var(--text); }
        .recommendation-box, .disclaimer-box {
          margin-top: 14px;
          border-radius: 16px;
          padding: 14px;
          border: 1px solid rgba(226,232,240,0.9);
          background: rgba(255,255,255,0.8);
        }
        .recommendation-box strong { display: block; margin-bottom: 6px; color: var(--primary); }
        .disclaimer-box { background: #f8fafc; color: var(--muted); font-size: 0.88rem; }
        .history-card { overflow: hidden; }
        .history-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; }
        .history-search { display: flex; align-items: center; gap: 8px; border: 1px solid var(--line); border-radius: 999px; padding: 8px 12px; background: #f8fafc; }
        .history-search input { border: 0; outline: none; background: transparent; font-size: 0.92rem; width: 220px; }
        .table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 16px; }
        table { width: 100%; border-collapse: collapse; min-width: 620px; }
        thead th { position: sticky; top: 0; z-index: 1; background: #f8fafc; text-align: left; padding: 12px 14px; font-size: 0.82rem; text-transform: uppercase; color: var(--muted); letter-spacing: 0.08em; }
        tbody td { padding: 12px 14px; border-top: 1px solid var(--line); font-size: 0.92rem; }
        tbody tr:hover { background: #f8fafc; }
        .pill { display: inline-flex; align-items: center; border-radius: 999px; padding: 5px 10px; font-size: 0.78rem; font-weight: 600; }
        .pagination { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
        .page-btn { border: 1px solid var(--line); background: white; color: var(--text); border-radius: 10px; padding: 8px 10px; cursor: pointer; }
        .page-btn.active { background: var(--primary); color: white; border-color: var(--primary); }
        .footer { text-align: center; color: var(--muted); font-size: 0.9rem; padding: 6px 0 0; }
        .icon { width: 18px; height: 18px; }
        @media (max-width: 980px) { .content-grid { grid-template-columns: 1fr; } }
        @media (max-width: 720px) {
          .dashboard-shell { padding: 16px 12px 28px; }
          .card { padding: 18px; }
          .navbar { padding: 16px; }
          .field-grid.two-col, .field-grid.three-col, .result-grid { grid-template-columns: 1fr; }
          .btn-row { flex-direction: column; }
          .history-top { align-items: stretch; }
          .history-search input { width: 100%; }
        }
      `}</style>

      <div className="dashboard-container">
        <header className="navbar">
          <div className="brand-block">
            <div className="brand-icon">
              <HealthIcon type="heart" />
            </div>
            <div>
              <h1 className="brand-title">BMI Cardiometabolic Risk Center</h1>
              <div className="brand-subtitle">BMI Screening &amp; Metabolic Risk Dashboard</div>
            </div>
          </div>
          <div className="nav-pill">Clinical Review Console</div>
        </header>

        <div className="content-grid">
          <section className="card">
            <div className="section-title">
              <div className="icon-badge"><HealthIcon type="pulse" /></div>
              <div>
                <h2>Patient Information</h2>
                <p>Enter the details below to calculate BMI and review risk.</p>
              </div>
            </div>

            <div className="section-group">
              <h3>Section 1: Personal Information</h3>
              <div className="field-grid two-col">
                <div className="field">
                  <label>Patient Name</label>
                  <input className="input" value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="Enter patient name" />
                </div>
                <div className="field">
                  <label>Age</label>
                  <input className="input" type="number" value={patientAge} onChange={(e) => setPatientAge(e.target.value)} placeholder="e.g. 34" />
                </div>
              </div>
              <div className="field" style={{ marginTop: 10 }}>
                <label>Gender</label>
                <div className="radio-group">
                  <label className="radio-pill">
                    <input type="radio" name="patientGender" checked={patientGender === "female"} onChange={() => setPatientGender("female")} />
                    Female
                  </label>
                  <label className="radio-pill">
                    <input type="radio" name="patientGender" checked={patientGender === "male"} onChange={() => setPatientGender("male")} />
                    Male
                  </label>
                </div>
              </div>
            </div>

            <div className="section-group">
              <h3>Section 2: Body Measurements</h3>
              <div className="field-grid three-col">
                <div className="field">
                  <label>Height</label>
                  {heightUnit !== "ftin" ? (
                    <div className="input-row">
                      <input className="input" type="number" min="0" step="0.1" value={heightValue} onChange={(e) => setHeightValue(e.target.value)} placeholder={heightUnit === "cm" ? "168" : "1.68"} />
                      <select className="select" value={heightUnit} onChange={(e) => setHeightUnit(e.target.value)} style={{ maxWidth: 88 }}>
                        <option value="cm">cm</option>
                        <option value="m">m</option>
                        <option value="ftin">ft/in</option>
                      </select>
                    </div>
                  ) : (
                    <div className="input-row">
                      <input className="input" type="number" min="0" value={heightFeet} onChange={(e) => setHeightFeet(e.target.value)} placeholder="ft" />
                      <input className="input" type="number" min="0" value={heightInches} onChange={(e) => setHeightInches(e.target.value)} placeholder="in" />
                      <select className="select" value={heightUnit} onChange={(e) => setHeightUnit(e.target.value)} style={{ maxWidth: 88 }}>
                        <option value="cm">cm</option>
                        <option value="m">m</option>
                        <option value="ftin">ft/in</option>
                      </select>
                    </div>
                  )}
                </div>
                <div className="field">
                  <label>Weight</label>
                  <div className="input-row">
                    <input className="input" type="number" min="0" step="0.1" value={weightValue} onChange={(e) => setWeightValue(e.target.value)} placeholder={weightUnit === "kg" ? "62" : "137"} />
                    <select className="select" value={weightUnit} onChange={(e) => setWeightUnit(e.target.value)} style={{ maxWidth: 88 }}>
                      <option value="kg">kg</option>
                      <option value="lb">lb</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label>Waist Circumference</label>
                  <div className="input-row">
                    <input className="input" type="number" min="0" step="0.1" value={waistValue} onChange={(e) => setWaistValue(e.target.value)} placeholder="82" />
                    <select className="select" value={waistUnit} onChange={(e) => setWaistUnit(e.target.value)} style={{ maxWidth: 88 }}>
                      <option value="cm">cm</option>
                      <option value="in">in</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div className="section-group">
              <h3>Section 3: Population Selection</h3>
              <div className="field-grid two-col">
                <label className="option-card">
                  <input type="radio" name="population" checked={population === "general"} onChange={() => setPopulation("general")} />
                  <span><strong>Standard (WHO)</strong><br />General adult screening thresholds</span>
                </label>
                <label className="option-card">
                  <input type="radio" name="population" checked={population === "asian"} onChange={() => setPopulation("asian")} />
                  <span><strong>Asian Population</strong><br />Lower BMI thresholds for risk assessment</span>
                </label>
              </div>
            </div>

            <div className="section-group">
              <h3>Section 4: Actions</h3>
              <div className="btn-row">
                <button className="btn btn-primary" type="submit" onClick={handleSubmit}>Calculate BMI</button>
                <button className="btn btn-secondary" type="button" onClick={handleReset}>Reset</button>
              </div>
            </div>

            {errors.length > 0 && submitted && (
              <div className="error-box">
                {errors.map((error, index) => <div key={index}>• {error}</div>)}
              </div>
            )}
          </section>

          <section className="card">
            <div className="section-title">
              <div className="icon-badge"><HealthIcon type="heart" /></div>
              <div>
                <h2>BMI Result & Recommendations</h2>
                <p>Clear clinical summary with follow-up guidance.</p>
              </div>
            </div>

            {!result ? (
              <div className="result-card" style={{ textAlign: "center", padding: "26px" }}>
                <div style={{ fontSize: "1rem", fontWeight: 600, color: "var(--primary)" }}>Awaiting screening input</div>
                <div style={{ marginTop: 8, color: "var(--muted)" }}>Complete the form and calculate BMI to view the result card.</div>
              </div>
            ) : (
              <div className="result-card">
                <div className="result-hero">
                  <div>
                    <div style={{ fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--muted)" }}>Current BMI</div>
                    <div className="result-bmi">{result.bmi.toFixed(1)}</div>
                  </div>
                  <div className="result-badge" style={{ background: BAND_COLOR_VAR[result.band] }}>
                    <HealthIcon type="pulse" /> {BAND_LABEL[result.band]}
                  </div>
                </div>

                <div className="result-grid">
                  <div className="mini-card">
                    <div className="label">Metabolic Risk</div>
                    <div className="value">{result.metabolicFlag ? "Elevated" : "Routine"}</div>
                  </div>
                  <div className="mini-card">
                    <div className="label">Waist Check</div>
                    <div className="value">{Number.isFinite(result.waistCm) ? `${result.waistCm.toFixed(1)} cm` : "Not provided"}</div>
                  </div>
                  <div className="mini-card">
                    <div className="label">Population</div>
                    <div className="value">{thresholds.label}</div>
                  </div>
                  <div className="mini-card">
                    <div className="label">Reference Cutoff</div>
                    <div className="value">≥ {WAIST_THRESHOLDS_CM[population][sex]} cm</div>
                  </div>
                </div>

                <div className="recommendation-box">
                  <strong>Health Recommendation</strong>
                  {result.followUp.action}
                </div>
                <div className="disclaimer-box">
                  This screening tool supports clinical review and should be used alongside professional judgment. It is not a diagnosis.
                </div>
              </div>
            )}
          </section>
        </div>

        <section className="card history-card">
          <div className="history-top">
            <div>
              <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Patient History</h2>
              <p style={{ margin: "4px 0 0", color: "var(--muted)" }}>Review recent screenings and follow-up status.</p>
            </div>
            <div className="history-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="11" cy="11" r="6" />
                <path d="m20 20-4.2-4.2" />
              </svg>
              <input value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }} placeholder="Search by name" />
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Age</th>
                  <th>BMI</th>
                  <th>Category</th>
                  <th>Risk</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {visibleHistory.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.age}</td>
                    <td>{item.bmi}</td>
                    <td><span className="pill" style={{ background: item.category === "Normal" ? "rgba(20,184,166,0.12)" : item.category === "Overweight" ? "rgba(245,158,11,0.12)" : "rgba(239,68,68,0.12)", color: item.category === "Normal" ? "#0F766E" : item.category === "Overweight" ? "#B45309" : "#B91C1C" }}>{item.category}</span></td>
                    <td>{item.risk}</td>
                    <td>{item.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            {Array.from({ length: totalPages }, (_, index) => (
              <button key={index} className={`page-btn ${currentPage === index + 1 ? "active" : ""}`} onClick={() => setPage(index + 1)}>
                {index + 1}
              </button>
            ))}
          </div>
        </section>

        <div className="footer">BMI Cardiometabolic Risk Center © 2026</div>
      </div>
    </div>
  );
}

export default BMIForm;