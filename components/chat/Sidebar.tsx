'use client'

import { useChatStore } from '@/store/useChatStore'
import { Button } from '@/components/ui/button'
import { Plus, MessageSquare, Code, FileText, PanelLeftClose, PanelLeft, MoreVertical, Trash2, Pencil } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useRouter } from 'next/navigation'
import { logout } from '@/app/(auth)/login/actions'
import { toast } from 'sonner'

import { useEffect } from 'react'

export function Sidebar() {
  const { chats, setChats, currentChatId, setCurrentChatId, isSidebarOpen, toggleSidebar, removeChat, setMessages, renameChat } = useChatStore()
  const router = useRouter()

  useEffect(() => {
    const fetchChats = async () => {
      try {
        const res = await fetch('/api/chats', { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          setChats(data)
        } else {
          const errData = await res.json()
          console.error('Failed to fetch chats:', errData)
          toast.error(`Failed to load chats: ${errData.error || 'Database error'}`)
        }
      } catch (e) {
        console.error('Failed to fetch chats', e)
      }
    }
    fetchChats()
  }, [setChats])

  const handleNewChat = () => {
    setCurrentChatId(null)
    setMessages([])
    router.push('/chat')
  }

  const handleSelectChat = (id: string) => {
    setMessages([])
    setCurrentChatId(id)
    router.push(`/chat?id=${id}`) // Will be handled better with route layout later.
  }

  const getModeIcon = (mode: string) => {
    switch (mode) {
      case 'code': return <Code className="w-4 h-4" />
      case 'resume': return <FileText className="w-4 h-4" />
      default: return <MessageSquare className="w-4 h-4" />
    }
  }

  return (
    <div
      className={`${isSidebarOpen ? 'w-64 translate-x-0' : 'w-0 -translate-x-full'} 
      transition-all duration-300 flex-shrink-0 bg-gray-50 dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 
      h-screen flex flex-col relative z-20 overflow-hidden`}
    >
      <div className="p-4 flex items-center justify-between">
        <Button onClick={handleNewChat} className="w-full justify-start gap-2 bg-white hover:bg-gray-100 text-gray-900 border shadow-sm dark:bg-gray-800 dark:hover:bg-gray-700 dark:text-gray-100 dark:border-gray-700">
          <Plus className="w-4 h-4" />
          New Chat
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 space-y-1">
        {chats.length === 0 ? (
          <div className="text-center text-sm text-gray-500 py-4">No recent chats</div>
        ) : (
          chats.map(chat => (
            <div
              key={chat.id}
              className={`group flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${currentChatId === chat.id
                  ? 'bg-gray-200 dark:bg-gray-800/80 text-gray-900 dark:text-gray-50'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/50 hover:text-gray-900 dark:hover:text-gray-100'
                }`}
              onClick={() => handleSelectChat(chat.id)}
            >
              <div className="flex items-center gap-3 overflow-hidden">
                {getModeIcon(chat.mode)}
                <div className="flex flex-col overflow-hidden">
                  <span className="truncate text-sm font-medium">{chat.title}</span>
                  <span className="text-xs opacity-60">
                    {formatDistanceToNow(new Date(chat.created_at), { addSuffix: true })}
                  </span>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-md hover:bg-gray-200 dark:hover:bg-gray-700" onClick={(e) => e.stopPropagation()}>
                  <MoreVertical className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    className="text-gray-500 hover:text-blue-600 focus:text-blue-600 cursor-pointer"
                    onClick={async (e) => {
                      e.stopPropagation()
                      const newTitle = window.prompt("Enter new chat title:", chat.title)
                      if (newTitle && newTitle.trim()) {
                        const trimmedTitle = newTitle.trim()
                        renameChat(chat.id, trimmedTitle)
                        try {
                          await fetch('/api/chats', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: chat.id, title: trimmedTitle })
                          })
                          toast.success("Chat renamed successfully")
                        } catch (err) {
                          console.error("Failed to rename chat in database", err)
                          toast.error("Failed to rename chat")
                        }
                      }
                    }}
                  >
                    <Pencil className="h-4 w-4 mr-2" />
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-gray-500 hover:text-red-600 focus:text-red-600 cursor-pointer"
                    onClick={async (e) => {
                      e.stopPropagation()
                      removeChat(chat.id)
                      try {
                          await fetch('/api/chats', {
                            method: 'DELETE',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: chat.id })
                          })
                          toast.success("Chat deleted successfully")
                        } catch (err) {
                          console.error("Failed to delete chat from database", err)
                          toast.error("Failed to delete chat")
                        }
                    }
                  }
                >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t border-gray-200 dark:border-gray-800">
        <Button variant="outline" className="w-full text-gray-600 dark:text-gray-400" onClick={() => { logout(), setMessages([]) }}>
          Log out
        </Button>
      </div>
    </div>
  )
}
