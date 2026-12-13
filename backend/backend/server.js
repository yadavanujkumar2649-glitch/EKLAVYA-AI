
const http = require("http");

const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === "GET" && req.url === "/") {
    return res.end(JSON.stringify({
      status: "online",
      message: "EKLAVYA AI Backend is running!"
    }));
  }

  if (req.method === "POST" && req.url === "/chat") {
    try {
      let body = "";

      for await (const chunk of req) {
        body += chunk;
        if (body.length > 1000000) {
          res.writeHead(413);
          return res.end(JSON.stringify({
            error: "Message too large"
          }));
        }
      }

      const data = JSON.parse(body);
      const message = data.message;

      if (!message || typeof message !== "string") {
        res.writeHead(400);
        return res.end(JSON.stringify({
          error: "Please enter a message."
        }));
      }

      const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
      const apiToken = process.env.CLOUDFLARE_API_TOKEN;

      if (!accountId || !apiToken) {
        throw new Error("AI credentials are not configured.");
      }

      const aiResponse = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            messages: [
              {
                role: "system",
                content: "You are EKLAVYA AI, a helpful assistant. Reply clearly and naturally in the language used by the user."
              },
              {
                role: "user",
                content: message
              }
            ],
            max_tokens: 512,
            temperature: 0.6
          })
        }
      );

      const result = await aiResponse.json();

      if (!aiResponse.ok || !result.success) {
        console.error("Cloudflare AI error:", result.errors);
        throw new Error("AI service request failed.");
      }

      const reply = result.result?.response;

      if (!reply) {
        throw new Error("AI returned an empty response.");
      }

      return res.end(JSON.stringify({
        status: "success",
        message: message,
        reply: reply
      }));

    } catch (error) {
      console.error("Chat error:", error.message);
      res.writeHead(500);
      return res.end(JSON.stringify({
        status: "error",
        error: "Sorry, EKLAVYA could not process your request."
      }));
    }
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: "Route not found" }));
});

server.listen(PORT, () => {
  console.log(`EKLAVYA AI running on port ${PORT}`);
});
