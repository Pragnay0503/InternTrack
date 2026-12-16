# Code0 Development Log – InternTrack

## Activity 1: MongoDB Connection Debugging

**Date:** 16 December 2026

### Objective

Establish a successful connection between the Express.js backend and MongoDB Atlas using Mongoose.

### Problem Encountered

The backend failed to connect to MongoDB Atlas with the following error:

`querySrv ECONNREFUSED`

Although the environment variables were loaded successfully, the application could not resolve the MongoDB SRV hostname.

### Prompt Given to Code0

Locate InternTrack/backend/server.js. Explain the code line by line and help me debug the MongoDB querySrv ECONNREFUSED error. Do not access my .env file.

### Code0 Analysis and Suggestions

Code0 analysed the server.js file and provided the following explanations and recommendations:

- Explained the existing backend implementation line by line.
- Identified the DNS SRV lookup as the source of the connection error.
- Explained the purpose and limitations of the Google DNS workaround.
- Suggested testing DNS resolution.
- Recommended replacing the SRV connection string with a standard MongoDB connection string.
- Explained how a standard connection string bypasses the SRV lookup.

### Implementation

Based on Code0's recommendations, I made the following changes:

- Obtained the standard MongoDB connection string from MongoDB Atlas.
- Replaced the mongodb+srv connection string with the standard mongodb connection string in the .env file.
- Removed the custom Google DNS configuration from server.js.
- Retained the existing Mongoose connection and error-handling logic.
- Kept database credentials separate from the source code using environment variables.

### Independent Verification

I reviewed Code0's recommendations before implementing them.

I did not execute unnecessary Linux-specific DNS commands or Docker-related configurations because my development environment uses Windows.

I avoided printing the database connection string to protect confidential credentials.

I tested the implementation by running:

`node server.js`

The terminal displayed:

`MongoDB Connected Successfully`

`Server running on port 5000`

I also verified the Express endpoint by visiting http://localhost:5000 in the browser.

### Final Outcome

The MongoDB connection error was resolved successfully. The Express backend established a connection to MongoDB Atlas and started on port 5000.

### Key Learnings

- How DNS resolution affects MongoDB connections.
- The difference between SRV and standard MongoDB connection strings.
- How Mongoose connects Node.js applications to MongoDB.
- How environment variables protect database credentials when handled correctly.
- How to independently evaluate, implement and verify AI-generated recommendations.

### AI Contribution

Code0 assisted with code understanding, root-cause analysis and debugging. I reviewed the recommendations, implemented the appropriate changes and verified the application's behaviour independently.

**Status:** Completed.