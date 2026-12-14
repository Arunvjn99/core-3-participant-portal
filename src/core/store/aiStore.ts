import { create } from 'zustand'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: number
}

interface AIStore {
  isChatOpen: boolean
  /**
   * What the chat panel shows: Core AI's general conversation, or a task conversation (a loan or a withdrawal)
   * opened from a page's entry point with that task already loaded
   */
  chatMode: 'general' | 'task'
  isSearchOpen: boolean
  chatHistory: ChatMessage[]
  /** A question to send as soon as the chat panel opens (e.g. from a glossary popover) */
  pendingQuestion: string | null
  openChat: () => void
  /** Opens the chat panel on the task conversation that was just loaded */
  openTaskChat: () => void
  askAI: (question: string) => void
  takePendingQuestion: () => string | null
  closeChat: () => void
  openSearch: () => void
  closeSearch: () => void
  toggleSearch: () => void
  addMessage: (msg: Omit<ChatMessage, 'timestamp'>) => void
  clearHistory: () => void
}

export const useAIStore = create<AIStore>((set, get) => ({
  isChatOpen: false,
  chatMode: 'general',
  isSearchOpen: false,
  chatHistory: [],
  pendingQuestion: null,
  openChat: () => set({ isChatOpen: true, chatMode: 'general' }),
  openTaskChat: () => set({ isChatOpen: true, chatMode: 'task' }),
  askAI: (question) => set({ isChatOpen: true, chatMode: 'general', pendingQuestion: question }),
  takePendingQuestion: () => {
    const q = get().pendingQuestion
    if (q) set({ pendingQuestion: null })
    return q
  },
  closeChat: () => set({ isChatOpen: false }),
  openSearch: () => set({ isSearchOpen: true }),
  closeSearch: () => set({ isSearchOpen: false }),
  toggleSearch: () => set((s) => ({ isSearchOpen: !s.isSearchOpen })),
  addMessage: (msg) =>
    set((s) => ({
      chatHistory: [...s.chatHistory, { ...msg, timestamp: Date.now() }],
    })),
  clearHistory: () => set({ chatHistory: [] }),
}))
