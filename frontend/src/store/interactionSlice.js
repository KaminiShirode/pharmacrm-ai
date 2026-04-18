import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api from '../api/api'

export const fetchInteractions = createAsyncThunk(
  'interactions/fetchAll',
  async () => {
    const res = await api.get('/interactions')
    return res.data
  }
)

export const createInteraction = createAsyncThunk(
  'interactions/create',
  async (data) => {
    const res = await api.post('/interactions', data)
    return res.data
  }
)

export const updateInteraction = createAsyncThunk(
  'interactions/update',
  async ({ id, data }) => {
    const res = await api.patch(`/interactions/${id}`, data)
    return res.data
  }
)

export const deleteInteraction = createAsyncThunk(
  'interactions/delete',
  async (id) => {
    await api.delete(`/interactions/${id}`)
    return id
  }
)

const interactionSlice = createSlice({
  name: 'interactions',
  initialState: {
    items: [],
    loading: false,
    error: null,
    selectedInteraction: null,
  },
  reducers: {
    setSelectedInteraction: (state, action) => {
      state.selectedInteraction = action.payload
    },
    clearSelected: (state) => {
      state.selectedInteraction = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchInteractions.pending, (state) => { state.loading = true })
      .addCase(fetchInteractions.fulfilled, (state, action) => {
        state.loading = false
        state.items = action.payload
      })
      .addCase(fetchInteractions.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message
      })
      .addCase(createInteraction.fulfilled, (state, action) => {
        state.items.unshift(action.payload)
      })
      .addCase(updateInteraction.fulfilled, (state, action) => {
        const idx = state.items.findIndex(i => i.id === action.payload.id)
        if (idx !== -1) state.items[idx] = action.payload
      })
      .addCase(deleteInteraction.fulfilled, (state, action) => {
        state.items = state.items.filter(i => i.id !== action.payload)
      })
  },
})

export const { setSelectedInteraction, clearSelected } = interactionSlice.actions
export default interactionSlice.reducer
