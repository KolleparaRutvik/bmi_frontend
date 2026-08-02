import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend);

function BMIChart({ patients }) {
  const labels = patients.length ? patients.map((patient) => patient.name) : ["No patients yet"];
  const bmiValues = patients.length ? patients.map((patient) => patient.bmi) : [0];

  const data = {
    labels,
    datasets: [
      {
        label: "BMI",
        data: bmiValues,
        backgroundColor: ["rgba(34, 211, 238, 0.6)", "rgba(59, 130, 246, 0.6)", "rgba(16, 185, 129, 0.6)", "rgba(249, 115, 22, 0.6)", "rgba(244, 63, 94, 0.6)"],
        borderColor: ["rgba(34, 211, 238, 1)", "rgba(59, 130, 246, 1)", "rgba(16, 185, 129, 1)", "rgba(249, 115, 22, 1)", "rgba(244, 63, 94, 1)"],
        borderWidth: 1,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        suggestedMax: 40,
      },
    },
  };

  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.25)] dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-cyan-600 dark:text-cyan-400">BMI Trend</p>
          <h3 className="text-xl font-semibold tracking-tight">Patient BMI Overview</h3>
        </div>
      </div>
      <div className="h-72 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
        <Bar data={data} options={options} />
      </div>
    </div>
  );
}

export default BMIChart;
