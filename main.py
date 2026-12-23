import os
import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

load_dotenv()

API_KEY = os.getenv("WEATHER_API_KEY", "ef30ae7bfa594315a6f73019262212").strip()
BASE_URL = "https://api.weatherapi.com/v1"

app = FastAPI(
    title="SkyCast Weather",
    description="A responsive weather dashboard powered by WeatherAPI.",
    version="1.0.0",
)

app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/", include_in_schema=False)
async def home():
    return FileResponse("static/index.html")


async def provider_get(endpoint: str, params: dict):
    if not API_KEY or API_KEY == "YOUR_WEATHERAPI_KEY":
        raise HTTPException(
            status_code=503,
            detail="Weather API key is missing. Add WEATHER_API_KEY to your .env file.",
        )
    params["key"] = API_KEY
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(f"{BASE_URL}/{endpoint}", params=params)
            response.raise_for_status()
            return response.json()
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code
        if status == 400:
            raise HTTPException(status_code=404, detail="Location not found. Try another city.")
        if status == 401:
            raise HTTPException(status_code=502, detail="Weather provider rejected the API key.")
        if status == 429:
            raise HTTPException(status_code=429, detail="Weather API request limit reached. Try again later.")
        raise HTTPException(status_code=502, detail="Weather provider returned an error.")
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Could not connect to the weather provider.")


@app.get("/api/weather")
async def current_weather(city: str = Query(..., min_length=2, max_length=120)):
    data = await provider_get("current.json", {"q": city, "aqi": "yes"})
    loc, cur = data["location"], data["current"]
    return {
        "location": {
            "name": loc["name"], "region": loc["region"], "country": loc["country"],
            "localtime": loc["localtime"], "timezone": loc["tz_id"],
        },
        "current": {
            "temp_c": cur["temp_c"], "feelslike_c": cur["feelslike_c"],
            "condition": cur["condition"]["text"], "icon": cur["condition"]["icon"],
            "humidity": cur["humidity"], "wind_kph": cur["wind_kph"],
            "wind_dir": cur["wind_dir"], "pressure_mb": cur["pressure_mb"],
            "vis_km": cur["vis_km"], "uv": cur["uv"], "cloud": cur["cloud"],
            "is_day": cur["is_day"], "last_updated": cur["last_updated"],
        },
        "air_quality": cur.get("air_quality") or {},
    }


@app.get("/api/forecast")
async def forecast(city: str = Query(..., min_length=2, max_length=120),
                   days: int = Query(7, ge=1, le=10)):
    data = await provider_get("forecast.json", {"q": city, "days": days, "aqi": "no", "alerts": "yes"})
    result = []
    for item in data["forecast"]["forecastday"]:
        day = item["day"]
        result.append({
            "date": item["date"],
            "max_c": day["maxtemp_c"], "min_c": day["mintemp_c"],
            "avg_c": day["avgtemp_c"], "condition": day["condition"]["text"],
            "icon": day["condition"]["icon"], "rain_chance": day["daily_chance_of_rain"],
            "humidity": day["avghumidity"], "uv": day["uv"],
            "sunrise": item["astro"]["sunrise"], "sunset": item["astro"]["sunset"],
        })
    return {"location": data["location"]["name"], "forecast": result,
            "alerts": data.get("alerts", {}).get("alert", [])}


@app.get("/api/health")
async def health():
    return {"status": "online", "app": "SkyCast", "version": "1.0.0"}
