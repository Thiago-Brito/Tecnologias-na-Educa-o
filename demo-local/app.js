const scenarios = [
  {
    id: "coffee",
    label: "Pedir um café",
    phrase: "I would like a coffee, please.",
    language: "en-US"
  },
  {
    id: "airport",
    label: "Passar na imigração",
    phrase: "I am here for tourism.",
    language: "en-US"
  },
  {
    id: "hotel",
    label: "Fazer check-in no hotel",
    phrase: "I have a reservation under Silva.",
    language: "en-US"
  }
];

const scenarioSelect = document.getElementById("scenario");
const targetPhrase = document.getElementById("targetPhrase");
const spokenText = document.getElementById("spokenText");
const feedbackText = document.getElementById("feedbackText");
const scoreValue = document.getElementById("scoreValue");
const listenButton = document.getElementById("listenButton");
const recordButton = document.getElementById("recordButton");

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;

let recognition;

function normalizeText(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getCurrentScenario() {
  return scenarios.find((item) => item.id === scenarioSelect.value) || scenarios[0];
}

function populateScenarios() {
  scenarioSelect.innerHTML = scenarios
    .map((scenario) => `<option value="${scenario.id}">${scenario.label}</option>`)
    .join("");
  updateScenario();
}

function updateScenario() {
  const scenario = getCurrentScenario();
  targetPhrase.textContent = scenario.phrase;
  spokenText.textContent = "Ainda sem captura de voz.";
  spokenText.classList.add("muted");
  feedbackText.textContent = 'Clique em "Ouvir frase" e depois em "Falar agora".';
  feedbackText.classList.add("muted");
  scoreValue.textContent = "0%";
}

function speak(text, lang) {
  if (!synth) {
    return;
  }

  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = 0.92;
  synth.speak(utterance);
}

function buildFeedback(expected, actual) {
  const expectedWords = normalizeText(expected).split(" ").filter(Boolean);
  const actualWords = normalizeText(actual).split(" ").filter(Boolean);

  let matches = 0;
  expectedWords.forEach((word, index) => {
    if (actualWords[index] === word) {
      matches += 1;
    }
  });

  const score = expectedWords.length
    ? Math.round((matches / expectedWords.length) * 100)
    : 0;

  const missingWords = expectedWords.filter((word) => !actualWords.includes(word));
  const extraWords = actualWords.filter((word) => !expectedWords.includes(word));

  let message;
  if (score >= 90) {
    message = "Excelente. A frase saiu muito próxima do esperado.";
  } else if (score >= 60) {
    message = "Bom começo. Ajuste algumas palavras para ganhar clareza.";
  } else {
    message = "A estrutura principal ainda não ficou clara. Vale ouvir e repetir mais uma vez.";
  }

  if (missingWords.length) {
    message += ` Faltaram ou soaram diferentes: ${missingWords.join(", ")}.`;
  }

  if (extraWords.length) {
    message += ` Palavras extras detectadas: ${extraWords.join(", ")}.`;
  }

  return { score, message };
}

function startRecognition() {
  if (!SpeechRecognition) {
    feedbackText.textContent = "Seu navegador não suporta reconhecimento de fala. Teste no Chrome ou Edge.";
    feedbackText.classList.remove("muted");
    return;
  }

  const scenario = getCurrentScenario();
  recognition = new SpeechRecognition();
  recognition.lang = scenario.language;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  feedbackText.textContent = "Ouvindo...";
  feedbackText.classList.remove("muted");

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    const { score, message } = buildFeedback(scenario.phrase, transcript);

    spokenText.textContent = transcript;
    spokenText.classList.remove("muted");
    feedbackText.textContent = message;
    scoreValue.textContent = `${score}%`;

    speak(message, "pt-BR");
  };

  recognition.onerror = () => {
    feedbackText.textContent = "Não foi possível capturar sua fala. Verifique a permissão do microfone.";
  };

  recognition.start();
}

scenarioSelect.addEventListener("change", updateScenario);
listenButton.addEventListener("click", () => {
  const scenario = getCurrentScenario();
  speak(scenario.phrase, scenario.language);
});
recordButton.addEventListener("click", startRecognition);

populateScenarios();
