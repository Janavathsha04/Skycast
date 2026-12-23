const $ = (id) => document.getElementById(id);
const cityInput = $("cityInput");
const searchButton = $("searchButton");
const locationButton = $("locationButton");
const message = $("message");

function say(text, error = false) {
  message.textContent = text;
  message.classList.toggle("error", error);
}
function iconUrl(path) {
  return path?.startsWith("//") ? `https:${path}` : (path || "");
}
function uvText(value) {
  if (value <= 2) return "Low";
  if (value <= 5) return "Moderate";
  if (value <= 7) return "High";
  if (value <= 10) return "Very high";
  return "Extreme";
}
async function request(path) {
  const response = await fetch(path);
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || "Weather data is unavailable.");
  return data;
}
async function searchWeather(city = cityInput.value.trim()) {
  if (!city) return say("Please enter a city or place name.", true);
  searchButton.disabled = true;
  locationButton.disabled = true;
  searchButton.textContent = "Loading...";
  say("Finding the latest conditions...");
  try {
    const [weather, forecast] = await Promise.all([
      request(`/api/weather?city=${encodeURIComponent(city)}`),
      request(`/api/forecast?city=${encodeURIComponent(city)}&days=7`)
    ]);
    showCurrent(weather);
    showForecast(forecast.forecast);
    cityInput.value = weather.location.name;
    say(`Weather updated for ${weather.location.name}.`);
  } catch (error) {
    say(error.message, true);
  } finally {
    searchButton.disabled = false;
    locationButton.disabled = false;
    searchButton.innerHTML = 'Explore <span>→</span>';
  }
}
function showCurrent(data) {
  const l = data.location, c = data.current;
  $("cityName").textContent = l.name;
  $("countryName").textContent = [l.region, l.country].filter(Boolean).join(", ");
  $("localTime").textContent = `Local time · ${l.localtime}`;
  $("temperature").textContent = `${Math.round(c.temp_c)}°`;
  $("condition").textContent = c.condition;
  $("feelsLike").textContent = `Feels like ${Math.round(c.feelslike_c)}°C`;
  $("weatherIcon").src = iconUrl(c.icon);
  $("weatherIcon").alt = c.condition;
  $("weatherIcon").hidden = false;
  $("updatedAt").textContent = `Updated ${c.last_updated}`;
  $("todaySummary").textContent = c.condition;
  $("humidity").textContent = `${c.humidity}%`;
  $("wind").textContent = `${c.wind_kph} km/h`;
  $("windDirection").textContent = `Direction ${c.wind_dir}`;
  $("pressure").textContent = `${c.pressure_mb} mb`;
  $("uv").textContent = c.uv;
  $("uvLabel").textContent = uvText(c.uv);
  $("visibility").textContent = `${c.vis_km} km`;
  $("cloud").textContent = `${c.cloud}%`;
  const aq = data.air_quality || {};
  const epa = aq["us-epa-index"];
  $("epa").textContent = epa ?? "--";
  $("pm25").textContent = aq.pm2_5 != null ? `${Number(aq.pm2_5).toFixed(1)} µg/m³` : "--";
  const labels = {1:"Good",2:"Moderate",3:"Unhealthy for sensitive groups",4:"Unhealthy",5:"Very unhealthy",6:"Hazardous"};
  $("airStatus").textContent = epa ? `US EPA category ${epa}: ${labels[epa] || "Available"}` : "Air quality readings unavailable";
  $("airDescription").textContent = epa
    ? "Use this as general guidance; local conditions can vary."
    : "Your WeatherAPI plan or location may not provide air-quality readings.";
}
function showForecast(days) {
  const container = $("forecastContainer");
  container.replaceChildren();
  days.forEach((day, index) => {
    const card = document.createElement("article");
    card.className = "forecast-card";
    const date = document.createElement("p");
    date.className = "forecast-date";
    date.textContent = index === 0 ? "Today" : new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, {weekday:"short", month:"short", day:"numeric"});
    const img = document.createElement("img");
    img.src = iconUrl(day.icon); img.alt = day.condition;
    const condition = document.createElement("p");
    condition.className = "forecast-condition"; condition.textContent = day.condition;
    const temp = document.createElement("div");
    temp.className = "forecast-temp";
    temp.textContent = `${Math.round(day.max_c)}° `;
    const low = document.createElement("span");
    low.textContent = `${Math.round(day.min_c)}°`;
    temp.append(low);
    const rain = document.createElement("p");
    rain.className = "rain"; rain.textContent = `☂ ${day.rain_chance}% rain`;
    card.append(date, img, condition, temp, rain);
    container.append(card);
  });
}
function useLocation() {
  if (!navigator.geolocation) return say("Location is not supported by this browser.", true);
  say("Requesting your location permission...");
  locationButton.disabled = true;
  navigator.geolocation.getCurrentPosition(
    p => searchWeather(`${p.coords.latitude},${p.coords.longitude}`),
    e => {
      locationButton.disabled = false;
      say(e.code === 1 ? "Location permission was denied. Search for a city instead." : "Could not determine your location. Please search for a city.", true);
    },
    {enableHighAccuracy:false, timeout:12000}
  );
}
searchButton.addEventListener("click", () => searchWeather());
locationButton.addEventListener("click", useLocation);
cityInput.addEventListener("keydown", e => { if (e.key === "Enter") searchWeather(); });
$("themeButton").addEventListener("click", () => {
  document.body.classList.toggle("light");
  $("themeButton").textContent = document.body.classList.contains("light") ? "☾" : "☼";
});
searchWeather("Coimbatore");
