// TomTom Traffic Index 2025, city driving patterns for 10 km.
// Rounded weekday and weekend means by departure hour (IST).
const profiles = {
  urban: {
    name: "Pune",
    weekdays: [21,20,19,19,19,21,23,26,30,35,37,38,38,36,35,36,38,40,41,38,33,29,26,23],
    weekend: [22,20,20,19,19,22,23,25,28,31,33,35,36,36,35,35,37,38,38,37,34,30,27,24],
  },
  mumbai: {
    name: "Mumbai",
    weekdays: [20,20,20,19,19,21,22,24,26,30,32,32,32,30,31,32,33,35,35,33,30,26,24,22],
    weekend: [22,21,20,18,19,20,21,23,23,24,26,28,29,29,29,30,31,31,33,32,30,28,26,24],
  },
};

export function routeTraffic(road, zone, date, time) {
  const profile = profiles[zone];
  if (!road || !profile) return null;
  const day = new Date(date + "T00:00:00Z").getUTCDay();
  const hourly = day === 0 || day === 6 ? profile.weekend : profile.weekdays;
  const hour = Number(time.slice(0, 2));
  // Scale the selected route's own duration by the city's slowdown at departure.
  const factor = hourly[hour] / Math.min(...hourly);
  const base = Math.max(1, Math.round(road.duration / 60));
  const minutes = Math.max(1, Math.round(road.duration * factor / 60));
  const level = factor >= 1.5 ? "Heavy" : factor >= 1.2 ? "Moderate" : "Light";
  return {
    base, minutes, level, delay: minutes - base,
    city: profile.name,
    source: "https://www.tomtom.com/traffic-index/city/" + profile.name.toLowerCase() + "/",
  };
}
