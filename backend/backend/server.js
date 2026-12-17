
"use strict";

const http = require("node:http");

const PORT = process.env.PORT || 3000;

const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;

const MODEL = "@cf/meta/llama-3.1-8b-instruct";

/**
 * @param {import("node:http").ServerResponse} res
 * @param {number} statusCode
 * @param {unknown} data
 */
function sendJSON(res, statusCode, data) {
    res.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
    });

    res.end(JSON.stringify(data));
}

/**
 * @param {import("node:http").IncomingMessage} req
 * @returns {Promise<Record<string, unknown>>}
 */
async function readBody(req) {
    let body = "";

    for await (const chunk of req) {
        body += chunk.toString();

        if (body.length > 1000000) {
            throw new Error("MESSAGE_TOO_LARGE");
        }
    }

    const parsed = JSON.parse(body);

    if (
        typeof parsed !== "object" ||
        parsed === null ||
        Array.isArray(parsed)
    ) {
        throw new Error("INVALID_BODY");
    }

    return parsed;
}

/**
 * @param {unknown} history
 * @param {string} currentMessage
 */
function cleanHistory(history, currentMessage) {
    /** @type {{role: "user" | "assistant", content: string}[]} */
    const messages = [];

    if (!Array.isArray(history)) {
        return messages;
    }

    for (const item of history.slice(-12)) {
        if (!item || typeof item !== "object") {
            continue;
        }

        const record = /** @type {Record<string, unknown>} */ (item);

        const role =
            record.role === "assistant" || record.type === "bot"
                ? "assistant"
                : record.role === "user" || record.type === "user"
                ? "user"
                : null;

        const content =
            typeof record.content === "string"
                ? record.content
                : typeof record.text === "string"
                ? record.text
                : "";

        if (!role || !content.trim()) {
            continue;
        }

        messages.push({
            role: role,
            content: content.slice(0, 4000)
        });
    }

    const last = messages[messages.length - 1];

    if (
        last &&
        last.role === "user" &&
        last.content.trim() === currentMessage.trim()
    ) {
        messages.pop();
    }

    return messages;
}

/**
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 */
async function handleChat(req, res) {
    try {
        const data = await readBody(req);

        const message =
            typeof data.message === "string"
                ? data.message.trim()
                : "";

        if (!message) {
            return sendJSON(res, 400, {
                status: "error",
                error: "Please enter a message."
            });
        }

        if (!ACCOUNT_ID || !API_TOKEN) {
            console.error("Cloudflare credentials are missing.");

            return sendJSON(res, 500, {
                status: "error",
                error: "AI credentials are not configured."
            });
        }

        const history = cleanHistory(data.history, message);

        const messages = [
            {
                role: "system",
                content:
                    "You are EKLAVYA AI, a helpful and intelligent personal assistant. " +
                    "Answer clearly and naturally. Reply in the same language as the user. " +
                    "Use previous conversation when relevant. " +
                    "Do not claim to remember information that is not in the conversation."
            },
            ...history,
            {
                role: "user",
                content: message
            }
        ];

        const apiURL =
            `https://api.cloudflare.com/client/v4/accounts/` +
            `${ACCOUNT_ID}/ai/run/${MODEL}`;

        const aiResponse = await fetch(apiURL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_TOKEN}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messages: messages,
                max_tokens: 512,
                temperature: 0.6
            })
        });

        const result = await aiResponse.json();

        if (!aiResponse.ok || !result.success) {
            console.error(
                "Cloudflare AI error:",
                result.errors || result
            );

            return sendJSON(res, 502, {
                status: "error",
                error: "AI service request failed."
            });
        }

        const reply = result.result?.response;

        if (typeof reply !== "string" || !reply.trim()) {
            return sendJSON(res, 502, {
                status: "error",
                error: "AI returned an empty response."
            });
        }

        return sendJSON(res, 200, {
            status: "success",
            message: message,
            reply: reply
        });

    } catch (error) {
        console.error("Chat error:", error);

        if (error.message === "MESSAGE_TOO_LARGE") {
            return sendJSON(res, 413, {
                status: "error",
                error: "Message is too large."
            });
        }

        if (error instanceof SyntaxError ||
            error.message === "INVALID_BODY") {
            return sendJSON(res, 400, {
                status: "error",
                error: "Invalid JSON request."
            });
        }

        return sendJSON(res, 500, {
            status: "error",
            error: "Sorry, EKLAVYA could not process your request."
        });
    }
}

/**
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 */
async function handleRequest(req, res) {
    if (req.method === "OPTIONS") {
        res.writeHead(204, {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type"
        });

        return res.end();
    }

    if (req.method === "GET" && req.url === "/") {
        return sendJSON(res, 200, {
            status: "online",
            message: "EKLAVYA AI Backend is running!"
        });
    }

    if (req.method === "POST" && req.url === "/chat") {
        return handleChat(req, res);
    }

    return sendJSON(res, 404, {
        status: "error",
        error: "Route not found."
    });
}

const server = http.createServer(handleRequest);

server.listen(PORT, () => {
    console.log(`EKLAVYA AI running on port ${PORT}`);
});
