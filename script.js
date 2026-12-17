
"use strict";

window.addEventListener("load", () => {

    const input = document.getElementById("message");
    const sendBtn = document.getElementById("sendBtn");
    const micBtn = document.getElementById("micBtn");
    const chat = document.getElementById("chatArea");

    const API = "https://eklavya-ai-apl1.onrender.com/chat";
    const HISTORY_KEY = "eklavya_chat_history";

    if (!input || !sendBtn || !micBtn || !chat) {
        console.error("EKLAVYA: HTML elements missing.");
        return;
    }

    let recognition = null;
    let listening = false;

    // Welcome message detector

    function isWelcomeMessage(text) {
        return /^hello! i am eklavya\. how can i help you\?$/i
            .test(text.trim());
    }

    // Save chat history

    function saveHistory() {
        try {
            const messages = Array.from(
                chat.querySelectorAll(".message")
            )
            .filter(div => {
                return !div.dataset.historyIgnore &&
                    !isWelcomeMessage(div.textContent || "");
            })
            .map(div => ({
                type: div.classList.contains("user") ? "user" : "bot",
                text: div.textContent || ""
            }));

            localStorage.setItem(
                HISTORY_KEY,
                JSON.stringify(messages)
            );

        } catch (error) {
            console.error("History Save Error:", error);
        }
    }

    // Load previous chat

    function loadHistory() {
        try {
            const saved = localStorage.getItem(HISTORY_KEY);

            if (!saved) return;

            const messages = JSON.parse(saved);

            if (!Array.isArray(messages)) return;

            const validMessages = messages.filter(message => {
                return message &&
                    typeof message.text === "string" &&
                    (message.type === "user" || message.type === "bot") &&
                    !isWelcomeMessage(message.text);
            });

            if (validMessages.length === 0) return;

            chat.innerHTML = "";

            validMessages.forEach(message => {
                addMessage(message.type, message.text, false);
            });

            saveHistory();

        } catch (error) {
            console.error("History Load Error:", error);
        }
    }

    // Add message to chat

    function addMessage(type, text, save = true) {
        const div = document.createElement("div");

        div.className = "message " + type;
        div.textContent = text;

        chat.appendChild(div);
        chat.scrollTop = chat.scrollHeight;

        if (save) {
            saveHistory();
        }

        return div;
    }

    // Get previous conversation for AI

    function getConversationHistory() {
        return Array.from(
            chat.querySelectorAll(".message")
        )
        .filter(div => {
            const text = (div.textContent || "").trim();

            return !div.dataset.historyIgnore &&
                text.length > 0 &&
                !isWelcomeMessage(text) &&
                !text.includes("EKLAVYA is thinking...");
        })
        .slice(-12)
        .map(div => ({
            role: div.classList.contains("user")
                ? "user"
                : "assistant",
            content: (div.textContent || "").trim()
        }));
    }

    // Load saved conversation

    loadHistory();

    // Microphone button design

    function updateMicButton(isListening) {
        micBtn.classList.toggle("listening", isListening);

        micBtn.setAttribute(
            "aria-label",
            isListening ? "Stop listening" : "Start voice input"
        );
    }

    // Voice output

    function speak(text) {
        if (!("speechSynthesis" in window)) {
            console.warn("Speech output not supported.");
            return;
        }

        const synth = window.speechSynthesis;

        synth.cancel();

        const speech = new SpeechSynthesisUtterance(text);

        speech.lang = "en-IN";
        speech.rate = 0.88;
        speech.pitch = 0.72;
        speech.volume = 1;

        const voices = synth.getVoices();

        const maleVoice = voices.find(voice =>
            /male|david|mark|daniel|ravi|aarav/i.test(voice.name)
        );

        const indianVoice = voices.find(voice =>
            /en-IN|hi-IN/i.test(voice.lang)
        );

        const englishVoice = voices.find(voice =>
            voice.lang.toLowerCase().startsWith("en")
        );

        speech.voice =
            maleVoice || indianVoice || englishVoice || null;

        synth.speak(speech);
    }

    // AI Chat System

    async function sendMessage(messageText) {

        const message = (
            typeof messageText === "string"
                ? messageText
                : input.value
        ).trim();

        if (!message || sendBtn.disabled) return;

        // Capture old conversation before adding new message
        const history = getConversationHistory();

        addMessage("user", message);

        input.value = "";

        sendBtn.disabled = true;
        micBtn.disabled = true;

        const replyBox = addMessage(
            "bot",
            "EKLAVYA is thinking..."
        );

        // Do not save temporary thinking message
        replyBox.dataset.historyIgnore = "true";

        try {

            const response = await fetch(API, {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    message: message,
                    history: history
                })
            });

            let data;

            try {
                data = await response.json();
            } catch {
                throw new Error("Backend returned an invalid response.");
            }

            if (!response.ok || data.status !== "success") {
                throw new Error(
                    data.error || "AI request failed."
                );
            }

            if (typeof data.reply !== "string" || !data.reply.trim()) {
                throw new Error("AI returned an empty response.");
            }

            replyBox.textContent = data.reply;

            // Save only the final AI response
            delete replyBox.dataset.historyIgnore;

            saveHistory();

            speak(data.reply);

        } catch (error) {

            console.error("EKLAVYA Chat Error:", error);

            replyBox.textContent =
                "Sorry! EKLAVYA could not connect. Please try again.";

            // Keep connection errors out of AI conversation history
            saveHistory();

        } finally {

            sendBtn.disabled = false;
            micBtn.disabled = false;
        }
    }

    // Voice Input System

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (SpeechRecognition) {

        recognition = new SpeechRecognition();

        recognition.lang = "hi-IN";
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        micBtn.addEventListener("click", () => {

            if (listening) {
                recognition.stop();
                return;
            }

            if (sendBtn.disabled) return;

            try {
                recognition.start();
            } catch (error) {
                console.error("Mic Start Error:", error);
            }
        });

        recognition.onstart = () => {
            listening = true;

            updateMicButton(true);

            input.placeholder = "Listening... Speak now";
        };

        recognition.onresult = (event) => {

            let finalTranscript = "";
            let interimTranscript = "";

            for (
                let i = event.resultIndex;
                i < event.results.length;
                i++
            ) {

                const transcript =
                    event.results[i][0].transcript;

                if (event.results[i].isFinal) {
                    finalTranscript += transcript;
                } else {
                    interimTranscript += transcript;
                }
            }

            input.value = (
                finalTranscript || interimTranscript
            ).trim();

            if (finalTranscript.trim()) {
                recognition.stop();
                sendMessage(finalTranscript.trim());
            }
        };

        recognition.onerror = (event) => {

            console.error("Voice Error:", event.error);

            const errors = {
                "not-allowed": "Microphone permission denied.",
                "no-speech": "No speech detected. Try again.",
                "audio-capture": "Microphone not available.",
                "network": "Speech recognition network error.",
                "language-not-supported":
                    "Hindi recognition is not supported."
            };

            alert(
                errors[event.error] ||
                "Voice Error: " + event.error
            );
        };

        recognition.onend = () => {

            listening = false;

            updateMicButton(false);

            input.placeholder = "Type your message...";
        };

    } else {

        micBtn.addEventListener("click", () => {
            alert(
                "Speech recognition is not supported in this browser."
            );
        });
    }

    // Send button

    sendBtn.addEventListener("click", () => {
        sendMessage();
    });

    // Enter key

    input.addEventListener("keydown", (event) => {

        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    });

});
