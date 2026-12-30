import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { api } from "../../lib/api.js";
import { trackEvent } from "../../lib/analytics.js";

export const fetchProjects = createAsyncThunk("projects/fetch", async () => {
  const res = await api.get("/projects");
  return res.data;
});

export const fetchProjectDetail = createAsyncThunk("projects/detail", async (slug) => {
  const res = await api.get(`/projects/${slug}`);
  trackEvent("project_view", slug);
  return res.data;
});

const slice = createSlice({
  name: "projects",
  initialState: { list: [], detail: null, status: "idle", error: null, detailStatus: "idle", detailError: null },
  reducers: {},
  extraReducers: (b) => {
    b
      .addCase(fetchProjects.pending, (s) => {
        s.status = "loading";
      })
      .addCase(fetchProjects.fulfilled, (s, a) => {
        s.status = "succeeded";
        s.list = a.payload || [];
      })
      .addCase(fetchProjects.rejected, (s, a) => {
        s.status = "failed";
        s.error = a.error.message;
      })
      .addCase(fetchProjectDetail.pending, (s) => {
        s.detailStatus = "loading";
        s.detailError = null;
        s.detail = null;
      })
      .addCase(fetchProjectDetail.fulfilled, (s, a) => {
        s.detailStatus = "succeeded";
        s.detail = a.payload;
      })
      .addCase(fetchProjectDetail.rejected, (s, a) => {
        s.detailStatus = "failed";
        s.detail = null;
        s.detailError = a.error.message || "Not found";
      });
  }
});

export default slice.reducer;
