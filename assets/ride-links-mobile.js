import { r as React, j as ui } from "./react-BCaoD2OB.js";

const { jsx, jsxs } = ui;

// The customer's link published by Rapido, separate from its driver app.
const rapido = "https://m.rapido.cc/Ewte?af_dp=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.rapido.passenger&af_reengagement_window=30d&af_xp=qr&c=hp_download_app_widget&is_retargeting=true&pid=Home+Page+Download+App+Widget";

function address(stop) {
  const text = stop.detail || stop.name;
  return !text || /^(GPS|Map pin|My location|Pinned location)$/i.test(text)
    ? stop.point.map(value => value.toFixed(6)).join(", ")
    : text;
}

function appLink(scheme, path, params, androidPackage, fallback, platform) {
  if (platform === "web") return fallback;
  const target = path + "?" + params.toString();
  if (platform === "ios") return scheme + "://" + target;
  // Chrome on Android resolves the installed app on a direct user tap.
  return "intent://" + target + "#Intent;scheme=" + scheme + ";package=" + androidPackage +
    ";S.browser_fallback_url=" + encodeURIComponent(fallback) + ";end";
}

export function rideLinks([pickup, destination], vehicle, scheduled, platform = "web") {
  const uber = new URL("https://m.uber.com/looking");
  const location = ({ point: [latitude, longitude], name, detail }) =>
    JSON.stringify({ latitude, longitude, addressLine1: name, addressLine2: detail || "" });
  uber.searchParams.set("pickup", location(pickup));
  uber.searchParams.set("drop[0]", location(destination));
  const uberParams = new URLSearchParams({ action: "setPickup" });
  for (const [key, stop] of [["pickup", pickup], ["dropoff", destination]]) {
    uberParams.set(key + "[latitude]", stop.point[0]);
    uberParams.set(key + "[longitude]", stop.point[1]);
    uberParams.set(key + "[nickname]", stop.name);
    uberParams.set(key + "[formatted_address]", address(stop));
  }

  const ola = new URL("https://book.olacabs.com/");
  const [lat, lng] = pickup.point;
  const [drop_lat, drop_lng] = destination.point;
  ola.search = new URLSearchParams({
    lat, lng, drop_lat, drop_lng, pickup_name: pickup.name, drop_name: destination.name, dsw: "yes",
  });
  if (vehicle === "auto") ola.searchParams.set("category", "auto");
  if (scheduled) ola.searchParams.set("when", "later");
  const olaParams = new URLSearchParams({
    lat, lng, drop_lat, drop_lng, address: address(pickup), drop_address: address(destination),
    landing_page: "bk", bk_act: scheduled ? "rl" : "rn",
  });
  if (vehicle === "auto") olaParams.set("category", "auto");

  const rapidoLink = new URL(rapido);
  const rapidoTarget = appLink("https", rapidoLink.host + rapidoLink.pathname, rapidoLink.searchParams,
    "com.rapido.passenger", rapido, platform === "android" ? "android" : "web");

  return [
    { name: "Uber", web: uber.href, href: appLink("uber", "riderequest", uberParams, "com.ubercab", uber.href, platform) },
    { name: "Ola", web: ola.href, href: appLink("olacabs", "app/launch", olaParams, "com.olacabs.customer", ola.href, platform) },
    { name: "Rapido", href: rapidoTarget },
  ];
}

export function RideLinks({ pair, vehicle, scheduled }) {
  const [status, setStatus] = React.useState("");
  const platform = /Android/i.test(navigator.userAgent) ? "android" :
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "ios" : "web";
  const links = rideLinks(pair, vehicle, scheduled, platform);
  async function copyStop(stop, label) {
    try {
      await navigator.clipboard.writeText(address(stop));
      setStatus(label + " copied");
    } catch {
      setStatus("Copy this " + label.toLowerCase() + " manually: " + address(stop));
    }
  }

  return jsxs("div", { className: "ride-links", children: [
    jsx("p", { className: "muted", children: scheduled
      ? "Choose your departure time in the provider’s booking screen to check the price."
      : "Choose a ride in the app to see its price. You may need to sign in." }),
    jsx("div", { className: "ride-providers", children: links.map(provider =>
      jsxs("a", { href: provider.href, target: platform === "web" ? "_blank" : "_self", rel: "noopener noreferrer",
        children: [jsx("strong", { children: "Open " + provider.name }), jsx("small", {
          children: provider.web ? (platform === "web" ? "Web · both stops" : "App · both stops") : "Copy stops below",
        })],
      }, provider.name)) }),
    platform !== "web" && jsx("div", { className: "copy-stops", children: links.filter(link => link.web).map(link =>
      jsx("a", { href: link.web, rel: "noreferrer", children: link.name + " on web" }, link.name)) }),
    jsxs("div", { className: "copy-stops", children: [
      jsx("button", { className: "link", onClick: () => copyStop(pair[0], "Pickup"), children: "Copy pickup" }),
      jsx("button", { className: "link", onClick: () => copyStop(pair[1], "Destination"), children: "Copy destination" }),
    ] }),
    status && jsx("small", { role: "status", children: status }),
  ] });
}
