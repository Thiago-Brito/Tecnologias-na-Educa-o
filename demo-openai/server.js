import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import express from "express";
import multer from "multer";
import OpenAI, { toFile } from "openai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "public");
const uploadDir = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const app = express();
const upload = multer({ dest: uploadDir });
const port = process.env.PORT || 3000;
const textModel = process.env.OPENAI_TEXT_MODEL || "gpt-5";
const transcribeModel = process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe";
const ttsModel = process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts";
const ttsVoice = process.env.OPENAI_TTS_VOICE || "coral";

const scenarios = {
  coffee: {
    label: "Pedir um café",
    setup:
      "Voce e um atendente de cafeteria em Nova York. O aluno e iniciante em ingles e quer pedir algo no balcao."
  },
  airport: {
    label: "Passar na imigracao",
    setup:
      "Voce e um agente de imigracao no aeroporto. O aluno e iniciante em ingles e precisa responder perguntas basicas de entrada no pais."
  },
  hotel: {
    label: "Check-in no hotel",
    setup:
      "Voce e um recepcionista de hotel. O aluno e iniciante em ingles e quer fazer check-in usando frases simples."
  }
};

function resolveUploadFilename(file) {
  const originalName = file?.originalname || "practice.webm";
  const hasExtension = /\.[a-z0-9]+$/i.test(originalName);
  return hasExtension ? originalName : `${originalName}.webm`;
}

function buildConversationInstructions(scenario) {
  return [
    "Voce conduz uma simulacao de conversacao para um aluno iniciante de ingles.",
    scenario.setup,
    "Fale como o personagem do cenario.",
    "A cada turno, responda em json valido.",
    "O json deve ter exatamente estas chaves: assistant_reply, assistant_translation, correction, next_topic, suggested_user_reply, score, conversation_done.",
    "assistant_reply: resposta curta em ingles, natural para a conversa, no maximo 2 frases.",
    "assistant_translation: traducao natural da resposta do personagem para portugues do Brasil.",
    "correction: correcao curta em portugues do Brasil, explicando como melhorar a fala do aluno nesse turno.",
    "next_topic: diga em portugues qual e o proximo microassunto da conversa.",
    "suggested_user_reply: uma frase simples em ingles que o aluno pode tentar falar agora.",
    "score: numero inteiro de 0 a 100.",
    "conversation_done: true apenas se a simulacao tiver encerrado de modo natural.",
    "Se a fala do aluno estiver ruim, continue a conversa mesmo assim e simplifique.",
    "Nao use markdown. Nao inclua texto fora do json."
  ].join(" ");
}

async function buildSpeechAudio(client, text, scenario) {
  const speech = await client.audio.speech.create({
    model: ttsModel,
    voice: ttsVoice,
    input: text,
    instructions: `Speak naturally as the character in this scenario: ${scenario.label}. Keep a patient, warm, clear tone for a beginner language learner.`,
    response_format: "mp3"
  });

  const audioBuffer = Buffer.from(await speech.arrayBuffer());
  return {
    mimeType: "audio/mpeg",
    base64: audioBuffer.toString("base64")
  };
}

function normalizeTurn(parsed, fallbackReply) {
  return {
    assistant_reply: parsed.assistant_reply || fallbackReply || "I did not understand that. Please try again.",
    assistant_translation:
      parsed.assistant_translation || "Traducao indisponivel para esta resposta.",
    correction:
      parsed.correction ||
      "Tente falar mais devagar e aproximar sua frase da sugestao mostrada.",
    next_topic: parsed.next_topic || "Continue a conversa com a proxima frase guiada.",
    suggested_user_reply: parsed.suggested_user_reply || fallbackReply || "Could you repeat that, please?",
    score: Number(parsed.score) || 0,
    conversation_done: Boolean(parsed.conversation_done)
  };
}

app.use(express.json());
app.use(express.static(publicDir));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(process.env.OPENAI_API_KEY)
  });
});

app.post("/api/session/start", async (req, res) => {
  const scenarioId = req.body.scenarioId;
  const scenario = scenarios[scenarioId];

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({
      error: "OPENAI_API_KEY nao configurada."
    });
  }

  if (!scenario) {
    return res.status(400).json({
      error: "Cenario invalido."
    });
  }

  try {
    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const response = await client.responses.create({
      model: textModel,
      instructions: buildConversationInstructions(scenario),
      text: {
        format: {
          type: "json_object"
        }
      },
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text:
                "Inicie a simulacao. Responda em json. Cumprimente o aluno, abra a conversa e sugira a primeira frase que ele deve tentar dizer."
            }
          ]
        }
      ]
    });

    const parsed = JSON.parse(response.output_text);
    const turn = normalizeTurn(parsed, "Hello, what would you like?");
    const speech = await buildSpeechAudio(client, turn.assistant_reply, scenario);

    res.json({
      scenarioLabel: scenario.label,
      responseId: response.id,
      turn,
      speech
    });
  } catch (error) {
    res.status(500).json({
      error: error?.message || "Falha ao iniciar a conversa."
    });
  }
});

app.post("/api/analyze", upload.single("audio"), async (req, res) => {
  const expectedPhrase = req.body.expectedPhrase;
  const scenarioId = req.body.scenarioId;
  const previousResponseId = req.body.previousResponseId;
  const audioFile = req.file;
  const scenario = scenarios[scenarioId];

  if (!process.env.OPENAI_API_KEY) {
    if (audioFile) {
      fs.promises.unlink(audioFile.path).catch(() => {});
    }
    return res.status(500).json({
      error: "OPENAI_API_KEY nao configurada."
    });
  }

  if (!audioFile || !expectedPhrase) {
    if (audioFile) {
      fs.promises.unlink(audioFile.path).catch(() => {});
    }
    return res.status(400).json({
      error: "Envie o audio e a frase esperada."
    });
  }

  if (!scenario || !previousResponseId) {
    if (audioFile) {
      fs.promises.unlink(audioFile.path).catch(() => {});
    }
    return res.status(400).json({
      error: "Sessao invalida. Reinicie a conversa."
    });
  }

  try {
    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const uploadBytes = await fs.promises.readFile(audioFile.path);
    const uploadFile = await toFile(uploadBytes, resolveUploadFilename(audioFile), {
      type: audioFile.mimetype || "audio/webm"
    });

    const transcription = await client.audio.transcriptions.create({
      file: uploadFile,
      model: transcribeModel,
      language: "en",
      response_format: "json"
    });

    const transcript = transcription.text || "";

    const response = await client.responses.create({
      model: textModel,
      previous_response_id: previousResponseId,
      instructions: buildConversationInstructions(scenario),
      text: {
        format: {
          type: "json_object"
        }
      },
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `Cenario: ${scenario.label}`
            },
            {
              type: "input_text",
              text: `Frase sugerida para o aluno tentar: ${expectedPhrase}`
            },
            {
              type: "input_text",
              text: `Transcricao do aluno: ${transcript}`
            },
            {
              type: "input_text",
              text:
                "Responda como o personagem da simulacao em json, corrija o aluno de forma curta em portugues e proponha a proxima fala dele."
            }
          ]
        }
      ]
    });

    const parsed = JSON.parse(response.output_text);
    const turn = normalizeTurn(parsed, expectedPhrase);
    const speech = await buildSpeechAudio(client, turn.assistant_reply, scenario);

    res.json({
      transcript,
      expectedPhrase,
      scenarioLabel: scenario.label,
      responseId: response.id,
      turn,
      speech
    });
  } catch (error) {
    res.status(500).json({
      error: error?.message || "Falha ao analisar o audio."
    });
  } finally {
    fs.promises.unlink(audioFile.path).catch(() => {});
  }
});

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});
