import { r as React, j as ui } from "./react-BCaoD2OB.js";
import { routeTerrain, routeWeather, weatherLabel } from "./route-conditions.js";

const { jsx, jsxs } = ui;
const numbers = [
  ["Emergency · police, fire or medical help", "112"],
  ["Ambulance", "108"],
  ["Women’s crisis response", "1091"],
  ["District disaster control", "1077"],
];

export function EmergencyButton({ open, onMap = false }) {
  return jsxs("button", {
    className: onMap ? "emergency map-emergency float" : "emergency",
    onClick: open,
    children: [
      jsx("svg", { width: 17, height: 17, viewBox: "0 0 24 24", fill: "none",
        stroke: "currentColor", strokeWidth: 2, "aria-hidden": true,
        children: jsx("path", { d: "M5 3h4l2 5-3 2a15 15 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A18 18 0 0 1 3 5a2 2 0 0 1 2-2Z" }) }),
      "Emergency",
    ],
  });
}

export function EmergencyPanel({ pair }) {
  const [position, setPosition] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState("");
  const active = React.useRef(true);
  React.useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const trip = pair.map(p => p.name).join(" → ");
  const message = position && [
    "My current location (" + position.time + " IST, accuracy ±" + position.accuracy + " m)",
    "https://maps.google.com/?q=" + position.coords,
    "Planned trip: " + trip,
  ].join("\n");

  function locate() {
    setPosition(null);
    if (!navigator.geolocation) {
      setStatus("Location is unavailable. You can still call and describe a nearby landmark.");
      return;
    }
    setBusy(true);
    setStatus("Finding your current location…");
    navigator.geolocation.getCurrentPosition(({ coords, timestamp }) => {
      if (!active.current) return;
      setPosition({
        coords: coords.latitude.toFixed(5) + "," + coords.longitude.toFixed(5),
        accuracy: Math.ceil(coords.accuracy),
        time: new Date(timestamp).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" }),
      });
      setBusy(false);
      setStatus("Choose who receives this message.");
    }, () => {
      if (!active.current) return;
      setBusy(false);
      setStatus("Location unavailable. You can still call and describe a nearby landmark.");
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  }

  async function share() {
    try {
      if (navigator.share) await navigator.share({ text: message });
      else {
        await navigator.clipboard.writeText(message);
        setStatus("Copied. Paste the message into a chat with someone you trust.");
      }
    } catch (error) {
      if (error.name !== "AbortError") setStatus("Select and copy the message below to share it.");
    }
  }

  return jsxs("div", { className: "emergency-panel", children: [
    jsx("p", { children: "In immediate danger or unsure who to call? Choose 112. Your phone opens the call screen." }),
    ...numbers.map(([name, number]) => jsxs("a", {
      className: "call-link", href: "tel:" + number,
      children: [jsx("span", { children: name }), jsx("strong", { children: "Call " + number })],
    }, number)),
    jsx("h3", { children: "What to say" }),
    jsx("p", { children: "“I’m near ___. I’m travelling toward ___. I need ___.” Give a nearby landmark or your current coordinates." }),
    jsx("button", { className: "secondary", onClick: locate, disabled: busy,
      children: position ? "Refresh current location" : "Share my location" }),
    jsx("p", { className: "muted", children: "Location is optional. Preview your position and planned trip before sharing with a trusted contact." }),
    status && jsx("p", { role: "status", children: status }),
    message && jsxs("div", { children: [
      jsx("textarea", { readOnly: true, rows: 5, value: message, "aria-label": "Location message" }),
      jsx("button", { className: "primary", onClick: share, children: navigator.share ? "Choose recipient" : "Copy message" }),
    ] }),
    jsx("a", { href: "https://depwd.maharashtra.gov.in/en/contact-us/", target: "_blank", rel: "noreferrer",
      children: "Maharashtra emergency contacts" }),
  ] });
}

export function useConditions(pair, road, routes, refresh) {
  const [weather, setWeather] = React.useState();
  const [terrain, setTerrain] = React.useState([]);
  const [terrainRefresh, setTerrainRefresh] = React.useState(0);
  React.useEffect(() => {
    const controller = new AbortController();
    setWeather(undefined);
    routeWeather(pair, road, controller.signal).then(data => {
      if (!controller.signal.aborted) setWeather(data);
    }).catch(() => { if (!controller.signal.aborted) setWeather(null); });
    return () => controller.abort();
  }, [pair, road, refresh]);
  React.useEffect(() => {
    const controller = new AbortController();
    setTerrain([]);
    routes.forEach((route, index) => {
      routeTerrain(route, controller.signal).catch(() => null).then(result => {
        if (!controller.signal.aborted) setTerrain(previous => {
          const next = previous.slice();
          next[index] = result;
          return next;
        });
      });
    });
    return () => controller.abort();
  }, [routes, terrainRefresh]);
  const pickup = weather?.[0]?.time ? weather[0] : weather === undefined ? undefined : null;
  const rain = weather?.find(s => s.severe) || weather?.find(s => s.wet);
  return { pickup, weather, terrain, rain, retryTerrain: () => setTerrainRefresh(n => n + 1) };
}

export function TerrainLabel({ result }) {
  if (result === undefined) return jsx("small", { children: "Checking terrain…" });
  if (!result) return jsx("small", { children: "Terrain estimate unavailable" });
  const direction = result.grade < 0 ? "descent" : "climb";
  const slope = Math.abs(result.grade).toFixed(1);
  return jsx("small", { className: result.steep ? "steep" : "",
    children: result.steep ? "Steep " + direction + " · ~" + slope + "%" : "Peak estimated slope · " + slope + "%" });
}

export function RouteNotice({ rain, terrain, open }) {
  if (!rain && !terrain?.steep) return null;
  return jsxs("button", { className: "route-notice", onClick: open, children: [
    rain && jsx("span", { children: (rain.severe ? weatherLabel(rain.code) : "Rain") +
      " · " + rain.name + ". App fares may rise. Check the quote before booking." }),
    terrain?.steep && jsx("span", { children: "Possible steep " + (terrain.grade < 0 ? "descent" : "climb") +
      " · ~" + Math.abs(terrain.grade).toFixed(1) + "%. Review route conditions." }),
  ] });
}

export function ConditionsPanel({ conditions, terrain, road, refresh, alternatives }) {
  const { weather, rain } = conditions;
  return jsxs("div", { className: "conditions", children: [
    jsx("h3", { children: "Current weather" }),
    weather === undefined ? jsx("p", { children: "Checking weather…" }) :
    !weather?.some(s => s.time) ? jsx("p", { children: "Weather unavailable. Check official alerts before travelling." }) :
    jsxs("div", { children: [
      ...weather.map(s => jsxs("div", { className: "condition-row", children: [
        jsx("b", { children: s.name }),
        jsx("span", { children: s.time ? weatherLabel(s.code) + " · " + s.temperature + "°C" : "Unavailable" }),
        s.time && jsx("small", { children: s.time.replace("T", " ") + " IST · " + s.mm + " mm" +
          (s.interval > 0 ? " in " + s.interval + " min" : " precipitation") }),
      ] }, s.name)),
      rain && jsx("p", { className: "rain-message", children: "Rain can increase demand and app prices. The meter estimate stays the same." }),
    ] }),
    jsx("p", { className: "muted", children: "Open-Meteo model data for the sampled points. Conditions can change during the trip." }),
    jsx("a", { href: "https://sachet.ndma.gov.in/", target: "_blank", rel: "noreferrer", children: "Check official NDMA weather and disaster alerts" }),
    jsx("button", { className: "secondary", onClick: refresh, children: "Refresh weather" }),
    jsx("h3", { children: "Route terrain" }),
    road ? jsx(TerrainLabel, { result: terrain }) : jsx("p", { children: "Select a road route to check its terrain." }),
    road && terrain?.steep && jsx("p", { children: "Around " + (terrain.start / 1000).toFixed(1) + "–" +
      (terrain.end / 1000).toFixed(1) + " km from pickup." }),
    road && terrain === null && road.distance >= 400 && road.distance <= 50000 &&
      jsx("button", { className: "secondary", onClick: conditions.retryTerrain, children: "Retry terrain check" }),
    jsx("p", { className: "muted", children: "Estimated from 90 m terrain data. A sustained slope of 5% or more is flagged. Short ramps, bridges and underpasses may differ. This check cannot detect potholes, flooding or closures." }),
    road && jsx("button", { className: "secondary", onClick: alternatives, children: "Compare routes" }),
  ] });
}
