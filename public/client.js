// GET ELEMENTS
const input = document.getElementById("message");
const user = document.getElementById("username");
const button = document.getElementById("send-button");
const messageList = document.getElementById("messages");
const chatArea = document.getElementById("chat-area");
const userListUI = document.getElementById("user-list");


// DEFINING SERVER CLUSTERS
const nodes = ["http://localhost:2000", "http://localhost:7000"];
let currentNodeIndex = window.location.port === "7000" ? 1 : 0;

let socket;

// INITIALIZE CONNECTION TO THE CURRENT SERVER
function connectToNode() {
    socket = io(nodes[currentNodeIndex], {
        reconnectionAttempts: 5, // TRY 5 TIMES BEFORE GIVING UP
        timeout: 2000 // WAIT 2 SECONDS BEFORE TIMING OUT
    });

    setupSocketListeners();
}


function setupSocketListeners() {

    // CLEAN UP ANY OLD LISTENERS BEFORE ATTACHING NEW ONES
    // THIS PREVENTS "double messages" WHEN SWITCHING SERVERS
    socket.removeAllListeners();

    socket.on("connect", () => {
        console.log("Connected to node:", nodes[currentNodeIndex]);

        // IF USER ALREADY HAD A USERNAME TYPED IN, TELL THE NEW SERVER
        if (user.value.trim() !== "") {
            socket.emit("chat message", {
                sender: `${user.value.trim()}`,
                message: `➤ ${user.value.trim()} has reconnected to the backup server`,
                isSystem: true,
                timestamp: new Date().toLocaleTimeString()
            });
        }
    })

    // RECEIVE MESSAGE FROM SERVER
    socket.on("chat message", (data) => {

        // CONVERT STRING TO OBJECT IF NECESSARY
        let msgData = typeof data === "string" ? JSON.parse(data) : data;

        // ADD MESSAGE TO CHAT
        const item = document.createElement("li");
        
    if (msgData.isSystem) {
        item.classList.add("system-message");
        item.textContent = msgData.message;
    } else {
        item.innerHTML = 
            `<strong>${msgData.sender}</strong>
            [<small style="color:gray; font-size:10px;">${msgData.timestamp}</small>]<br>
            ${msgData.message}`;
    }

        messageList.appendChild(item);

        // AUTO SCROLL DOWN
        chatArea.scrollTop = chatArea.scrollHeight;
    });

    // UPDATE USER LIST
    socket.on("update local users", (usernames) => {
        userListUI.innerHTML = "";
        usernames.forEach(name => {
            const li = document.createElement("li");
            li.textContent = name;
            userListUI.appendChild(li);
        });
    });

    // FAILOVER LOGIC
    socket.on("connect_error", () => {

        socket.off("connect_error");
        console.log(`Server on port ${nodes[currentNodeIndex]} is down. Switching...`);

        socket.close();

        // SWITCH TO THE OTHER INDEX (0 TO 1, OR 1 TO 0)
        currentNodeIndex = (currentNodeIndex + 1) % nodes.length;

        connectToNode();
    });

}

// SEND MESSAGE
button.onclick = () => {
    if(input.value === "" || user.value === "")return;

    // CEATE MESSAGE OBJECT
    const data = {
        sender: user.value,
        message: input.value,
        timestamp: new Date().toLocaleString([], {hour: '2-digit', minute: '2-digit'})
    };

    socket.emit("chat message", data);
    input.value = ""; // CLEAR MESSAGE FIELD
};

connectToNode();