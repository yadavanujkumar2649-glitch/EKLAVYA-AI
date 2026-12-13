
const http = require("node:http");

const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200);
    return res.end(JSON.stringify({
      status: "online",
      message: "EKLAVYA AI Backend is running!"
    }));
  }

  if (req.method === "POST" && req.url === "/chat") {
    let body = "";

    req.on("data", chunk => {
      body += chunk;
    });

    req.on("end", () => {
      try {
        const data = JSON.parse(body);

        if (!data.message || typeof data.message !== "string") {
          res.writeHead(400);
          return res.end(JSON.stringify({
            error: "Please send a valid message."
          }));
        }

        res.writeHead(200);
        res.end(JSON.stringify({
          status: "received",
          message: data.message,
          reply: "EKLAVYA AI is ready for AI integration."
        }));
      } catch {
        res.writeHead(400);
        res.end(JSON.stringify({
          error: "Invalid JSON."
        }));
      }
    });

    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({
    error: "Route not found."
  }));
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("EKLAVYA AI is running on port " + PORT);
});
