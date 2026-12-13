
"use strict";

window.onload = function () {
    const input = document.getElementById("message");
    const sendBtn = document.getElementById("sendBtn");
    const micBtn = document.getElementById("micBtn");
    const chat = document.getElementById("chatArea");

    const API = "https://eklavya-ai-apl1.onrender.com/chat";

    if (!input || !sendBtn || !micBtn || !chat) {
        console.error("EKLAVYA: HTML elements missing.");
        return;
    }

    function addMessage(type, text) {
        const div = document.createElement("div");
        div.className = "message " + type;
        div.textContent = text;
        chat.appendChild(div);
        chat.scrollTop = chat.scrollHeight;
        return div;
    }

    function speak(text) {
        if (!("speechSynthesis" in window)) return;

        window.speechSynthesis.cancel();

        const speech = new SpeechSynthesisUtterance(text);
        speech.lang = "hi-IN";
        speech.rate = 1;

        window.speechSynthesis.speak(speech);
    }

    async function sendMessage() {
        const message = input.value.trim();

        if (!message || sendBtn.disabled) return;

        addMessage("user", message);
        input.value = "";

        sendBtn.disabled = true;
        micBtn.disabled = true;

        const replyBox = addMessage("bot", "EKLAVYA is thinking...");

        try {
            const response = await fetch(API, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ message: message })
            });

            const data = await response.json();

            if (!response.ok || data.status !== "success") {
                throw new Error(data.error || "AI request failed");
            }

            replyBox.textContent = data.reply;
            speak(data.reply);

        } catch (error) {
            console.error("EKLAVYA Error:", error);
            replyBox.textContent =
                "Sorry! EKLAVYA could not connect. Please try again.";
        } finally {
            sendBtn.disabled = false;
            micBtn.disabled = false;
        }
    }

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.lang = "hi-IN";
        recognition.continuous = false;
        recognition.interimResults = false;

        let listening = false;

        micBtn.onclick = function () {
            if (listening || sendBtn.disabled) return;

            try {
                recognition.start();
                listening = true;
                micBtn.textContent = "🔴";
            } catch (error) {
                console.error("Mic Error:", error);
            }
        };

        recognition.onresult = function (event) {
            input.value = event.results[0][0].transcript;
            sendMessage();
        };

        recognition.onerror = function (event) {
            console.error("Voice Error:", event.error);
            alert("Microphone error: " + event.error);
        };

        recognition.onend = function () {
            listening = false;
            micBtn.textContent = "🎙️";
        };
    } else {
        micBtn.onclick = function () {
            alert("Voice recognition is not supported in this browser.");
        };
    }

    sendBtn.onclick = sendMessage;

    input.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            sendMessage();
        }
    });
};
