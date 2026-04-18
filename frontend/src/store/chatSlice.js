import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api from '../api/api'

export const sendChatMessage = createAsyncThunk(
  'chat/send',
  async (message) => {
    const res = await api.post('/chat', { message })
    return res.data
  }
)

const chatSlice = createSlice({
  name: 'chat',
  initialState: {
    messages: [],
    loading: false,
    lastExtractedData: null,
    lastInteractionId: null,
  },
  reducers: {
    addUserMessage: (state, action) => {
      state.messages.push({ role: 'user', content: action.payload, id: Date.now() })
    },
    clearChat: (state) => {
      state.messages = []
      state.lastExtractedData = null
      state.lastInteractionId = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendChatMessage.pending, (state) => {
        state.loading = true
      })
      .addCase(sendChatMessage.fulfilled, (state, action) => {
        state.loading = false
        state.messages.push({
          role: 'assistant',
          content: action.payload.reply,
          id: Date.now(),
          tool_used: action.payload.tool_used,
        })
        if (action.payload.extracted_data) {
          state.lastExtractedData = action.payload.extracted_data
        }
        if (action.payload.interaction_id) {
          state.lastInteractionId = action.payload.interaction_id
        }
      })
      .addCase(sendChatMessage.rejected, (state) => {
        state.loading = false
        state.messages.push({
          role: 'assistant',
          content: '❌ Something went wrong. Please try again.',
          id: Date.now(),
        })
      })
  },
})

export const { addUserMessage, clearChat } = chatSlice.actions
export default chatSlice.reducer
