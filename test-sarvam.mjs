import { SarvamAIClient } from "sarvamai";

const apiKey = process.env.SARVAM_API_KEY;
if (!apiKey) {
  throw new Error("Missing SARVAM_API_KEY in environment");
}

const client = new SarvamAIClient({
  apiSubscriptionKey: apiKey,
});

const response = await client.chat.completions({
  model: "sarvam-105b",
  messages: [
    {
      role: "user",
      content: "Say hello and confirm you are ready to power Vakta in one short sentence.",
    },
  ],
});

console.log(response.choices[0]?.message?.content);
