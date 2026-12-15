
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

    // Chat History System

    function saveHistory() {
        try {
            const messages = Array.from(
                chat.querySelectorAll(".message")
            ).map(div => ({
                type: div.classList.contains("user") ? "user" : "bot",
                text: div.textContent
            }));

            localStorage.setItem(
                HISTORY_KEY,
                JSON.stringify(messages)
            );

        } catch (error) {
            console.error("History Save Error:", error);
        }
    }

    function loadHistory() {
        try {
            const savedHistory = localStorage.getItem(HISTORY_KEY);

            if (!savedHistory) return;

            const messages = JSON.parse(savedHistory);

            if (!Array.isArray(messages)) return;

            messages.forEach(message => {
                if (
                    typeof message.text === "string" &&
                    (message.type === "user" || message.type === "bot")
                ) {
                    addMessage(message.type, message.text);
                }
            });

        } catch (error) {
            console.error("History Load Error:", error);
        }
    }

    // Mic Button Design

    /**
     * @param {boolean} isListening
     */
    function updateMicButton(isListening) {
        micBtn.classList.toggle("listening", isListening);

        micBtn.setAttribute(
            "aria-label",
            isListening ? "Stop listening" : "Start voice input"
        );
    }

    // Add Chat Message

    /**
     * @param {string} type
     * @param {string} text
     * @returns {HTMLDivElement}
     */
    function addMessage(type, text) {
        const div = document.createElement("div");

        div.className = "message " + type;
        div.textContent = text;

        chat.appendChild(div);
        chat.scrollTop = chat.scrollHeight;

        saveHistory();

        return div;
    }

    // Load Previous Chat

    loadHistory();

    // JARVIS Style Male Voice Output

    /**
     * @param {string} text
     */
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

        // Prefer Indian English male voices
        const maleVoice = voices.find(voice =>
            /male|david|mark|daniel|ravi|aarav/i.test(
                voice.name
            )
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

    // AI Chat

    /**
     * @param {string} [messageText]
     */
    async function sendMessage(messageText) {

        const message = (messageText || input.value).trim();

        if (!message || sendBtn.disabled) return;

        addMessage("user", message);
        input.value = "";

        sendBtn.disabled = true;
        micBtn.disabled = true;

        const replyBox = addMessage(
            "bot",
            "EKLAVYA is thinking..."
        );

        try {

            const response = await fetch(API, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    message: message
                })
            });

            const data = await response.json();

            if (!response.ok || data.status !== "success") {
                throw new Error(
                    data.error || "AI request failed"
                );
            }

            replyBox.textContent = data.reply;

            saveHistory();

            speak(data.reply);

        } catch (error) {

            console.error("Chat Error:", error);

            replyBox.textContent =
                "Sorry! EKLAVYA could not connect. Please try again.";

            saveHistory();

        } finally {

            sendBtn.disabled = false;
            micBtn.disabled = false;
        }
    }

    // Voice Input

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

            if (listening || sendBtn.disabled) return;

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

        /**
         * @param {any} event
         */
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

        /**
         * @param {any} event
         */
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

    // Send Button

    function handleSendClick() {
        sendMessage();
    }

    sendBtn.addEventListener("click", handleSendClick);

    // Enter Key

    /**
     * @param {KeyboardEvent} event
     */
    function handleKeydown(event) {
        if (event.key === "Enter") {
            sendMessage();
        }
    }

    input.addEventListener("keydown", handleKeydown);

});
