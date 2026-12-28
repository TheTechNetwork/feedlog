// Workers builds must resolve every import, including optional packages that are
// loaded on demand by features this app does not use (Mastra's generative UI in
// chat channels, PostHog's e-mail rendering).
module.exports = {}
