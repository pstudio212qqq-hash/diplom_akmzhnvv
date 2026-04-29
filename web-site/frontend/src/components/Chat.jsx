import { useState, useEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { chatAPI } from '../services/api';

// Функция для превращения текста со ссылками в кликабельные элементы
const renderMessageText = (text) => {
    if (!text) return null;
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlRegex);

    return parts.map((part, i) => {
        if (part.match(urlRegex)) {
            return (
                <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline break-all">
                    {part}
                </a>
            );
        }
        return <span key={i}>{part}</span>;
    });
};

export default function Chat({ orderId }) {
    const { user } = useAuth();
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [typingUser, setTypingUser] = useState(null);

    const socket = useRef(null);
    const messagesEndRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const lastTypingTime = useRef(0);

    // Авто-скролл вниз при новых сообщениях
    const scrollToBottom = (behavior = "smooth") => {
        messagesEndRef.current?.scrollIntoView({ behavior });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, typingUser]);

    // Загрузка истории и пометка как прочитано
    useEffect(() => {
        const loadHistory = async () => {
            try {
                const { data } = await chatAPI.getMessages(orderId);
                setMessages(data);
                setTimeout(() => scrollToBottom("auto"), 100);
            } catch (error) {
                console.error('Failed to load chat history:', error);
            }
        };

        const markRead = async () => {
            try {
                await chatAPI.markAsRead(orderId);
            } catch (err) {}
        };

        if (orderId) {
            loadHistory();
            markRead();
        }
    }, [orderId]);

    useEffect(() => {
        if (!user?.id || !orderId) return;

        // Жестко указываем порт 8080 (Твой рабочий бэкенд)
        const wsUrl = `ws://${window.location.hostname}:8080/api/chat/ws/${orderId}/${user.id}`;

        socket.current = new WebSocket(wsUrl);

        socket.current.onmessage = (event) => {
            const incomingData = JSON.parse(event.data);

            // Если пришло сообщение, что кто-то печатает
            if (incomingData.type === 'typing') {
                if (incomingData.senderId !== user.id) {
                    setTypingUser(incomingData.senderName);

                    // Очищаем статус "печатает" через 2 секунды, если нет новых сигналов
                    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                    typingTimeoutRef.current = setTimeout(() => setTypingUser(null), 2000);
                }
            }
            // Если пришло обычное текстовое сообщение
            else if (incomingData.type === 'message') {
                setMessages((prev) => [...prev, {
                    senderId: incomingData.senderId,
                    senderName: incomingData.senderName,
                    text: incomingData.text,
                    createdAt: incomingData.createdAt || new Date().toISOString()
                }]);
                // Если тот, кто печатал, отправил сообщение — убираем статус
                if (incomingData.senderId !== user.id) {
                    setTypingUser(null);
                    // Помечаем как прочитанное, так как мы сейчас в чате
                    chatAPI.markAsRead(orderId).catch(() => {});
                }
            }
        };

        return () => {
            if (socket.current) {
                socket.current.close();
            }
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        };
    }, [orderId, user?.id]);

    // Функция обработки ввода текста (отправляем статус "печатает")
    const handleInputChange = (e) => {
        setInput(e.target.value);

        const now = Date.now();
        // Отправляем сигнал "печатает" не чаще, чем раз в 1.5 секунды (чтобы не спамить сервер)
        if (now - lastTypingTime.current > 1500 && socket.current?.readyState === WebSocket.OPEN) {
            socket.current.send(JSON.stringify({
                type: 'typing',
                senderName: user.name,
                senderId: user.id
            }));
            lastTypingTime.current = now;
        }
    };

    const sendMessage = () => {
        if (!input.trim() || !socket.current || socket.current.readyState !== WebSocket.OPEN) return;

        const msgData = {
            type: 'message', // Указываем тип, чтобы отличить от "typing"
            text: input,
            senderName: user.name,
            senderId: user.id
        };

        socket.current.send(JSON.stringify(msgData));
        setInput('');
    };

    return (
        <div className="card flex flex-col h-[500px] border border-white/10 bg-black/20">
            <div className="flex-1 overflow-y-auto p-4 space-y-4 site-scrollbar">
                {messages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.senderId === user.id ? 'justify-end' : 'justify-start'}`}>
                        <div className={`p-3 rounded-2xl max-w-[80%] ${msg.senderId === user.id ? 'bg-[var(--site-accent)] text-black' : 'bg-white/5 text-white border border-white/10'}`}>
                            <p className="text-[10px] opacity-50 mb-1 font-medium">{msg.senderName}</p>
                            <p className="text-sm whitespace-pre-wrap">{renderMessageText(msg.text)}</p>
                        </div>
                    </div>
                ))}

                {/* Индикатор "Печатает..." */}
                {typingUser && (
                    <div className="flex justify-start">
                        <div className="flex items-center gap-2 p-3 rounded-2xl bg-white/5 text-[var(--site-muted)] text-xs border border-white/5">
                            <span className="italic">{typingUser} печатает</span>
                            <div className="flex space-x-1">
                                <div className="w-1.5 h-1.5 bg-[var(--site-muted)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                <div className="w-1.5 h-1.5 bg-[var(--site-muted)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                <div className="w-1.5 h-1.5 bg-[var(--site-muted)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Невидимый элемент для прокрутки вниз */}
                <div ref={messagesEndRef} />
            </div>

            <div className="p-4 border-t border-white/10 flex gap-3 bg-black/40 rounded-b-[24px]">
                <input
                    value={input}
                    onChange={handleInputChange}
                    onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                    placeholder="Напишите сообщение..."
                    className="input flex-1 bg-white/5 border-transparent focus:bg-white/10"
                />
                <button
                    onClick={sendMessage}
                    disabled={!input.trim()}
                    className="btn btn-primary w-12 h-12 flex items-center justify-center p-0 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <Send size={18} />
                </button>
            </div>
        </div>
    );
}