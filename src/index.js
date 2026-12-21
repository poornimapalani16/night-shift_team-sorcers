import { agent, tool, runAgent } from "@future-agi/omega-sdk";

const echo = tool({
  name: "echo",
  description: "Echoes the given text back to the caller.",
  inputSchema: { text: "string" },
  execute: ({ text }) => ({ text })
});

const omegaAgent = agent({
  name: "omega-agent",
  instructions: "You are a minimal Omega agent. Use the echo tool to repeat the user's message, then give a short one-line confirmation.",
  model: "echo",
  tools: [echo]
});

const result = await runAgent(omegaAgent, "Hello from the real @future-agi/omega-* 1.9.0 packages.");
console.log("Omega agent output:", result.content);
// Trigger SonarQube analysis
// Trigger SonarQube analysis
