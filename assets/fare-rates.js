const autoRates = {
  urban: { minimum: 30, rate: 20, percent: 25, bag: 3 },
  rural: { minimum: 30, rate: 20, percent: 40, bag: 0 },
  mumbai: { minimum: 27, rate: 18.22, percent: 25, bag: 0 },
};

const mumbaiTaxi = { minimum: 33, rate: 21.90, percent: 25, bag: 0 };
const puneTaxi = { minimum: 31, rate: 21, percent: 25, bag: 0 };
const revisedPuneTaxi = { ...puneTaxi, minimum: 33, rate: 22 };
const puneAC = { ...puneTaxi, minimum: 37, rate: 25 };
const revisedPuneAC = { ...puneTaxi, minimum: 39, rate: 26 };

export function estimateFare({ metres, vehicle, zone, time, date, bags }) {
  if (!Number.isFinite(metres) || metres <= 0 || metres > 500000 ||
      !Object.hasOwn(autoRates, zone) || !Number.isInteger(bags) || bags < 0 || bags > 20 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < "2026-09-01" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;

  const isAuto = vehicle === "auto";
  const isAC = vehicle === "ac";
  if (!isAuto && !isAC && vehicle !== "nonac") return null;

  const isPuneTaxi = !isAuto && zone !== "mumbai";
  const revised = isPuneTaxi && date >= "2027-01-01";
  let tariff = autoRates[zone];
  if (isPuneTaxi) {
    const previous = isAC ? puneAC : puneTaxi;
    const updated = isAC ? revisedPuneAC : revisedPuneTaxi;
    tariff = revised ? updated : previous;
  }
  if (!isAuto && zone === "mumbai") tariff = mumbaiTaxi;

  const hour = Number(time.slice(0, 2));
  const startsAtEleven = isAuto && zone === "rural";
  const percent = hour < 5 || (startsAtEleven && hour === 23) ? tariff.percent : 0;
  // Apply the night rate to the unrounded meter amount, including the 1.5 km floor.
  const distance = Math.max(1500, Math.round(metres));
  const meter = isPuneTaxi
    ? tariff.minimum * 100000 + (distance - 1500) * tariff.rate * 100
    : distance * Math.round(tariff.rate * 100);
  const day = Math.round(meter / 100000);
  const fare = Math.round(meter * (100 + percent) / 10000000);
  const ac = isAC && zone === "mumbai" ? Math.round(fare / 10) : 0;
  const luggage = tariff.bag * bags;
  return {
    base: tariff.minimum, distance: day - tariff.minimum, night: fare - day,
    ac, luggage, total: fare + ac + luggage, rate: tariff.rate, percent,
    window: startsAtEleven ? "11 PM – 5 AM" : "12 AM – 5 AM",
    source: zone === "mumbai" ? "State tariff card" : "Reported tariff",
    effective: revised ? "1 Jan 2027" : isPuneTaxi ? "Pune RTA" : "1 Sep 2026",
    meterNotice: revised
      ? "Recalibrated meters only. Older meters use " + (isAC ? "₹37 and ₹25/km." : "₹31 and ₹21/km.")
      : "",
  };
}
