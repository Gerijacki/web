/* Pi-hole: A black hole for Internet advertisements
 *  (c) 2026 Pi-hole, LLC (https://pi-hole.net)
 *  Network-wide ad blocking via your own hardware.
 *
 *  This file is copyright under the latest version of the EUPL.
 *  Please see LICENSE file for your rights under this license. */

/* global utils:false, THEME_COLORS:false, apiFailure:false, Chart:false */

"use strict";

// The API cannot filter by MAC address. The devices of /network/devices say which IP
// addresses belong to a MAC address, and the activity of those addresses is added up here.
const PRESETS_KEY = "ph-device-presets";
const MAX_PRESETS = 50;
const CHART_TYPES = new Set(["line", "bar", "doughnut"]);
// A MAC address, or "ip-" and the address of a device without one (as in /network/devices)
const DEVICE_KEY = /^(?:[\da-f]{2}(?::[\da-f]{2}){5}|ip-[\d.:a-z%-]{2,64})$/iu;

const devices = new Map();
let slots = [];
let chart;

function deviceLabel(device) {
  return device.name === device.ips[0] ? device.name : device.name + " (" + device.ips[0] + ")";
}

function buildDevices(data) {
  devices.clear();
  for (const entry of data.devices) {
    const entryIps = (entry.ips ?? []).map(item => item.ip);
    if (entryIps.length === 0 || typeof entry.hwaddr !== "string") {
      continue;
    }

    let device = devices.get(entry.hwaddr);
    if (device === undefined) {
      const named = entry.ips.find(item => item.name);
      device = {
        key: entry.hwaddr,
        mac: entry.hwaddr.startsWith("ip-") ? "" : entry.hwaddr,
        vendor: entry.macVendor ?? "",
        name: named === undefined ? entryIps[0] : named.name,
        ips: [],
      };
      devices.set(entry.hwaddr, device);
    }

    // The same MAC address may be listed more than once
    for (const ip of entryIps) {
      if (!device.ips.includes(ip)) {
        device.ips.push(ip);
      }
    }
  }
}

function fillDeviceSelect() {
  const select = $("#device-select");
  const sorted = devices
    .values()
    .toArray()
    .toSorted((a, b) => a.name.localeCompare(b.name));
  for (const device of sorted) {
    const parts = [deviceLabel(device), device.mac === "" ? "no MAC address" : device.mac];
    if (device.vendor !== "") {
      parts.push(device.vendor);
    }

    // .text(): names and vendors come from the network
    select.append($("<option></option>").val(device.key).text(parts.join(" · ")));
  }

  select.select2({
    width: "100%",
    placeholder: "Select one or more devices",
    theme: "bootstrap-5",
  });
}

function selectedKeys() {
  return ($("#device-select").val() ?? []).filter(key => devices.has(key));
}

// Activity of the addresses of a device in every time slot
function seriesOf(device) {
  return slots.map(slot => device.ips.reduce((sum, ip) => sum + (slot.data[ip] ?? 0), 0));
}

function colorOf(index) {
  return THEME_COLORS[index % THEME_COLORS.length];
}

function render() {
  const keys = selectedKeys();
  const type = $("#chart-type").val();
  const hint = $("#devices-hint");
  const box = $("#devices-chart-box");

  if (chart !== undefined) {
    chart.destroy();
    chart = undefined;
  }

  if (keys.length === 0) {
    box.prop("hidden", true);
    hint.text("Select one or more devices to see their activity.").prop("hidden", false);
    return;
  }

  hint.prop("hidden", true);
  box.prop("hidden", false);

  const gridColor = utils.getCSSval("graphs-grid", "background-color");
  const ticksColor = utils.getCSSval("graphs-ticks", "color");
  const selected = keys.map(key => devices.get(key));
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: true, labels: { color: ticksColor } } },
  };
  let config;

  if (type === "doughnut") {
    config = {
      type,
      data: {
        labels: selected.map(device => deviceLabel(device)),
        datasets: [
          {
            data: selected.map(device => seriesOf(device).reduce((a, b) => a + b, 0)),
            backgroundColor: selected.map((device, index) => colorOf(index)),
          },
        ],
      },
      options,
    };
  } else {
    const stacked = type === "bar";
    config = {
      type,
      data: {
        labels: slots.map(slot => new Date(1000 * Math.trunc(Number(slot.timestamp)))),
        datasets: selected.map((device, index) => ({
          label: deviceLabel(device),
          data: seriesOf(device),
          backgroundColor: colorOf(index),
          borderColor: colorOf(index),
          pointRadius: 0,
          pointHitRadius: 5,
          borderWidth: 2,
          cubicInterpolationMode: "monotone",
        })),
      },
      options: {
        ...options,
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            type: "time",
            stacked,
            time: { unit: "hour", displayFormats: { hour: "HH:mm" }, tooltipFormat: "HH:mm" },
            grid: { color: gridColor },
            ticks: { color: ticksColor },
          },
          y: {
            beginAtZero: true,
            stacked,
            grid: { color: gridColor },
            ticks: { color: ticksColor, precision: 0 },
          },
        },
      },
    };
  }

  chart = new Chart(document.querySelector("#deviceChart").getContext("2d"), config);
}

// Saved views, in the browser. A view is a list of devices and a type of chart.
function readPresets() {
  try {
    const presets = JSON.parse(localStorage.getItem(PRESETS_KEY));
    return Array.isArray(presets)
      ? presets.filter(item => isValidPreset(item)).slice(0, MAX_PRESETS)
      : [];
  } catch {
    return [];
  }
}

function isValidPreset(preset) {
  return (
    preset !== null &&
    typeof preset === "object" &&
    typeof preset.name === "string" &&
    preset.name.length > 0 &&
    preset.name.length <= 60 &&
    CHART_TYPES.has(preset.chartType) &&
    Array.isArray(preset.devices) &&
    preset.devices.length <= 100 &&
    preset.devices.every(key => typeof key === "string" && DEVICE_KEY.test(key))
  );
}

function writePresets(presets) {
  localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  fillPresetSelect();
}

function fillPresetSelect() {
  const select = $("#preset-select");
  select.find("option:not(:first)").remove();
  for (const preset of readPresets()) {
    select.append($("<option></option>").val(preset.name).text(preset.name));
  }

  $("#preset-delete").prop("disabled", true);
}

function savePreset() {
  const name = String($("#preset-name").val()).trim();
  if (name === "" || name.length > 60) {
    utils.showAlert(
      "warning",
      "fa-exclamation-triangle",
      "Name of the view",
      "Enter a name of up to 60 characters."
    );
    return;
  }

  const presets = readPresets().filter(preset => preset.name !== name);
  presets.push({ name, chartType: $("#chart-type").val(), devices: selectedKeys() });
  writePresets(presets.slice(-MAX_PRESETS));
  $("#preset-select").val(name);
  $("#preset-delete").prop("disabled", false);
}

function loadPreset(name) {
  const preset = readPresets().find(item => item.name === name);
  $("#preset-delete").prop("disabled", preset === undefined);
  if (preset === undefined) {
    return;
  }

  // Devices that are not on the network any more are left out
  $("#device-select")
    .val(preset.devices.filter(key => devices.has(key)))
    .trigger("change");
  $("#chart-type").val(preset.chartType);
  $("#preset-name").val(preset.name);
  render();
}

function exportPresets() {
  const blob = new Blob([JSON.stringify(readPresets(), null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "pihole-device-views.json";
  link.click();
  URL.revokeObjectURL(link.href);
}

function importPresets(file) {
  file
    .text()
    .then(text => {
      const imported = JSON.parse(text);
      if (!Array.isArray(imported) || imported.some(item => !isValidPreset(item))) {
        throw new Error("invalid");
      }

      const names = new Set(imported.map(preset => preset.name));
      const kept = readPresets().filter(preset => !names.has(preset.name));
      writePresets([...kept, ...imported].slice(-MAX_PRESETS));
    })
    .catch(() => {
      utils.showAlert(
        "danger",
        "fa-times",
        "Import failed",
        "This is not a file with saved views."
      );
    });
}

$(() => {
  $.when(
    $.getJSON(document.body.dataset.apiurl + "/network/devices", {
      max_devices: 999,
      max_addresses: 25,
    }),
    $.getJSON(document.body.dataset.apiurl + "/history/clients", { N: 0 })
  )
    .done((devicesResponse, historyResponse) => {
      buildDevices(devicesResponse[0]);
      slots = historyResponse[0].history ?? [];

      if (devices.size === 0 || slots.length === 0) {
        // No devices yet, or the privacy level hides them
        $("#devices-hint").text("There is no device activity to show.");
        return;
      }

      fillDeviceSelect();
      fillPresetSelect();
      $("#devices-hint").text("Select one or more devices to see their activity.");
    })
    .fail(data => {
      apiFailure(data);
    });

  $("#device-select").on("change", render);
  $("#chart-type").on("change", render);
  $("#preset-select").on("change", event => {
    loadPreset(event.target.value);
  });
  $("#preset-save").on("click", savePreset);
  $("#preset-delete").on("click", () => {
    const name = $("#preset-select").val();
    writePresets(readPresets().filter(preset => preset.name !== name));
  });
  $("#preset-export").on("click", exportPresets);
  $("#preset-import").on("click", () => $("#preset-file").trigger("click"));
  $("#preset-file").on("change", event => {
    const [file] = event.target.files;
    if (file !== undefined && file.size < 100_000) {
      importPresets(file);
    }

    event.target.value = "";
  });
});
