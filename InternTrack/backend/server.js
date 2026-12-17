
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const applicationRoutes = require(
    "./routes/applicationRoutes"
);

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", function(req, res) {
    res.send("InternTrack Backend is Running");
});

app.use("/api/applications", applicationRoutes);

mongoose.connect(process.env.MONGO_URI, {
    dbName: "interntrack"
})
.then(function() {
    console.log("MongoDB Connected Successfully");

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, function() {
        console.log("Server running on port " + PORT);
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