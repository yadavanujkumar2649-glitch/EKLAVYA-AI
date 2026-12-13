
window.onload = function () {

    const input = document.getElementById("message");
    const button = document.getElementById("sendBtn");
    const chat = document.getElementById("chatArea");

    button.onclick = function () {

        let text = input.value.trim();

        if (text === "") return;

        let user = document.createElement("div");
        user.className = "message user";
        user.textContent = text;
        chat.appendChild(user);

        let bot = document.createElement("div");
        bot.className = "message bot";
        bot.textContent = "Hello! I am EKLAVYA AI. How can I help you?";
        chat.appendChild(bot);

        input.value = "";
    };
};
