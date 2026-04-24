const video = document.getElementById("video");
const overlay = document.getElementById("overlay");
const startButton = document.getElementById("startButton");
const analyzeButton = document.getElementById("analyzeButton");
const colorSwatch = document.getElementById("colorSwatch");
const resultText = document.getElementById("resultText");
const countText = document.getElementById("countText");
const groupText = document.getElementById("groupText");
const explanationText = document.getElementById("explanationText");

const sampleCanvas = document.createElement("canvas");
const sampleContext = sampleCanvas.getContext("2d", { willReadFrequently: true });
const overlayContext = overlay.getContext("2d");

let stream;
let selectedColor = null;

function setMessage({ result, count, grouping, explanation }) {
  if (result) {
    resultText.textContent = result;
  }
  if (count) {
    countText.textContent = count;
  }
  if (grouping) {
    groupText.textContent = grouping;
  }
  if (explanation) {
    explanationText.textContent = explanation;
  }
}

async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false
    });
  } catch {
    setMessage({
      result: "Não foi possível acessar a câmera.",
      count: "0 objetos",
      grouping: "0 x 0 = 0",
      explanation: "Libere a permissão da câmera no navegador para continuar."
    });
    return;
  }

  video.srcObject = stream;
  video.addEventListener(
    "loadedmetadata",
    () => {
      overlay.width = video.videoWidth;
      overlay.height = video.videoHeight;
      sampleCanvas.width = video.videoWidth;
      sampleCanvas.height = video.videoHeight;
      analyzeButton.disabled = false;
    },
    { once: true }
  );
}

function drawCurrentFrame() {
  sampleContext.drawImage(video, 0, 0, sampleCanvas.width, sampleCanvas.height);
}

function updateSwatch(color) {
  colorSwatch.style.background = `rgb(${color.r}, ${color.g}, ${color.b})`;
}

function getPixelColor(clientX, clientY) {
  const rect = video.getBoundingClientRect();
  const scaleX = sampleCanvas.width / rect.width;
  const scaleY = sampleCanvas.height / rect.height;
  const x = Math.max(0, Math.min(sampleCanvas.width - 1, Math.floor((clientX - rect.left) * scaleX)));
  const y = Math.max(0, Math.min(sampleCanvas.height - 1, Math.floor((clientY - rect.top) * scaleY)));

  drawCurrentFrame();
  const { data } = sampleContext.getImageData(x, y, 1, 1);

  return { r: data[0], g: data[1], b: data[2] };
}

function colorDistance(a, b) {
  return Math.sqrt(
    (a.r - b.r) ** 2 +
    (a.g - b.g) ** 2 +
    (a.b - b.b) ** 2
  );
}

function analyzeFrame() {
  if (!selectedColor) {
    setMessage({
      result: "Primeiro clique em um objeto para escolher a cor a ser contada.",
      count: "0 objetos",
      grouping: "0 x 0 = 0",
      explanation: "O app precisa saber qual cor representa o material que a criança está manipulando."
    });
    return;
  }

  drawCurrentFrame();

  const width = sampleCanvas.width;
  const height = sampleCanvas.height;
  const imageData = sampleContext.getImageData(0, 0, width, height);
  const data = imageData.data;
  const visited = new Uint8Array(width * height);
  const threshold = 52;
  const minClusterSize = 110;
  const boxes = [];

  function isMatch(index) {
    const offset = index * 4;
    const color = {
      r: data[offset],
      g: data[offset + 1],
      b: data[offset + 2]
    };
    return colorDistance(color, selectedColor) < threshold;
  }

  function floodFill(startX, startY) {
    const queue = [[startX, startY]];
    visited[startY * width + startX] = 1;

    let count = 0;
    let minX = startX;
    let maxX = startX;
    let minY = startY;
    let maxY = startY;
    let sumX = 0;
    let sumY = 0;

    while (queue.length) {
      const [x, y] = queue.pop();
      count += 1;
      sumX += x;
      sumY += y;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);

      const neighbors = [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1]
      ];

      for (const [nx, ny] of neighbors) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
          continue;
        }

        const flatIndex = ny * width + nx;
        if (visited[flatIndex]) {
          continue;
        }

        visited[flatIndex] = 1;
        if (isMatch(flatIndex)) {
          queue.push([nx, ny]);
        }
      }
    }

    return {
      count,
      centerX: sumX / count,
      centerY: sumY / count,
      minX,
      maxX,
      minY,
      maxY
    };
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const flatIndex = y * width + x;
      if (visited[flatIndex]) {
        continue;
      }

      visited[flatIndex] = 1;
      if (!isMatch(flatIndex)) {
        continue;
      }

      const cluster = floodFill(x, y);
      const clusterWidth = cluster.maxX - cluster.minX;
      const clusterHeight = cluster.maxY - cluster.minY;

      if (
        cluster.count >= minClusterSize &&
        clusterWidth > 8 &&
        clusterHeight > 8
      ) {
        boxes.push(cluster);
      }
    }
  }

  overlayContext.clearRect(0, 0, width, height);
  overlayContext.lineWidth = 3;
  overlayContext.strokeStyle = "#f59e0b";

  boxes.forEach((box) => {
    overlayContext.strokeRect(
      box.minX,
      box.minY,
      box.maxX - box.minX,
      box.maxY - box.minY
    );
  });

  const total = boxes.length;
  const { rows, columns } = inferGrid(boxes);
  const multiplicationText = `${rows} x ${columns} = ${rows * columns}`;

  if (!total) {
    setMessage({
      result: "Não encontrei objetos suficientes dessa cor.",
      count: "0 objetos",
      grouping: "0 x 0 = 0",
      explanation: "Tente usar peças maiores, mais separadas e sobre um fundo de cor bem diferente."
    });
    return;
  }

  const goodGrid = rows * columns === total && rows > 1 && columns > 1;
  const result = goodGrid
    ? `Encontrei ${total} objetos organizados visualmente em ${rows} linhas e ${columns} colunas.`
    : `Encontrei ${total} objetos dessa cor. Eles ainda não formam uma grade muito clara, então esta é uma sugestão visual.`;

  const explanation = goodGrid
    ? `A criança pode olhar para ${rows} linhas com ${columns} objetos em cada linha. Isso ajuda a entender que ${rows} grupos de ${columns} formam ${total}.`
    : `Mesmo sem uma grade perfeita, já dá para mostrar que multiplicar é agrupar quantidades visíveis. Se a criança alinhar melhor os objetos, a leitura fica mais clara.`;

  setMessage({
    result,
    count: `${total} objetos`,
    grouping: multiplicationText,
    explanation
  });
}

function inferGrid(boxes) {
  if (!boxes.length) {
    return { rows: 0, columns: 0 };
  }

  const sortedByY = [...boxes].sort((a, b) => a.centerY - b.centerY);
  const avgHeight =
    boxes.reduce((sum, box) => sum + (box.maxY - box.minY), 0) / boxes.length;
  const rowThreshold = Math.max(18, avgHeight * 0.8);

  const rows = [];
  for (const box of sortedByY) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow || Math.abs(box.centerY - lastRow.referenceY) > rowThreshold) {
      rows.push({
        referenceY: box.centerY,
        items: [box]
      });
    } else {
      lastRow.items.push(box);
      lastRow.referenceY =
        (lastRow.referenceY * (lastRow.items.length - 1) + box.centerY) /
        lastRow.items.length;
    }
  }

  const rowCount = rows.length;
  const columnCount = Math.max(...rows.map((row) => row.items.length));
  return {
    rows: rowCount,
    columns: columnCount
  };
}

video.addEventListener("click", (event) => {
  if (!stream) {
    return;
  }

  selectedColor = getPixelColor(event.clientX, event.clientY);
  updateSwatch(selectedColor);

  setMessage({
    result: "Cor capturada. Agora clique em analisar cena.",
    count: countText.textContent,
    grouping: groupText.textContent,
    explanation: "O sistema vai procurar regiões da imagem com cor parecida para estimar quantos objetos existem."
  });
});

startButton.addEventListener("click", startCamera);
analyzeButton.addEventListener("click", analyzeFrame);
