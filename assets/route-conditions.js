// OSRM uses [longitude, latitude]. Open-Meteo takes latitude first.
function distance([lat1, lon1], [lat2, lon2]) {
  const radians = Math.PI / 180;
  const north = (lat2 - lat1) * radians;
  const east = (lon2 - lon1) * radians * Math.cos((lat1 + lat2) * radians / 2);
  return 6371000 * Math.hypot(north, east);
}

export function sampleRoute(road, count) {
  const points = road.coords.map(([lon, lat]) => [lat, lon]);
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
  }
  const total = lengths.at(-1);
  if (!total) return [];
  let segment = 1;
  return Array.from({ length: count }, (_, i) => {
    const metres = total * i / (count - 1);
    while (lengths[segment] < metres && segment < points.length - 1) segment++;
    const span = lengths[segment] - lengths[segment - 1];
    const fraction = span ? (metres - lengths[segment - 1]) / span : 0;
    const point = points[segment - 1].map((start, axis) =>
      start + fraction * (points[segment][axis] - start));
    return { point, metres };
  });
}

async function request(path, points, parameters, signal) {
  const params = new URLSearchParams({
    latitude: points.map(p => p[0].toFixed(4)).join(","),
    longitude: points.map(p => p[1].toFixed(4)).join(","),
    ...parameters,
  });
  const response = await fetch("https://api.open-meteo.com/v1/" + path + "?" + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok) throw new Error("Conditions unavailable");
  return response.json();
}

export function weatherLabel(code) {
  if (code >= 95) return "Thunderstorm";
  if ([65, 67, 82].includes(code)) return "Heavy rain";
  if ([63, 81].includes(code)) return "Moderate rain";
  if (code >= 51 && code <= 61 || [66, 80].includes(code)) return "Light rain";
  if (code >= 70) return "Snow";
  if (code >= 45) return "Fog";
  return ["Clear", "Mostly clear", "Partly cloudy", "Overcast"][code] || "Cloudy";
}

export async function routeWeather(pair, road, signal) {
  const stops = [{ name: "Pickup", point: pair[0].point }];
  if (road) {
    const samples = sampleRoute(road, road.distance >= 8000 ? 5 : 3);
    for (const sample of samples.slice(1, -1)) {
      stops.push({ name: (sample.metres / 1000).toFixed(1) + " km from pickup", point: sample.point });
    }
  }
  if (String(pair[0].point) !== String(pair[1].point)) {
    stops.push({ name: "Destination", point: pair[1].point });
  }
  const data = await request("forecast", stops.map(s => s.point), {
    current: "temperature_2m,weather_code,precipitation", timezone: "Asia/Kolkata",
  }, signal);
  const results = Array.isArray(data) ? data : [data];
  return stops.map(({ name }, i) => {
    const current = results[i]?.current;
    if (!Number.isFinite(current?.temperature_2m) || !Number.isInteger(current.weather_code) ||
        !Number.isFinite(current.precipitation) || current.precipitation < 0 ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(current.time)) return { name };
    const code = current.weather_code;
    const severe = code >= 95 || [65, 67, 82].includes(code);
    return {
      name, code, severe, wet: severe || code >= 51 && code <= 67 || code >= 80 && code <= 82 ||
        current.precipitation > 0,
      temperature: Math.round(current.temperature_2m), mm: current.precipitation,
      time: current.time, interval: current.interval / 60,
    };
  });
}

export function terrainSummary(samples, heights) {
  if (!Array.isArray(heights) || heights.length !== samples.length || !heights.every(Number.isFinite)) {
    return null;
  }
  // Measure over two intervals to reduce noise from individual elevation cells.
  let steepest = 0;
  let start = 0;
  let end = 0;
  for (let i = 2; i < samples.length; i++) {
    const length = samples[i].metres - samples[i - 2].metres;
    if (length < 350) continue;
    const grade = 100 * (heights[i] - heights[i - 2]) / length;
    if (Math.abs(grade) > Math.abs(steepest)) {
      steepest = grade;
      start = samples[i - 2].metres;
      end = samples[i].metres;
    }
  }
  return { grade: steepest, start, end, steep: Math.abs(steepest) >= 5 };
}

export async function routeTerrain(road, signal) {
  if (!road || road.distance < 400 || road.distance > 50000) return null;
  const samples = sampleRoute(road, Math.min(51, Math.floor(road.distance / 200) + 1));
  if (samples.length < 3 || samples.at(-1).metres < 350) return null;
  const data = await request("elevation", samples.map(s => s.point), {}, signal);
  return terrainSummary(samples, data.elevation);
}
