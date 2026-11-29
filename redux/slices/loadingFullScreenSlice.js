//Create a slice
//Create reducers
//export the reducer and export reducer

const { createSlice } = require("@reduxjs/toolkit");
const initialState = {
  loading: false,
  skeletonLoadingCount: 0,
};

const loadingFullScreenSlice = createSlice({
  name: "loading",
  initialState,
  reducers: {
    isLoading: (state, action) => {
      state.loading = action.payload;
    },
    startSkeletonLoading: (state) => {
      state.skeletonLoadingCount += 1;
    },
    stopSkeletonLoading: (state) => {
      state.skeletonLoadingCount = Math.max(0, state.skeletonLoadingCount - 1);
    },
  },
});
export const { isLoading, startSkeletonLoading, stopSkeletonLoading } =
  loadingFullScreenSlice.actions;
export default loadingFullScreenSlice.reducer;
