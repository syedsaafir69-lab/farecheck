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

export function rideLinks([pickup, destination], vehicle, scheduled) {
  const uber = new URL("https://m.uber.com/looking");
  const location = ({ point: [latitude, longitude], name, detail }) =>
    JSON.stringify({ latitude, longitude, addressLine1: name, addressLine2: detail || "" });
  uber.searchParams.set("pickup", location(pickup));
  uber.searchParams.set("drop[0]", location(destination));

  const ola = new URL("https://book.olacabs.com/");
  const [lat, lng] = pickup.point;
  const [drop_lat, drop_lng] = destination.point;
  ola.search = new URLSearchParams({
    lat, lng, drop_lat, drop_lng, pickup_name: pickup.name, drop_name: destination.name, dsw: "yes",
  });
  if (vehicle === "auto") ola.searchParams.set("category", "auto");
  if (scheduled) ola.searchParams.set("when", "later");

  return [
    { name: "Uber", href: uber.href, hint: "App · both stops" },
    { name: "Ola", href: ola.href, hint: "Web · both stops" },
    { name: "Rapido", href: rapido, hint: "Copy stops below" },
  ];
}

export function RideLinks({ pair, vehicle, scheduled }) {
  const [status, setStatus] = React.useState("");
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
      : "Check prices with the provider. You may need to sign in." }),
    jsx("div", { className: "ride-providers", children: rideLinks(pair, vehicle, scheduled).map(provider =>
      jsxs("a", { href: provider.href, target: "_blank", rel: "noopener noreferrer",
        children: [jsx("strong", { children: "Open " + provider.name }), jsx("small", { children: provider.hint })],
      }, provider.name)) }),
    jsxs("div", { className: "copy-stops", children: [
      jsx("button", { className: "link", onClick: () => copyStop(pair[0], "Pickup"), children: "Copy pickup" }),
      jsx("button", { className: "link", onClick: () => copyStop(pair[1], "Destination"), children: "Copy destination" }),
    ] }),
    status && jsx("small", { role: "status", children: status }),
  ] });
}
