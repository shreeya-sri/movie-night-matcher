const storageKey = "reelmatch.streamingCountry";
let automaticCountry;

export function readSavedCountry() {
  try {
    const value = localStorage.getItem(storageKey);
    return /^[A-Z]{2}$/.test(value || "") ? value : "";
  } catch {
    return "";
  }
}

export function saveCountry(country) {
  try {
    if (country) localStorage.setItem(storageKey, country);
    else localStorage.removeItem(storageKey);
  } catch {
    // The selection still works for the current page when storage is unavailable.
  }
}

function browserCountry() {
  try {
    return new Intl.Locale(navigator.language).region || "US";
  } catch {
    return "US";
  }
}

export function detectCountry() {
  if (!automaticCountry) {
    automaticCountry = (async () => {
      try {
        const response = await fetch("https://ipwho.is/?fields=success,country_code", {
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) throw new Error("Country lookup failed");
        const data = await response.json();
        if (data.success && /^[A-Z]{2}$/.test(data.country_code)) return data.country_code;
      } catch {
        // Fall back to the browser language if the lookup is unavailable.
      }
      return browserCountry();
    })();
  }
  return automaticCountry;
}
