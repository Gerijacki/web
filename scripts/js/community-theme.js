/* Pi-hole: A black hole for Internet advertisements
 *  (c) 2026 Pi-hole, LLC (https://pi-hole.net)
 *  Network-wide ad blocking via your own hardware.
 *
 *  This file is copyright under the latest version of the EUPL.
 *  Please see LICENSE file for your rights under this license. */

"use strict";

// Community themes are installed with "pihole theme install" in /etc/pihole/themes and
// shown at style/community/. The theme is chosen per browser and loaded on top of the
// theme of the web interface, so that it can change any of its CSS variables.
const COMMUNITY_THEME_KEY = "ph-community-theme";
// Relative to this script, not to the page: pages such as settings/api are one level deeper
const COMMUNITY_THEME_PATH = new URL("../../style/community/", document.currentScript.src).href;
const COMMUNITY_THEME_ID = /^[\da-z][\d_a-z-]{0,63}$/u;
const COMMUNITY_THEME_CSS = /^[\w-]+\.css$/u;
const COMMUNITY_THEME_BASES = new Set(["dark", "light"]);

function getCommunityTheme() {
  try {
    const theme = JSON.parse(localStorage.getItem(COMMUNITY_THEME_KEY));
    if (
      theme !== null &&
      typeof theme.id === "string" &&
      COMMUNITY_THEME_ID.test(theme.id) &&
      typeof theme.css === "string" &&
      COMMUNITY_THEME_CSS.test(theme.css)
    ) {
      // "dark" or "light", as the theme says, and nothing else
      return {
        id: theme.id,
        css: theme.css,
        base: COMMUNITY_THEME_BASES.has(theme.base) ? theme.base : null,
      };
    }
  } catch {
    // Nothing (valid) is stored
  }

  return null;
}

// Load the chosen theme right away, to avoid a flash of the theme underneath
{
  const theme = getCommunityTheme();
  if (theme !== null) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.id = "community-theme-css";
    link.href = COMMUNITY_THEME_PATH + theme.id + "/" + theme.css;
    document.head.append(link);
  }
}

// A theme says whether it is a dark or a light one, which decides the colours of
// Bootstrap itself (the web server sets this for the themes it knows)
function applyCommunityThemeBase() {
  const theme = getCommunityTheme();
  if (theme !== null && theme.base !== null) {
    document.body.dataset.bsTheme = theme.base;
  }
}

// The list of the installed themes, with a select to choose one
function setupCommunityThemePicker() {
  const select = document.querySelector("#community-theme");
  if (select === null) {
    return;
  }

  const current = getCommunityTheme();
  fetch(COMMUNITY_THEME_PATH + "index.json", { cache: "no-store" })
    .then(response => (response.ok ? response.json() : { themes: [] }))
    .catch(() => ({ themes: [] }))
    .then(data => {
      const themes = Array.isArray(data.themes) ? data.themes : [];
      for (const theme of themes) {
        if (
          typeof theme.id !== "string" ||
          !COMMUNITY_THEME_ID.test(theme.id) ||
          typeof theme.css !== "string" ||
          !COMMUNITY_THEME_CSS.test(theme.css)
        ) {
          continue;
        }

        const option = document.createElement("option");
        option.value = JSON.stringify({ id: theme.id, css: theme.css, base: theme.base });
        // textContent: the name comes from a package of the community
        option.textContent = String(theme.name) + " " + String(theme.version);
        option.selected = current !== null && current.id === theme.id;
        select.append(option);
      }
    });

  select.addEventListener("change", () => {
    if (select.value === "") {
      localStorage.removeItem(COMMUNITY_THEME_KEY);
    } else {
      localStorage.setItem(COMMUNITY_THEME_KEY, select.value);
    }

    // The charts read their colours when the page loads
    location.reload();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  applyCommunityThemeBase();
  setupCommunityThemePicker();
});
