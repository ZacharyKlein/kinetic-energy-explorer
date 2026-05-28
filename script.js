const R = 8.314462618;
const ATM_L_PER_MOL_K = 0.082057366;
const KB = 1.380649e-23;

const state = {
  temperature: 300,
  volume: 10,
  moles: 1,
  molarMass: 28.014,
};

const particles = [];
const particleCount = 64;

const $ = (id) => document.getElementById(id);

const controls = {
  temperature: $("temperature"),
  temperatureRange: $("temperatureRange"),
  volume: $("volume"),
  volumeRange: $("volumeRange"),
  moles: $("moles"),
  molesRange: $("molesRange"),
  molarMass: $("molarMass"),
  gasPreset: $("gasPreset"),
};

const canvas = $("gasCanvas");
const ctx = canvas.getContext("2d");

function clamp(value, min, max) {
  return Math.min(Math.max(Number(value) || min, min), max);
}

function fmt(value, digits = 3) {
  if (!Number.isFinite(value)) return "not available";
  if (Math.abs(value) >= 10000 || Math.abs(value) < 0.001) {
    return value.toExponential(digits);
  }
  return value.toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}

function syncPair(source, target, min, max) {
  source.addEventListener("input", () => {
    const next = clamp(source.value, min, max);
    target.value = next;
    updateState();
  });
}

function updateState() {
  state.temperature = clamp(controls.temperature.value, 1, 1200);
  state.volume = clamp(controls.volume.value, 0.1, 100);
  state.moles = clamp(controls.moles.value, 0.01, 10);
  state.molarMass = clamp(controls.molarMass.value, 0.1, 300);

  controls.temperature.value = state.temperature;
  controls.temperatureRange.value = Math.min(Math.max(state.temperature, 80), 900);
  controls.volume.value = state.volume;
  controls.volumeRange.value = Math.min(Math.max(state.volume, 1), 40);
  controls.moles.value = state.moles;
  controls.molesRange.value = Math.min(Math.max(state.moles, 0.1), 4);
  controls.molarMass.value = state.molarMass;

  renderReadouts();
  renderScenarios();
  renderComparison();
}

function pressureAtm(n, temperature, volumeL) {
  return (n * ATM_L_PER_MOL_K * temperature) / volumeL;
}

function kePerMolecule(temperature) {
  return 1.5 * KB * temperature;
}

function kePerMole(temperature) {
  return 1.5 * R * temperature;
}

function rmsSpeed(temperature, molarMassG) {
  const molarMassKg = molarMassG / 1000;
  return Math.sqrt((3 * R * temperature) / molarMassKg);
}

function renderReadouts() {
  const pressure = pressureAtm(state.moles, state.temperature, state.volume);
  $("pressureReadout").textContent = `${fmt(pressure, 2)} atm`;
  $("keMolecule").textContent = `${kePerMolecule(state.temperature).toExponential(3)} J`;
  $("keMole").textContent = `${fmt(kePerMole(state.temperature) / 1000, 3)} kJ/mol`;
  $("rmsSpeed").textContent = `${fmt(rmsSpeed(state.temperature, state.molarMass), 1)} m/s`;
  $("tempBadge").textContent = `T = ${fmt(state.temperature, 0)} K`;
  $("volumeBadge").textContent = `V = ${fmt(state.volume, 1)} L`;
  $("molesBadge").textContent = `n = ${fmt(state.moles, 2)} mol`;
}

function makeParticles() {
  particles.length = 0;
  for (let i = 0; i < particleCount; i += 1) {
    particles.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      radius: 4 + Math.random() * 3,
      hue: 176 + Math.random() * 32,
    });
  }
}

function drawGas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(320, Math.floor(rect.width * dpr));
  const height = Math.max(240, Math.floor(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const volumeScale = Math.sqrt(state.volume / 40);
  const boxW = width * (0.42 + Math.min(volumeScale, 1) * 0.5);
  const boxH = height * (0.48 + Math.min(volumeScale, 1) * 0.38);
  const left = (width - boxW) / 2;
  const top = (height - boxH) / 2 + height * 0.03;
  const tempSpeed = Math.sqrt(state.temperature / 300);
  const densityShown = Math.min(particleCount, Math.round(28 + state.moles * 18));

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#10262c";
  ctx.fillRect(0, 0, width, height);

  const gradient = ctx.createLinearGradient(left, top, left + boxW, top + boxH);
  gradient.addColorStop(0, "rgba(47, 206, 188, 0.18)");
  gradient.addColorStop(1, "rgba(232, 93, 63, 0.16)");
  ctx.fillStyle = gradient;
  ctx.fillRect(left, top, boxW, boxH);
  ctx.strokeStyle = "rgba(234, 255, 251, 0.88)";
  ctx.lineWidth = Math.max(2, 3 * dpr);
  ctx.strokeRect(left, top, boxW, boxH);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.13)";
  ctx.lineWidth = 1 * dpr;
  for (let i = 1; i < 5; i += 1) {
    const x = left + (boxW * i) / 5;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + boxH);
    ctx.stroke();
  }

  particles.forEach((particle, index) => {
    if (index >= densityShown) return;
    particle.x += particle.vx * 0.0024 * tempSpeed;
    particle.y += particle.vy * 0.0024 * tempSpeed;

    if (particle.x < 0 || particle.x > 1) {
      particle.vx *= -1;
      particle.x = clamp(particle.x, 0, 1);
    }
    if (particle.y < 0 || particle.y > 1) {
      particle.vy *= -1;
      particle.y = clamp(particle.y, 0, 1);
    }

    const px = left + particle.x * boxW;
    const py = top + particle.y * boxH;
    const radius = particle.radius * dpr;
    ctx.beginPath();
    ctx.fillStyle = `hsl(${particle.hue}, 82%, ${state.temperature > 500 ? 66 : 58}%)`;
    ctx.shadowColor = "rgba(108, 247, 229, 0.45)";
    ctx.shadowBlur = 8 * dpr;
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + particle.vx * tempSpeed * 16 * dpr, py + particle.vy * tempSpeed * 16 * dpr);
    ctx.stroke();
  });

  const pistonX = left + boxW;
  ctx.fillStyle = "rgba(255, 255, 255, 0.84)";
  ctx.fillRect(pistonX, top - 10 * dpr, 9 * dpr, boxH + 20 * dpr);
  ctx.fillStyle = "rgba(255, 255, 255, 0.66)";
  ctx.font = `${13 * dpr}px system-ui, sans-serif`;
  ctx.fillText("smaller V -> higher P", left + 16 * dpr, top + boxH - 18 * dpr);

  requestAnimationFrame(drawGas);
}

function inputTemplate(definition) {
  return `
    <label class="field">
      <span>${definition.label}</span>
      <input id="${definition.id}" type="number" min="${definition.min}" step="${definition.step}" value="${definition.value}" />
    </label>
  `;
}

const problemInputs = {
  keTemp: [
    { id: "calcTemp", label: "Temperature, T (K)", min: 1, step: 1, value: 300 },
  ],
  tempKe: [
    { id: "calcKe", label: "Average KE per molecule (J)", min: 0, step: "1e-24", value: "6.21e-21" },
  ],
  speedTemp: [
    { id: "calcTemp", label: "Temperature, T (K)", min: 1, step: 1, value: 300 },
    { id: "calcMass", label: "Molar mass, M (g/mol)", min: 0.1, step: 0.001, value: 28.014 },
  ],
  tempSpeed: [
    { id: "calcSpeed", label: "RMS speed, v_rms (m/s)", min: 0.1, step: 0.1, value: 517 },
    { id: "calcMass", label: "Molar mass, M (g/mol)", min: 0.1, step: 0.001, value: 28.014 },
  ],
  speedFactor: [
    { id: "calcFactor", label: "Speed multiplier", min: 0.01, step: 0.01, value: 2 },
  ],
  tempFactor: [
    { id: "calcInitialTemp", label: "Initial temperature, T1 (K)", min: 1, step: 1, value: 300 },
    { id: "calcFinalTemp", label: "Final temperature, T2 (K)", min: 1, step: 1, value: 600 },
  ],
  pressure: [
    { id: "calcMoles", label: "Amount, n (mol)", min: 0.01, step: 0.01, value: 1 },
    { id: "calcTemp", label: "Temperature, T (K)", min: 1, step: 1, value: 300 },
    { id: "calcVolume", label: "Volume, V (L)", min: 0.1, step: 0.1, value: 10 },
  ],
};

function renderProblemInputs() {
  const type = $("problemType").value;
  $("dynamicInputs").innerHTML = problemInputs[type].map(inputTemplate).join("");
  $("dynamicInputs").querySelectorAll("input").forEach((input) => {
    input.addEventListener("input", solveProblem);
  });
  solveProblem();
}

function readCalc(id) {
  const input = $(id);
  return input ? Number(input.value) : NaN;
}

function setSolution(answer, steps) {
  $("solverAnswer").textContent = answer;
  $("solutionSteps").innerHTML = steps.map((step) => `<li>${step}</li>`).join("");
}

function solveProblem() {
  const type = $("problemType").value;
  if (type === "keTemp") {
    const temperature = readCalc("calcTemp");
    const ke = kePerMolecule(temperature);
    setSolution(`${ke.toExponential(3)} J per molecule`, [
      "Start with the average kinetic energy equation.<code>KE_avg = (3/2) kB T</code>",
      `Substitute Boltzmann's constant and temperature.<code>KE_avg = (3/2)(${KB} J/K)(${fmt(temperature, 3)} K)</code>`,
      `Multiply to get the average kinetic energy.<code>KE_avg = ${ke.toExponential(6)} J</code>`,
    ]);
  }

  if (type === "tempKe") {
    const ke = readCalc("calcKe");
    const temperature = ke / (1.5 * KB);
    setSolution(`${fmt(temperature, 2)} K`, [
      "Start with the average kinetic energy equation.<code>KE_avg = (3/2) kB T</code>",
      "Solve for temperature by dividing both sides by (3/2)kB.<code>T = KE_avg / ((3/2)kB)</code>",
      `Substitute the known kinetic energy.<code>T = ${ke.toExponential(4)} J / ((3/2)(${KB} J/K))</code>`,
      `Calculate the temperature.<code>T = ${fmt(temperature, 4)} K</code>`,
    ]);
  }

  if (type === "speedTemp") {
    const temperature = readCalc("calcTemp");
    const massG = readCalc("calcMass");
    const massKg = massG / 1000;
    const speed = rmsSpeed(temperature, massG);
    setSolution(`${fmt(speed, 2)} m/s`, [
      "Use the root-mean-square speed equation.<code>v_rms = sqrt(3RT / M)</code>",
      `Convert molar mass to kg/mol.<code>M = ${fmt(massG, 4)} g/mol = ${fmt(massKg, 6)} kg/mol</code>`,
      `Substitute the values.<code>v_rms = sqrt((3)(${R} J/(mol K))(${fmt(temperature, 3)} K) / ${fmt(massKg, 6)} kg/mol)</code>`,
      `Take the square root.<code>v_rms = ${fmt(speed, 4)} m/s</code>`,
    ]);
  }

  if (type === "tempSpeed") {
    const speed = readCalc("calcSpeed");
    const massG = readCalc("calcMass");
    const massKg = massG / 1000;
    const temperature = (speed ** 2 * massKg) / (3 * R);
    setSolution(`${fmt(temperature, 2)} K`, [
      "Use the RMS speed equation.<code>v_rms = sqrt(3RT / M)</code>",
      "Square both sides and solve for temperature.<code>T = v_rms^2 M / (3R)</code>",
      `Convert molar mass to kg/mol.<code>M = ${fmt(massG, 4)} g/mol = ${fmt(massKg, 6)} kg/mol</code>`,
      `Substitute and calculate.<code>T = (${fmt(speed, 3)} m/s)^2(${fmt(massKg, 6)} kg/mol) / (3(${R} J/(mol K))) = ${fmt(temperature, 4)} K</code>`,
    ]);
  }

  if (type === "speedFactor") {
    const factor = readCalc("calcFactor");
    const ratio = factor ** 2;
    setSolution(`Average KE changes by ${fmt(ratio, 3)}x`, [
      "Start from the mechanical kinetic energy relationship.<code>KE = (1/2)mv^2</code>",
      `Replace v with ${fmt(factor, 3)}v.<code>KE_new = (1/2)m(${fmt(factor, 3)}v)^2</code>`,
      `Square the speed factor.<code>KE_new / KE_old = ${fmt(factor, 3)}^2 = ${fmt(ratio, 4)}</code>`,
    ]);
  }

  if (type === "tempFactor") {
    const t1 = readCalc("calcInitialTemp");
    const t2 = readCalc("calcFinalTemp");
    const ratio = t2 / t1;
    setSolution(`Average KE changes by ${fmt(ratio, 3)}x`, [
      "Average molecular kinetic energy is proportional to Kelvin temperature.<code>KE_avg = (3/2)kB T</code>",
      "Set up a ratio so constants cancel.<code>KE_2 / KE_1 = T_2 / T_1</code>",
      `Substitute the temperatures.<code>KE_2 / KE_1 = ${fmt(t2, 3)} K / ${fmt(t1, 3)} K = ${fmt(ratio, 4)}</code>`,
    ]);
  }

  if (type === "pressure") {
    const n = readCalc("calcMoles");
    const temperature = readCalc("calcTemp");
    const volume = readCalc("calcVolume");
    const pressure = pressureAtm(n, temperature, volume);
    setSolution(`${fmt(pressure, 3)} atm`, [
      "Start with the ideal gas law.<code>PV = nRT</code>",
      "Solve for pressure.<code>P = nRT / V</code>",
      `Substitute R = 0.082057 L atm/(mol K).<code>P = (${fmt(n, 3)} mol)(0.082057 L atm/(mol K))(${fmt(temperature, 3)} K) / ${fmt(volume, 3)} L</code>`,
      `Calculate pressure.<code>P = ${fmt(pressure, 5)} atm</code>`,
    ]);
  }
}

function renderScenarios() {
  $("scenarioVolume").textContent =
    "Average kinetic energy does not change. Reducing volume raises pressure because molecules hit the walls more often, but constant temperature keeps KE_avg the same.";
  $("scenarioTemperature").textContent =
    "Average kinetic energy increases. At constant volume, raising temperature makes molecules move faster, so pressure and KE_avg both rise.";
  $("scenarioVelocity").textContent =
    "Average kinetic energy increases by a factor of 4. Kinetic energy is proportional to v^2, so doubling speed gives 2^2 = 4.";
}

function renderComparison() {
  const t1 = clamp($("initialTemp").value, 1, 5000);
  const t2 = clamp($("finalTemp").value, 1, 5000);
  const speedFactor = clamp($("speedFactorInput").value, 0.01, 100);
  $("tempRatio").textContent = `${fmt(t2 / t1, 3)}x`;
  $("speedRatio").textContent = `${fmt(speedFactor ** 2, 3)}x`;
}

function attachEvents() {
  syncPair(controls.temperature, controls.temperatureRange, 1, 1200);
  syncPair(controls.temperatureRange, controls.temperature, 1, 1200);
  syncPair(controls.volume, controls.volumeRange, 0.1, 100);
  syncPair(controls.volumeRange, controls.volume, 0.1, 100);
  syncPair(controls.moles, controls.molesRange, 0.01, 10);
  syncPair(controls.molesRange, controls.moles, 0.01, 10);

  controls.molarMass.addEventListener("input", () => {
    controls.gasPreset.value = "custom";
    updateState();
  });

  controls.gasPreset.addEventListener("change", () => {
    if (controls.gasPreset.value !== "custom") {
      controls.molarMass.value = controls.gasPreset.value;
      updateState();
    }
  });

  $("problemType").addEventListener("change", renderProblemInputs);

  ["initialTemp", "finalTemp", "speedFactorInput"].forEach((id) => {
    $(id).addEventListener("input", renderComparison);
  });
}

attachEvents();
makeParticles();
renderProblemInputs();
updateState();
requestAnimationFrame(drawGas);
