'use client'

import React, { useRef, useEffect, useState } from 'react'
import { useChatStore, ChatMode } from '@/store/useChatStore'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { PanelLeft, PanelLeftClose, Send, User, Bot, Sparkles, Loader2, Copy, Check } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { toast } from 'sonner'

const CodeBlockRenderer = ({ node, inline, className, children, ...props }: any) => {
  const match = /language-(\w+)/.exec(className || '')
  const [copied, setCopied] = useState(false)
  const codeString = String(children).replace(/\n$/, '')

  const handleCopy = () => {
    navigator.clipboard.writeText(codeString)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!inline && match) {
    return (
      <div className="relative group my-4 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-800 bg-[#1E1E1E]">
        <div className="flex items-center justify-between px-4 py-2 bg-[#2D2D2D] text-gray-400 text-xs font-sans">
          <span>{match[1]}</span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 hover:text-white transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy code'}
          </button>
        </div>
        <SyntaxHighlighter
          style={vscDarkPlus}
          language={match[1]}
          PreTag="div"
          className="!mt-0 !bg-transparent !p-4 custom-scrollbar text-sm"
          {...props}
        >
          {codeString}
        </SyntaxHighlighter>
      </div>
    )
  }
  return (
    <code className="bg-gray-200 dark:bg-gray-800 px-1.5 py-0.5 rounded-md text-sm font-mono" {...props}>
      {children}
    </code>
  )
}

export function ChatArea() {
  const { isSidebarOpen, toggleSidebar, messages, currentChatId, setCurrentChatId, addMessage, appendStreamedContent, setMessages, addChat } = useChatStore()
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [selectedMode, setSelectedMode] = useState<ChatMode>('general')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    const fetchMessages = async () => {
      if (!currentChatId) {
        return
      }
      try {
        const res = await fetch(`/api/messages?chatId=${currentChatId}`, { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          if (data.length > 0) {
            setMessages(data)
          }
        }
      } catch (e) {
        console.error('Failed to fetch messages', e)
      }
    }
    fetchMessages()
  }, [currentChatId, setMessages])

  const handleSend = async () => {
    if (!input.trim()) return

    const userMessageWrapper = {
      id: crypto.randomUUID(),
      role: 'user' as const,
      content: input,
      created_at: new Date().toISOString()
    }

    addMessage(userMessageWrapper)
    setInput('')
    setIsTyping(true)

    // Create an empty assistant message to stream into.
    const assistantMessageId = crypto.randomUUID()
    addMessage({
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      created_at: new Date().toISOString()
    })

    try {
      let activeChatId = currentChatId

      // If no chat is active, create one first
      if (!activeChatId) {
        const res = await fetch('/api/chats', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: input.slice(0, 30) + (input.length > 30 ? '...' : ''), mode: selectedMode })
        })
        if (res.ok) {
          const newChat = await res.json()
          activeChatId = newChat.id
          addChat(newChat)
          setCurrentChatId(activeChatId)
          toast.success("New chat started")
        } else {
          const errData = await res.json()
          console.error("Chat creation failed:", errData)
          toast.error(`Failed to store chat: ${errData.error || 'Database error'}`)
        }
      }

      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: userMessageWrapper.content,
          history: messages,
          mode: selectedMode,
          chatId: activeChatId
        })
      })

      if (!res.ok) throw new Error('API request failed')

      const reader = res.body?.getReader()
      const decoder = new TextDecoder()

      if (reader) {
        let isDone = false
        while (!isDone) {
          const { value, done } = await reader.read()
          isDone = done
          if (value) {
            const chunk = decoder.decode(value, { stream: true })
            appendStreamedContent(assistantMessageId, chunk)
          }
        }
      }
    } catch (err) {
      appendStreamedContent(assistantMessageId, '\n\n**Error:** An error occurred while fetching the response.')
    } finally {
      setIsTyping(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-white dark:bg-[#09090b] text-gray-900 dark:text-gray-100">
      {/* Header */}
      <header className="h-14 border-b border-gray-200 dark:border-gray-800 flex items-center px-4 gap-3 z-10 bg-white/80 dark:bg-[#09090b]/80 backdrop-blur-md">
        <Button variant="ghost" size="icon" onClick={toggleSidebar} className="text-gray-500 hover:text-gray-900 dark:hover:text-gray-100">
          {isSidebarOpen ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeft className="h-5 w-5" />}
        </Button>
        <div className="font-semibold text-lg flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-blue-500" />
          Raitor AI Assistant {selectedMode !== 'general' && <span className="text-sm font-normal text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full capitalize">{selectedMode}</span>}
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto w-full flex flex-col">
        {messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center animate-in fade-in zoom-in duration-500">
            <div className="w-16 h-16 bg-blue-500/10 rounded-2xl flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(59,130,246,0.15)]">
              <Sparkles className="w-8 h-8 text-blue-500" />
            </div>
            <h2 className="text-2xl font-bold mb-2 tracking-tight">How can I help you today?</h2>
            <p className="text-gray-500 dark:text-gray-400 max-w-md">
              I can help you write code, analyze resumes, or just chat. Ask me anything!
            </p>
            {!currentChatId && (
              <div className="flex gap-2 mt-6">
                <Button variant={selectedMode === 'general' ? 'default' : 'outline'} onClick={() => setSelectedMode('general')}>General</Button>
                <Button variant={selectedMode === 'code' ? 'default' : 'outline'} onClick={() => setSelectedMode('code')}>Code Assistant</Button>
                <Button variant={selectedMode === 'resume' ? 'default' : 'outline'} onClick={() => setSelectedMode('resume')}>Resume Analyzer</Button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-6 pb-20">
            {messages.map((message) => (
              <div key={message.id} className={`flex gap-4 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {message.role !== 'user' && (
                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                    <Bot className="w-5 h-5 text-white" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl p-4 shadow-sm ${message.role === 'user'
                    ? 'bg-blue-600 text-white font-medium'
                    : 'bg-gray-100 dark:bg-gray-800/80 prose dark:prose-invert prose-p:leading-relaxed prose-pre:p-0'
                    }`}
                >
                  {message.role === 'user' ? (
                    <div className="whitespace-pre-wrap">{message.content}</div>
                  ) : (
                    <>
                      {message.content === '' && isTyping ? (
                        <div className="flex items-center gap-2 text-gray-500/80 italic text-sm transition-all animate-pulse">
                          Raitor is Thinking....
                        </div>
                      ) : (
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{ code: CodeBlockRenderer }}
                        >
                          {message.content}
                        </ReactMarkdown>
                      )}
                    </>
                  )}
                </div>
                {message.role === 'user' && (
                  <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                    <User className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-4 bg-white/80 dark:bg-[#09090b]/80 backdrop-blur-md border-t border-gray-200 dark:border-gray-800 shrink-0">
        <div className="max-w-4xl mx-auto relative flex items-end right-4 left-4 border border-gray-300 dark:border-gray-700 rounded-2xl shadow-sm bg-white dark:bg-gray-900 focus-within:ring-2 focus-within:ring-blue-500/50 transition-shadow">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Send a message..."
            className="min-h-[56px] max-h-48 resize-none border-0 focus-visible:ring-0 bg-transparent text-gray-900 dark:text-gray-100 px-4 py-4 scrollbar-thin"
            rows={1}
            disabled={isTyping}
          />
          <Button
            size="icon"
            variant="ghost"
            className={`mr-2 mb-2 rounded-xl transition-colors ${input.trim() ? 'bg-blue-600 text-white hover:bg-blue-700 hover:text-white' : 'text-gray-400 dark:text-gray-600'}`}
            disabled={!input.trim() || isTyping}
            onClick={handleSend}
          >
            <Send className="w-5 h-5" />
          </Button>
        </div>
        <div className="text-center text-xs text-gray-400 mt-3 font-medium">
          AI can make mistakes. Consider verifying important information.
        </div>
      </div>
    </div>
  )
}
