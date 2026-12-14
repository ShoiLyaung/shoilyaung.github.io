const header = document.querySelector(".topbar");
const menu = document.querySelector(".menu");
const links = [...document.querySelectorAll("nav a")];
const sections = links.map(link => document.querySelector(link.hash));

function setMenu(open) {
  header.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}

menu.addEventListener("click", event => {
  const open = !header.classList.contains("open");
  setMenu(open);
  if (open && event.detail === 0) links[0].focus();
});
document.addEventListener("click", event => {
  if (!header.contains(event.target) || event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && header.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});
header.addEventListener("focusout", event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});

function updateNavigation() {
  header.classList.toggle("solid", window.scrollY > 24);
  const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const active = bottom ? links.length - 1 :
    sections.findLastIndex(section => section.getBoundingClientRect().top < window.innerHeight * .4);

  if (links[active]?.hasAttribute("aria-current")) return;
  links.forEach(link => link.removeAttribute("aria-current"));
  links[active]?.setAttribute("aria-current", "location");
}

window.addEventListener("scroll", updateNavigation, { passive: true });
window.addEventListener("resize", updateNavigation);
window.addEventListener("pageshow", updateNavigation);
updateNavigation();

const language = document.querySelector(".language");
const translations = [...document.querySelectorAll("[data-zh]")].map(el => [el, el.textContent]);
const labels = [...document.querySelectorAll("[data-label]")].map(el => [el, el.ariaLabel]);
const englishTitle = document.title;

language.addEventListener("click", () => {
  const chinese = document.documentElement.lang === "en";
  document.documentElement.lang = chinese ? "zh-CN" : "en";
  document.title = chinese ? "ShoiLyaung · 具身智能" : englishTitle;
  language.querySelector("span").textContent = chinese ? "EN" : "中文";
  language.lang = chinese ? "en" : "zh-CN";
  language.ariaLabel = chinese ? "Switch to English" : "切换到中文";
  for (const [el, english] of translations) el.textContent = chinese ? el.dataset.zh : english;
  for (const [el, english] of labels) el.ariaLabel = chinese ? el.dataset.label : english;
  updateNavigation();
});

// Soft filtered noise and a slowly shifting chord.
function createAmbience(context) {
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);

  const rain = context.createBuffer(2, context.sampleRate * 6, context.sampleRate);
  for (let channel = 0; channel < rain.numberOfChannels; channel++) {
    const samples = rain.getChannelData(channel);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      last = .92 * last + .008 * (Math.random() - .5);
      samples[i] = last;
    }
  }
  const noise = context.createBufferSource();
  noise.buffer = rain;
  noise.loop = true;
  noise.connect(master);
  noise.start();

  const chord = [110, 164.81, 220.4, 261.63, 329.63, 493.88];
  chord.forEach((frequency, i) => {
    const tone = context.createOscillator();
    const volume = context.createGain();
    const swell = context.createOscillator();
    const depth = context.createGain();
    tone.frequency.value = frequency;
    volume.gain.value = .036 / (i + 1);
    swell.frequency.value = .042 + i * .011;
    depth.gain.value = volume.gain.value * .88;
    swell.connect(depth).connect(volume.gain);
    tone.connect(volume).connect(master);
    swell.start();
    tone.start();
  });

  return master;
}

const sound = document.querySelector(".sound");
sound.hidden = !window.AudioContext;
if (window.AudioContext) {
  const context = new AudioContext();
  const master = createAmbience(context);
  let enabled = true;
  let suspendTimer;

  function updateSound() {
    const playing = enabled && context.state === "running";
    sound.setAttribute("aria-pressed", String(playing));
    document.querySelector("#sound-status").textContent = playing ? "ON" : "OFF";
  }

  function playSound() {
    clearTimeout(suspendTimer);
    master.gain.setTargetAtTime(1, context.currentTime, .5);
    context.resume().catch(updateSound);
  }

  // A browser may keep the context suspended until a user gesture.
  function resumeOnGesture(event) {
    if (enabled && context.state !== "running" && !sound.contains(event.target)) playSound();
  }

  context.addEventListener("statechange", updateSound);
  document.addEventListener("click", resumeOnGesture);
  document.addEventListener("keydown", resumeOnGesture);
  sound.addEventListener("click", () => {
    enabled = sound.getAttribute("aria-pressed") !== "true";
    if (enabled) {
      playSound();
    } else {
      master.gain.setTargetAtTime(0, context.currentTime, .05);
      suspendTimer = setTimeout(() => context.suspend(), 300);
    }
    updateSound();
  });
  playSound();
  updateSound();
}
