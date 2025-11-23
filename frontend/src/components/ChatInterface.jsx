import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import './ChatInterface.css';

const ChatInterface = ({ filename }) => {
    const [messages, setMessages] = useState([
        { role: 'system', content: `Ready to chat with ${filename}!` }
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const inputRef = useRef(null);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        if (!loading) {
            inputRef.current?.focus();
        }
    }, [loading]);

    const sendMessage = async (e) => {
        e.preventDefault();
        if (!input.trim() || loading) return;

        const userMessage = { role: 'user', content: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setLoading(true);

        try {
            const response = await fetch(`http://localhost:8000/chat?query=${encodeURIComponent(input)}`, {
                method: 'POST',
            });

            const data = await response.json();
            const botMessage = { role: 'assistant', content: data.response || data.error };
            setMessages(prev => [...prev, botMessage]);
        } catch (err) {
            setMessages(prev => [...prev, { role: 'error', content: 'Failed to send message.' }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="chat-container glass-panel">
            <div className="chat-header">
                <h3>{filename}</h3>
            </div>
            <div className="chat-messages">
                {messages.map((msg, index) => (
                    <div key={index} className={`message-wrapper ${msg.role}`}>
                        <div className="avatar">
                            {msg.role === 'user' ? '👤' : '🤖'}
                        </div>
                        <div className="message-content">
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                        </div>
                    </div>
                ))}
                {loading && (
                    <div className="message-wrapper assistant">
                        <div className="avatar">🤖</div>
                        <div className="message-content">
                            <div className="typing-dots">
                                <span></span><span></span><span></span>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
            <div className="input-area">
                <form className="chat-input-form" onSubmit={sendMessage}>
                    <input
                        ref={inputRef}
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask something about the PDF..."
                    // Don't disable input while loading, so focus isn't lost
                    />
                    <button type="submit" className="send-btn" disabled={loading || !input.trim()}>
                        ➤
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ChatInterface;
