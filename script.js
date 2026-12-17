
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

    // MEMORY SYSTEM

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

    function getHistory() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(HISTORY_KEY) || "[]"
            );

            if (!Array.isArray(saved)) return [];

            return saved
                .filter(item =>
                    item &&
                    typeof item.text === "string" &&
                    (item.type === "user" || item.type === "bot") &&
                    item.text !== "EKLAVYA is thinking..." &&
                    !item.text.startsWith("Sorry! EKLAVYA")
                )
                .slice(-12)
                .map(item => ({
                    role: item.type === "user" ? "user" : "assistant",
                    content: item.text
                }));
        } catch {
            return [];
        }
    }

    function addMessage(type, text) {
        const div = document.createElement("div");
        div.className = "message " + type;
        div.textContent = text;

        chat.appendChild(div);
        chat.scrollTop = chat.scrollHeight;

        saveHistory();

        return div;
    }

    function loadHistory() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(HISTORY_KEY) || "[]"
            );

            if (!Array.isArray(saved)) return;

            saved.forEach(item => {
                if (
                    item &&
                    typeof item.text === "string" &&
                    (item.type === "user" || item.type === "bot")
                ) {
                    const div = document.createElement("div");
                    div.className = "message " + item.type;
                    div.textContent = item.text;
                    chat.appendChild(div);
                }
            });

            chat.scrollTop = chat.scrollHeight;
        } catch (error) {
            console.error("History Load Error:", error);
        }
    }

    loadHistory();

    // VOICE OUTPUT

    function speak(text) {
        if (!("speechSynthesis" in window)) return;

        const synth = window.speechSynthesis;
        synth.cancel();

        const speech = new SpeechSynthesisUtterance(text);

        speech.lang = "en-IN";
        speech.rate = 0.88;
        speech.pitch = 0.72;
        speech.volume = 1;

        const voices = synth.getVoices();

        const selectedVoice = voices.find(voice =>
            /male|david|mark|daniel|ravi|aarav/i.test(voice.name)
        ) || voices.find(voice =>
            /en-IN|hi-IN/i.test(voice.lang)
        ) || voices.find(voice =>
            voice.lang.toLowerCase().startsWith("en")
        );

        speech.voice = selectedVoice || null;

        synth.speak(speech);
    }

    // SEND MESSAGE

    async function sendMessage(messageText, voiceMode = false) {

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
                    message: message,
                    history: getHistory().slice(0, -1)
                })
            });

            const data = await response.json();

            if (!response.ok || data.status !== "success") {
                throw new Error(data.error || "AI request failed");
            }

            replyBox.textContent = data.reply;

            saveHistory();

            // Only speak when the user used the microphone
            if (voiceMode) {
                speak(data.reply);
            }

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

    // MICROPHONE

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    function updateMicButton(active) {
        micBtn.classList.toggle("listening", active);
        micBtn.setAttribute(
            "aria-label",
            active ? "Stop listening" : "Start voice input"
        );
    }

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

        recognition.onresult = event => {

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
                sendMessage(finalTranscript.trim(), true);
            }
        };

        recognition.onerror = event => {
            console.error("Voice Error:", event.error);

            const errors = {
                "not-allowed": "Microphone permission denied.",
                "no-speech": "No speech detected. Try again.",
                "audio-capture": "Microphone not available.",
                "network": "Speech recognition network error."
            };

            alert(
                errors[event.error] || "Voice Error: " + event.error
            );
        };

        recognition.onend = () => {
            listening = false;
            updateMicButton(false);
            input.placeholder = "Type your message...";
        };

    } else {
        micBtn.addEventListener("click", () => {
            alert("Speech recognition is not supported in this browser.");
        });
    }

    // TEXT SEND

    sendBtn.addEventListener("click", () => {
        sendMessage(input.value, false);
    });

    input.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage(input.value, false);
        }
    });

});
