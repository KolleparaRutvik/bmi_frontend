import axios from "axios";

const API_URL = "http://localhost:8080/api/patients";

export const savePatient = async (data) => {
  try {
    const response = await axios.post(API_URL, data);
    return response.data;
  } catch (error) {
    console.error("Failed to save patient", error);
    throw error;
  }
};

export const getPatients = async () => {
  try {
    const response = await axios.get(API_URL);
    return response.data;
  } catch (error) {
    console.error("Failed to load patients", error);
    throw error;
  }
};