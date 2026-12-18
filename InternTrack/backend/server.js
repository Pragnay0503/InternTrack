const mongoose = require("mongoose");
require("dotenv").config();
const { createApp } = require("./app");

const app = createApp();

mongoose.connect(process.env.MONGO_URI, {
    dbName: "interntrack"
})
.then(function() {
    console.log("MongoDB Connected Successfully");

    const PORT = process.env.PORT || 5000;
    // Bind strictly to loopback by default because this is a local single-user app without authentication
    const HOST = process.env.HOST || "127.0.0.1";

    app.listen(PORT, HOST, function() {
        console.log(`Server running on http://${HOST}:${PORT}`);
    });
})
.catch(function(error) {
    console.log("Connection Failed:", error.message);

    if (error.reason?.servers) {
        for (const [address, server] of error.reason.servers) {
            console.log("Server:", address);
            console.log("Type:", server.type);
            console.log("Error:", server.error?.message);
        }
    }

    process.exit(1);
});
