import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { api, getApiError } from "../../lib/api.js";

export const submitContact = createAsyncThunk("contact/submit", async (data, { rejectWithValue }) => {
  try {
    const res = await api.post("/contact", data);
    return res.data;
  } catch (err) {
    return rejectWithValue(getApiError(err, "Failed to send message. Please try again."));
  }
});

const slice = createSlice({
  name: "contact",
  initialState: { status: "idle", error: null },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(submitContact.pending, (s) => {
      s.status = "loading";
      s.error = null;
    }).addCase(submitContact.fulfilled, (s) => {
      s.status = "succeeded";
    }).addCase(submitContact.rejected, (s, a) => {
      s.status = "failed";
      s.error = a.payload || a.error?.message || "Failed to send message";
    });
  }
});

export default slice.reducer;
