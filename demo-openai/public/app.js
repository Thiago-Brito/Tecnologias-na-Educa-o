const scenarios = [
  {
    id: "coffee",
    label: "Pedir um café",
    phrase: "I would like a coffee, please."
  },
  {
    id: "airport",
    label: "Passar na imigração",
    phrase: "I am here for tourism."
  },
  {
    id: "hotel",
    label: "Check-in no hotel",
    phrase: "I have a reservation under Silva."
  }
];

const scenarioSelect = document.getElementById("scenario");
const targetPhrase = document.getElementById("targetPhrase");
const spokenText = document.getElementById("spokenText");
const feedbackText = document.getElementById("feedbackText");
const scoreValue = document.getElementById("scoreValue");
const hintText = document.getElementById("hintText");
const chatMessages = document.getElementById("chatMessages");
const startButton = document.getElementById("startButton");
const recordButton = document.getElementById("recordButton");
const stopButton = document.getElementById("stopButton");

let mediaRecorder;
let audioChunks = [];
let stream;
let previousResponseId = "";
let currentExpectedReply = "";
let conversationDone = false;
let currentMimeType = "";
let currentAudio;

function getSupportedMimeType() {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg"
  ];

  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

function getFileExtensionFromMimeType(mimeType) {
  if (mimeType.includes("mp4")) {
    return "mp4";
  }
  if (mimeType.includes("ogg")) {
    return "ogg";
  }
  return "webm";
}

function getCurrentScenario() {
  return scenarios.find((item) => item.id === scenarioSelect.value) || scenarios[0];
}

function renderScenario() {
  const scenario = getCurrentScenario();
  targetPhrase.textContent = currentExpectedReply || scenario.phrase;
}

function playAssistantAudio(speech) {
  if (!speech?.base64) {
    return;
  }

  if (currentAudio) {
    currentAudio.pause();
  }

  currentAudio = new Audio(`data:${speech.mimeType};base64,${speech.base64}`);
  currentAudio.play().catch(() => {});
}

function addMessage(role, label, text, options = {}) {
  const item = document.createElement("div");
  item.className = `message ${role}`;
  const itemLabel = document.createElement("span");
  itemLabel.className = "message-label";
  itemLabel.textContent = label;
  const itemText = document.createElement("div");
  itemText.textContent = text;
  item.appendChild(itemLabel);
  item.appendChild(itemText);

  if (role === "assistant") {
    const actions = document.createElement("div");
    actions.className = "message-actions";

    if (options.speech?.base64) {
      const playButton = document.createElement("button");
      playButton.type = "button";
      playButton.className = "message-action";
      playButton.textContent = "Ouvir";
      playButton.addEventListener("click", () => playAssistantAudio(options.speech));
      actions.appendChild(playButton);
    }

    if (options.translation) {
      const toggleButton = document.createElement("button");
      toggleButton.type = "button";
      toggleButton.className = "message-action";
      toggleButton.textContent = "Mostrar tradução";

      const translation = document.createElement("div");
      translation.className = "translation hidden";
      translation.textContent = options.translation;

      toggleButton.addEventListener("click", () => {
        const isHidden = translation.classList.contains("hidden");
        translation.classList.toggle("hidden", !isHidden);
        toggleButton.textContent = isHidden ? "Esconder tradução" : "Mostrar tradução";
      });

      item.appendChild(actions);
      item.appendChild(translation);
      actions.appendChild(toggleButton);
    } else {
      item.appendChild(actions);
    }
  }

  chatMessages.appendChild(item);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function setStatus({ transcript, feedback, score, hint, isError = false }) {
  if (transcript !== undefined) {
    spokenText.textContent = transcript;
    spokenText.classList.toggle("muted", !transcript);
  }

  if (feedback !== undefined) {
    feedbackText.textContent = feedback;
    feedbackText.classList.toggle("muted", false);
    feedbackText.classList.toggle("error", isError);
  }

  if (score !== undefined) {
    scoreValue.textContent = String(score);
  }

  if (hint !== undefined) {
    hintText.textContent = hint;
  }
}

async function startConversation() {
  const scenario = getCurrentScenario();

  chatMessages.innerHTML = "";
  previousResponseId = "";
  currentExpectedReply = scenario.phrase;
  conversationDone = false;
  renderScenario();

  setStatus({
    transcript: "",
    feedback: "Abrindo a simulação...",
    score: 0,
    hint: "Aguarde a primeira fala do personagem.",
    isError: false
  });

  try {
    const response = await fetch("/api/session/start", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        scenarioId: scenario.id
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Nao foi possivel iniciar a conversa.");
    }

    previousResponseId = data.responseId;
    currentExpectedReply = data.turn.suggested_user_reply || scenario.phrase;
    conversationDone = Boolean(data.turn.conversation_done);
    renderScenario();

    addMessage("assistant", "Personagem", data.turn.assistant_reply, {
      translation: data.turn.assistant_translation,
      speech: data.speech
    });
    playAssistantAudio(data.speech);

    setStatus({
      feedback: data.turn.correction,
      score: data.turn.score,
      hint: `Próximo assunto: ${data.turn.next_topic}`,
      isError: false
    });
  } catch (error) {
    setStatus({
      transcript: "Erro ao iniciar.",
      feedback: error.message,
      hint: "Confira a OPENAI_API_KEY e tente novamente.",
      isError: true
    });
  }
}

async function startRecording() {
  if (!previousResponseId || conversationDone) {
    setStatus({
      feedback: conversationDone
        ? "A simulação terminou. Inicie uma nova conversa."
        : "Inicie a conversa antes de gravar.",
      hint: "Clique em Iniciar conversa.",
      isError: true
    });
    return;
  }

  audioChunks = [];
  setStatus({
    transcript: "",
    feedback: "Gravando... fale a frase agora.",
    score: 0,
    hint: "Quando terminar, clique em Parar.",
    isError: false
  });

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    setStatus({
      transcript: "Microfone indisponível.",
      feedback: "Nao foi possivel acessar o microfone.",
      hint: "Libere a permissao do navegador e tente novamente.",
      isError: true
    });
    return;
  }

  currentMimeType = getSupportedMimeType();
  mediaRecorder = currentMimeType
    ? new MediaRecorder(stream, { mimeType: currentMimeType })
    : new MediaRecorder(stream);

  mediaRecorder.addEventListener("dataavailable", (event) => {
    if (event.data.size > 0) {
      audioChunks.push(event.data);
    }
  });

  mediaRecorder.addEventListener("stop", sendAudioForAnalysis);
  mediaRecorder.start();

  recordButton.disabled = true;
  stopButton.disabled = false;
}

async function stopRecording() {
  if (!mediaRecorder) {
    return;
  }

  mediaRecorder.stop();
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
  }

  recordButton.disabled = false;
  stopButton.disabled = true;
}

async function sendAudioForAnalysis() {
  const scenario = getCurrentScenario();
  const finalMimeType = currentMimeType || mediaRecorder?.mimeType || "audio/webm";
  const fileExtension = getFileExtensionFromMimeType(finalMimeType);
  const audioBlob = new Blob(audioChunks, { type: finalMimeType });
  const formData = new FormData();

  formData.append("audio", audioBlob, `practice.${fileExtension}`);
  formData.append("expectedPhrase", currentExpectedReply || scenario.phrase);
  formData.append("scenarioId", scenario.id);
  formData.append("previousResponseId", previousResponseId);

  setStatus({
    feedback: "Enviando audio para a API da OpenAI...",
    hint: "Aguarde alguns segundos."
  });

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      body: formData
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Falha ao analisar o audio.");
    }

    previousResponseId = data.responseId;
    currentExpectedReply = data.turn.suggested_user_reply || currentExpectedReply;
    conversationDone = Boolean(data.turn.conversation_done);
    renderScenario();

    addMessage("user", "Aluno", data.transcript || "(sem transcrição)");
    addMessage("assistant", "Personagem", data.turn.assistant_reply, {
      translation: data.turn.assistant_translation,
      speech: data.speech
    });
    playAssistantAudio(data.speech);

    setStatus({
      transcript: data.transcript || "Sem transcricao.",
      feedback: data.turn.correction,
      score: data.turn.score,
      hint: conversationDone
        ? "Próximo assunto: conversa encerrada. Você pode reiniciar."
        : `Próximo assunto: ${data.turn.next_topic}`,
      isError: false
    });
  } catch (error) {
    setStatus({
      transcript: "Erro no envio.",
      feedback: error.message,
      hint: "Verifique a chave da API, a internet e o formato do audio.",
      isError: true
    });
  }
}

scenarioSelect.innerHTML = scenarios
  .map((scenario) => `<option value="${scenario.id}">${scenario.label}</option>`)
  .join("");

scenarioSelect.addEventListener("change", () => {
  currentExpectedReply = getCurrentScenario().phrase;
  previousResponseId = "";
  conversationDone = false;
  chatMessages.innerHTML = "";
  renderScenario();
  setStatus({
    transcript: "Nenhum áudio enviado ainda.",
    feedback: "Inicie a conversa para receber a primeira orientação.",
    score: 0,
    hint: "Próximo assunto: inicie a conversa primeiro.",
    isError: false
  });
});
startButton.addEventListener("click", startConversation);
recordButton.addEventListener("click", startRecording);
stopButton.addEventListener("click", stopRecording);

currentExpectedReply = scenarios[0].phrase;
renderScenario();
