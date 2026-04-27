const handleSend = async () => {
  if (!input.trim()) return;

  const userMsg: Message = {
    id: Date.now().toString(),
    text: input,
    sender: 'user',
    timestamp: new Date(),
  };

  const newMessages = [...messages, userMsg];
  setMessages(newMessages);
  setInput('');

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages: newMessages }),
    });
    const data = await res.json();
    const aiText = data.text;

    // Trigger the Red Pulse if Grok sends the secret code
    if (aiText.includes("ACTIVATE_PULSE")) {
      setIsActive(true);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: (Date.now() + 1).toString(),
        text: aiText.replace("ACTIVATE_PULSE", ""),
        sender: 'ai',
        timestamp: new Date(),
      },
    ]);
  } catch (err) {
    console.error("Chat Error:", err);
  }
};