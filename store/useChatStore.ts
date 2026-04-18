import { create } from 'zustand'

export type ChatMode = 'general' | 'code' | 'resume'

export type Message = {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  created_at: string
}

export type Chat = {
  id: string
  title: string
  mode: ChatMode
  pinned: boolean
  created_at: string
}

interface ChatState {
  chats: Chat[]
  currentChatId: string | null
  messages: Message[]
  isSidebarOpen: boolean
  setChats: (chats: Chat[]) => void
  addChat: (chat: Chat) => void
  updateChat: (id: string, updates: Partial<Chat>) => void
  removeChat: (id: string) => void
  renameChat: (id: string, newTitle: string) => void
  setCurrentChatId: (id: string | null) => void
  setMessages: (messages: Message[]) => void
  addMessage: (message: Message) => void
  appendStreamedContent: (id: string, content: string) => void
  toggleSidebar: () => void
  setSidebarOpen: (isOpen: boolean) => void
}

export const useChatStore = create<ChatState>((set) => ({
  chats: [],
  currentChatId: null,
  messages: [],
  isSidebarOpen: true,

  setChats: (chats) => set({ chats }),
  addChat: (chat) => set((state) => ({ chats: [chat, ...state.chats] })),
  updateChat: (id, updates) => set((state) => ({
    chats: state.chats.map((c) => (c.id === id ? { ...c, ...updates } : c)),
  })),
  removeChat: (id) => set((state) => ({
    chats: state.chats.filter((c) => c.id !== id),
    currentChatId: state.currentChatId === id ? null : state.currentChatId,
    messages: state.currentChatId === id ? [] : state.messages,
  })),
  renameChat: (id, newTitle) => set((state) => ({
    chats: state.chats.map((c) => (c.id === id ? { ...c, title: newTitle } : c)),
  })),

  setCurrentChatId: (id) => set({ currentChatId: id }),

  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
  appendStreamedContent: (id, content) => set((state) => ({
    messages: state.messages.map((m) =>
      m.id === id ? { ...m, content: m.content + content } : m
    )
  })),

  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  setSidebarOpen: (isOpen) => set({ isSidebarOpen: isOpen }),
}))
