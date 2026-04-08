const express = require("express");
const http = require("http");
const socketIo = require("socket.io");
const { createClient } = require("redis");
const { timeStamp } = require("console");

const app = express();
const server = http.createServer(app); // CREATE HTTP SERVER USNG EXPRESS APP

// CORS SUPPORT
// when client fails over from port 2000 to 7000, the browser considers it
// a "Cross-Origin" request
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "post"]
  }
});

// CREATE REDIS PUBLISHER AND SUBSCRIBER CLIENTS
const pub = createClient();
const sub = createClient();


app.use(express.static("public"));

// ONLY TRACKS USERS ON THIS SERVER
const localUsers = new Map();

async function init() {
  await pub.connect();
  await sub.connect();

  let connectedUsers = 0;

  // SUBSCRIBE TO REDIS "chat" CHANNEL
  await sub.subscribe("chat", (msg) => {
    const parsedMsg = typeof msg === 'string' ? JSON.parse(msg) : msg;
    io.emit("chat message", parsedMsg); // SEND MESSAGE TO ALL CLIENTS
  });

  // WHEN CLIENT CONNECTS
  io.on("connection", (socket) => {

    connectedUsers++;
    io.emit("user count", connectedUsers);
    console.log(`Client connected to Server-1 | Total users connected: ${connectedUsers}`);

    io.emit("chat message", {
      message: `➤ A client has connected to the server`,
      isSystem: true
    })

    socket.on("chat message", async (msg) => {
      
      // IDENTIFY THE USER LOCALLY ON THEIR FIRST MESSAGE
      if (!localUsers.has(socket.id)) {
        localUsers.set(socket.id, msg.sender);

        // BROADCAST THE LOCAL USER LIST TO CLIENTS ON THIS SERVER ONLY
        const currentUsers = Array.from(new Set(localUsers.values()));
        io.emit("update local users", currentUsers);
      }

      console.log("Published:", msg);
      await pub.publish("chat", JSON.stringify(msg)); // SEND TO REDIS CHANNEL
    });

    // WHEN A CLIENT DISCONNECTS
    socket.on("disconnect", () => {

      io.emit("chat message", {
        message: `➤ A client has disconnected from the server`,
        isSystem: true
      });
      
      if (localUsers.has(socket.id)) {
        localUsers.delete(socket.id);

        // BROADCAST THE LOCAL CLIENTS THAT SOMEONE LEFT THIS SERVER
        const currentUsers = Array.from(new Set(localUsers.values()));
        io.emit("update local users", currentUsers);
      }

      if (connectedUsers > 0) connectedUsers--;
      console.log(`Client disconnected from Server-1 | Total users connected: ${connectedUsers}`);
    });
  });


  const PORT = process.env.PORT || 2000;
  server.listen(PORT, () => console.log(`Server-1 running on http://localhost:${PORT}`));
}

// RUN INITIALIZATION FUNCTION
init();