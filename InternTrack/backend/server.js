const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", function(req, res) {
    res.send("InternTrack Backend is Running");
});

mongoose.connect(process.env.MONGO_URI, {
    dbName: "interntrack"
})
.then(function() {
    console.log("MongoDB Connected Successfully");

    app.listen(5000, function() {
        console.log("Server running on port 5000");
    });
})
.catch(function(error) {
    console.log("Connection Failed:", error.message);
    process.exit(1);
});