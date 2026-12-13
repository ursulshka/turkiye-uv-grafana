/**
 * Data contract between the data source plugin (producer) and the map panel (consumer).
 * Frames are in "long" format: one row per (city, time).
 *
 *  Frame name `uv_hourly`:  time | city | plate | lat | lon | uv_index | uv_clear_sky
 *  Frame name `uv_daily`:   time | city | plate | uv_max
 *
 * `time` is epoch milliseconds (field type time). Values are null when the API has no value.
 * The hourly `uv` value at time T is the mean of the PRECEDING hour (Open-Meteo definition).
 */
export const FRAME_HOURLY = 'uv_hourly';
export const FRAME_DAILY = 'uv_daily';

export const FIELD = {
  time: 'time',
  city: 'city',
  plate: 'plate',
  lat: 'lat',
  lon: 'lon',
  uv: 'uv_index',
  uvClearSky: 'uv_clear_sky',
  uvMax: 'uv_max',
} as const;

export const TIMEZONE = 'Europe/Istanbul';
