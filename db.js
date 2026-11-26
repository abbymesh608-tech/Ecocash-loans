// db.js
const sessions = new Map();

// Clean up old sessions every 10 minutes to prevent memory leaks
setInterval(() => {
    const now = Date.now();
    for (const [id, session] of sessions.entries()) {
        if (now - session.createdAt > 10 * 60 * 1000) {
            sessions.delete(id);
        }
    }
}, 10 * 60 * 1000);

module.exports = { sessions };