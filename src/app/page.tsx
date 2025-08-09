"use client"
import React, { useState, useRef, useEffect, FormEvent, ChangeEvent } from "react";
import { Send, Bot, User, Loader2, Mic, Paperclip, X } from "lucide-react";

// --- UI Components (unchanged) ---
const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={`rounded-xl border bg-card text-card-foreground shadow ${className}`} {...props} />
));
Card.displayName = "Card";
const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={`flex flex-col space-y-1.5 p-6 ${className}`} {...props} />
));
CardHeader.displayName = "CardHeader";
const CardTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(({ className, ...props }, ref) => (
  <h3 ref={ref} className={`font-semibold leading-none tracking-tight ${className}`} {...props} />
));
CardTitle.displayName = "CardTitle";
const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={`p-6 pt-0 ${className}`} {...props} />
));
CardContent.displayName = "CardContent";
const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={`flex items-center p-6 pt-0 ${className}`} {...props} />
));
CardFooter.displayName = "CardFooter";
const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, placeholder, ...props }, ref) => (
    <input
      ref={ref}
      className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      placeholder={placeholder}
      {...props}
    />
  )
);
Input.displayName = "Input";
const Button = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "ghost"; size?: "default" | "icon" }
>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    const baseClasses =
      "inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";
    const variantClasses = {
      default: "bg-primary text-primary-foreground hover:bg-primary/90",
      ghost: "hover:bg-accent hover:text-accent-foreground",
    };
    const sizeClasses = {
      default: "h-10 px-4 py-2",
      icon: "h-10 w-10",
    };
    return (
      <button className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`} ref={ref} {...props} />
    );
  }
);
Button.displayName = "Button";
const ScrollArea = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, children, ...props }, ref) => (
  <div ref={ref} className={`relative overflow-hidden ${className}`} {...props}>
    <div className="h-full w-full rounded-[inherit]" style={{ overflowY: "auto" }}>
      {children}
    </div>
  </div>
));
ScrollArea.displayName = "ScrollArea";
const Avatar = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(({ className, ...props }, ref) => (
  <span ref={ref} className={`relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full ${className}`} {...props} />
));
Avatar.displayName = "Avatar";
const AvatarImage = React.forwardRef<HTMLImageElement, React.ImgHTMLAttributes<HTMLImageElement>>(({ className, ...props }, ref) => (
  <img ref={ref} className={`aspect-square h-full w-full ${className}`} {...props} />
));
AvatarImage.displayName = "AvatarImage";
const AvatarFallback = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(({ className, ...props }, ref) => (
  <span ref={ref} className={`flex h-full w-full items-center justify-center rounded-full bg-muted ${className}`} {...props} />
));
AvatarFallback.displayName = "AvatarFallback";

// --- Chatbot State/Logic ---
type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};
const placeholderQuestions = [
  "Explain quantum computing in simple terms",
  "What are the best places to visit in India?",
  "Write a short story about a robot who discovers music",
  "How does photosynthesis work?",
];
declare global { interface Window { pdfjsLib: any; } }

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isSpeechSupported, setIsSpeechSupported] = useState<boolean>(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [pdfParsedText, setPdfParsedText] = useState<string>("");
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // PDF.js loader from CDN
  useEffect(() => {
    if (window.pdfjsLib) return;
    if (document.getElementById("pdfjs-cdn")) return;
    const script = document.createElement("script");
    script.id = "pdfjs-cdn";
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js";
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js";
    };
    document.body.appendChild(script);
  }, []);
  useEffect(() => {
    async function parsePdf(file: File) {
      setPdfParsedText("");
      setPdfLoading(true);
      try {
        while (!window.pdfjsLib) await new Promise((r) => setTimeout(r, 50));
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let textContent = "";
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const txt = await page.getTextContent();
          textContent += txt.items.map((item: any) => item.str).join(" ") + "\n";
        }
        setPdfParsedText(textContent);
        console.log("PDF Parsed Content:", textContent);
      } catch (err) {
        setPdfParsedText("");
        console.error("PDF parsing failed", err);
      } finally { setPdfLoading(false); }
    }
    if (uploadedFile) parsePdf(uploadedFile);
    else setPdfParsedText("");
  }, [uploadedFile]);
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setIsSpeechSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.onresult = (event: any) => { setInputValue(event.results[0][0].transcript); stopListening(); };
      recognition.onerror = (event: any) => { stopListening(); };
      recognition.onend = () => { if (isListening) stopListening(); };
      recognitionRef.current = recognition;
    } else { setIsSpeechSupported(false); }
  }, []);
  const startListening = () => { if (recognitionRef.current && !isListening) { setIsListening(true); recognitionRef.current.start(); } };
  const stopListening = () => { if (recognitionRef.current && isListening) { setIsListening(false); recognitionRef.current.stop(); } };
  const handleMicClick = () => { if (isListening) stopListening(); else startListening(); };
  const scrollToBottom = () => { if (scrollAreaRef.current) { const scrollableNode: any = scrollAreaRef.current.children[0]; scrollableNode.scrollTop = scrollableNode.scrollHeight; } };
  useEffect(() => { scrollToBottom(); }, [messages, isLoading]);
  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) { setUploadedFile(null); setPdfParsedText(""); return; }
    if (file.type !== "application/pdf") { alert("Only PDF files are supported"); return; }
    setUploadedFile(file);
  };
  async function fetchFromGemini(newMessageContent: string, conversation: Message[], pdfText: string = "") {
    const formattedHistory = conversation.map((msg) => ({
      role: msg.role === "user" ? "user" : "model",
      parts: [{ text: msg.content }],
    }));
    const userInputWithPdf = pdfText
      ? `${newMessageContent}\n\n[Uploaded PDF Content]:\n${pdfText}`
      : newMessageContent;
    const requestBody = {
      contents: [
        ...formattedHistory,
        { role: "user", parts: [{ text: userInputWithPdf }] },
      ],
      generationConfig: { thinkingConfig: { thinkingBudget: 0 } },
      tools: [{ googleSearch: {} }],
    };
    try {
      const apiKey = process.env.NEXT_PUBLIC_API_KEY;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
        }
      );
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      const data = await res.json();
      return (
        (data.candidates &&
          data.candidates[0] &&
          data.candidates[0].content &&
          data.candidates[0].content.parts &&
          data.candidates[0].content.parts[0] &&
          data.candidates[0].content.parts[0].text) ||
        "Sorry, I couldn't understand that."
      );
    } catch { return "Sorry, I ran into a technical issue."; }
  }
  const sendMessage = async (messageContent: string) => {
    if (isLoading) return;
    setIsListening(false);
    const userMessage: Message = { id: `user-${Date.now()}`, role: "user", content: messageContent };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages); setInputValue(""); setIsLoading(true);
    const aiReply = await fetchFromGemini(messageContent, newMessages.slice(0, -1), pdfParsedText);
    const aiMessage: Message = { id: `assistant-${Date.now()}`, role: "assistant", content: aiReply };
    setMessages((msgs) => [...msgs, aiMessage]); setIsLoading(false);
  };
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedInput = inputValue.trim();
    if (!trimmedInput || isLoading) return;
    sendMessage(trimmedInput);
  };
  const aiAvatarUrl = "https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Smilies/Robot.png";

  // Remove uploaded file handler
  const removeUploadedFile = () => {
    setUploadedFile(null);
    setPdfParsedText("");
  };

  return (
    <div className="flex justify-center items-center min-h-screen p-4 font-sans">
      {/* Dotted BG restored */}
      <div className="dark:hidden" style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        backgroundImage: 'radial-gradient(circle at 1px 1px, #d1d5db 1px, transparent 0)',
        backgroundSize: '20px 20px', backgroundColor: '#f9fafb', zIndex: -1
      }}></div>
      <div className="hidden dark:block" style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        backgroundImage: 'radial-gradient(circle at 1px 1px, #374151 1px, transparent 0)',
        backgroundSize: '20px 20px', backgroundColor: '#111827', zIndex: -1
      }}></div>

      <Card className="w-full max-w-3xl h-[90vh] flex flex-col shadow-2xl rounded-2xl bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b dark:border-gray-700">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 border-2 border-primary/50">
              <AvatarImage src={aiAvatarUrl} alt="AI Avatar" />
              <AvatarFallback>AI</AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-lg text-gray-800 dark:text-gray-100">AI Assistant</CardTitle>
              <p className="text-xs text-green-500 dark:text-green-400">● Online</p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 overflow-hidden p-0">
          <ScrollArea ref={scrollAreaRef} className="h-full">
            <div className="p-6 space-y-6">
              {messages.length === 0 && !isLoading ? (
                <div className="text-center text-gray-500 dark:text-gray-400">
                  <img src={aiAvatarUrl} alt="AI Robot" className="w-20 h-20 mx-auto mb-4" />
                  <h2 className="text-2xl font-bold mb-2 text-gray-800 dark:text-gray-200">Hello! How can I help you today?</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-8 max-w-xl mx-auto">
                    {placeholderQuestions.map((q, i) => (
                      <button
                        key={i}
                        onClick={() => sendMessage(q)}
                        className="p-4 border rounded-lg text-left text-sm hover:bg-gray-50/50 dark:hover:bg-gray-700/50 transition-colors dark:border-gray-700 backdrop-blur-sm"
                      >
                        <p className="font-semibold text-gray-700 dark:text-gray-300">{q.split("?")[0] + "?"}</p>
                        <p className="text-gray-500 dark:text-gray-400 text-xs">{q.split("?")[0].includes("Explain") ? "Get a simple explanation" : "Get ideas"}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message) => (
                  <div key={message.id} className={`flex items-start gap-4 ${message.role === "user" ? "justify-end" : ""}`}>
                    {message.role === "assistant" && (
                      <Avatar className="h-8 w-8 border">
                        <AvatarImage src={aiAvatarUrl} alt="AI Avatar" />
                        <AvatarFallback><Bot className="h-5 w-5" /></AvatarFallback>
                      </Avatar>
                    )}
                    <div className={`max-w-[75%] rounded-2xl p-4 text-sm whitespace-pre-wrap ${
                      message.role === "user"
                        ? "bg-blue-600 text-white rounded-br-none"
                        : "bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200 rounded-bl-none"
                    }`}>
                      {message.content}
                    </div>
                    {message.role === "user" && (
                      <Avatar className="h-8 w-8 border">
                        <AvatarFallback><User className="h-5 w-5" /></AvatarFallback>
                      </Avatar>
                    )}
                  </div>
                ))
              )}
              {isLoading && (
                <div className="flex items-start gap-4">
                  <Avatar className="h-8 w-8 border">
                    <AvatarImage src={aiAvatarUrl} alt="AI Avatar" />
                    <AvatarFallback><Bot className="h-5 w-5" /></AvatarFallback>
                  </Avatar>
                  <div className="bg-gray-200 dark:bg-gray-700 rounded-2xl p-4 rounded-bl-none">
                    <Loader2 className="h-5 w-5 animate-spin text-gray-600 dark:text-gray-300" />
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>

        {/* File uploaded info + cross button, just above input */}
        {uploadedFile && (
          <div className="flex items-center justify-between px-5 pb-2 mb-2 text-xs text-gray-500 dark:text-gray-400 rounded-lg py-2 bg-gray-100 dark:bg-gray-100 border">
            <div className="flex items-center gap-2">
              <span>
                Attached: <span className="font-semibold">{uploadedFile.name}</span>
                {pdfLoading && " (Parsing...)"}
              </span>
            </div>
            <button
              type="button"
              onClick={removeUploadedFile}
              aria-label="Remove uploaded file"
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              title="Remove uploaded file"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <CardFooter className="p-4">
          <form onSubmit={handleSubmit} className="flex w-full items-center gap-2">
            <div className="relative flex-1 flex items-center">
              <input
                type="file"
                accept="application/pdf"
                id="pdf-upload"
                className="hidden"
                onChange={onFileChange}
                disabled={isLoading || pdfLoading}
              />
              <label htmlFor="pdf-upload" className="flex items-center mr-2 cursor-pointer">
                <Paperclip className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                <span className="sr-only">Upload PDF</span>
              </label>
              <Input
                id="message"
                placeholder={isListening ? "Listening..." : "Type your message..."}
                className="pr-20 pl-4 py-6 rounded-full bg-white-100/80 dark:bg-white-700/80 border-gray-200 dark:border-gray-600 focus-visible:ring-blue-500 backdrop-blur-sm"
                autoComplete="off"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                disabled={isLoading}
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center">
                <button
                  type="button"
                  className="rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 mr-1 text-black"
                  onClick={handleMicClick}
                  disabled={isLoading || !isSpeechSupported}
                  style={{
                    height: 40,
                    width: 40,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Mic className={`h-5 w-5 ${isListening ? "animate-pulse" : ""}`} />
                  <span className="sr-only">{isListening ? "Stop Listening" : "Use Microphone"}</span>
                </button>
                <Button
                  type="submit"
                  size="icon"
                  className="rounded-full bg-blue-600 hover:bg-blue-700 text-white"
                  disabled={isLoading || !inputValue.trim() || pdfLoading}
                >
                  <Send className="h-5 w-5" />
                  <span className="sr-only">Send</span>
                </Button>
              </div>
            </div>
          </form>
        </CardFooter>
      </Card>
    </div>
  );
}
