import fs from "fs";
import https from "https";
import WebSocket, { WebSocketServer } from "ws";
import express from "express";

const app = express();
app.use(express.static("public"));

const server = https.createServer({
  cert: fs.readFileSync("cert/cert.pem"),
  key: fs.readFileSync("cert/key.pem")
}, app);

const wss = new WebSocketServer({ server });
const clients = new Set();

// Keep the last SDP offer and ICE candidates so a viewer connecting after the host
// has already sent its offer will still receive the offer and candidates.
let lastOffer = null;
let lastCandidates = [];

wss.on("connection", (ws) => {
  clients.add(ws);
  console.log('WebSocket connection established. Total clients:', clients.size);

  // If a host already sent an offer before this client connected, forward it now
  if (lastOffer) {
    try {
      ws.send(JSON.stringify({ type: 'offer', offer: lastOffer }));
      console.log('Sent cached offer to newly connected client');
    } catch (e) {
      console.warn('Failed to send cached offer to new client', e);
    }
  }

  // Send any cached ICE candidates as well
  if (lastCandidates.length) {
    try {
      for (const c of lastCandidates) {
        ws.send(JSON.stringify({ type: 'candidate', candidate: c }));
      }
      console.log('Sent', lastCandidates.length, 'cached candidates to newly connected client');
    } catch (e) {
      console.warn('Failed to send cached candidates to new client', e);
    }
  }

  ws.on("message", (message) => {
    try {
      const parsed = JSON.parse(message);
      console.log('Received message from client:', parsed.type || 'unknown', Object.keys(parsed).filter(k => k !== 'type'));
    } catch (e) {
      console.log('Received raw message from client');
    }
    // Parse once to inspect and possibly cache
    let parsed;
    try { parsed = JSON.parse(message); } catch (e) { parsed = null; }

    if (parsed && parsed.type === 'offer' && parsed.offer) {
      lastOffer = parsed.offer;
      // reset lastCandidates when a new offer arrives
      lastCandidates = [];
      console.log('Cached new offer');
    } else if (parsed && parsed.type === 'candidate' && parsed.candidate) {
      lastCandidates.push(parsed.candidate);
      console.log('Cached candidate; total cached:', lastCandidates.length);
    }

    // Broadcast messages between peers
    for (const client of clients) {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    }
  });

  ws.on("close", () => {
    clients.delete(ws);
    console.log('WebSocket connection closed. Total clients:', clients.size);
  });
});

server.listen(8000, () => {
  console.log("Server running at https://192.168.1.73:8000");
});
