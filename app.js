const video = document.getElementById("video");
const overlay = document.getElementById("overlay");
const promptEl = document.getElementById("prompt");
const choicesEl = document.getElementById("choices");

let story = null;
let currentNodeId = null;
let fired = new Set();

function hideOverlay() {
  overlay.classList.add("hidden");
  promptEl.textContent = "";
  choicesEl.innerHTML = "";
}

function showOverlay(prompt, options) {
  promptEl.textContent = prompt || "Choose:";
  choicesEl.innerHTML = "";

  (options || []).forEach((opt) => {
    const btn = document.createElement("button");
    btn.className = "choice";
    btn.textContent = opt.text || opt.label || "Option";

    btn.onclick = () => {
      hideOverlay();

      if (opt.next) {
        loadNode(opt.next);
        return;
      }

      video.play().catch(() => {});
    };

    choicesEl.appendChild(btn);
  });

  overlay.classList.remove("hidden");
}

function toAbsUrl(path) {
  const clean = String(path || "").trim();
  return new URL(clean, window.location.href).toString();
}

function forceStartAtZeroOnce() {
  const reset = () => {
    if (video.currentTime > 0.25) {
      video.currentTime = 0;
    }
    video.removeEventListener("playing", reset);
    video.removeEventListener("seeked", reset);
  };

  video.addEventListener("playing", reset);
  video.addEventListener("seeked", reset);
}

function loadNode(nodeId) {
  const node = story?.nodes?.[nodeId];
  if (!node) return alert(`Unknown node: ${nodeId}`);
  if (!node.src) return alert(`Node "${nodeId}" missing src`);

  currentNodeId = nodeId;
  fired = new Set();
  hideOverlay();

  let url;
  try {
    url = toAbsUrl(node.src);
  } catch {
    return alert(`Bad src for node "${nodeId}"`);
  }

  const isProblemClip = node.src.includes("control_2b.mp4");
  const freshUrl = `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`;

  video.pause();
  video.currentTime = 0;
  video.removeAttribute("src");
  video.load();

  video.src = isProblemClip ? freshUrl : url;
  video.load();

  video.onloadedmetadata = () => {
    video.currentTime = 0;

    if (isProblemClip) {
      forceStartAtZeroOnce();
    }

    video.play().catch(() => {});
  };
}

function maybeTriggerChoice() {
  if (!story || !currentNodeId) return;
  if (!overlay.classList.contains("hidden")) return;

  const node = story.nodes[currentNodeId];
  if (!node || !Array.isArray(node.choices)) return;

  const t = video.currentTime;

  for (let i = 0; i < node.choices.length; i++) {
    const c = node.choices[i];
    if (typeof c.at !== "number") continue;

    if (!fired.has(i) && t >= c.at) {
      fired.add(i);
      video.pause();
      showOverlay(c.prompt, c.options);
      return;
    }
  }
}

fetch("story.json")
  .then((r) => {
    if (!r.ok) throw new Error("Could not load story.json");
    return r.json();
  })
  .then((data) => {
    story = data;
    loadNode(story.startNode);
  })
  .catch((err) => {
    console.error(err);
    alert(err.message);
  });

video.addEventListener("timeupdate", maybeTriggerChoice);
