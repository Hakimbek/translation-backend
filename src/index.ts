import 'dotenv/config';
import { createServer } from "node:http";
import { Server } from "socket.io";
import { GoogleGenAI } from "@google/genai";

const PORT = process.env.PORT || 3000;

const server = createServer((_, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Hello, World!");
});

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

const ai = new GoogleGenAI({
  apiKey: process.env.API_KEY || "",
});

const audioBuffer = new Map<string, Buffer[]>([]);

io.on('connection', (socket) => {
  audioBuffer.set(socket.id, []);

  socket.on('start-recording', (chunk) => audioBuffer.get(socket.id)?.push(chunk));

  socket.on('stop-recording', async () => {
    const recordedChunks = audioBuffer.get(socket.id);

    if (!recordedChunks || recordedChunks.length === 0) {
      socket.emit('error', "No audio data received.");
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          { text: "Translate audio to Uzbek language and return only translated text." },
          {
            inlineData: {
              data: Buffer.concat(recordedChunks).toString("base64"),
              mimeType: "audio/wav",
            }
          }
        ],
      });

      socket.emit('result', response.text);
    } catch {
      socket.emit('error', "Failed to process audio data.");
    } finally {
      audioBuffer.set(socket.id, []);
    }
  });

  socket.on('disconnect', () => audioBuffer.delete(socket.id));
});


server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
